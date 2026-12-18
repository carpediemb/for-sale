import { HECKLE_STICKERS, HeckleId, PROPERTY_BY_ID } from './properties';
import {
  AwardEntry,
  BotPersonality,
  ClientGameView,
  GameSettings,
  PlayerState,
  PublicPlayerView,
  SaleRecord,
  ServerGameState,
} from './types';

export const AVATARS = ['🎩', '🏛️', '💼', '🥂', '🔑', '🦊', '🦉', '🦚'];

const BOT_PROFILES: Array<{ name: string; avatar: string; personality: BotPersonality }> = [
  { name: 'Sterling (Shark)', avatar: '🦈', personality: 'shark' },
  { name: 'Penny (Saver)', avatar: '🪙', personality: 'saver' },
  { name: 'Duchess (High Roller)', avatar: '👑', personality: 'highroller' },
  { name: 'Maverick (Bluffer)', avatar: '🎭', personality: 'bluffer' },
  { name: 'Baxter (Saver)', avatar: '🧐', personality: 'saver' },
];

export const FULL_CHECKS: number[] = [
  0, 0,
  2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7,
  8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15,
];

export const FULL_PROPERTIES: number[] = Array.from({ length: 30 }, (_, i) => i + 1);

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Stratified 3-tier deck sampling for Quick Blitz (4 rounds * N players).
 * Splits sorted 30-card deck into 3 tiers of 10 cards so low/mid/high balance holds.
 */
function sampleStratifiedDeck(sortedDeck: number[], targetCount: number): number[] {
  const tiers = [
    shuffle(sortedDeck.slice(0, 10)),
    shuffle(sortedDeck.slice(10, 20)),
    shuffle(sortedDeck.slice(20, 30)),
  ];
  const basePerTier = Math.floor(targetCount / 3);
  const remainder = targetCount % 3;
  const extraTiers = shuffle([0, 1, 2]).slice(0, remainder);

  const picked: number[] = [];
  for (let t = 0; t < 3; t++) {
    const count = basePerTier + (extraTiers.includes(t) ? 1 : 0);
    picked.push(...tiers[t].slice(0, count));
  }
  return shuffle(picked);
}

export function computePassResult(currentBid: number): { refund: number; costPaid: number } {
  const refund = Math.floor(currentBid / 2);
  const costPaid = currentBid - refund;
  return { refund, costPaid };
}

export function getStartingCash(playerCount: number, mode: GameSettings['mode']): number {
  if (mode === 'blitz') {
    return playerCount <= 4 ? 12 : 10;
  }
  return playerCount <= 4 ? 18 : 14;
}

export function createInitialRoomState(roomCode: string, hostId: string, hostName: string, hostPlays = true): ServerGameState {
  const players: PlayerState[] = [];
  if (hostPlays) {
    players.push(makePlayer(hostId, hostName || 'Host', AVATARS[0], false));
  }
  return {
    roomCode,
    hostId,
    phase: 'lobby',
    settings: {
      mode: 'classic',
      hideBalances: false,
      hotMarket: false,
      hostPlays,
    },
    matchId: 0,
    round: 0,
    totalRounds: 0,
    players,
    propertyDeck: [],
    checkDeck: [],
    tableProperties: [],
    tableChecks: [],
    activeSeatIndex: 0,
    openerSeatIndex: 0,
    highBid: 0,
    highBidderId: null,
    turnSeq: 0,
    turnDeadline: null,
    phaseNotice: 'Welcome to the auction floor! Invite friends or add AI tycoons to begin.',
    hotMarketNote: null,
    lastRoundSummary: null,
    lastReveal: [],
    allSales: [],
    heckles: [],
    awards: [],
    processedActionIds: [],
  };
}

export function makePlayer(
  id: string,
  name: string,
  avatar: string,
  isBot: boolean,
  personality?: BotPersonality,
): PlayerState {
  return {
    id,
    name: name.trim().slice(0, 18) || 'Bidder',
    avatar,
    isBot,
    personality,
    connected: true,
    autoPlaying: false,
    missedTurns: 0,
    cash: 18,
    currentBid: 0,
    hasPassed: false,
    properties: [],
    checks: [],
    selectedPropertyId: null,
    readyForRematch: false,
    lastHeckleAt: 0,
  };
}

