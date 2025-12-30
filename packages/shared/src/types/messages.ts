/**
 * WebSocket message types for Risk Legacy
 * 
 * All communication between client and server uses these typed messages.
 * Messages are JSON-serialized with a type discriminator.
 */

import type {
  PlayerId,
  LobbyId,
  GameId,
  CampaignId,
  User,
  Faction,
} from './entities.js';

import type {
  PlayerView,
  SpectatorView,
  GameAction,
  CombatRound,
} from './game-state.js';

import type { LobbyState, LobbySettings, ChatMessage } from './api.js';

// =============================================================================
// Base Message Types
// =============================================================================

/**
 * Base structure for all WebSocket messages
 */
export interface WSMessage<T extends string = string, P = unknown> {
  readonly type: T;
  readonly payload: P;
  readonly messageId: string;
  readonly timestamp: number;
}

// =============================================================================
// Client → Server Messages
// =============================================================================

/**
 * Authentication request
 */
export interface AuthMessage extends WSMessage<'AUTH', { token: string }> {}

/**
 * Ping for connection keep-alive
 */
export interface PingMessage extends WSMessage<'PING', {}> {}

// --- Lobby Messages ---

export interface CreateLobbyMessage extends WSMessage<'CREATE_LOBBY', {
  campaignId: CampaignId;
  settings: LobbySettings;
}> {}

export interface JoinLobbyMessage extends WSMessage<'JOIN_LOBBY', {
  lobbyId: LobbyId;
}> {}

export interface LeaveLobbyMessage extends WSMessage<'LEAVE_LOBBY', {}> {}

export interface JoinAsSpectatorMessage extends WSMessage<'JOIN_AS_SPECTATOR', {
  lobbyId: LobbyId;
}> {}

export interface SetReadyMessage extends WSMessage<'SET_READY', {
  ready: boolean;
}> {}

export interface StartGameMessage extends WSMessage<'START_GAME', {}> {}

export interface SendChatMessage extends WSMessage<'SEND_CHAT', {
  message: string;
}> {}

export interface KickPlayerMessage extends WSMessage<'KICK_PLAYER', {
  playerId: PlayerId;
}> {}

export interface UpdateLobbySettingsMessage extends WSMessage<'UPDATE_LOBBY_SETTINGS', {
  settings: Partial<LobbySettings>;
}> {}

// --- Game Messages ---

export interface GameActionMessage extends WSMessage<'GAME_ACTION', {
  action: GameAction;
}> {}

export interface RequestStateMessage extends WSMessage<'REQUEST_STATE', {}> {}

export interface SelectDiceMessage extends WSMessage<'SELECT_DICE', {
  count: 1 | 2 | 3;
}> {}

export interface ContinueAttackMessage extends WSMessage<'CONTINUE_ATTACK', {
  continue: boolean;
}> {}

export interface MoveTroopsAfterCaptureMessage extends WSMessage<'MOVE_TROOPS_AFTER_CAPTURE', {
  troops: number;
}> {}

// --- Lobby Discovery ---

export interface ListLobbiesMessage extends WSMessage<'LIST_LOBBIES', {
  campaignId?: CampaignId;
}> {}

export interface ListCampaignsMessage extends WSMessage<'LIST_CAMPAIGNS', {}> {}

/**
 * Union of all client messages
 */
export type ClientMessage =
  | AuthMessage
  | PingMessage
  | CreateLobbyMessage
  | JoinLobbyMessage
  | LeaveLobbyMessage
  | JoinAsSpectatorMessage
  | SetReadyMessage
  | StartGameMessage
  | SendChatMessage
  | KickPlayerMessage
  | UpdateLobbySettingsMessage
  | GameActionMessage
  | RequestStateMessage
  | SelectDiceMessage
  | ContinueAttackMessage
  | MoveTroopsAfterCaptureMessage
  | ListLobbiesMessage
  | ListCampaignsMessage;

