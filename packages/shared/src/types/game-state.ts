/**
 * Game state types for Risk Legacy
 * 
 * These types define the complete state of a game in progress,
 * including turn phases, combat state, and game lifecycle.
 */

import type {
  GameId,
  CampaignId,
  PlayerId,
  TerritoryId,
  ContinentId,
  TerritoryState,
  ContinentState,
  PlayerGameState,
  CampaignFaction,
} from './entities.js';

// =============================================================================
// Game Phases
// =============================================================================

/**
 * High-level game phases
 */
export type GamePhase =
  | 'setup'           // Initial game setup
  | 'faction_select'  // Players choosing factions
  | 'starting_position' // Players placing starting HQs
  | 'playing'         // Main game loop
  | 'game_over'       // Victory achieved
  | 'post_game';      // Legacy actions (reward selection)

/**
 * Turn phases during the 'playing' game phase
 */
export type TurnPhase =
  | 'recruit'         // Place new troops
  | 'attack'          // Expand and attack (optional)
  | 'maneuver'        // Move troops (optional)
  | 'end_turn';       // Collect cards, trigger effects

// =============================================================================
// Combat State
// =============================================================================

/**
 * Result of a single die comparison
 */
export interface DiceComparison {
  readonly attackerDie: number;
  readonly defenderDie: number;
  readonly winner: 'attacker' | 'defender';
  readonly attackerModifier?: number;
  readonly defenderModifier?: number;
}

/**
 * Complete combat round result
 */
export interface CombatRound {
  readonly roundNumber: number;
  readonly attackerDice: readonly number[];
  readonly defenderDice: readonly number[];
  readonly comparisons: readonly DiceComparison[];
  readonly attackerCasualties: number;
  readonly defenderCasualties: number;
  /** Any missiles used this round */
  readonly missilesUsed?: {
    readonly attacker: number;
    readonly defender: number;
  };
}

/**
 * Active combat state
 */
export interface CombatState {
  readonly attackingFrom: TerritoryId;
  readonly defending: TerritoryId;
  readonly attackerId: PlayerId;
  readonly defenderId: PlayerId;
  
  /** Current troop counts in combat */
  readonly attackerTroops: number;
  readonly defenderTroops: number;
  
  /** Combat history for this battle */
  readonly rounds: readonly CombatRound[];
  
  /** Is the combat still ongoing? */
  readonly isActive: boolean;
  
  /** Final result (set when combat ends) */
  readonly result?: CombatResult;
}

/**
 * Final combat result
 */
export interface CombatResult {
  readonly winner: 'attacker' | 'defender';
  readonly territoryCaptured: boolean;
  readonly attackerLosses: number;
  readonly defenderLosses: number;
  readonly defenderEliminated: boolean;
}

// =============================================================================
// Recruitment State
// =============================================================================

/**
 * Breakdown of troop recruitment calculation
 */
export interface RecruitmentBreakdown {
  readonly territoriesControlled: number;
  readonly totalPopulation: number;
  readonly baseRecruitment: number;
  readonly continentBonuses: readonly {
    readonly continentId: ContinentId;
    readonly continentName: string;
    readonly bonus: number;
    readonly namedBonus?: number;
  }[];
  readonly cardBonus: number;
  readonly factionBonus: number;
  readonly totalRecruitment: number;
}

// =============================================================================
// Game Actions
// =============================================================================

/**
 * All possible game actions a player can take
 */
export type GameAction =
  | RecruitAction
  | AttackAction
  | ManeuverAction
  | EndTurnAction
  | UseMissileAction
  | TurnInCardsAction
  | SelectFactionAction
  | PlaceStartingHqAction
  | JoinWarAction
  | LegacyAction;

/**
 * Place troops during recruitment phase
 */
export interface RecruitAction {
  readonly type: 'recruit';
  readonly placements: readonly {
    readonly territoryId: TerritoryId;
    readonly troops: number;
  }[];
}

/**
 * Declare an attack
 */
export interface AttackAction {
  readonly type: 'attack';
  readonly from: TerritoryId;
  readonly to: TerritoryId;
  readonly diceCount: 1 | 2 | 3;
}

/**
 * Defender selects dice for combat
 */
export interface DefendAction {
  readonly type: 'defend';
  readonly diceCount: 1 | 2;
}

/**
 * Move troops after capturing or end of turn
 */
export interface ManeuverAction {
  readonly type: 'maneuver';
  readonly from: TerritoryId;
  readonly to: TerritoryId;
  readonly troops: number;
}

/**
 * End current turn phase or entire turn
 */
export interface EndTurnAction {
  readonly type: 'end_turn';
}

/**
 * Use a missile in combat
 */
export interface UseMissileAction {
  readonly type: 'use_missile';
  readonly target: 'attack' | 'defense';
}

/**
 * Turn in resource cards for troops
 */
export interface TurnInCardsAction {
  readonly type: 'turn_in_cards';
  readonly cardIds: readonly string[];
}

/**
 * Select a faction at game start
 */
