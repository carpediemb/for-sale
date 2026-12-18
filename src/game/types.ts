import { HeckleId } from './properties';

export type GameMode = 'classic' | 'blitz';

export type GamePhase =
  | 'lobby'
  | 'phase1_bid'
  | 'phase1_round_end'
  | 'phase2_select'
  | 'phase2_reveal'
  | 'game_over';

export type BotPersonality = 'shark' | 'saver' | 'highroller' | 'bluffer';

export interface GameSettings {
  mode: GameMode;
  hideBalances: boolean;
  hotMarket: boolean;
  hostPlays: boolean;
}

export interface PropertyPurchase {
  propertyId: number;
  costPaid: number; // integer $1K units actually spent
  wasFree: boolean;
}

export interface SaleRecord {
  round: number;
  playerId: string;
  playerName: string;
  propertyId: number;
  checkValue: number; // integer $1K units (includes bonus if applicable)
  purchaseCost: number;
}

export interface HeckleEvent {
  id: string;
  playerId: string;
  playerName: string;
  stickerId: HeckleId;
  emoji: string;
  label: string;
  createdAt: number;
}

export interface PlayerState {
  id: string;
  name: string;
  avatar: string;
  isBot: boolean;
  personality?: BotPersonality;
  connected: boolean;
  autoPlaying: boolean;
  missedTurns: number;
  cash: number; // available unspent cash in integer $1K units
  currentBid: number; // escrowed bid in current Phase 1 round
  hasPassed: boolean;
  properties: PropertyPurchase[]; // owned property cards (sold ones removed in Phase 2)
  checks: number[]; // won check amounts in integer $1K units
  selectedPropertyId: number | null; // Phase 2 locked selection
  readyForRematch: boolean;
  lastHeckleAt: number;
}

export interface AwardEntry {
  id: string;
  title: string;
  emoji: string;
  winnerNames: string[];
  detail: string;
}

export interface ServerGameState {
  roomCode: string;
  hostId: string;
  phase: GamePhase;
  settings: GameSettings;
  matchId: number;
  round: number;
  totalRounds: number;
  players: PlayerState[];
  propertyDeck: number[];
  checkDeck: number[];
  tableProperties: number[]; // sorted ascending; lowest is index 0
  tableChecks: number[]; // sorted ascending; lowest is index 0
  activeSeatIndex: number; // index in players for Phase 1
  openerSeatIndex: number; // seat that opened current Phase 1 round
  highBid: number;
  highBidderId: string | null;
  turnSeq: number;
  turnDeadline: number | null; // epoch ms (null in solo/untimed)
  phaseNotice: string; // concise auctioneer / system line
  hotMarketNote: string | null;
  lastRoundSummary: {
    winnerId: string;
    winnerName: string;
    propertyId: number;
    paid: number;
    rebate?: number;
  } | null;
  lastReveal: SaleRecord[];
  allSales: SaleRecord[];
  heckles: HeckleEvent[];
  awards: AwardEntry[];
  processedActionIds: string[];
}

// Client-filtered view sent over WebSocket (secrets stripped on server)
export interface PublicPlayerView {
  id: string;
  name: string;
  avatar: string;
  isBot: boolean;
  personality?: BotPersonality;
  connected: boolean;
  autoPlaying: boolean;
  cash: number | null; // null if hideBalances && not self && not game_over
  cashBucket: 'low' | 'mid' | 'high'; // rough stack height when hidden
  currentBid: number;
  hasPassed: boolean;
  propertyCount: number;
  properties: PropertyPurchase[] | null; // only visible for self or game_over
  checksTotal: number | null; // only visible for self or game_over
  checksCount: number;
  hasLockedSell: boolean;
  selectedPropertyId: number | null; // only visible for self or during reveal
  readyForRematch: boolean;
  netWorth: number | null; // revealed at game_over
}

export interface ClientGameView {
  roomCode: string;
  hostId: string;
  viewerId: string | null; // null for TV Display Only
  isHost: boolean;
  phase: GamePhase;
  settings: GameSettings;
  matchId: number;
  round: number;
  totalRounds: number;
  players: PublicPlayerView[];
  tableProperties: number[];
  tableChecks: number[];
  activeSeatIndex: number;
  highBid: number;
  highBidderId: string | null;
  turnSeq: number;
  turnDeadline: number | null;
  serverNow: number;
  phaseNotice: string;
  hotMarketNote: string | null;
  lastRoundSummary: ServerGameState['lastRoundSummary'];
  lastReveal: SaleRecord[];
  heckles: HeckleEvent[];
  awards: AwardEntry[];
}

export type ClientAction =
  | { type: 'update_settings'; settings: Partial<GameSettings> }
  | { type: 'add_bot' }
  | { type: 'remove_bot'; botId?: string }
  | { type: 'start_game'; actionId?: string }
  | { type: 'bid'; amount: number; actionId?: string }
  | { type: 'pass'; actionId?: string }
  | { type: 'lock_sell'; propertyId: number; actionId?: string }
  | { type: 'advance_phase'; actionId?: string }
  | { type: 'heckle'; stickerId: HeckleId }
  | { type: 'rematch'; actionId?: string }
  | { type: 'reclaim_control' };
