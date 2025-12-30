/**
 * Move Logging Types for AI RAG
 * 
 * These types support rich historical logging of game moves,
 * enabling AI clients to query past player interactions and
 * make "emotional" decisions based on game history.
 */

// =============================================================================
// Board State Snapshots
// =============================================================================

/**
 * Snapshot of a territory's state at a point in time
 */
export interface TerritorySnapshot {
  id: string;
  ownerId: string | null;
  troops: number;
  hasCity: boolean;
  cityType?: 'major' | 'minor' | undefined;
  hasScar: boolean;
  scarType?: string | undefined;
  hasHQ: boolean;
}

/**
 * Snapshot of a player's state at a point in time
 */
export interface PlayerSnapshot {
  id: string;
  factionId: string;
  troops: number;
  stars: number;
  missiles: number;
  cardCount: number;
  territoriesControlled: number;
  continentsControlled: string[];
  isEliminated: boolean;
}

/**
 * Complete board state snapshot for move context
 */
export interface BoardSnapshot {
  territories: TerritorySnapshot[];
  players: PlayerSnapshot[];
  currentTurn: number;
  currentPhase: string;
}

// =============================================================================
// Move Log Entry
// =============================================================================

/**
 * Types of actions that can be logged
 */
export type ActionType =
  | 'recruit'
  | 'attack'
  | 'attack_retreat'
  | 'attack_continue'
  | 'maneuver'
  | 'end_turn'
  | 'turn_in_cards'
  | 'use_missile'
  | 'faction_select'
  | 'starting_position'
  | 'place_hq'
  | 'legacy_reward'
  | 'sign_board';

/**
 * Outcome of an action
 */
export type ActionOutcome =
  | 'success'
  | 'failure'
  | 'partial'
  | 'cancelled';

/**
 * Combat-specific details for attack actions
 */
export interface CombatDetails {
  attackerDice: number[];
  defenderDice: number[];
  attackerLosses: number;
  defenderLosses: number;
  attackerMissiles: number;
  defenderMissiles: number;
  territoryCaptured: boolean;
  defenderEliminated: boolean;
}

/**
 * Main move log entry structure
 */
export interface MoveLog {
  /** Unique ID for this log entry */
  id: string;
  
  /** Game this move belongs to */
  gameId: string;
  
  /** Campaign this game is part of */
  campaignId: string;
  
  /** Sequential move number within the game */
  moveNumber: number;
  
  /** Turn number when this move was made */
  turnNumber: number;
  
  /** Player who made the move */
  playerId: string;
  
  /** Player's faction */
  playerFaction: string;
  
  /** Type of action taken */
  actionType: ActionType;
  
  /** Action-specific data */
  actionData: Record<string, unknown>;
  
  /** Target player (for attacks, interactions) */
  targetPlayerId?: string | undefined;
  
  /** Target player's faction */
  targetFaction?: string | undefined;
  
  /** Source territory (for attacks, maneuvers) */
  sourceTerritory?: string | undefined;
  
  /** Target territory */
  targetTerritory?: string | undefined;
  
  /** Outcome of the action */
  outcome: ActionOutcome;
  
  /** Combat details if this was an attack */
  combatDetails?: CombatDetails | undefined;
  
  /** Board state before the action */
  boardStateBefore: BoardSnapshot;
  
  /** Board state after the action */
  boardStateAfter: BoardSnapshot;
  
  /** Timestamp of the action */
  timestamp: Date;
  
  /** Additional metadata for RAG indexing */
  metadata?: MoveMetadata | undefined;
}

/**
 * Additional metadata to enhance RAG queries
 */
export interface MoveMetadata {
  /** Was this move aggressive (attack on player who hasn't attacked you)? */
  wasAggressive?: boolean | undefined;
  
  /** Was this move defensive (attack on player who attacked you recently)? */
  wasDefensive?: boolean | undefined;
  
  /** Was this move opportunistic (attacking weakened player)? */
  wasOpportunistic?: boolean | undefined;
  
  /** Did this move break an implied alliance (not attacking for several turns)? */
  brokeTruce?: boolean | undefined;
  
  /** Troop differential change caused by this move */
  troopDifferential?: number | undefined;
  
  /** Territory count change caused by this move */
  territoryChange?: number | undefined;
  
  /** Tags for categorization */
  tags?: string[] | undefined;
}

// =============================================================================
// Query Types
// =============================================================================

/**
 * Filter options for querying move history
 */
export interface MoveQueryFilter {
  /** Filter by game ID */
  gameId?: string | undefined;
  
  /** Filter by campaign ID */
  campaignId?: string | undefined;
  
  /** Filter by player who made the move */
  playerId?: string | undefined;
  
  /** Filter by target player */
  targetPlayerId?: string | undefined;
  
  /** Filter by action type */
  actionType?: ActionType | ActionType[] | undefined;
  
  /** Filter by outcome */
  outcome?: ActionOutcome | ActionOutcome[] | undefined;
  
  /** Filter by faction */
  faction?: string | undefined;
  
  /** Filter by time range */
  fromDate?: Date | undefined;
  toDate?: Date | undefined;
  
  /** Filter by metadata tags */
  tags?: string[] | undefined;
  
  /** Only include aggressive moves */
  aggressiveOnly?: boolean | undefined;
  
  /** Only include moves that broke truces */
  truceBreakersOnly?: boolean | undefined;
}

/**
 * Options for move queries
 */
export interface MoveQueryOptions {
  /** Maximum number of results */
  limit?: number;
  
  /** Offset for pagination */
  offset?: number;
  
  /** Sort order */
  orderBy?: 'timestamp' | 'moveNumber';
  orderDirection?: 'asc' | 'desc';
  
  /** Include board snapshots (can be large) */
  includeSnapshots?: boolean;
}

/**
 * Result of a move query
 */
export interface MoveQueryResult {
  moves: MoveLog[];
  total: number;
  hasMore: boolean;
}

// =============================================================================
// Player Interaction Summary
// =============================================================================

/**
 * Summary of interactions between two players
 */
export interface PlayerInteractionSummary {
  /** Player A */
  playerAId: string;
  playerAFaction: string;
  
  /** Player B */
  playerBId: string;
  playerBFaction: string;
  
  /** Number of times A attacked B */
  attacksByA: number;
  
  /** Number of times B attacked A */
  attacksByB: number;
  
  /** Territories A took from B */
  territoriesTakenByA: number;
  
  /** Territories B took from A */
  territoriesTakenByB: number;
  
  /** Times A eliminated B */
  eliminationsByA: number;
  
  /** Times B eliminated A */
  eliminationsByB: number;
  
  /** Last interaction timestamp */
  lastInteraction: Date | null;
  
  /** Calculated hostility score (positive = A more hostile to B) */
  hostilityScore: number;
}

/**
 * Player behavior profile for AI decision making
 */
export interface PlayerBehaviorProfile {
  playerId: string;
  
  /** Average aggression level (0-1) */
  aggressionLevel: number;
  
  /** Tendency to break truces (0-1) */
  truceBreakerScore: number;
  
  /** Tendency to pile on weak players (0-1) */
  opportunismScore: number;
  
  /** Average turn duration in seconds */
  averageTurnDuration: number;
  
  /** Win rate */
  winRate: number;
  
  /** Favorite targets (player IDs they attack most) */
  favoriteTargets: string[];
  
  /** Preferred starting continents */
  preferredContinents: string[];
  
  /** Games analyzed for this profile */
  gamesAnalyzed: number;
}