export function addBotToState(state: ServerGameState): boolean {
  if (state.phase !== 'lobby' || state.players.length >= 6) return false;
  const usedNames = new Set(state.players.map((p) => p.name));
  const profile = BOT_PROFILES.find((b) => !usedNames.has(b.name)) ?? BOT_PROFILES[state.players.length % BOT_PROFILES.length];
  const id = `bot-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
  state.players.push(makePlayer(id, profile.name, profile.avatar, true, profile.personality));
  state.phaseNotice = `${profile.name} pulled up a bidding paddle.`;
  return true;
}

export function removeBotFromState(state: ServerGameState, botId?: string): boolean {
  if (state.phase !== 'lobby') return false;
  const idx = botId
    ? state.players.findIndex((p) => p.id === botId && p.isBot)
    : [...state.players].reverse().findIndex((p) => p.isBot);
  if (idx === -1) return false;
  const realIdx = botId ? idx : state.players.length - 1 - idx;
  const [removed] = state.players.splice(realIdx, 1);
  state.phaseNotice = `${removed.name} left the auction floor.`;
  return true;
}

export function startMatch(state: ServerGameState, timedMultiplayer: boolean, now = Date.now()): void {
  // Auto-pad to at least 4 seats when 1-2 players start, or 3 minimum for authentic For Sale
  const targetMin = state.players.filter((p) => !p.isBot).length <= 2 ? 4 : 3;
  while (state.players.length < targetMin) {
    addBotToState(state);
  }
  if (state.players.length > 6) {
    state.players = state.players.slice(0, 6);
  }

  const n = state.players.length;
  const startingCash = getStartingCash(n, state.settings.mode);
  state.matchId += 1;
  state.round = 1;
  state.allSales = [];
  state.lastReveal = [];
  state.lastRoundSummary = null;
  state.awards = [];
  state.heckles = [];
  state.processedActionIds = [];

  if (state.settings.mode === 'blitz') {
    const needed = 4 * n;
    state.propertyDeck = sampleStratifiedDeck(FULL_PROPERTIES, needed);
    state.checkDeck = sampleStratifiedDeck(FULL_CHECKS, needed);
    state.totalRounds = 4;
  } else {
    // Classic Gryphon rules: 3p remove 6, 4p remove 2, 5-6p remove 0
    const removeCount = n === 3 ? 6 : n === 4 ? 2 : 0;
    state.propertyDeck = shuffle(FULL_PROPERTIES).slice(removeCount);
    state.checkDeck = shuffle(FULL_CHECKS).slice(removeCount);
    state.totalRounds = Math.floor(state.propertyDeck.length / n);
  }

  for (const p of state.players) {
    p.cash = startingCash;
    p.currentBid = 0;
    p.hasPassed = false;
    p.properties = [];
    p.checks = [];
    p.selectedPropertyId = null;
    p.readyForRematch = false;
    p.missedTurns = 0;
    p.autoPlaying = false;
  }

  state.openerSeatIndex = Math.floor(Math.random() * n);
  state.hotMarketNote = state.settings.hotMarket
    ? 'Hot Market Active: Final Phase 1 winner gets $1K cashback; final Phase 2 top check pays +$2K!'
    : null;

  dealPhase1Round(state, timedMultiplayer, now);
}

function getBuyTurnDurationMs(state: ServerGameState): number {
  if (state.settings.mode === 'blitz') return 12_000;
  return state.round === 1 && state.turnSeq <= state.players.length ? 25_000 : 18_000;
}

function getSellTurnDurationMs(state: ServerGameState): number {
  if (state.settings.mode === 'blitz') return 15_000;
  return state.round === 1 ? 25_000 : 18_000;
}

function verb(name: string, thirdSingular: string, secondPlural: string): string {
  return name.trim().toLowerCase() === 'you' ? secondPlural : thirdSingular;
}

export function dealPhase1Round(state: ServerGameState, timedMultiplayer: boolean, now = Date.now()): void {
  const n = state.players.length;
  const drawn = state.propertyDeck.splice(0, n).sort((a, b) => a - b);
  state.tableProperties = drawn;
  state.phase = 'phase1_bid';
  state.highBid = 0;
  state.highBidderId = null;
  state.activeSeatIndex = state.openerSeatIndex % n;
  state.lastRoundSummary = null;
  state.turnSeq += 1;

  for (const p of state.players) {
    p.currentBid = 0;
    p.hasPassed = false;
  }

  const opener = state.players[state.activeSeatIndex];
  const topProp = PROPERTY_BY_ID[drawn[drawn.length - 1]];
  state.phaseNotice = `Lot ${state.round}/${state.totalRounds}: #${topProp.id} ${topProp.name} leads the block! ${opener.name} ${verb(opener.name, 'opens', 'open')} the floor.`;
  state.turnDeadline = timedMultiplayer ? now + getBuyTurnDurationMs(state) : null;
}

