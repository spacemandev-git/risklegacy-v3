/**
 * Core game entity types for Risk Legacy
 * 
 * These types represent the fundamental building blocks of the game:
 * territories, continents, factions, players, and board modifications.
 */

// =============================================================================
// Identifiers
// =============================================================================

/** Unique identifier for a territory (e.g., "north-america-alaska") */
export type TerritoryId = string;

/** Unique identifier for a continent (e.g., "north-america") */
export type ContinentId = string;

/** Unique identifier for a faction (e.g., "khan", "balkania") */
export type FactionId = string;

/** Unique identifier for a player */
export type PlayerId = string;

/** Unique identifier for a game */
export type GameId = string;

/** Unique identifier for a campaign */
export type CampaignId = string;

/** Unique identifier for a lobby */
export type LobbyId = string;

// =============================================================================
// Board Topology
// =============================================================================

/**
 * Represents a territory on the game board
 */
export interface Territory {
  readonly id: TerritoryId;
  readonly name: string;
  readonly continent: ContinentId;
  readonly adjacentTo: readonly TerritoryId[];
}

/**
 * Represents a continent containing multiple territories
 */
export interface Continent {
  readonly id: ContinentId;
  readonly name: string;
  readonly bonus: number;
  readonly color: string;
  readonly territories: readonly TerritoryId[];
}

/**
 * Complete board topology definition
 */
export interface BoardTopology {
  readonly version: 'original' | 'advanced';
  readonly metadata: {
    readonly description: string;
    readonly totalTerritories: number;
    readonly lastUpdated: string;
  };
  readonly continents: readonly Continent[];
  readonly territories: readonly Territory[];
}

// =============================================================================
// Cities, Scars, and Marks
// =============================================================================

/**
 * Types of cities that can be placed on territories
 * Population values: Minor=1, Major=2, WorldCapital=5
 */
export type CityType = 'minor' | 'major' | 'world_capital';

/**
 * City placed on a territory
 */
export interface City {
  readonly type: CityType;
  readonly name: string;
  /** The player who founded this city (gets special starting position rights) */
  readonly foundedBy?: PlayerId;
  /** Population value for recruitment calculation */
  readonly population: 1 | 2 | 5;
}

/**
 * Scar placed on a territory or faction
 * Scars typically have negative effects but sometimes positive ones
 */
export interface Scar {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly effect: ScarEffect;
}

/**
 * Types of scar effects
 */
export type ScarEffect =
  | { type: 'defense_modifier'; value: number }
  | { type: 'attack_modifier'; value: number }
  | { type: 'recruitment_modifier'; value: number }
  | { type: 'ammo_shortage' }  // -1 to all attack dice
  | { type: 'bunker' }         // +1 to defense
  | { type: 'mercenaries' }    // Lose 1 troop at end of turn
  | { type: 'custom'; description: string };

/**
 * Power sticker that can be placed on faction cards
 */
export interface Power {
  readonly id: string;
  readonly namespace: string;
  readonly description: string;
  readonly type: 'starter' | 'unlocked';
  readonly color?: string;
}

// =============================================================================
// Factions
// =============================================================================

/**
 * Base faction definition (from assets)
 */
export interface Faction {
  readonly id: FactionId;
  readonly name: string;
  readonly namespace: string;
  readonly troopImage: string;
  readonly threeImage: string;
  readonly hqImage: string;
  /** The two starting powers player must choose between */
  readonly starterPowers: readonly [Power, Power];
  /** Additional powers unlocked during campaign */
  readonly unlockedPowers: readonly Power[];
  /** Faction-specific scar (yellow scar) */
  readonly factionScar?: Scar;
}

/**
 * Faction as configured for a specific campaign
 * Includes chosen powers and any modifications
 */
export interface CampaignFaction extends Faction {
  /** The power chosen at campaign start */
  readonly chosenPower: Power;
  /** Powers earned during campaign */
  readonly earnedPowers: readonly Power[];
}

// =============================================================================
// Cards
// =============================================================================

/**
 * Territory/Resource card types
 */
export type CardSymbol = 'infantry' | 'cavalry' | 'artillery' | 'wild';

/**
 * Territory card used for reinforcement sets
 */
export interface TerritoryCard {
  readonly id: string;
  readonly territoryId: TerritoryId;
  readonly territoryName: string;
  readonly symbol: CardSymbol;
  readonly stars: number;
  /** If true, this card has been destroyed and removed from the game */
  readonly destroyed?: boolean;
}

/**
 * Mission card that provides objectives
 */
export interface MissionCard {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly reward: MissionReward;
}

/**
 * Reward for completing a mission
 */
export type MissionReward =
  | { type: 'red_star'; count: number }
  | { type: 'troops'; count: number }
  | { type: 'missile'; count: number }
  | { type: 'card'; count: number };

// =============================================================================
// Player State
// =============================================================================

/**
 * Player in a game
 */
export interface Player {
  readonly id: PlayerId;
  readonly userId: string;
  readonly username: string;
  readonly faction: FactionId;
  readonly color: string;
}

/**
 * Complete player state during a game
 */
export interface PlayerGameState {
  readonly playerId: PlayerId;
  readonly faction: CampaignFaction;
  readonly color: string;
  
  /** Number of unplaced troops in reserve */
  readonly troopReserve: number;
  
  /** Red stars currently controlled */
  readonly stars: number;
  
  /** Territory cards in hand */
  readonly cards: readonly TerritoryCard[];
  
  /** Mission cards (if applicable) */
  readonly missions: readonly MissionCard[];
  
  /** Missiles available for use */
  readonly missiles: number;
  
  /** Whether player has been eliminated this game */
  readonly isEliminated: boolean;
  
  /** Turn order position (0-indexed) */
  readonly turnOrder: number;
  
  /** If eliminated, can they rejoin? */
  readonly canRejoin: boolean;
}

// =============================================================================
// Territory State (during game)
// =============================================================================

/**
 * State of a territory during a game
 */
export interface TerritoryState {
  readonly territoryId: TerritoryId;
  
  /** Player who controls this territory (null if unoccupied) */
  readonly owner: PlayerId | null;
  
  /** Number of troops in this territory */
  readonly troops: number;
  
  /** HQ placed in this territory */
  readonly hq?: {
    readonly owner: PlayerId;
    readonly isStartingHq: boolean;
  };
  
  /** City in this territory (from campaign state) */
  readonly city?: City;
  
  /** Scar on this territory (from campaign state) */
  readonly scar?: Scar;
}

// =============================================================================
// Continent State (during game)
// =============================================================================

/**
 * State of a continent during a game
 */
export interface ContinentState {
  readonly continentId: ContinentId;
  readonly name: string;
  
  /** Base bonus for controlling all territories */
  readonly baseBonus: number;
  
  /** Additional bonus from naming (only for the player who named it) */
  readonly namedBonus?: {
    readonly namedBy: PlayerId;
    readonly bonusAmount: number;
  };
  
  /** Custom name given to this continent */
  readonly customName?: string;
  
  /** Player who currently controls all territories (null if no one) */
  readonly controlledBy: PlayerId | null;
}

// =============================================================================
// User (authentication)
// =============================================================================

/**
 * User account
 */
export interface User {
  readonly id: string;
  readonly email: string;
  readonly username: string;
  readonly createdAt: Date;
  
  /** Gameplay statistics */
  readonly stats: UserStats;
}

/**
 * User gameplay statistics
 */
export interface UserStats {
  readonly gamesPlayed: number;
  readonly gamesWon: number;
  readonly totalTroopsDeployed: number;
  readonly totalTerritoriesConquered: number;
  readonly totalPlayersEliminated: number;
}
