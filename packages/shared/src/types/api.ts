/**
 * API types for Risk Legacy
 * 
 * Types for authentication, lobby management, and campaign configuration.
 */

import type {
  PlayerId,
  LobbyId,
  GameId,
  CampaignId,
  User,
  TerritoryId,
  ContinentId,
  City,
  Scar,
} from './entities.js';

// =============================================================================
// Authentication
// =============================================================================

/**
 * Login request payload
 */
export interface LoginRequest {
  readonly email: string;
  readonly password: string;
}

/**
 * Registration request payload
 */
export interface RegisterRequest {
  readonly email: string;
  readonly username: string;
  readonly password: string;
}

/**
 * Successful authentication response
 */
export interface AuthResponse {
  readonly token: string;
  readonly expiresAt: number;
  readonly user: User;
}

/**
 * JWT token payload
 */
export interface TokenPayload {
  readonly userId: string;
  readonly email: string;
  readonly username: string;
  readonly iat: number;
  readonly exp: number;
}

// =============================================================================
// Lobby
// =============================================================================

/**
 * Settings for a game lobby
 */
export interface LobbySettings {
  /** Maximum number of players (3-5) */
  readonly maxPlayers: 3 | 4 | 5;
  
  /** Allow spectators to watch */
  readonly allowSpectators: boolean;
  
  /** Maximum spectators allowed */
  readonly maxSpectators: number;
  
  /** Turn time limit in seconds (0 = no limit) */
  readonly turnTimeLimit: number;
  
  /** Which board version to use */
  readonly boardVersion: 'original' | 'advanced';
  
  /** Private lobby (requires invite) */
  readonly isPrivate: boolean;
  
  /** Optional password for private lobbies */
  readonly password?: string;
}

/**
 * Player in a lobby (before game starts)
 */
export interface LobbyPlayer {
  readonly id: PlayerId;
  readonly username: string;
  readonly isHost: boolean;
  readonly isReady: boolean;
  readonly isSpectator: boolean;
  readonly joinedAt: Date;
}

/**
 * Chat message in lobby
 */
export interface ChatMessage {
  readonly id: string;
  readonly playerId: PlayerId;
  readonly username: string;
  readonly message: string;
  readonly timestamp: Date;
  readonly isSystem: boolean;
}

/**
 * Complete lobby state
 */
export interface LobbyState {
  readonly id: LobbyId;
  readonly hostId: PlayerId;
  readonly campaignId: CampaignId;
  readonly campaignName: string;
  readonly settings: LobbySettings;
  readonly players: readonly LobbyPlayer[];
  readonly spectators: readonly LobbyPlayer[];
  readonly recentChat: readonly ChatMessage[];
  readonly status: 'waiting' | 'starting' | 'in_game';
  readonly gameId?: GameId;
  readonly createdAt: Date;
}

// =============================================================================
// Campaign
// =============================================================================

/**
 * Board modification persisted across games
 */
export type BoardModification =
  | CityModification
  | ScarModification
  | ContinentNameModification
  | ContinentBonusModification
  | ResourceModification
  | DestroyedCardModification;

export interface CityModification {
  readonly type: 'city';
  readonly territoryId: TerritoryId;
  readonly city: City;
  readonly gameNumber: number;
}

export interface ScarModification {
  readonly type: 'scar';
  readonly territoryId: TerritoryId;
  readonly scar: Scar;
  readonly gameNumber: number;
}

export interface ContinentNameModification {
  readonly type: 'continent_name';
  readonly continentId: ContinentId;
  readonly name: string;
  readonly namedBy: PlayerId;
  readonly gameNumber: number;
}

export interface ContinentBonusModification {
  readonly type: 'continent_bonus';
  readonly continentId: ContinentId;
  readonly bonusDelta: number;
  readonly gameNumber: number;
}

export interface ResourceModification {
  readonly type: 'resource';
  readonly territoryId: TerritoryId;
  readonly resources: number;
  readonly gameNumber: number;
}

export interface DestroyedCardModification {
  readonly type: 'destroyed_card';
  readonly territoryId: TerritoryId;
  readonly gameNumber: number;
}

/**
 * Faction state within a campaign
 */
export interface CampaignFactionState {
  readonly factionId: string;
  readonly chosenPower: string;
  readonly earnedPowers: readonly string[];
  readonly factionScar?: string;
}

/**
 * Complete campaign state
 */
export interface CampaignState {
  readonly id: CampaignId;
  readonly name: string;
  readonly boardVersion: 'original' | 'advanced';
  readonly createdAt: Date;
  readonly updatedAt: Date;
  