function findNextActiveSeat(state: ServerGameState, fromIndex: number): number {
  const n = state.players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (fromIndex + step) % n;
    if (!state.players[idx].hasPassed) return idx;
  }
  return fromIndex;
}

export function applyBid(
  state: ServerGameState,
  playerId: string,
  targetTotalBid: number,
  timedMultiplayer: boolean,
  actionId?: string,
  now = Date.now(),
): { ok: boolean; error?: string } {
  if (actionId && state.processedActionIds.includes(actionId)) return { ok: true };
  if (state.phase !== 'phase1_bid') return { ok: false, error: 'Not in bidding phase.' };

  const active = state.players[state.activeSeatIndex];
  if (!active || active.id !== playerId) return { ok: false, error: 'Not your turn to bid.' };
  if (active.hasPassed) return { ok: false, error: 'You already passed this round.' };

  const cleanTotal = Math.floor(targetTotalBid);
  if (cleanTotal <= state.highBid) {
    return { ok: false, error: `Bid must exceed $${state.highBid}K.` };
  }
  const maxPossible = active.cash + active.currentBid;
  if (cleanTotal > maxPossible) {
    return { ok: false, error: `Insufficient funds (max $${maxPossible}K).` };
  }

  const delta = cleanTotal - active.currentBid;
  active.cash -= delta;
  active.currentBid = cleanTotal;
  state.highBid = cleanTotal;
  state.highBidderId = active.id;
  if (!active.isBot) active.missedTurns = 0;

  if (actionId) recordActionId(state, actionId);

  const highProp = state.tableProperties[state.tableProperties.length - 1];
  if (cleanTotal >= 7) {
    state.phaseNotice = `🔥 ${active.name} ${verb(active.name, 'slams', 'slam')} down $${cleanTotal}K! Fighting hard for #${highProp}!`;
  } else {
    state.phaseNotice = `${active.name} ${verb(active.name, 'bids', 'bid')} $${cleanTotal}K! Who tops it?`;
  }

  state.activeSeatIndex = findNextActiveSeat(state, state.activeSeatIndex);
  state.turnSeq += 1;
  state.turnDeadline = timedMultiplayer ? now + getBuyTurnDurationMs(state) : null;
  return { ok: true };
}