// =============================================================================
// Server → Client Messages
// =============================================================================

/**
 * Authentication success
 */
export interface AuthSuccessMessage extends WSMessage<'AUTH_SUCCESS', {
  userId: string;
  user: User;
}> {}

/**
 * Authentication failure
 */
export interface AuthErrorMessage extends WSMessage<'AUTH_ERROR', {
  code: string;
  message: string;
}> {}

/**
 * Pong response to ping
 */
export interface PongMessage extends WSMessage<'PONG', {}> {}

// --- Error Messages ---

export interface ErrorMessage extends WSMessage<'ERROR', {
  code: string;
  message: string;
  details?: unknown;
}> {}

// --- Lobby Messages ---

export interface LobbyCreatedMessage extends WSMessage<'LOBBY_CREATED', {
  lobby: LobbyState;
}> {}

export interface LobbyUpdatedMessage extends WSMessage<'LOBBY_UPDATED', {
  lobby: LobbyState;
}> {}

export interface LobbyListMessage extends WSMessage<'LOBBY_LIST', {
  lobbies: readonly LobbySummary[];
}> {}

export interface LobbySummary {
  readonly id: LobbyId;
  readonly hostUsername: string;
  readonly campaignName: string;
  readonly playerCount: number;
  readonly maxPlayers: number;
  readonly spectatorCount: number;
  readonly status: 'waiting' | 'starting' | 'in_game';
}

export interface PlayerJoinedLobbyMessage extends WSMessage<'PLAYER_JOINED_LOBBY', {
  playerId: PlayerId;
  username: string;
  isSpectator: boolean;
}> {}

export interface PlayerLeftLobbyMessage extends WSMessage<'PLAYER_LEFT_LOBBY', {
  playerId: PlayerId;
  username: string;
  reason: 'left' | 'kicked' | 'disconnected';
}> {}

export interface PlayerReadyChangedMessage extends WSMessage<'PLAYER_READY_CHANGED', {
  playerId: PlayerId;
  ready: boolean;
}> {}

export interface ChatReceivedMessage extends WSMessage<'CHAT_RECEIVED', {
  message: ChatMessage;
}> {}

export interface GameStartingMessage extends WSMessage<'GAME_STARTING', {
  gameId: GameId;
  countdown: number;
}> {}

// --- Game State Messages ---

export interface GameStateMessage extends WSMessage<'GAME_STATE', {
  view: PlayerView | SpectatorView;
  isSpectator: boolean;
}> {}

export interface ActionResultMessage extends WSMessage<'ACTION_RESULT', {
  success: boolean;
  error?: string;
  action: GameAction;
}> {}

export interface TurnChangedMessage extends WSMessage<'TURN_CHANGED', {
  playerId: PlayerId;
  username: string;
  turnNumber: number;
  turnPhase: string;
}> {}

export interface CombatStartedMessage extends WSMessage<'COMBAT_STARTED', {
  attackerId: PlayerId;
  defenderId: PlayerId;
  attackingFrom: string;
  defending: string;
  attackerTroops: number;
  defenderTroops: number;
}> {}

export interface DiceRolledMessage extends WSMessage<'DICE_ROLLED', {
  round: CombatRound;
}> {}

export interface CombatEndedMessage extends WSMessage<'COMBAT_ENDED', {
  result: {
    winner: 'attacker' | 'defender';
    territoryCaptured: boolean;
    attackerLosses: number;
    defenderLosses: number;
  };
}> {}

export interface TerritoryCapturedMessage extends WSMessage<'TERRITORY_CAPTURED', {
  territoryId: string;
  territoryName: string;
  fromPlayerId: PlayerId;
  toPlayerId: PlayerId;
}> {}

export interface PlayerEliminatedMessage extends WSMessage<'PLAYER_ELIMINATED', {
  playerId: PlayerId;
  username: string;
  eliminatedBy: PlayerId;
  canRejoin: boolean;
}> {}