  /** Number of games played in this campaign */
  readonly gamesPlayed: number;
  
  /** IDs of packs that have been unlocked */
  readonly unlockedPacks: readonly string[];
  
  /** All board modifications made during the campaign */
  readonly modifications: readonly BoardModification[];
  
  /** Faction configurations for this campaign */
  readonly factions: readonly CampaignFactionState[];
  
  /** Players who have signed the board (winners) */
  readonly boardSignatures: readonly {
    readonly playerId: PlayerId;
    readonly username: string;
    readonly signCount: number;
  }[];
}

/**
 * Simplified campaign info for listings
 */
export interface CampaignInfo {
  readonly id: CampaignId;
  readonly name: string;
  readonly boardVersion: 'original' | 'advanced';
  readonly gamesPlayed: number;
  readonly unlockedPackCount: number;
  readonly lastPlayedAt: Date;
  readonly createdAt: Date;
}

/**
 * Create campaign request
 */
export interface CreateCampaignRequest {
  readonly name: string;
  readonly boardVersion: 'original' | 'advanced';
}

// =============================================================================
// Pack/Unlock System
// =============================================================================

/**
 * Definition of an unlock pack
 */
export interface PackDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly unlockCondition: string;
  readonly contents: PackContents;
}

/**
 * Contents of an unlock pack
 */
export interface PackContents {
  readonly factions?: readonly string[];
  readonly powers?: readonly string[];
  readonly scars?: readonly string[];
  readonly rules?: readonly string[];
  readonly events?: readonly string[];
  readonly missions?: readonly string[];
  readonly territories?: readonly string[];
  readonly stickersheet?: readonly string[];
}

/**
 * Card definition from pack
 */
export interface CardDefinition {
  readonly namespace: string;
  readonly imgPath?: string;
  readonly data: Record<string, unknown>;
}

/**
 * Deck definition from pack
 */
export interface DeckDefinition {
  readonly deckName: string;
  readonly game: string;
  readonly sdfVersion: string;
}

// =============================================================================
// Game History (for AI RAG)
// =============================================================================

/**
 * Historical move record for AI learning
 */
export interface MoveRecord {
  readonly id: string;
  readonly gameId: GameId;
  readonly campaignId: CampaignId;
  readonly moveNumber: number;
  readonly turnNumber: number;
  
  /** Player who made the move */
  readonly playerId: PlayerId;
  readonly playerUsername: string;
  readonly playerFaction: string;
  
  /** The action taken */
  readonly actionType: string;
  readonly actionData: Record<string, unknown>;
  
  /** Target information (for attacks, etc.) */
  readonly targetPlayerId?: PlayerId;
  readonly targetUsername?: string;
  readonly targetTerritory?: TerritoryId;
  
  /** Outcome */
  readonly success: boolean;
  readonly outcome?: string;
  
  /** Context for AI understanding */
  readonly context: MoveContext;
  
  readonly timestamp: Date;
}

/**
 * Contextual information about a move for AI
 */
export interface MoveContext {
  /** Stars before the move */
  readonly playerStars: number;
  readonly targetStars?: number;
  
  /** Territory counts */
  readonly playerTerritories: number;
  readonly targetTerritories?: number;
  
  /** Troop counts */
  readonly playerTotalTroops: number;
  readonly targetTotalTroops?: number;
  
  /** Was this a backstab (attacking former ally)? */
  readonly wasBackstab?: boolean;
  
  /** Game phase context */
  readonly turnNumber: number;
  readonly playersRemaining: number;
  readonly isLateGame: boolean;
}

/**
 * Query for historical moves (for AI RAG)
 */
export interface MoveHistoryQuery {
  /** Filter by player */
  readonly playerId?: PlayerId;
  
  /** Filter by target player */
  readonly targetPlayerId?: PlayerId;
  
  /** Filter by action type */
  readonly actionType?: string;
  
  /** Filter by campaign */
  readonly campaignId?: CampaignId;
  
  /** Limit results */
  readonly limit?: number;
  
  /** Sort order */
  readonly orderBy?: 'recent' | 'oldest';
}

// =============================================================================
// Validation
// =============================================================================

/**
 * Validation result
 */
export interface ValidationResult {
  readonly valid: boolean;
  readonly errors: readonly ValidationError[];
}

/**
 * Validation error details
 */
export interface ValidationError {
  readonly field: string;
  readonly message: string;
  readonly code: string;
}