export function applyPass(
  state: ServerGameState,
  playerId: string,
  timedMultiplayer: boolean,
  autoLabel?: string,
  actionId?: string,
  now = Date.now(),
): { ok: boolean; error?: string } {
  if (actionId && state.processedActionIds.includes(actionId)) return { ok: true };
  if (state.phase !== 'phase1_bid') return { ok: false, error: 'Not in bidding phase.' };

  const active = state.players[state.activeSeatIndex];
  if (!active || active.id !== playerId) return { ok: false, error: 'Not your turn.' };
  if (active.hasPassed) return { ok: false, error: 'Already passed.' };

  const lowestPropId = state.tableProperties.shift();
  if (lowestPropId === undefined) return { ok: false, error: 'No properties left.' };

  const { refund, costPaid } = computePassResult(active.currentBid);
  active.cash += refund;
  active.currentBid = 0;
  active.hasPassed = true;
  active.properties.push({
    propertyId: lowestPropId,
    costPaid,
    wasFree: costPaid === 0,
  });
  active.properties.sort((a, b) => a.propertyId - b.propertyId);

  if (!autoLabel && !active.isBot) active.missedTurns = 0;
  if (actionId) recordActionId(state, actionId);

  const propDef = PROPERTY_BY_ID[lowestPropId];
  const prefix = autoLabel ? `[${autoLabel}] ` : '';

  const remaining = state.players.filter((p) => !p.hasPassed);
  if (remaining.length === 1) {
    const winner = remaining[0];
    const topPropId = state.tableProperties.shift()!;
    const winnerPaid = winner.currentBid;
    winner.currentBid = 0;
    winner.hasPassed = true;

    let rebate = 0;
    if (state.settings.hotMarket && state.round === state.totalRounds && winnerPaid > 0) {
      rebate = 1;
      winner.cash += rebate;
    }

    winner.properties.push({
      propertyId: topPropId,
      costPaid: Math.max(0, winnerPaid - rebate),
      wasFree: winnerPaid === 0,
    });
    winner.properties.sort((a, b) => a.propertyId - b.propertyId);

    const winnerIdx = state.players.findIndex((p) => p.id === winner.id);
    state.openerSeatIndex = winnerIdx;
    state.lastRoundSummary = {
      winnerId: winner.id,
      winnerName: winner.name,
      propertyId: topPropId,
      paid: winnerPaid,
      rebate: rebate || undefined,
    };

    const topProp = PROPERTY_BY_ID[topPropId];
    if (winnerPaid === 0) {
      state.phaseNotice = `🔨 SOLD FOR FREE! ${winner.name} ${verb(winner.name, 'steals', 'steal')} #${topPropId} ${topProp.name} without spending a dime!`;
    } else if (rebate > 0) {
      state.phaseNotice = `🔨 SOLD! ${winner.name} ${verb(winner.name, 'wins', 'win')} #${topPropId} ${topProp.name} for $${winnerPaid}K (Hot Market $1K cashback!).`;
    } else {
      state.phaseNotice = `🔨 SOLD! ${winner.name} ${verb(winner.name, 'claims', 'claim')} #${topPropId} ${topProp.name} for $${winnerPaid}K!`;
    }

    state.phase = 'phase1_round_end';
    state.turnSeq += 1;
    state.turnDeadline = timedMultiplayer ? now + 2_200 : null;
    return { ok: true };
  }

  if (costPaid === 0) {
    state.phaseNotice = `${prefix}${active.name} ${verb(active.name, 'passes and pockets', 'pass and pocket')} #${lowestPropId} ${propDef.name} for FREE!`;
  } else {
    state.phaseNotice = `${prefix}${active.name} ${verb(active.name, 'passes', 'pass')} — ${verb(active.name, 'takes', 'take')} #${lowestPropId} ${propDef.name} for $${costPaid}K ($${refund}K back).`;
  }

  state.activeSeatIndex = findNextActiveSeat(state, state.activeSeatIndex);
  state.turnSeq += 1;
  state.turnDeadline = timedMultiplayer ? now + getBuyTurnDurationMs(state) : null;
  return { ok: true };
}

export function advanceAfterPhase1Round(state: ServerGameState, timedMultiplayer: boolean, now = Date.now()): void {
  if (state.phase !== 'phase1_round_end') return;
  if (state.propertyDeck.length >= state.players.length) {
    state.round += 1;
    dealPhase1Round(state, timedMultiplayer, now);
  } else {
    // Transition to Phase 2: Selling!
    state.round = 1;
    dealPhase2Round(state, timedMultiplayer, now);
  }
}

export function dealPhase2Round(state: ServerGameState, timedMultiplayer: boolean, now = Date.now()): void {
  const n = state.players.length;
  const checks = state.checkDeck.splice(0, n).sort((a, b) => a - b);

  // Hot Market Phase 2 Perk: Final round top check gets +$2K!
  const isHotFinal = state.settings.hotMarket && state.checkDeck.length < n;
  if (isHotFinal && checks.length > 0) {
    checks[checks.length - 1] += 2;
  }

  state.tableChecks = checks;
  state.phase = 'phase2_select';
  state.lastReveal = [];
  state.turnSeq += 1;

  for (const p of state.players) {
    p.selectedPropertyId = null;
  }

  const low = checks[0] ?? 0;
  const high = checks[checks.length - 1] ?? 0;
  if (isHotFinal) {
    state.phaseNotice = `🔥 HOUSING BOOM FINALE! Top check boosted to $${high}K! Lock your final property secretly.`;
  } else if (state.round === 1) {
    state.phaseNotice = `Phase 2 · Selling! Highest property wins $${high}K, lowest takes $${low}K. Pick one property to sell.`;
  } else {
    state.phaseNotice = `Sale ${state.round}/${state.totalRounds}: Checks from $${low}K to $${high}K — lock your secret card!`;
  }

  state.turnDeadline = timedMultiplayer ? now + getSellTurnDurationMs(state) : null;
}

