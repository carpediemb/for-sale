import {
  AVATARS,
  addBotToState,
  advanceAfterPhase1Round,
  advanceAfterPhase2Reveal,
  applyBid,
  applyHeckle,
  applyLockSell,
  applyPass,
  buildClientView,
  createInitialRoomState,
  decideBotPhase1Action,
  decideBotPhase2Card,
  makePlayer,
  removeBotFromState,
  resolvePhase2Reveal,
  startMatch,
} from './game/engine';
import { ClientAction, ServerGameState } from './game/types';

export interface Env {
  ASSETS: Fetcher;
  GAME_ROOM: DurableObjectNamespace;
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
  }
  return out;
}

function generateToken(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

interface SeatAuth {
  playerId: string | null; // null = TV display-only host
  token: string;
  isHost: boolean;
}

interface StoredRoomData {
  state: ServerGameState;
  tokens: Record<string, SeatAuth>; // token -> SeatAuth
  hostDisconnectedAt: number | null;
}

export class GameRoom implements DurableObject {
  private ctx: DurableObjectState;
  private data: StoredRoomData | null = null;
  private sockets = new Map<WebSocket, SeatAuth>();
  private nextAlarmReason: 'bot' | 'deadline' | 'advance' | null = null;

  constructor(ctx: DurableObjectState) {
    this.ctx = ctx;
  }

  private async load(): Promise<StoredRoomData | null> {
    if (this.data) return this.data;
    const stored = await this.ctx.storage.get<StoredRoomData>('room');
    if (stored) {
      this.data = stored;
    }
    return this.data;
  }

  private async save(): Promise<void> {
    if (!this.data) return;
    await this.ctx.storage.put('room', this.data);
  }

  private broadcast(): void {
    if (!this.data) return;
    const now = Date.now();
    for (const [ws, auth] of this.sockets.entries()) {
      try {
        if (ws.readyState === WebSocket.OPEN) {
          const view = buildClientView(this.data.state, auth.playerId, now);
          ws.send(JSON.stringify({ type: 'state', view }));
        }
      } catch {
        this.sockets.delete(ws);
      }
    }
  }

  private async scheduleNextAlarm(): Promise<void> {
    if (!this.data) return;
    const s = this.data.state;
    const now = Date.now();

    if (s.phase === 'phase1_round_end' || s.phase === 'phase2_reveal') {
      const target = s.turnDeadline ?? now + 2_200;
      this.nextAlarmReason = 'advance';
      await this.ctx.storage.setAlarm(Math.max(now + 250, target));
      return;
    }

    if (s.phase === 'phase1_bid') {
      const active = s.players[s.activeSeatIndex];
      if (active && (active.isBot || active.autoPlaying)) {
        this.nextAlarmReason = 'bot';
        await this.ctx.storage.setAlarm(now + 650);
        return;
      }
      if (s.turnDeadline) {
        this.nextAlarmReason = 'deadline';
        await this.ctx.storage.setAlarm(Math.max(now + 300, s.turnDeadline));
        return;
      }
    }

    if (s.phase === 'phase2_select') {
      const unlockedBot = s.players.find((p) => (p.isBot || p.autoPlaying) && p.selectedPropertyId === null);
      if (unlockedBot) {
        this.nextAlarmReason = 'bot';
        await this.ctx.storage.setAlarm(now + 550);
        return;
      }
      if (s.turnDeadline) {
        this.nextAlarmReason = 'deadline';
        await this.ctx.storage.setAlarm(Math.max(now + 300, s.turnDeadline));
        return;
      }
    }

    this.nextAlarmReason = null;
  }

  async alarm(): Promise<void> {
    const room = await this.load();
    if (!room) return;
    const s = room.state;
    const now = Date.now();

    if (s.phase === 'phase1_round_end') {
      advanceAfterPhase1Round(s, true, now);
      await this.save();
      this.broadcast();
      await this.scheduleNextAlarm();
      return;
    }

    if (s.phase === 'phase2_reveal') {
      advanceAfterPhase2Reveal(s, true, now);
      await this.save();
      this.broadcast();
      await this.scheduleNextAlarm();
      return;
    }

    if (s.phase === 'phase1_bid') {
      const active = s.players[s.activeSeatIndex];
      if (!active) return;

      if (active.isBot || active.autoPlaying) {
        const decision = decideBotPhase1Action(s, active);
        if (decision.type === 'bid') {
          applyBid(s, active.id, decision.amount, true, undefined, now);
        } else {
          applyPass(s, active.id, true, active.autoPlaying ? 'Auto' : undefined, undefined, now);
        }
        await this.save();
        this.broadcast();
        await this.scheduleNextAlarm();
        return;
      }

      if (s.turnDeadline && now >= s.turnDeadline - 150) {
        active.missedTurns += 1;
        if (active.missedTurns >= 2) {
          active.autoPlaying = true;
        }
        applyPass(s, active.id, true, 'Time Up', undefined, now);
        await this.save();
        this.broadcast();
        await this.scheduleNextAlarm();
        return;
      }
    }

    if (s.phase === 'phase2_select') {
      const unlockedBots = s.players.filter((p) => (p.isBot || p.autoPlaying) && p.selectedPropertyId === null);
      if (unlockedBots.length > 0) {
        const bot = unlockedBots[0];
        const cardId = decideBotPhase2Card(s, bot);
        applyLockSell(s, bot.id, cardId, true, undefined, now);
        await this.save();
        this.broadcast();
        await this.scheduleNextAlarm();
        return;
      }

      if (s.turnDeadline && now >= s.turnDeadline - 150) {
        for (const p of s.players) {
          if (p.selectedPropertyId === null && p.properties.length > 0) {
            p.missedTurns += 1;
            if (p.missedTurns >= 2) p.autoPlaying = true;
            p.selectedPropertyId = p.properties[0].propertyId;
          }
        }
        resolvePhase2Reveal(s, true, now);
        await this.save();
        this.broadcast();
        await this.scheduleNextAlarm();
        return;
      }
    }

    await this.scheduleNextAlarm();
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // 1. Initialize room
    if (request.method === 'POST' && path.endsWith('/init')) {
      const body = (await request.json().catch(() => ({}))) as {
        roomCode?: string;
        hostName?: string;
        hostPlays?: boolean;
      };
      const existing = await this.load();
      if (existing) {
        return jsonResponse({ error: 'Room already exists.' }, 409);
      }

      const roomCode = (body.roomCode || 'ROOM').toUpperCase();
      const hostPlays = body.hostPlays !== false;
      const hostId = `p-${generateToken().slice(0, 10)}`;
      const token = generateToken();
      const state = createInitialRoomState(roomCode, hostId, body.hostName || 'Host', hostPlays);

      this.data = {
        state,
        tokens: {
          [token]: {
            playerId: hostPlays ? hostId : null,
            token,
            isHost: true,
          },
        },
        hostDisconnectedAt: null,
      };
      await this.save();
      return jsonResponse({
        roomCode,
        playerId: hostPlays ? hostId : null,
        token,
        isHost: true,
      });
    }

    // 2. Room metadata status
    if (request.method === 'GET' && path.endsWith('/status')) {
      const room = await this.load();
      if (!room) return jsonResponse({ exists: false }, 404);
      return jsonResponse({
        exists: true,
        roomCode: room.state.roomCode,
        phase: room.state.phase,
        playerCount: room.state.players.length,
        humanCount: room.state.players.filter((p) => !p.isBot).length,
      });
    }

    // 3. Join room
    if (request.method === 'POST' && path.endsWith('/join')) {
      const room = await this.load();
      if (!room) return jsonResponse({ error: 'Room not found. Double-check the 4-letter code.' }, 404);

      const body = (await request.json().catch(() => ({}))) as {
        name?: string;
        avatar?: string;
        token?: string;
      };

      // Reconnect existing token cleanly
      if (body.token && room.tokens[body.token]) {
        const auth = room.tokens[body.token];
        const seatIdx = auth.playerId ? room.state.players.findIndex((p) => p.id === auth.playerId) : -1;
        return jsonResponse({
          roomCode: room.state.roomCode,
          playerId: auth.playerId,
          token: auth.token,
          isHost: auth.isHost,
          seatNumber: seatIdx >= 0 ? seatIdx + 1 : null,
          reconnected: true,
        });
      }

      if (room.state.phase !== 'lobby') {
        return jsonResponse({ error: 'This auction is already underway! Wait for the next round or start a new room.' }, 409);
      }

      // If full with bots, replace a bot so humans can join!
      if (room.state.players.length >= 6) {
        const botIdx = room.state.players.findIndex((p) => p.isBot);
        if (botIdx >= 0) {
          room.state.players.splice(botIdx, 1);
        } else {
          return jsonResponse({ error: 'Room is full (6/6 bidders).' }, 409);
        }
      }

      const cleanName = (body.name || '').trim().slice(0, 18);
      if (!cleanName) {
        return jsonResponse({ error: 'Please enter a bidder name.' }, 400);
      }

      const playerId = `p-${generateToken().slice(0, 10)}`;
      const token = generateToken();
      const avatar = body.avatar || AVATARS[room.state.players.length % AVATARS.length];
      const player = makePlayer(playerId, cleanName, avatar, false);
      room.state.players.push(player);
      room.state.phaseNotice = `${player.name} joined the auction floor!`;

      room.tokens[token] = { playerId, token, isHost: false };
      await this.save();
      this.broadcast();

      return jsonResponse({
        roomCode: room.state.roomCode,
        playerId,
        token,
        isHost: false,
        seatNumber: room.state.players.length,
        reconnected: false,
      });
    }

    // 4. WebSocket upgrade
    if (path.endsWith('/ws')) {
      const room = await this.load();
      if (!room) return new Response('Room not found', { status: 404 });

      const token = url.searchParams.get('token') || '';
      const auth = room.tokens[token];
      if (!auth) return new Response('Invalid session token', { status: 401 });

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      server.accept();

      this.sockets.set(server, auth);
      if (auth.playerId) {
        const p = room.state.players.find((pl) => pl.id === auth.playerId);
        if (p) {
          p.connected = true;
          p.autoPlaying = false;
        }
      }
      if (auth.isHost) {
        room.hostDisconnectedAt = null;
      }

      await this.save();
      // Immediately send role-filtered view to newly connected client & update connected status
      this.broadcast();

      server.addEventListener('message', (event) => {
        void this.handleMessage(server, auth, event.data);
      });

      const onClose = () => {
        this.sockets.delete(server);
        void this.handleDisconnect(auth);
      };
      server.addEventListener('close', onClose);
      server.addEventListener('error', onClose);

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not found', { status: 404 });
  }

  private async handleDisconnect(auth: SeatAuth): Promise<void> {
    const room = await this.load();
    if (!room) return;
    // Only mark disconnected if no other active socket has the same token
    const stillConnected = Array.from(this.sockets.values()).some((a) => a.token === auth.token);
    if (stillConnected) return;

    if (auth.playerId) {
      const p = room.state.players.find((pl) => pl.id === auth.playerId);
      if (p) p.connected = false;
    }
    if (auth.isHost) {
      room.hostDisconnectedAt = Date.now();
    }
    await this.save();
    this.broadcast();
  }

  private async handleMessage(ws: WebSocket, auth: SeatAuth, raw: unknown): Promise<void> {
    if (typeof raw !== 'string') return;
    let msg: { type?: string } & Record<string, unknown>;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    if (msg.type === 'ping') {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'pong', now: Date.now() }));
      }
      return;
    }

    const room = await this.load();
    if (!room) return;
    const s = room.state;
    const now = Date.now();

    // Check if host has been gone >30s and allow connected human fallback for lobby/rematch controls
    const hostAbandoned = room.hostDisconnectedAt !== null && now - room.hostDisconnectedAt > 30_000;
    const canAdmin = auth.isHost || hostAbandoned;

    const action = msg as unknown as ClientAction;
    let changed = false;

    if (action.type === 'update_settings' && canAdmin && s.phase === 'lobby') {
      const prevHostPlays = s.settings.hostPlays;
      s.settings = { ...s.settings, ...action.settings };

      // Handle toggling Host Play on This Device vs TV Display Only
      if (action.settings.hostPlays !== undefined && action.settings.hostPlays !== prevHostPlays) {
        const hostTokenEntry = Object.values(room.tokens).find((t) => t.isHost);
        if (s.settings.hostPlays) {
          if (!s.players.some((p) => p.id === s.hostId)) {
            s.players.unshift(makePlayer(s.hostId, 'Host', AVATARS[0], false));
          }
          if (hostTokenEntry) hostTokenEntry.playerId = s.hostId;
        } else {
          s.players = s.players.filter((p) => p.id !== s.hostId);
          if (hostTokenEntry) hostTokenEntry.playerId = null;
        }
      }
      changed = true;
    } else if (action.type === 'add_bot' && canAdmin && s.phase === 'lobby') {
      changed = addBotToState(s);
    } else if (action.type === 'remove_bot' && canAdmin && s.phase === 'lobby') {
      changed = removeBotFromState(s, action.botId);
    } else if (action.type === 'start_game' && canAdmin && s.phase === 'lobby') {
      startMatch(s, true, now);
      changed = true;
    } else if (action.type === 'bid' && auth.playerId) {
      const res = applyBid(s, auth.playerId, action.amount, true, action.actionId, now);
      if (!res.ok) {
        ws.send(JSON.stringify({ type: 'error', message: res.error }));
      } else {
        changed = true;
      }
    } else if (action.type === 'pass' && auth.playerId) {
      const res = applyPass(s, auth.playerId, true, undefined, action.actionId, now);
      if (!res.ok) {
        ws.send(JSON.stringify({ type: 'error', message: res.error }));
      } else {
        changed = true;
      }
    } else if (action.type === 'lock_sell' && auth.playerId) {
      const res = applyLockSell(s, auth.playerId, action.propertyId, true, action.actionId, now);
      if (!res.ok) {
        ws.send(JSON.stringify({ type: 'error', message: res.error }));
      } else {
        changed = true;
      }
    } else if (action.type === 'advance_phase' && canAdmin) {
      if (s.phase === 'phase1_round_end') {
        advanceAfterPhase1Round(s, true, now);
        changed = true;
      } else if (s.phase === 'phase2_reveal') {
        advanceAfterPhase2Reveal(s, true, now);
        changed = true;
      }
    } else if (action.type === 'heckle' && auth.playerId) {
      changed = applyHeckle(s, auth.playerId, action.stickerId, now);
    } else if (action.type === 'reclaim_control' && auth.playerId) {
      const p = s.players.find((pl) => pl.id === auth.playerId);
      if (p) {
        p.autoPlaying = false;
        p.missedTurns = 0;
        changed = true;
      }
    } else if (action.type === 'rematch' && s.phase === 'game_over') {
      if (canAdmin) {
        startMatch(s, true, now);
        changed = true;
      } else if (auth.playerId) {
        const p = s.players.find((pl) => pl.id === auth.playerId);
        if (p) {
          p.readyForRematch = true;
          changed = true;
        }
      }
    }

    if (changed) {
      await this.save();
      this.broadcast();
      await this.scheduleNextAlarm();
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    // Create a new room
    if (request.method === 'POST' && pathname === '/api/rooms') {
      const body = (await request.json().catch(() => ({}))) as {
        hostName?: string;
        hostPlays?: boolean;
      };
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = generateRoomCode();
        const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(code));
        const res = await stub.fetch('https://room.internal/init', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            roomCode: code,
            hostName: body.hostName || 'Host',
            hostPlays: body.hostPlays !== false,
          }),
        });
        if (res.status === 200) {
          return res;
        }
      }
      return jsonResponse({ error: 'Could not allocate room code. Please try again.' }, 503);
    }

    // Room status or join
    const roomMatch = pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{4,6})(?:\/(join))?$/);
    if (roomMatch) {
      const code = roomMatch[1].toUpperCase();
      const action = roomMatch[2];
      const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(code));
      if (!action && request.method === 'GET') {
        return stub.fetch('https://room.internal/status');
      }
      if (action === 'join' && request.method === 'POST') {
        return stub.fetch('https://room.internal/join', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: await request.text(),
        });
      }
    }

    // WebSocket room connection
    const wsMatch = pathname.match(/^\/api\/room\/([A-Za-z0-9]{4,6})\/ws$/);
    if (wsMatch) {
      const code = wsMatch[1].toUpperCase();
      const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(code));
      const wsUrl = new URL('https://room.internal/ws');
      wsUrl.search = url.search;
      return stub.fetch(new Request(wsUrl.toString(), request));
    }

    // Serve static frontend bundle
    const assetRes = await env.ASSETS.fetch(request);
    if (assetRes.status !== 404) {
      return assetRes;
    }

    // SPA fallback for client routes
    if (request.method === 'GET' && !pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(new Request(new URL('/', url.origin).toString(), request));
    }

    return new Response('Not found', { status: 404 });
  },
};
