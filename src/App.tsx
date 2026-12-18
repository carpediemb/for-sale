import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCard } from './components/CheckCard';
import { PropertyCard } from './components/PropertyCard';
import { QrCode } from './components/QrCode';
import { RulesModal } from './components/RulesModal';
import { sound } from './game/audio';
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
  computePassResult,
  createInitialRoomState,
  decideBotPhase1Action,
  decideBotPhase2Card,
  startMatch,
} from './game/engine';
import { HECKLE_STICKERS, HeckleId, PROPERTY_BY_ID } from './game/properties';
import { ClientAction, ClientGameView, GameMode, PublicPlayerView, ServerGameState } from './game/types';

type Screen = 'home' | 'join' | 'game';

interface SessionCreds {
  roomCode: string;
  playerId: string | null;
  token: string;
  isHost: boolean;
  seatNumber?: number | null;
  playerName?: string;
}

const SESSION_KEY = 'for-sale-session-v1';

function readSession(): SessionCreds | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SessionCreds) : null;
  } catch {
    return null;
  }
}

function saveSession(creds: SessionCreds | null): void {
  try {
    if (!creds) {
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(creds));
    }
  } catch {
    // ignore storage errors
  }
}

function getRoomFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  } catch {
    return '';
  }
}

function makeActionId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const App: React.FC = () => {
  const initialRoomParam = useMemo(() => getRoomFromUrl(), []);

  const [screen, setScreen] = useState<Screen>(() => (initialRoomParam ? 'join' : 'home'));
  const [soloMode, setSoloMode] = useState<boolean>(false);
  const [soloState, setSoloState] = useState<ServerGameState | null>(null);
  const [soloHumanId, setSoloHumanId] = useState<string>('solo-human');

  // Multiplayer connection state
  const [creds, setCreds] = useState<SessionCreds | null>(null);
  const [mpView, setMpView] = useState<ClientGameView | null>(null);
  const [wsStatus, setWsStatus] = useState<'idle' | 'connecting' | 'open' | 'reconnecting'>('idle');

  // Home & Join form inputs
  const [homeMode, setHomeMode] = useState<GameMode>('classic');
  const [homeHotMarket, setHomeHotMarket] = useState<boolean>(false);
  const [homeHideBalances, setHomeHideBalances] = useState<boolean>(false);
  const [joinCode, setJoinCode] = useState<string>(initialRoomParam);
  const [playerName, setPlayerName] = useState<string>('');
  const [playerAvatar, setPlayerAvatar] = useState<string>(AVATARS[1]);
  const [joinBanner, setJoinBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [copiedInvite, setCopiedInvite] = useState<boolean>(false);

  // Active play UI state
  const [bidDraft, setBidDraft] = useState<number>(1);
  const [selectedSellProp, setSelectedSellProp] = useState<number | null>(null);
  const [rulesOpen, setRulesOpen] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(() => sound.isMuted());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [heckleCooldownUntil, setHeckleCooldownUntil] = useState<number>(0);
  const [showGuestQr, setShowGuestQr] = useState<boolean>(false);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const prevPhaseRef = useRef<string | null>(null);
  const prevTurnSeqRef = useRef<number>(-1);
  const prevHeckleCountRef = useRef<number>(0);

  // Unified ClientGameView for both Solo and Multiplayer
  const view: ClientGameView | null = useMemo(() => {
    if (soloMode && soloState) {
      return buildClientView(soloState, soloHumanId, nowMs);
    }
    return mpView;
  }, [soloMode, soloState, soloHumanId, mpView, nowMs]);

  const me: PublicPlayerView | null = useMemo(() => {
    if (!view || !view.viewerId) return null;
    return view.players.find((p) => p.id === view.viewerId) ?? null;
  }, [view]);

  // 1-second clock tick for turn countdowns & heckle decay
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  // Reconnect existing session automatically on page load if matching ?room= or returning
  useEffect(() => {
    const saved = readSession();
    if (!saved) return;
    if (initialRoomParam && saved.roomCode !== initialRoomParam) return;

    // Verify room still exists before restoring
    let cancelled = false;
    fetch(`/api/rooms/${encodeURIComponent(saved.roomCode)}`)
      .then((res) => (res.ok ? (res.json() as Promise<{ exists?: boolean }>) : null))
      .then((info) => {
        if (cancelled || !info || !info.exists) {
          saveSession(null);
          return;
        }
        setCreds(saved);
        setSoloMode(false);
        setScreen('game');
      })
      .catch(() => {
        // Ignore transient offline error
      });
    return () => {
      cancelled = true;
    };
  }, [initialRoomParam]);

  // Manage Multiplayer WebSocket lifecycle
  useEffect(() => {
    if (soloMode || !creds) return;

    let stopped = false;
    let pingInterval: number | null = null;

    const connect = () => {
      if (stopped) return;
      setWsStatus((s) => (s === 'idle' ? 'connecting' : 'reconnecting'));
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/api/room/${encodeURIComponent(creds.roomCode)}/ws?token=${encodeURIComponent(creds.token)}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (stopped) {
          ws.close();
          return;
        }
        setWsStatus('open');
        setErrorMsg(null);
        pingInterval = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 20_000);
      };

      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(evt.data);
          if (data.type === 'state' && data.view) {
            setMpView(data.view as ClientGameView);
          } else if (data.type === 'error' && data.message) {
            setErrorMsg(String(data.message));
          }
        } catch {
          // ignore invalid frame
        }
      };

      ws.onclose = () => {
        if (pingInterval !== null) {
          window.clearInterval(pingInterval);
          pingInterval = null;
        }
        if (!stopped) {
          setWsStatus('reconnecting');
          reconnectTimerRef.current = window.setTimeout(connect, 1800);
        }
      };

      ws.onerror = () => {
        // onclose will handle reconnect
      };
    };

    connect();

    return () => {
      stopped = true;
      if (pingInterval !== null) window.clearInterval(pingInterval);
      if (reconnectTimerRef.current !== null) window.clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [soloMode, creds]);

  // Solo AI Bot & Phase Auto-Advance Scheduler
  useEffect(() => {
    if (!soloMode || !soloState) return;

    if (soloState.phase === 'phase1_round_end') {
      const t = window.setTimeout(() => {
        setSoloState((prev) => {
          if (!prev || prev.phase !== 'phase1_round_end') return prev;
          const next = structuredClone(prev);
          advanceAfterPhase1Round(next, false);
          return next;
        });
      }, 2100);
      return () => window.clearTimeout(t);
    }

    if (soloState.phase === 'phase2_reveal') {
      const t = window.setTimeout(() => {
        setSoloState((prev) => {
          if (!prev || prev.phase !== 'phase2_reveal') return prev;
          const next = structuredClone(prev);
          advanceAfterPhase2Reveal(next, false);
          return next;
        });
      }, 2600);
      return () => window.clearTimeout(t);
    }

    if (soloState.phase === 'phase1_bid') {
      const active = soloState.players[soloState.activeSeatIndex];
      if (active && active.isBot) {
        const delay = 480 + Math.floor(Math.random() * 280);
        const t = window.setTimeout(() => {
          setSoloState((prev) => {
            if (!prev || prev.phase !== 'phase1_bid') return prev;
            const cur = prev.players[prev.activeSeatIndex];
            if (!cur || !cur.isBot) return prev;
            const next = structuredClone(prev);
            const bot = next.players[next.activeSeatIndex];
            const decision = decideBotPhase1Action(next, bot);
            if (decision.type === 'bid') {
              applyBid(next, bot.id, decision.amount, false);
            } else {
              applyPass(next, bot.id, false);
            }
            return next;
          });
        }, delay);
        return () => window.clearTimeout(t);
      }
    }

    if (soloState.phase === 'phase2_select') {
      const unlockedBot = soloState.players.find((p) => p.isBot && p.selectedPropertyId === null);
      if (unlockedBot) {
        const t = window.setTimeout(() => {
          setSoloState((prev) => {
            if (!prev || prev.phase !== 'phase2_select') return prev;
            const b = prev.players.find((p) => p.isBot && p.selectedPropertyId === null);
            if (!b) return prev;
            const next = structuredClone(prev);
            const targetBot = next.players.find((p) => p.id === b.id)!;
            const cardId = decideBotPhase2Card(next, targetBot);
            applyLockSell(next, targetBot.id, cardId, false);
            return next;
          });
        }, 420);
        return () => window.clearTimeout(t);
      }
    }
  }, [soloMode, soloState]);

  // Reset bidDraft & selectedSellProp when turns/phases change
  useEffect(() => {
    if (!view) return;
    if (view.phase === 'phase1_bid') {
      const minBid = view.highBid + 1;
      const maxBid = me && me.cash !== null ? me.cash + me.currentBid : minBid;
      setBidDraft(Math.min(Math.max(minBid, 1), Math.max(minBid, maxBid)));
    }
    if (view.phase !== 'phase2_select') {
      setSelectedSellProp(null);
    } else if (me?.properties && selectedSellProp !== null) {
      if (!me.properties.some((p) => p.propertyId === selectedSellProp)) {
        setSelectedSellProp(null);
      }
    }
  }, [view?.phase, view?.highBid, view?.turnSeq, me?.cash, me?.currentBid]);

  // Procedural Web Audio SFX triggered by transitions
  useEffect(() => {
    if (!view) return;
    const prevPhase = prevPhaseRef.current;
    const prevSeq = prevTurnSeqRef.current;

    if (prevPhase !== null && (prevPhase !== view.phase || prevSeq !== view.turnSeq)) {
      if (view.phase === 'phase1_round_end') {
        sound.playGavel();
      } else if (view.phase === 'phase2_reveal') {
        sound.playCardFlip();
        const hadZero = view.lastReveal.some((r) => r.checkValue === 0);
        if (hadZero) {
          sound.playSadTrombone();
        } else {
          sound.playCashRegister();
        }
      } else if (view.phase === 'game_over') {
        sound.playFanfare();
      } else if (view.phase === 'phase1_bid' && prevPhase === 'phase1_bid') {
        if (view.phaseNotice.toLowerCase().includes('passes')) {
          sound.playPassSlide();
        } else {
          sound.playChipClink();
        }
      }
    }

    if (view.heckles.length > prevHeckleCountRef.current) {
      sound.playHecklePop();
    }

    prevPhaseRef.current = view.phase;
    prevTurnSeqRef.current = view.turnSeq;
    prevHeckleCountRef.current = view.heckles.length;
  }, [view]);

  // Unified Action Dispatcher
  const dispatchAction = useCallback(
    (action: ClientAction) => {
      setErrorMsg(null);
      if (soloMode) {
        setSoloState((prev) => {
          if (!prev) return prev;
          const next = structuredClone(prev);
          if (action.type === 'bid') {
            const res = applyBid(next, soloHumanId, action.amount, false, action.actionId);
            if (!res.ok && res.error) setErrorMsg(res.error);
          } else if (action.type === 'pass') {
            const res = applyPass(next, soloHumanId, false, undefined, action.actionId);
            if (!res.ok && res.error) setErrorMsg(res.error);
          } else if (action.type === 'lock_sell') {
            const res = applyLockSell(next, soloHumanId, action.propertyId, false, action.actionId);
            if (!res.ok && res.error) setErrorMsg(res.error);
          } else if (action.type === 'advance_phase') {
            if (next.phase === 'phase1_round_end') advanceAfterPhase1Round(next, false);
            else if (next.phase === 'phase2_reveal') advanceAfterPhase2Reveal(next, false);
          } else if (action.type === 'heckle') {
            applyHeckle(next, soloHumanId, action.stickerId);
          } else if (action.type === 'rematch') {
            startMatch(next, false);
          }
          return next;
        });
        return;
      }

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify(action));
      } else {
        setErrorMsg('Reconnecting to auction floor… please try again in a moment.');
      }
    },
    [soloMode, soloHumanId],
  );

  // Start Solo vs AI (instant 4-seat game)
  const handleStartSolo = () => {
    setErrorMsg(null);
    const hid = 'solo-human';
    setSoloHumanId(hid);
    const room = createInitialRoomState('SOLO', hid, 'You', true);
    room.settings.mode = homeMode;
    room.settings.hotMarket = homeHotMarket;
    room.settings.hideBalances = homeHideBalances;
    addBotToState(room);
    addBotToState(room);
    addBotToState(room);
    startMatch(room, false);
    setSoloState(room);
    setSoloMode(true);
    setCreds(null);
    setMpView(null);
    setScreen('game');
    sound.playGavel();
  };

  // Host Party Room
  const handleHostRoom = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostName: 'Host', hostPlays: true }),
      });
      const data = (await res.json()) as {
        roomCode: string;
        playerId: string | null;
        token: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Could not create room.');
      const nextCreds: SessionCreds = {
        roomCode: data.roomCode,
        playerId: data.playerId,
        token: data.token,
        isHost: true,
        playerName: 'Host',
      };
      saveSession(nextCreds);
      setSoloMode(false);
      setSoloState(null);
      setMpView(null);
      setCreds(nextCreds);
      setJoinBanner(null);
      setScreen('game');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create room.');
    } finally {
      setBusy(false);
    }
  };

  // Join Existing Room
  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const cleanName = playerName.trim();
    if (cleanCode.length < 4) {
      setErrorMsg('Please enter a 4-letter room code.');
      return;
    }
    if (!cleanName) {
      setErrorMsg('Please enter your bidder nickname.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(cleanCode)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cleanName, avatar: playerAvatar }),
      });
      const data = (await res.json()) as {
        roomCode: string;
        playerId: string;
        token: string;
        seatNumber?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Could not join room.');
      const nextCreds: SessionCreds = {
        roomCode: data.roomCode,
        playerId: data.playerId,
        token: data.token,
        isHost: false,
        seatNumber: data.seatNumber,
        playerName: cleanName,
      };
      saveSession(nextCreds);
      setSoloMode(false);
      setSoloState(null);
      setMpView(null);
      setCreds(nextCreds);
      setJoinBanner(`You're in · ${cleanName} · Seat ${data.seatNumber ?? ''}`);
      setScreen('game');
      sound.playChipClink();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to join room.');
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveToHome = () => {
    wsRef.current?.close();
    wsRef.current = null;
    saveSession(null);
    setCreds(null);
    setMpView(null);
    setSoloMode(false);
    setSoloState(null);
    setJoinBanner(null);
    setErrorMsg(null);
    setWsStatus('idle');
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    setScreen('home');
  };

  const handleToggleMute = () => {
    setMuted(sound.toggleMute());
  };

  const handleCopyInvite = async () => {
    if (!view) return;
    const inviteUrl = `${window.location.origin}/?room=${view.roomCode}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      setErrorMsg(`Share link: ${inviteUrl}`);
    }
  };

  const handleSendHeckle = (stickerId: HeckleId) => {
    if (Date.now() < heckleCooldownUntil) return;
    dispatchAction({ type: 'heckle', stickerId });
    setHeckleCooldownUntil(Date.now() + 3_500);
  };

  // Compute remaining countdown seconds for multiplayer turn bar
  const secondsLeft = useMemo(() => {
    if (!view?.turnDeadline) return null;
    return Math.max(0, Math.ceil((view.turnDeadline - nowMs) / 1000));
  }, [view?.turnDeadline, nowMs]);

  const inviteUrl = view ? `${window.location.origin}/?room=${view.roomCode}` : '';

  // ==================== HOME SCREEN ====================
  if (screen === 'home') {
    return (
      <div className="app-shell app-shell--home">
        <header className="topbar">
          <div className="brand-mark">
            <span className="brand-mark__icon" aria-hidden="true">🏠</span>
            <span className="brand-mark__name">FOR SALE</span>
          </div>
          <div className="topbar__actions">
            <button type="button" className="btn btn--ghost btn--sm" data-testid="rules-btn" onClick={() => setRulesOpen(true)}>
              📖 How to Play
            </button>
            <button type="button" className="btn btn--ghost btn--sm" data-testid="mute-btn" onClick={handleToggleMute}>
              {muted ? '🔇 Muted' : '🔊 SFX On'}
            </button>
          </div>
        </header>

        <main className="home-main">
          <section className="hero-panel">
            <div className="hero-copy">
              <div className="eyebrow">MID-CENTURY REAL ESTATE AUCTION · 1–6 HUMANS · BOTS FILL EMPTY SEATS</div>
              <h1 className="hero-title">Bid Smart. Bluff Bold. Flip for Fortune.</h1>
              <p className="hero-ruleline">
                Buy one property each auction. Sell one each showdown. Checks + cash left wins.
              </p>

              <div className="home-cta-row">
                <button
                  type="button"
                  className="btn btn--primary btn--lg"
                  data-testid="play-solo-btn"
                  onClick={handleStartSolo}
                >
                  🎯 Play Solo vs. AI
                </button>
                <button
                  type="button"
                  className="btn btn--gold btn--lg"
                  data-testid="host-game-btn"
                  disabled={busy}
                  onClick={handleHostRoom}
                >
                  📺 Host Party Room
                </button>
                <button
                  type="button"
                  className="btn btn--outline btn--lg"
                  data-testid="join-open-btn"
                  onClick={() => {
                    setErrorMsg(null);
                    setScreen('join');
                  }}
                >
                  📱 Join Room
                </button>
              </div>

              {errorMsg && <div className="alert-bar alert-bar--error">{errorMsg}</div>}

              <div className="solo-quick-prefs">
                <div className="pref-group">
                  <span className="pref-label">Solo Match Pace:</span>
                  <div className="segmented">
                    <button
                      type="button"
                      className={`segmented__btn ${homeMode === 'classic' ? 'is-active' : ''}`}
                      onClick={() => setHomeMode('classic')}
                    >
                      Classic (7 Rds)
                    </button>
                    <button
                      type="button"
                      className={`segmented__btn ${homeMode === 'blitz' ? 'is-active' : ''}`}
                      onClick={() => setHomeMode('blitz')}
                    >
                      Quick Blitz (4 Rds)
                    </button>
                  </div>
                </div>
                <div className="pref-toggles">
                  <label className="check-pill">
                    <input
                      type="checkbox"
                      checked={homeHideBalances}
                      onChange={(e) => setHomeHideBalances(e.target.checked)}
                    />
                    <span>Hide Rival Cash</span>
                  </label>
                  <label className="check-pill">
                    <input
                      type="checkbox"
                      checked={homeHotMarket}
                      onChange={(e) => setHomeHotMarket(e.target.checked)}
                    />
                    <span>🔥 Hot Market Bonus</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="hero-showcase" aria-hidden="true">
              <div className="showcase-fan">
                <div className="showcase-card showcase-card--left">
                  <PropertyCard propertyId={1} compact />
                </div>
                <div className="showcase-card showcase-card--center">
                  <PropertyCard propertyId={13} isTopLot />
                </div>
                <div className="showcase-card showcase-card--right">
                  <PropertyCard propertyId={30} compact />
                </div>
              </div>
            </div>
          </section>

          <section className="home-steps">
            <div className="step-tile">
              <span className="step-tile__num">01</span>
              <h3>Open Auction</h3>
              <p>Raise the bid for trophy estates — or Pass early to claim the lowest property and reclaim half your bid.</p>
            </div>
            <div className="step-tile">
              <span className="step-tile__num">02</span>
              <h3>Secret Sell-Off</h3>
              <p>Play one property face-down each round. Flip together to sweep $15K checks and dodge $0 flops.</p>
            </div>
            <div className="step-tile">
              <span className="step-tile__num">03</span>
              <h3>Host + QR Phones</h3>
              <p>Put the felt auction table on a shared screen and let friends scan a QR code to bid and heckle from phones.</p>
            </div>
          </section>
        </main>

        <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      </div>
    );
  }

  // ==================== JOIN SCREEN ====================
  if (screen === 'join') {
    return (
      <div className="app-shell app-shell--join">
        <header className="topbar">
          <button type="button" className="btn btn--ghost btn--sm" onClick={handleLeaveToHome}>
            ← Back
          </button>
          <div className="brand-mark">
            <span className="brand-mark__icon" aria-hidden="true">🏠</span>
            <span className="brand-mark__name">FOR SALE</span>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" data-testid="rules-btn" onClick={() => setRulesOpen(true)}>
            📖 Rules
          </button>
        </header>

        <main className="join-main">
          <form className="join-card" onSubmit={handleJoinSubmit}>
            <div className="eyebrow">MULTI-DEVICE AUCTION FLOOR</div>
            <h1>Join Party Room</h1>
            <p className="muted-copy">
              {initialRoomParam
                ? `Room ${initialRoomParam} is ready! Pick a nickname to grab your bidding paddle.`
                : 'Enter the 4-letter Room Code displayed on the Host screen.'}
            </p>

            <label className="field">
              <span>Room Code</span>
              <input
                type="text"
                data-testid="join-code-input"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                placeholder="e.g. K7MP"
                maxLength={6}
                autoCapitalize="characters"
                required
              />
            </label>

            <label className="field">
              <span>Your Bidder Name</span>
              <input
                type="text"
                data-testid="player-name-input"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value.slice(0, 18))}
                placeholder="e.g. Maya"
                maxLength={18}
                autoFocus
                required
              />
            </label>

            <div className="field">
              <span>Bidder Badge</span>
              <div className="avatar-picker">
                {AVATARS.map((av) => (
                  <button
                    key={av}
                    type="button"
                    className={`avatar-choice ${playerAvatar === av ? 'is-selected' : ''}`}
                    onClick={() => setPlayerAvatar(av)}
                    aria-label={`Choose avatar ${av}`}
                  >
                    {av}
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && <div className="alert-bar alert-bar--error">{errorMsg}</div>}

            <button
              type="submit"
              className="btn btn--primary btn--lg btn--block"
              data-testid="join-submit-btn"
              disabled={busy}
            >
              {busy ? 'Joining Room…' : '🔨 Join Auction Room'}
            </button>
          </form>
        </main>

        <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      </div>
    );
  }

  // ==================== LOADING / CONNECTING ====================
  if (!view) {
    return (
      <div className="app-shell app-shell--center">
        <div className="loading-card">
          <div className="loading-spinner" />
          <h2>Opening the Auction Floor…</h2>
          <p className="muted-copy">Connecting to Room {creds?.roomCode}…</p>
          {errorMsg && <div className="alert-bar alert-bar--error">{errorMsg}</div>}
          <button type="button" className="btn btn--ghost btn--sm" onClick={handleLeaveToHome}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  // ==================== LOBBY SCREEN ====================
  if (view.phase === 'lobby') {
    const humanCount = view.players.filter((p) => !p.isBot).length;
    const botCount = view.players.filter((p) => p.isBot).length;

    return (
      <div className="app-shell">
        <header className="topbar topbar--lobby">
          <div className="brand-mark">
            <span className="brand-mark__icon" aria-hidden="true">🏠</span>
            <span className="brand-mark__name">FOR SALE</span>
            <span className="room-pill room-pill--sm">{view.roomCode}</span>
          </div>
          <div className="topbar__actions">
            <span className={`conn-dot conn-dot--${wsStatus}`} title={`Connection: ${wsStatus}`}>
              <span className="conn-dot__circle" aria-hidden="true" />
              <span className="conn-dot__text">{wsStatus === 'open' ? 'Live' : 'Sync'}</span>
            </span>
            <button type="button" className="btn btn--ghost btn--xs" data-testid="rules-btn" onClick={() => setRulesOpen(true)}>
              📖 Rules
            </button>
            <button type="button" className="btn btn--ghost btn--xs" data-testid="leave-btn" onClick={handleLeaveToHome}>
              Leave
            </button>
          </div>
        </header>

        <main className="lobby-main">
          {joinBanner && <div className="alert-bar alert-bar--success">{joinBanner}</div>}
          {errorMsg && <div className="alert-bar alert-bar--error">{errorMsg}</div>}

          <div className={`lobby-grid ${!view.isHost ? 'lobby-grid--guest' : ''}`}>
            {/* Host: Room Code + QR prominently on left; Guest: compact collapsible invite */}
            {view.isHost && (
              <section className="lobby-card lobby-card--invite">
                <div className="eyebrow">SCAN TO JOIN ON PHONES</div>
                <div className="room-code-box" data-testid="room-code">
                  {view.roomCode}
                </div>
                <div className="qr-frame">
                  <QrCode value={inviteUrl} size={184} />
                </div>
                <p className="invite-url">{inviteUrl}</p>
                <button
                  type="button"
                  className="btn btn--outline btn--block"
                  data-testid="copy-invite-btn"
                  onClick={handleCopyInvite}
                >
                  {copiedInvite ? '✓ Invite Link Copied!' : '🔗 Copy Invite Link'}
                </button>
              </section>
            )}

            {/* Roster & Host Settings (First for joined guests!) */}
            <section className="lobby-card lobby-card--roster">
              <div className="roster-header">
                <div>
                  <h2>Auction Floor Roster</h2>
                  <p className="muted-copy">
                    <strong>
                      {humanCount} {humanCount === 1 ? 'Human' : 'Humans'}
                    </strong>{' '}
                    + <strong>{botCount} {botCount === 1 ? 'Bot' : 'Bots'}</strong> · Up to 6 bidders
                  </p>
                </div>
                {view.isHost && view.players.length < 6 && (
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    data-testid="add-bot-btn"
                    onClick={() => dispatchAction({ type: 'add_bot' })}
                  >
                    + Add AI Bot
                  </button>
                )}
              </div>

              {!view.isHost && (
                <div className="waiting-box waiting-box--top">
                  <strong>Waiting for Host to bang the gavel…</strong>
                  <span>Keep this screen open — your private wallet and cards will appear here!</span>
                </div>
              )}

              <div className="roster-list">
                {view.players.map((p, idx) => (
                  <div key={p.id} className="roster-row">
                    <span className="roster-avatar">{p.avatar}</span>
                    <div className="roster-meta">
                      <span className="roster-name">
                        {p.name}
                        {p.id === view.viewerId && <em className="tag-you">You</em>}
                        {p.id === view.hostId && <em className="tag-host">Host</em>}
                      </span>
                      <span className="roster-sub">
                        Seat {idx + 1} · {p.isBot ? 'AI Tycoon' : p.connected ? 'Ready' : 'Reconnecting…'}
                      </span>
                    </div>
                    {view.isHost && p.isBot && (
                      <button
                        type="button"
                        className="btn btn--ghost btn--xs"
                        onClick={() => dispatchAction({ type: 'remove_bot', botId: p.id })}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {view.isHost ? (
                <div className="host-controls">
                  <div className="settings-grid">
                    <div className="setting-box">
                      <span className="pref-label">Match Length</span>
                      <div className="segmented">
                        <button
                          type="button"
                          className={`segmented__btn ${view.settings.mode === 'classic' ? 'is-active' : ''}`}
                          onClick={() => dispatchAction({ type: 'update_settings', settings: { mode: 'classic' } })}
                        >
                          Classic
                        </button>
                        <button
                          type="button"
                          className={`segmented__btn ${view.settings.mode === 'blitz' ? 'is-active' : ''}`}
                          onClick={() => dispatchAction({ type: 'update_settings', settings: { mode: 'blitz' } })}
                        >
                          Quick Blitz
                        </button>
                      </div>
                    </div>

                    <div className="setting-box">
                      <span className="pref-label">This Device</span>
                      <div className="segmented">
                        <button
                          type="button"
                          className={`segmented__btn ${view.settings.hostPlays ? 'is-active' : ''}`}
                          onClick={() => dispatchAction({ type: 'update_settings', settings: { hostPlays: true } })}
                        >
                          Play Here
                        </button>
                        <button
                          type="button"
                          className={`segmented__btn ${!view.settings.hostPlays ? 'is-active' : ''}`}
                          onClick={() => dispatchAction({ type: 'update_settings', settings: { hostPlays: false } })}
                        >
                          TV Display Only
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="pref-toggles">
                    <label className="check-pill">
                      <input
                        type="checkbox"
                        checked={view.settings.hideBalances}
                        onChange={(e) =>
                          dispatchAction({ type: 'update_settings', settings: { hideBalances: e.target.checked } })
                        }
                      />
                      <span>Hide Balances</span>
                    </label>
                    <label className="check-pill">
                      <input
                        type="checkbox"
                        checked={view.settings.hotMarket}
                        onChange={(e) =>
                          dispatchAction({ type: 'update_settings', settings: { hotMarket: e.target.checked } })
                        }
                      />
                      <span>🔥 Hot Market Bonus</span>
                    </label>
                  </div>

                  <button
                    type="button"
                    className="btn btn--primary btn--lg btn--block"
                    data-testid="start-game-btn"
                    onClick={() => dispatchAction({ type: 'start_game', actionId: makeActionId() })}
                  >
                    🔨 Start Auction ({Math.max(view.players.length, humanCount <= 2 ? 4 : 3)} Seats)
                  </button>
                  {view.players.length < 3 && (
                    <p className="tiny-hint">AI tycoons will auto-fill up to 4 seats so bidding stays lively.</p>
                  )}
                </div>
              ) : (
                <div className="guest-invite-toggle">
                  <button
                    type="button"
                    className="btn btn--outline btn--sm btn--block"
                    onClick={() => setShowGuestQr((v) => !v)}
                  >
                    {showGuestQr ? '▲ Hide Invite QR' : `📱 Invite More Friends (Code: ${view.roomCode})`}
                  </button>
                  {showGuestQr && (
                    <div className="guest-qr-drawer">
                      <div className="room-code-box room-code-box--sm" data-testid="room-code">
                        {view.roomCode}
                      </div>
                      <div className="qr-frame">
                        <QrCode value={inviteUrl} size={156} />
                      </div>
                      <button
                        type="button"
                        className="btn btn--outline btn--sm btn--block"
                        data-testid="copy-invite-btn"
                        onClick={handleCopyInvite}
                      >
                        {copiedInvite ? '✓ Invite Link Copied!' : '🔗 Copy Invite Link'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        </main>

        <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      </div>
    );
  }

  // ==================== ACTIVE GAME & END SCREEN ====================
  const activeSeat = view.players[view.activeSeatIndex];
  const isMyPhase1Turn =
    view.phase === 'phase1_bid' && me !== null && activeSeat?.id === me.id && !me.hasPassed;
  const isPhase1 = view.phase === 'phase1_bid' || view.phase === 'phase1_round_end';
  const isPhase2 = view.phase === 'phase2_select' || view.phase === 'phase2_reveal';
  const isGameOver = view.phase === 'game_over';

  const lowestTableProp = view.tableProperties[0];
  const myCash = me?.cash ?? 0;
  const myCurrentBid = me?.currentBid ?? 0;
  const myMaxTotalBid = myCash + myCurrentBid;
  const minLegalBid = view.highBid + 1;
  const canRaise = isMyPhase1Turn && myMaxTotalBid >= minLegalBid;
  const passCalc = computePassResult(myCurrentBid);
  const hecklesEnabled = view.phase !== 'phase2_select' && me !== null;
  const heckleOnCooldown = nowMs < heckleCooldownUntil;

  // Map recent heckles per player for floating speech bubbles
  const heckleByPlayer = new Map<string, (typeof view.heckles)[number]>();
  for (const h of view.heckles) {
    heckleByPlayer.set(h.playerId, h);
  }

  // Sorted final rankings for Game Over
  const rankedPlayers = isGameOver
    ? [...view.players].sort((a, b) => {
        const nwA = a.netWorth ?? 0;
        const nwB = b.netWorth ?? 0;
        if (nwB !== nwA) return nwB - nwA;
        return (b.cash ?? 0) - (a.cash ?? 0);
      })
    : [];

  const topNetWorth = rankedPlayers[0]?.netWorth ?? 0;
  const topCash = rankedPlayers[0]?.cash ?? 0;

  return (
    <div className="app-shell app-shell--table">
      {/* Compact Sticky Top Bar */}
      <header className="topbar topbar--table">
        <div className="topbar__left">
          <span className="phase-badge">
            {isPhase1 ? 'Phase 1 · Buy' : isPhase2 ? 'Phase 2 · Sell' : 'Final Ledger'}
          </span>
          {!isGameOver && (
            <span className="round-badge">
              Round {view.round}/{view.totalRounds}
            </span>
          )}
          {!soloMode && <span className="room-pill room-pill--sm">{view.roomCode}</span>}
          {secondsLeft !== null && !soloMode && (view.phase === 'phase1_bid' || view.phase === 'phase2_select') && (
            <span className={`timer-pill ${secondsLeft <= 5 ? 'is-urgent' : ''}`}>⏱ {secondsLeft}s</span>
          )}
        </div>

        <div className="topbar__actions">
          <button type="button" className="btn btn--ghost btn--xs" data-testid="rules-btn" onClick={() => setRulesOpen(true)}>
            📖 Rules
          </button>
          <button type="button" className="btn btn--ghost btn--xs" data-testid="mute-btn" onClick={handleToggleMute}>
            {muted ? '🔇' : '🔊'}
          </button>
          <button type="button" className="btn btn--ghost btn--xs" onClick={handleLeaveToHome}>
            Exit
          </button>
        </div>
      </header>

      <main className="table-main">
        {/* Auctioneer Ticker */}
        <div className="auctioneer-bar" role="status" aria-live="polite">
          <span className="auctioneer-bar__icon" aria-hidden="true">🎙️</span>
          <span className="auctioneer-bar__text">{view.phaseNotice}</span>
          {isPhase1 && view.highBid > 0 && (
            <span className="high-bid-chip">High Bid: ${view.highBid}K</span>
          )}
        </div>

        {view.hotMarketNote && !isGameOver && (
          <div className="hot-market-strip">🔥 {view.hotMarketNote}</div>
        )}

        {errorMsg && <div className="alert-bar alert-bar--error">{errorMsg}</div>}

        {me?.autoPlaying && !isGameOver && (
          <div className="alert-bar alert-bar--warn">
            <span>Auto-play took over after missed turns.</span>
            <button
              type="button"
              className="btn btn--primary btn--xs"
              onClick={() => dispatchAction({ type: 'reclaim_control' })}
            >
              Reclaim My Seat
            </button>
          </div>
        )}

        {/* Seats Strip */}
        <section className="seats-strip" aria-label="Bidders">
          {view.players.map((p, idx) => {
            const isTurn = view.phase === 'phase1_bid' && idx === view.activeSeatIndex && !p.hasPassed;
            const isLeader = view.phase === 'phase1_bid' && view.highBidderId === p.id;
            const bubble = heckleByPlayer.get(p.id);

            return (
              <div
                key={p.id}
                className={[
                  'seat-pill',
                  isTurn ? 'seat-pill--active' : '',
                  p.hasPassed && isPhase1 ? 'seat-pill--passed' : '',
                  p.id === view.viewerId ? 'seat-pill--me' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {bubble && (
                  <div className="heckle-bubble">
                    {bubble.emoji} {bubble.label}
                  </div>
                )}

                <div className="seat-pill__top">
                  <span className="seat-pill__avatar">{p.avatar}</span>
                  <span className="seat-pill__name">
                    {p.name}
                    {p.id === view.viewerId && p.name.toLowerCase() !== 'you' ? ' (You)' : ''}
                  </span>
                </div>

                <div className="seat-pill__stats">
                  <span className="seat-cash">
                    {p.cash !== null ? `$${p.cash}K` : p.cashBucket === 'high' ? '$$$' : p.cashBucket === 'mid' ? '$$' : '$'}
                  </span>
                  <span className="seat-cards" title="Properties owned">
                    🏠 {p.propertyCount}
                  </span>
                  {view.phase === 'phase1_bid' && (
                    <span className={`seat-status ${isLeader ? 'is-lead' : p.hasPassed ? 'is-out' : ''}`}>
                      {p.hasPassed ? 'Passed' : p.currentBid > 0 ? `Bid $${p.currentBid}K` : isTurn ? 'Up Now' : 'Waiting'}
                    </span>
                  )}
                  {view.phase === 'phase2_select' && (
                    <span className={`seat-status ${p.hasLockedSell ? 'is-locked' : ''}`}>
                      {p.hasLockedSell ? '✓ Locked' : 'Picking…'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* CENTER FELT BOARD */}
        {isPhase1 && (
          <section className="felt-board" aria-label="Property Auction Block">
            <div className="felt-board__header">
              <h2>{view.phase === 'phase1_round_end' ? 'Gavel Dropped!' : 'Properties Up for Auction'}</h2>
              {view.phase === 'phase1_bid' && view.tableProperties.length > 0 && (
                <span className="spread-pill">
                  Range: #{view.tableProperties[0]} – #{view.tableProperties[view.tableProperties.length - 1]}
                </span>
              )}
            </div>

            {view.phase === 'phase1_round_end' && view.lastRoundSummary ? (
              <div className="round-sold-banner">
                <PropertyCard propertyId={view.lastRoundSummary.propertyId} isTopLot />
                <div className="round-sold-copy">
                  <div className="eyebrow">SOLD TO THE HIGHEST BIDDER</div>
                  <h3>
                    {view.lastRoundSummary.winnerName}{' '}
                    {view.lastRoundSummary.winnerName.toLowerCase() === 'you' ? 'win' : 'wins'} #
                    {view.lastRoundSummary.propertyId}{' '}
                    {PROPERTY_BY_ID[view.lastRoundSummary.propertyId]?.name}
                  </h3>
                  <p>
                    {view.lastRoundSummary.paid === 0
                      ? 'Paid $0 — absolute steal!'
                      : `Paid full bid of $${view.lastRoundSummary.paid}K.`}
                    {view.lastRoundSummary.rebate ? ` (+$${view.lastRoundSummary.rebate}K Hot Market cashback!)` : ''}
                  </p>
                </div>
              </div>
            ) : (
              <div className="market-grid">
                {view.tableProperties.map((propId, idx) => (
                  <PropertyCard
                    key={propId}
                    propertyId={propId}
                    isPassTarget={idx === 0 && view.tableProperties.length > 1}
                    isTopLot={idx === view.tableProperties.length - 1 && view.tableProperties.length > 1}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {isPhase2 && (
          <section className="felt-board" aria-label="Currency Check Market">
            <div className="felt-board__header">
              <h2>
                {view.phase === 'phase2_reveal' ? 'Showdown Flip Results!' : 'Currency Checks on the Table'}
              </h2>
              {view.tableChecks.length > 0 && (
                <span className="spread-pill">
                  Spread: ${view.tableChecks[0]}K – ${view.tableChecks[view.tableChecks.length - 1]}K
                </span>
              )}
            </div>

            {view.phase === 'phase2_reveal' ? (
              <div className="reveal-panel">
                <div className="reveal-rows">
                  {view.lastReveal.map((row) => {
                    const prop = PROPERTY_BY_ID[row.propertyId];
                    const isMe = row.playerId === view.viewerId;
                    return (
                      <div
                        key={row.playerId}
                        className={[
                          'reveal-row',
                          isMe ? 'reveal-row--me' : '',
                          row.checkValue === 0 ? 'reveal-row--zero' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <div className="reveal-row__player">
                          <strong>{row.playerName}</strong>
                          {isMe && row.playerName.toLowerCase() !== 'you' && <span className="tag-you">You</span>}
                        </div>
                        <div className="reveal-row__prop">
                          <span className="reveal-rank">#{row.propertyId}</span>
                          <span>{prop?.name}</span>
                        </div>
                        <div className="reveal-row__arrow">→</div>
                        <div className={`reveal-row__check ${row.checkValue === 0 ? 'is-zero' : row.checkValue >= 12 ? 'is-gold' : ''}`}>
                          {row.checkValue === 0 ? '$0 💥' : `$${row.checkValue}K`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="checks-grid">
                {view.tableChecks.map((val, idx) => (
                  <CheckCard
                    key={`${val}-${idx}`}
                    value={val}
                    isLowest={idx === 0}
                    isTop={idx === view.tableChecks.length - 1}
                    isBoosted={
                      view.settings.hotMarket &&
                      view.round === view.totalRounds &&
                      idx === view.tableChecks.length - 1
                    }
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* GAME OVER FINAL LEDGER */}
        {isGameOver && (
          <section className="ledger-panel" aria-label="Final Standings">
            <div className="ledger-header">
              <div className="eyebrow">FINAL REAL ESTATE LEDGER</div>
              <h2>{view.phaseNotice}</h2>
            </div>

            <div className="ledger-table">
              {rankedPlayers.map((p, idx) => {
                const isWinner = (p.netWorth ?? 0) === topNetWorth && (p.cash ?? 0) === topCash;
                return (
                  <div key={p.id} className={`ledger-row ${isWinner ? 'ledger-row--winner' : ''}`}>
                    <div className="ledger-rank">{isWinner ? '🏆' : `#${idx + 1}`}</div>
                    <div className="ledger-who">
                      <span className="ledger-avatar">{p.avatar}</span>
                      <div>
                        <strong>
                          {p.name}
                          {p.id === view.viewerId && p.name.toLowerCase() !== 'you' ? ' (You)' : ''}
                        </strong>
                        <div className="ledger-math">
                          Checks ${p.checksTotal ?? 0}K + Cash ${p.cash ?? 0}K
                        </div>
                      </div>
                    </div>
                    <div className="ledger-total">${p.netWorth ?? 0}K</div>
                  </div>
                );
              })}
            </div>

            {view.awards.length > 0 && (
              <div className="awards-grid">
                {view.awards.map((aw) => (
                  <div key={aw.id} className="award-card">
                    <span className="award-card__emoji">{aw.emoji}</span>
                    <div>
                      <div className="award-card__title">{aw.title}</div>
                      <div className="award-card__winners">{aw.winnerNames.join(' & ')}</div>
                      <div className="award-card__detail">{aw.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="ledger-footer">
              <button
                type="button"
                className="btn btn--primary btn--lg"
                data-testid="play-again-btn"
                onClick={() => dispatchAction({ type: 'rematch', actionId: makeActionId() })}
              >
                {soloMode || view.isHost ? '🔁 Play Again (Same Table)' : '🙋 Ready for Rematch'}
              </button>
              <button type="button" className="btn btn--outline btn--lg" onClick={handleLeaveToHome}>
                Home
              </button>
            </div>
          </section>
        )}

        {/* PERSONAL PORTFOLIO STRIP (Owned properties in Phase 1, or selectable hand in Phase 2) */}
        {me && !isGameOver && (
          <section className="hand-section" aria-label="Your Portfolio">
            <div className="hand-section__header">
              <span>
                <strong>Your Portfolio</strong> ({me.properties?.length ?? 0}{' '}
                {(me.properties?.length ?? 0) === 1 ? 'property' : 'properties'})
              </span>
              <span className="wallet-summary">
                Wallet: <strong>${myCash}K</strong>
                {myCurrentBid > 0 ? ` · In Escrow: $${myCurrentBid}K` : ''}
                {me.checksTotal !== null && me.checksCount > 0 ? ` · Checks: $${me.checksTotal}K` : ''}
              </span>
            </div>

            {me.properties && me.properties.length > 0 ? (
              <div className="hand-scroll">
                {me.properties.map((pr) => {
                  const canSelect = view.phase === 'phase2_select' && !me.hasLockedSell;
                  const isSelected =
                    (view.phase === 'phase2_select' && selectedSellProp === pr.propertyId) ||
                    me.selectedPropertyId === pr.propertyId;
                  return (
                    <PropertyCard
                      key={pr.propertyId}
                      propertyId={pr.propertyId}
                      compact
                      costPaid={pr.costPaid}
                      selectable={canSelect}
                      selected={isSelected}
                      testId={`hand-card-${pr.propertyId}`}
                      onClick={canSelect ? () => setSelectedSellProp(pr.propertyId) : undefined}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="hand-empty">
                {isPhase1
                  ? 'No properties bought yet — bid or pass to acquire your first listing!'
                  : 'All properties sold!'}
              </div>
            )}
          </section>
        )}

        {/* HECKLE STICKER BAR */}
        {me && !isGameOver && (
          <div className="heckle-bar" aria-label="Party Reactions">
            <span className="heckle-bar__label">
              {hecklesEnabled ? 'Heckle:' : 'Heckles paused during secret pick'}
            </span>
            <div className="heckle-bar__pills">
              {HECKLE_STICKERS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  className="heckle-pill"
                  data-testid={`heckle-btn-${st.id}`}
                  disabled={!hecklesEnabled || heckleOnCooldown}
                  onClick={() => handleSendHeckle(st.id)}
                >
                  {st.emoji} {st.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* DOCKED ACTION BAR (Stable Thumb Controls) */}
      {me && !isGameOver && (
        <footer className="action-dock">
          {view.phase === 'phase1_bid' && (
            <div className="dock-inner">
              {isMyPhase1Turn ? (
                <>
                  <div className="bid-stepper">
                    <button
                      type="button"
                      className="stepper-btn"
                      data-testid="bid-minus-btn"
                      disabled={!canRaise || bidDraft <= minLegalBid}
                      onClick={() => setBidDraft((b) => Math.max(minLegalBid, b - 1))}
                      aria-label="Decrease bid by $1K"
                    >
                      −
                    </button>
                    <div className="stepper-readout">
                      <strong>${bidDraft}K</strong>
                      <span>
                        {canRaise ? `Add $${Math.max(0, bidDraft - myCurrentBid)}K` : `Max $${myMaxTotalBid}K`}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="stepper-btn"
                      data-testid="bid-plus-btn"
                      disabled={!canRaise || bidDraft >= myMaxTotalBid}
                      onClick={() => setBidDraft((b) => Math.min(myMaxTotalBid, b + 1))}
                      aria-label="Increase bid by $1K"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn btn--primary dock-btn"
                    data-testid="bid-submit-btn"
                    disabled={!canRaise}
                    onClick={() => dispatchAction({ type: 'bid', amount: bidDraft, actionId: makeActionId() })}
                  >
                    <span className="dock-btn__title">
                      {canRaise ? `Bid $${bidDraft}K Total` : `Can’t Top $${view.highBid}K`}
                    </span>
                    <span className="dock-btn__sub">
                      {canRaise ? `+$${bidDraft - myCurrentBid}K from wallet` : 'Must pass this lot'}
                    </span>
                  </button>

                  <button
                    type="button"
                    className="btn btn--terracotta dock-btn"
                    data-testid="pass-btn"
                    onClick={() => dispatchAction({ type: 'pass', actionId: makeActionId() })}
                  >
                    <span className="dock-btn__title">
                      {myCurrentBid === 0
                        ? `Pass · Take #${lowestTableProp} Free`
                        : `Pass · Take #${lowestTableProp} ($${passCalc.costPaid}K)`}
                    </span>
                    <span className="dock-btn__sub">
                      {myCurrentBid === 0
                        ? 'Keep all your cash'
                        : `Get $${passCalc.refund}K back from $${myCurrentBid}K bid`}
                    </span>
                  </button>
                </>
              ) : (
                <div className="dock-waiting">
                  {me.hasPassed
                    ? 'You already collected your property this lot — watching the final showdown!'
                    : `Waiting for ${activeSeat?.name ?? 'next bidder'} to act…`}
                </div>
              )}
            </div>
          )}

          {view.phase === 'phase1_round_end' && (
            <div className="dock-inner">
              {soloMode || view.isHost ? (
                <button
                  type="button"
                  className="btn btn--gold btn--block dock-btn"
                  data-testid="next-round-btn"
                  onClick={() => dispatchAction({ type: 'advance_phase', actionId: makeActionId() })}
                >
                  <span className="dock-btn__title">
                    {view.round >= view.totalRounds ? '🔨 Start Phase 2: Selling →' : '🔨 Next Auction →'}
                  </span>
                  <span className="dock-btn__sub">Auto-advances in 2s, or tap now</span>
                </button>
              ) : (
                <div className="dock-waiting">🔨 Auction complete — next lot starting automatically…</div>
              )}
            </div>
          )}

          {view.phase === 'phase2_select' && (
            <div className="dock-inner">
              {me.hasLockedSell ? (
                <div className="dock-waiting">
                  ✓ Locked <strong>#{me.selectedPropertyId}</strong> face-down — waiting for other sellers (
                  {view.players.filter((p) => p.hasLockedSell).length}/{view.players.length} locked)…
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn--gold btn--lg btn--block dock-btn"
                  data-testid="lock-sell-btn"
                  disabled={selectedSellProp === null}
                  onClick={() => {
                    if (selectedSellProp !== null) {
                      dispatchAction({ type: 'lock_sell', propertyId: selectedSellProp, actionId: makeActionId() });
                    }
                  }}
                >
                  {selectedSellProp !== null
                    ? `🔒 Lock #${selectedSellProp} ${PROPERTY_BY_ID[selectedSellProp]?.name ?? ''} Face-Down`
                    : '👆 Tap a Property Card Above to Select It'}
                </button>
              )}
            </div>
          )}

          {view.phase === 'phase2_reveal' && (
            <div className="dock-inner">
              {soloMode || view.isHost ? (
                <button
                  type="button"
                  className="btn btn--gold btn--block dock-btn"
                  data-testid="next-round-btn"
                  onClick={() => dispatchAction({ type: 'advance_phase', actionId: makeActionId() })}
                >
                  <span className="dock-btn__title">
                    {view.round >= view.totalRounds ? '🏆 View Final Ledger →' : '💵 Next Sale →'}
                  </span>
                  <span className="dock-btn__sub">Auto-advances in 2.5s, or tap now</span>
                </button>
              ) : (
                <div className="dock-waiting">💵 Checks awarded — next sale starting automatically…</div>
              )}
            </div>
          )}
        </footer>
      )}

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
};