export function applyLockSell(
  state: ServerGameState,
  playerId: string,
  propertyId: number,
  timedMultiplayer: boolean,
  actionId?: string,
  now = Date.now(),
): { ok: boolean; error?: string } {
  if (actionId && state.processedActionIds.includes(actionId)) return { ok: true };
  if (state.phase !== 'phase2_select') return { ok: false, error: 'Not in selling selection phase.' };

  const player = state.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'Player not found.' };
  if (player.selectedPropertyId !== null) return { ok: true }; // idempotent lock

  const owns = player.properties.some((pr) => pr.propertyId === propertyId);
  if (!owns) return { ok: false, error: 'You do not own that property.' };

  player.selectedPropertyId = propertyId;
  if (!player.isBot) player.missedTurns = 0;
  if (actionId) recordActionId(state, actionId);

  const allLocked = state.players.every((p) => p.selectedPropertyId !== null);
  if (allLocked) {
    resolvePhase2Reveal(state, timedMultiplayer, now);
  }
  return { ok: true };
}

export function resolvePhase2Reveal(state: ServerGameState, timedMultiplayer: boolean, now = Date.now()): void {
  // Ensure every player has a valid card selected (fallback to lowest property)
  for (const p of state.players) {
    if (p.selectedPropertyId === null && p.properties.length > 0) {
      p.selectedPropertyId = p.properties[0].propertyId;
    }
  }

  // Pair sorted properties ascending with sorted tableChecks ascending
  const entries = state.players
    .map((p) => {
      const propId = p.selectedPropertyId!;
      const idx = p.properties.findIndex((pr) => pr.propertyId === propId);
      const purchase = idx >= 0 ? p.properties.splice(idx, 1)[0] : { propertyId: propId, costPaid: 0, wasFree: true };
      return { player: p, purchase };
    })
    .sort((a, b) => a.purchase.propertyId - b.purchase.propertyId);

  const checksAsc = [...state.tableChecks].sort((a, b) => a - b);
  const reveal: SaleRecord[] = [];

  for (let i = 0; i < entries.length; i++) {
    const { player, purchase } = entries[i];
    const checkVal = checksAsc[i] ?? 0;
    player.checks.push(checkVal);
    const rec: SaleRecord = {
      round: state.round,
      playerId: player.id,
      playerName: player.name,
      propertyId: purchase.propertyId,
      checkValue: checkVal,
      purchaseCost: purchase.costPaid,
    };
    reveal.push(rec);
    state.allSales.push(rec);
  }

  // Sort reveal descending (top check at top for dramatic reading)
  reveal.sort((a, b) => b.propertyId - a.propertyId);
  state.lastReveal = reveal;
  state.phase = 'phase2_reveal';
  state.turnSeq += 1;

  const top = reveal[0];
  const zeroHit = reveal.find((r) => r.checkValue === 0);
  const topPoss = top.playerName.toLowerCase() === 'you' ? 'Your' : `${top.playerName}'s`;
  if (zeroHit) {
    const zeroPoss = zeroHit.playerName.toLowerCase() === 'you' ? 'your' : `${zeroHit.playerName}'s`;
    state.phaseNotice = `💥 ${top.playerName} ${verb(top.playerName, 'banks', 'bank')} $${top.checkValue}K with #${top.propertyId} — while ${zeroPoss} #${zeroHit.propertyId} bounces for $0!`;
  } else {
    state.phaseNotice = `💵 ${topPoss} #${top.propertyId} sweeps the $${top.checkValue}K top check!`;
  }

  state.turnDeadline = timedMultiplayer ? now + 2_800 : null;
}