export interface SelectFactionAction {
  readonly type: 'select_faction';
  readonly factionId: string;
  readonly powerChoice: 0 | 1; // Index of starter power to choose
}

/**
 * Place starting HQ
 */
export interface PlaceStartingHqAction {
  readonly type: 'place_starting_hq';
  readonly territoryId: TerritoryId;
}

/**
 * Rejoin the game after elimination
 */
export interface JoinWarAction {
  readonly type: 'join_war';
  readonly territoryId: TerritoryId;
}

/**
 * Post-game legacy actions
 */
export interface LegacyAction {
  readonly type: 'legacy';
  readonly action: LegacyActionDetail;
}

export type LegacyActionDetail =
  | { type: 'found_major_city'; territoryId: TerritoryId; name: string }
  | { type: 'found_minor_city'; territoryId: TerritoryId; name: string }
  | { type: 'name_continent'; continentId: ContinentId; name: string }
  | { type: 'destroy_territory_card'; cardId: string }
  | { type: 'add_scar'; territoryId: TerritoryId; scarId: string }
  | { type: 'remove_scar'; territoryId: TerritoryId }
  | { type: 'modify_continent_bonus'; continentId: ContinentId; delta: number }
  | { type: 'add_resource'; territoryId: TerritoryId };

// =============================================================================
// Complete Game State
// =============================================================================

/**
 * Complete state of a game in progress
 */
export interface GameState {
  readonly id: GameId;
  readonly campaignId: CampaignId;
  
  // Game lifecycle
  readonly phase: GamePhase;
  readonly turnPhase: TurnPhase;
  readonly turnNumber: number;
  readonly currentPlayerId: PlayerId;
  
  // Players
  readonly players: ReadonlyMap<PlayerId, PlayerGameState>;
  readonly turnOrder: readonly PlayerId[];
  readonly eliminatedPlayers: readonly PlayerId[];
  
  // Board state
  readonly territories: ReadonlyMap<TerritoryId, TerritoryState>;
  readonly continents: ReadonlyMap<ContinentId, ContinentState>;
  
  // Active combat (if any)
  readonly combat: CombatState | null;
  
  // Recruitment tracking (for current turn)
  readonly recruitment: RecruitmentBreakdown | null;
  readonly troopsToPlace: number;
  
  // Card deck state
  readonly territoryDeckSize: number;
  readonly territoryDiscardSize: number;
  
  // Victory tracking
  readonly starsToWin: number;
  readonly winner: PlayerId | null;
  
  // Timestamps
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly lastActionAt: Date;
}

/**
 * Partial game state sent to a specific player
 * Hides information they shouldn't see (other players' cards)
 */
export interface PlayerView {
  readonly gameState: Omit<GameState, 'players'>;
  readonly myState: PlayerGameState;
  readonly otherPlayers: readonly PublicPlayerState[];
  readonly validActions: readonly GameAction['type'][];
  readonly isMyTurn: boolean;
}

/**
 * Public information about a player (visible to all)
 */
export interface PublicPlayerState {
  readonly playerId: PlayerId;
  readonly username: string;
  readonly faction: CampaignFaction;
  readonly color: string;
  readonly cardCount: number;
  readonly missionCount: number;
  readonly missiles: number;
  readonly stars: number;
  readonly isEliminated: boolean;
  readonly turnOrder: number;
}

/**
 * Game state for spectators
 * Similar to player view but without personal information
 */
export interface SpectatorView {
  readonly gameState: Omit<GameState, 'players'>;
  readonly players: readonly PublicPlayerState[];
  readonly currentPlayerUsername: string;
}

// =============================================================================
// Game History
// =============================================================================

/**
 * Record of an action taken in the game
 */
export interface GameHistoryEntry {
  readonly id: string;
  readonly gameId: GameId;
  readonly moveNumber: number;
  readonly playerId: PlayerId;
  readonly playerUsername: string;
  readonly action: GameAction;
  readonly result: ActionResult;
  readonly timestamp: Date;
}

/**
 * Result of processing a game action
 */
export interface ActionResult {
  readonly success: boolean;
  readonly error?: string;
  readonly stateChanges?: readonly StateChange[];
}

/**
 * A discrete change to game state
 */
export type StateChange =
  | { type: 'troops_placed'; territoryId: TerritoryId; count: number }
  | { type: 'troops_removed'; territoryId: TerritoryId; count: number }
  | { type: 'territory_captured'; territoryId: TerritoryId; from: PlayerId; to: PlayerId }
  | { type: 'player_eliminated'; playerId: PlayerId }
  | { type: 'hq_demolished'; playerId: PlayerId; territoryId: TerritoryId }
  | { type: 'card_drawn'; playerId: PlayerId }
  | { type: 'cards_turned_in'; playerId: PlayerId; count: number }
  | { type: 'missile_used'; playerId: PlayerId }
  | { type: 'star_gained'; playerId: PlayerId; source: string }
  | { type: 'star_lost'; playerId: PlayerId; reason: string }
  | { type: 'victory'; playerId: PlayerId };