export interface VictoryMessage extends WSMessage<'VICTORY', {
  winnerId: PlayerId;
  winnerUsername: string;
  stars: number;
  gameNumber: number;
}> {}

// --- Legacy/Unlock Messages ---

export interface PackUnlockedMessage extends WSMessage<'PACK_UNLOCKED', {
  packId: string;
  packName: string;
  condition: string;
}> {}

export interface LegacyPhaseMessage extends WSMessage<'LEGACY_PHASE', {
  winnerId: PlayerId;
  winnerOptions: readonly LegacyOption[];
  otherPlayerOptions: readonly LegacyOption[];
}> {}

export interface LegacyOption {
  readonly type: string;
  readonly description: string;
  readonly available: boolean;
}

export interface BoardModifiedMessage extends WSMessage<'BOARD_MODIFIED', {
  modification: {
    type: string;
    description: string;
    byPlayerId: PlayerId;
  };
}> {}

// --- Campaign Messages ---

export interface CampaignListMessage extends WSMessage<'CAMPAIGN_LIST', {
  campaigns: readonly CampaignSummary[];
}> {}

export interface CampaignSummary {
  readonly id: CampaignId;
  readonly name: string;
  readonly boardVersion: 'original' | 'advanced';
  readonly gamesPlayed: number;
  readonly unlockedPacks: readonly string[];
  readonly createdAt: string;
}

export interface FactionListMessage extends WSMessage<'FACTION_LIST', {
  factions: readonly Faction[];
  availableFactions: readonly string[];
}> {}

/**
 * Union of all server messages
 */
export type ServerMessage =
  | AuthSuccessMessage
  | AuthErrorMessage
  | PongMessage
  | ErrorMessage
  | LobbyCreatedMessage
  | LobbyUpdatedMessage
  | LobbyListMessage
  | PlayerJoinedLobbyMessage
  | PlayerLeftLobbyMessage
  | PlayerReadyChangedMessage
  | ChatReceivedMessage
  | GameStartingMessage
  | GameStateMessage
  | ActionResultMessage
  | TurnChangedMessage
  | CombatStartedMessage
  | DiceRolledMessage
  | CombatEndedMessage
  | TerritoryCapturedMessage
  | PlayerEliminatedMessage
  | VictoryMessage
  | PackUnlockedMessage
  | LegacyPhaseMessage
  | BoardModifiedMessage
  | CampaignListMessage
  | FactionListMessage;

// =============================================================================
// Message Helpers
// =============================================================================

/**
 * Create a message ID
 */
export function createMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Create a typed client message
 */
export function createClientMessage<T extends ClientMessage['type']>(
  type: T,
  payload: Extract<ClientMessage, { type: T }>['payload']
): Extract<ClientMessage, { type: T }> {
  return {
    type,
    payload,
    messageId: createMessageId(),
    timestamp: Date.now(),
  } as Extract<ClientMessage, { type: T }>;
}

/**
 * Create a typed server message
 */
export function createServerMessage<T extends ServerMessage['type']>(
  type: T,
  payload: Extract<ServerMessage, { type: T }>['payload']
): Extract<ServerMessage, { type: T }> {
  return {
    type,
    payload,
    messageId: createMessageId(),
    timestamp: Date.now(),
  } as Extract<ServerMessage, { type: T }>;
}

/**
 * Type guard for client messages
 */
export function isClientMessage(msg: unknown): msg is ClientMessage {
  return (
    typeof msg === 'object' &&
    msg !== null &&
    'type' in msg &&
    'payload' in msg &&
    'messageId' in msg
  );
}

/**
 * Type guard for server messages
 */
export function isServerMessage(msg: unknown): msg is ServerMessage {
  return (
    typeof msg === 'object' &&
    msg !== null &&
    'type' in msg &&
    'payload' in msg &&
    'messageId' in msg
  );
}