export function advanceAfterPhase2Reveal(state: ServerGameState, timedMultiplayer: boolean, now = Date.now()): void {
  if (state.phase !== 'phase2_reveal') return;
  const hasMore = state.players.every((p) => p.properties.length > 0) && state.checkDeck.length >= state.players.length;
  if (hasMore) {
    state.round += 1;
    dealPhase2Round(state, timedMultiplayer, now);
  } else {
    finishGame(state);
  }
}

export function finishGame(state: ServerGameState): void {
  state.phase = 'game_over';
  state.turnDeadline = null;
  state.turnSeq += 1;
  state.awards = computeAwards(state);

  const ranked = getRankedPlayers(state.players);
  const topNet = ranked[0]?.netWorth ?? 0;
  const topCash = ranked[0]?.player.cash ?? 0;
  const winners = ranked.filter((r) => r.netWorth === topNet && r.player.cash === topCash);

  if (winners.length > 1) {
    state.phaseNotice = `🏆 Co-Champions! ${winners.map((w) => w.player.name).join(' & ')} tie at $${topNet}K!`;
  } else if (winners.length === 1) {
    const wn = winners[0].player.name;
    state.phaseNotice = `🏆 ${wn} ${verb(wn, 'wins', 'win')} the real estate crown with $${topNet}K net worth!`;
  }
}

export function getRankedPlayers(players: PlayerState[]): Array<{ player: PlayerState; checksTotal: number; netWorth: number }> {
  return players
    .map((p) => {
      const checksTotal = p.checks.reduce((s, v) => s + v, 0);
      return { player: p, checksTotal, netWorth: checksTotal + p.cash };
    })
    .sort((a, b) => {
      if (b.netWorth !== a.netWorth) return b.netWorth - a.netWorth;
      return b.player.cash - a.player.cash;
    });
}

function computeAwards(state: ServerGameState): AwardEntry[] {
  const awards: AwardEntry[] = [];

  // 1. Best Flip (highest checkValue - purchaseCost on a single sale)
  let bestMargin = 0;
  let bestFlips: SaleRecord[] = [];
  for (const s of state.allSales) {
    const margin = s.checkValue - s.purchaseCost;
    if (margin > bestMargin) {
      bestMargin = margin;
      bestFlips = [s];
    } else if (margin === bestMargin && margin > 0) {
      bestFlips.push(s);
    }
  }
  if (bestMargin > 0 && bestFlips.length > 0) {
    const names = Array.from(new Set(bestFlips.map((f) => f.playerName)));
    const sample = bestFlips[0];
    awards.push({
      id: 'best-flip',
      title: 'Best Flip',
      emoji: '📈',
      winnerNames: names,
      detail: `+$${bestMargin}K profit (#${sample.propertyId} bought for $${sample.purchaseCost}K → sold for $${sample.checkValue}K)`,
    });
  }

  // 2. Cardboard King (highest check earned with a property ranked #1-#10)
  let bestLowCheck = 0;
  let lowWinners: SaleRecord[] = [];
  for (const s of state.allSales) {
    if (s.propertyId <= 10 && s.checkValue > bestLowCheck) {
      bestLowCheck = s.checkValue;
      lowWinners = [s];
    } else if (s.propertyId <= 10 && s.checkValue === bestLowCheck && bestLowCheck > 0) {
      lowWinners.push(s);
    }
  }
  if (bestLowCheck >= 6 && lowWinners.length > 0) {
    const names = Array.from(new Set(lowWinners.map((f) => f.playerName)));
    const sample = lowWinners[0];
    awards.push({
      id: 'cardboard-king',
      title: 'Cardboard King',
      emoji: '📦',
      winnerNames: names,
      detail: `Sold #${sample.propertyId} ${PROPERTY_BY_ID[sample.propertyId]?.name ?? ''} for $${bestLowCheck}K!`,
    });
  }

  // 3. Bargain Hunter (most free properties acquired)
  const freeCounts = new Map<string, { name: string; count: number }>();
  for (const s of state.allSales) {
    if (s.purchaseCost === 0) {
      const cur = freeCounts.get(s.playerId) ?? { name: s.playerName, count: 0 };
      cur.count += 1;
      freeCounts.set(s.playerId, cur);
    }
  }
  let maxFree = 0;
  let freeWinners: string[] = [];
  for (const entry of freeCounts.values()) {
    if (entry.count > maxFree) {
      maxFree = entry.count;
      freeWinners = [entry.name];
    } else if (entry.count === maxFree && maxFree > 0) {
      freeWinners.push(entry.name);
    }
  }
  if (maxFree >= 2) {
    awards.push({
      id: 'bargain-hunter',
      title: 'Bargain Hunter',
      emoji: '🏷️',
      winnerNames: freeWinners,
      detail: `Snagged ${maxFree} properties for $0 cash!`,
    });
  }

  return awards;
}

export function applyHeckle(state: ServerGameState, playerId: string, stickerId: HeckleId, now = Date.now()): boolean {
  // Disabled during secret Phase 2 selection so it never leaks locked cards
  if (state.phase === 'phase2_select') return false;
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return false;
  if (now - player.lastHeckleAt < 3_500) return false;

  const sticker = HECKLE_STICKERS.find((s) => s.id === stickerId);
  if (!sticker) return false;

  player.lastHeckleAt = now;
  state.heckles = [
    ...state.heckles.filter((h) => now - h.createdAt < 3_000),
    {
      id: `${player.id}-${now}`,
      playerId: player.id,
      playerName: player.name,
      stickerId: sticker.id,
      emoji: sticker.emoji,
      label: sticker.label,
      createdAt: now,
    },
  ].slice(-6);
  return true;
}

/**
 * Fair, non-omniscient AI decision logic.
 * Bots only see public table cards, public bids, their own cash, and their own hand.
 */
export function decideBotPhase1Action(state: ServerGameState, bot: PlayerState): { type: 'bid'; amount: number } | { type: 'pass' } {
  const minRaise = state.highBid + 1;
  const maxCash = bot.cash + bot.currentBid;
  if (minRaise > maxCash || state.tableProperties.length <= 1) {
    return { type: 'pass' };
  }

  const lowest = state.tableProperties[0];
  const highest = state.tableProperties[state.tableProperties.length - 1];
  const secondLowest = state.tableProperties[1] ?? highest;
  const spread = highest - lowest;
  const gapToAvoid = secondLowest - lowest;
  const roundsLeft = Math.max(1, state.totalRounds - state.round + 1);
  const budgetPerRound = maxCash / roundsLeft;

  const p = bot.personality ?? 'saver';
  let willingness = (spread / 6.2) + (gapToAvoid / 9.5) + (highest >= 24 ? 1.4 : 0);

  if (p === 'shark') willingness *= 1.25;
  else if (p === 'saver') willingness *= 0.78;
  else if (p === 'highroller') willingness += highest >= 21 ? 2.1 : -0.6;
  else if (p === 'bluffer') willingness += Math.random() < 0.35 ? 1.8 : -0.4;

  // Keep some cash reserve unless late in Phase 1
  const reserveFloor = roundsLeft > 2 ? 2 : 0;
  const maxWilling = Math.min(
    maxCash - reserveFloor,
    Math.round(Math.max(budgetPerRound * 1.35, willingness)),
  );

  // If already invested heavily in current round, consider pass refund vs pushing 1 more
  const { costPaid } = computePassResult(bot.currentBid);
  if (minRaise <= maxWilling && (spread >= 4 || highest >= 20)) {
    const jump = p === 'shark' && state.highBid === 0 && highest >= 22 && minRaise + 1 <= maxWilling ? 2 : 1;
    const bidAmt = Math.min(maxCash, state.highBid + jump);
    return { type: 'bid', amount: bidAmt };
  }

  // Avoid passing a terrible #1-#4 card if a cheap $1-$2 raise escapes it
  if (lowest <= 4 && gapToAvoid >= 6 && minRaise <= Math.min(maxCash, 3) && costPaid < 2) {
    return { type: 'bid', amount: minRaise };
  }

  return { type: 'pass' };
}

export function decideBotPhase2Card(state: ServerGameState, bot: PlayerState): number {
  const hand = [...bot.properties].sort((a, b) => a.propertyId - b.propertyId);
  if (hand.length <= 1) return hand[0]?.propertyId ?? 1;

  const checks = [...state.tableChecks].sort((a, b) => a - b);
  const lowCheck = checks[0] ?? 0;
  const highCheck = checks[checks.length - 1] ?? 0;
  const spread = highCheck - lowCheck;
  const hasZero = lowCheck === 0;
  const p = bot.personality ?? 'saver';

  // Flat board (small spread, no $0): dump lowest card to save strength!
  if (spread <= 4 && !hasZero) {
    return hand[0].propertyId;
  }

  // Huge top check ($13K-$15K) with steep spread: contest with top or upper-mid card
  if (highCheck >= 13 && spread >= 8) {
    if (p === 'highroller' || p === 'shark') {
      return hand[hand.length - 1].propertyId;
    }
    if (p === 'bluffer' && hand.length >= 3 && Math.random() < 0.45) {
      return hand[Math.floor(hand.length / 2)].propertyId;
    }
    return hand[Math.max(0, hand.length - 2)].propertyId;
  }

  // Danger of $0 check: play a middle card to dodge $0 without wasting #28-#30
  if (hasZero) {
    const midIdx = Math.min(hand.length - 1, Math.max(1, Math.floor(hand.length * 0.45)));
    return hand[midIdx].propertyId;
  }

  // Medium board: proportional selection
  const targetRatio = Math.min(0.85, Math.max(0.15, (highCheck - 5) / 11));
  const idx = Math.min(hand.length - 1, Math.floor(targetRatio * hand.length));
  return hand[idx].propertyId;
}

export function buildClientView(state: ServerGameState, viewerId: string | null, now = Date.now()): ClientGameView {
  const isEnd = state.phase === 'game_over';
  const revealMap = new Map<string, number>();
  if (state.phase === 'phase2_reveal') {
    for (const r of state.lastReveal) {
      revealMap.set(r.playerId, r.propertyId);
    }
  }

  const players: PublicPlayerView[] = state.players.map((p) => {
    const isSelf = viewerId !== null && p.id === viewerId;
    const showCash = isEnd || isSelf || !state.settings.hideBalances;
    const checksTotal = p.checks.reduce((s, v) => s + v, 0);
    const cashBucket: 'low' | 'mid' | 'high' = p.cash <= 4 ? 'low' : p.cash <= 10 ? 'mid' : 'high';
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      isBot: p.isBot,
      personality: p.personality,
      connected: p.connected,
      autoPlaying: p.autoPlaying,
      cash: showCash ? p.cash : null,
      cashBucket,
      currentBid: p.currentBid,
      hasPassed: p.hasPassed,
      propertyCount: p.properties.length,
      properties: isSelf || isEnd ? [...p.properties] : null,
      checksTotal: isSelf || isEnd ? checksTotal : null,
      checksCount: p.checks.length,
      hasLockedSell: p.selectedPropertyId !== null,
      selectedPropertyId: isSelf
        ? p.selectedPropertyId
        : state.phase === 'phase2_reveal'
          ? (revealMap.get(p.id) ?? null)
          : null,
      readyForRematch: p.readyForRematch,
      netWorth: isEnd ? checksTotal + p.cash : null,
    };
  });

  return {
    roomCode: state.roomCode,
    hostId: state.hostId,
    viewerId,
    isHost: viewerId === state.hostId || (viewerId === null && !state.settings.hostPlays),
    phase: state.phase,
    settings: { ...state.settings },
    matchId: state.matchId,
    round: state.round,
    totalRounds: state.totalRounds,
    players,
    tableProperties: [...state.tableProperties],
    tableChecks: [...state.tableChecks],
    activeSeatIndex: state.activeSeatIndex,
    highBid: state.highBid,
    highBidderId: state.highBidderId,
    turnSeq: state.turnSeq,
    turnDeadline: state.turnDeadline,
    serverNow: now,
    phaseNotice: state.phaseNotice,
    hotMarketNote: state.hotMarketNote,
    lastRoundSummary: state.lastRoundSummary,
    lastReveal: [...state.lastReveal],
    heckles: state.heckles.filter((h) => now - h.createdAt < 3_000),
    awards: [...state.awards],
  };
}

function recordActionId(state: ServerGameState, actionId: string): void {
  state.processedActionIds.push(actionId);
  if (state.processedActionIds.length > 60) {
    state.processedActionIds = state.processedActionIds.slice(-40);
  }
}
