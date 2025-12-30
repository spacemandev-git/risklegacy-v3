/**
 * Unlock Pack Types and Interfaces
 * 
 * Defines all the types for pack-specific mechanics in Risk Legacy.
 */

// =============================================================================
// Pack Identifiers
// =============================================================================

export type PackId = 
  | 'base'
  | 'eliminated'
  | 'minorcities'
  | 'secondwin'
  | 'worldcapital'
  | 'threemissiles'
  | 'thirtytroops';

// =============================================================================
// Eliminated Pack Types
// =============================================================================

/**
 * Comeback powers are blue powers given to factions when they are
 * knocked out or eliminated from a game.
 */
export type ComebackPowerId =
  | 'resourceful'    // Draw resource card even if only expanded into city
  | 'stealthy'       // Place troops into unmarked, unoccupied territory
  | 'well_armed'     // +1 to attack dice when attacking HQ
  | 'mobile'         // Move HQ to adjacent controlled territory
  | 'convincing'     // +1 troop in Mercenary territories
  | 'well_supplied'; // Unaffected by Ammo Shortage when defending

export interface ComebackPower {
  id: ComebackPowerId;
  name: string;
  description: string;
  /** Whether this power has been assigned to a faction */
  assigned: boolean;
  /** Faction ID if assigned */
  assignedTo?: string | undefined;
}

// =============================================================================
// Minor Cities Pack Types
// =============================================================================

/**
 * Draft card used to determine starting conditions
 */
export interface DraftCard {
  id: string;
  /** Starting troops for this draft pick */
  startingTroops: number;
  /** Number of coin cards to start with */
  coinCards: number;
  /** Order for choosing faction (1 = first pick) */
  factionOrder: number;
  /** Order for choosing starting location (1 = first pick) */
  locationOrder: number;
}

/**
 * Draft state tracking during game setup
 */
export interface DraftState {
  /** Cards available to draft */
  availableCards: DraftCard[];
  /** Cards already drafted, by player ID */
  draftedCards: Map<string, DraftCard>;
  /** Current phase of draft */
  phase: 'rolling' | 'drafting' | 'faction_selection' | 'location_selection' | 'complete';
  /** Player order for drafting (determined by dice roll) */
  draftOrder: string[];
  /** Current player index in draft */
  currentDrafterIndex: number;
}

/**
 * Biohazard territory effect
 */
export interface BiohazardEffect {
  territoryId: string;
  /** Troops cannot be recruited here */
  preventRecruit: boolean;
  /** +1 troop cost to maneuver through */
  maneuverPenalty: number;
}

// =============================================================================
// Second Win Pack Types
// =============================================================================

/**
 * Homeland tracking for a faction
 */
export interface FactionHomeland {
  factionId: string;
  /** Map of continent ID to number of times started there */
  startingLocations: Map<string, number>;
  /** Current homeland continent (most frequent start) or null if tied */
  homeland: string | null;
}

/**
 * Resource card draw options with homeland bonus
 */
export interface ResourceCardDrawOptions {
  /** Can draw face-up cards from homeland even if not controlling */
  homelandBonus: boolean;
  /** Available face-up cards */
  faceUpCards: string[];
  /** Cards in player's homeland */
  homelandCards: string[];
}

// =============================================================================
// World Capital Pack Types
// =============================================================================

/**
 * Lead faction determination
 */
export interface LeadFactionState {
  /** Faction ID of the lead faction, or null if tied/none */
  leadFactionId: string | null;
  /** Win counts by faction */
  factionWins: Map<string, number>;
  /** Whether there's a tie for most wins */
  isTied: boolean;
}

/**
 * Private mission - becomes permanent part of faction
 */
export interface PrivateMission {
  id: string;
  name: string;
  description: string;
  /** Condition to complete */
  condition: MissionCondition;
  /** Whether this is in a faction's red slot */
  isPrivate: boolean;
}

export type MissionCondition =
  | { type: 'control_territories'; count: number; filter?: 'cities' | 'hqs' | 'continents' }
  | { type: 'control_continent'; continentId: string }
  | { type: 'eliminate_player' }
  | { type: 'capture_hq' }
  | { type: 'control_resources'; resourceCount: number }
  | { type: 'custom'; check: string };

/**
 * World Capital special rules
 */
export interface WorldCapitalState {
  /** Territory ID where world capital is placed */
  territoryId: string | null;
  /** Population bonus (always 5) */
  population: number;
  /** Original major city placer (cannot start here anymore) */
  originalPlacerId: string | null;
  /** Whether lead faction gets the bonus start */
  leadFactionBonus: boolean;
}

// =============================================================================
// Three Missiles Pack Types
// =============================================================================

/**
 * Fallout territory state
 */
export interface FalloutTerritory {
  territoryId: string;
  /** When fallout was created */
  createdAt: Date;
  /** Game number when created */
  createdInGame: number;
}

/**
 * Fallout territory effects
 */
export interface FalloutEffects {
  /** Lose half troops (round up) when expanding/conquering */
  troopLossOnEntry: true;
  /** Cannot place troops here */
  cannotRecruit: true;
  /** Cannot maneuver through */
  cannotManeuver: true;
  /** Lose 1 troop at end of turn if controlling */
  endOfTurnLoss: number;
  /** Cannot be modified further */
  cannotModify: true;
}

/**
 * Mutant faction special rules
 */
export interface MutantFactionState {
  /** Whether mutant faction is in play */
  isInPlay: boolean;
  /** Mutant is immune to fallout */
  falloutImmune: true;
  /** Mutant treats fallout like biohazard */
  treatFalloutAsBiohazard: true;
}

/**
 * Missile power (brown slot power)
 */
export type MissilePowerId =
  | 'missile_power_1'
  | 'missile_power_2'
  | 'missile_power_3'
  | 'missile_power_4';

export interface MissilePower {
  id: MissilePowerId;
  name: string;
  description: string;
  /** Cost in missiles to activate */
  missileCost: number;
  /** Effect type */
  effect: MissilePowerEffect;
}

export type MissilePowerEffect =
  | { type: 'extra_dice'; count: number }
  | { type: 'reroll'; count: number }
  | { type: 'extra_maneuver' }
  | { type: 'custom'; id: string };

/**
 * Bringer of Nuclear Fire state
 */
export interface BringerOfNuclearFireState {
  /** Faction ID that triggered the 3-missiles */
  factionId: string;
  /** Bonus missiles received (2 if mutant faction is playing) */
  bonusMissiles: number;
}

// =============================================================================
// Thirty Troops Pack Types
// =============================================================================

/**
 * Alien Island territory
 */
export interface AlienIsland {
  /** Territory ID for the alien island */
  territoryId: string;
  /** Connected territories (via sea-lines) */
  connections: [string, string];
  /** Not part of any continent */
  continentId: null;
}

/**
 * Ruins marker (replaces destroyed city)
 */
export interface RuinsMarker {
  territoryId: string;
  /** Original city name that was destroyed */
  originalCityName: string;
  /** Original city type */
  originalCityType: 'major' | 'minor';
  /** Game number when destroyed */
  destroyedInGame: number;
  /** Can rebuild a city over ruin */
  canRebuild: true;
  /** Cannot be fortified */
  cannotFortify: true;
}

/**
 * Faction scar types from thirty troops pack
 */
export type FactionScarId =
  | 'cautious'       // Unknown effect
  | 'primitive'      // Unknown effect  
  | 'purist'         // Unknown effect
  | 'short_sighted'  // Unknown effect
  | 'unpopular';     // Unknown effect

export interface FactionScar {
  id: FactionScarId;
  name: string;
  description: string;
  /** Faction this scar is applied to */
  appliedTo: string;
  /** Negative effect on the faction */
  effect: FactionScarEffect;
}

export type FactionScarEffect =
  | { type: 'recruitment_penalty'; amount: number }
  | { type: 'combat_penalty'; side: 'attack' | 'defense'; amount: number }
  | { type: 'maneuver_restriction' }
  | { type: 'custom'; id: string };

// =============================================================================
// Campaign Unlock State
// =============================================================================

/**
 * Complete state for all unlocked pack content in a campaign
 */
export interface CampaignUnlockState {
  /** Which packs are unlocked */
  unlockedPacks: PackId[];
  
  // Eliminated pack
  comebackPowers: ComebackPower[];
  
  // Minor cities pack
  draftCardsUnlocked: boolean;
  biohazardTerritories: Set<string>;
  
  // Second win pack
  factionHomelands: Map<string, FactionHomeland>;
  
  // World capital pack
  leadFaction: LeadFactionState | null;
  worldCapital: WorldCapitalState | null;
  privateMissions: PrivateMission[];
  
  // Three missiles pack
  falloutTerritories: FalloutTerritory[];
  mutantFaction: MutantFactionState | null;
  missilePowers: MissilePower[];
  bringerOfNuclearFire: BringerOfNuclearFireState | null;
  
  // Thirty troops pack
  alienIsland: AlienIsland | null;
  ruins: RuinsMarker[];
  factionScars: FactionScar[];
}

// =============================================================================
// Game State Extensions for Unlocks
// =============================================================================

/**
 * Per-game unlock state (resets each game but tracks unlocked content)
 */
export interface GameUnlockState {
  /** Is draft system active this game */
  draftActive: boolean;
  draftState: DraftState | null;
  
  /** Lead faction for this game */
  leadFactionId: string | null;
  
  /** Fallout territory for this game (if any) */
  activeFallout: string | null;
  
  /** Bringer of Nuclear Fire for this game */
  bringerOfNuclearFire: string | null;
  
  /** Active biohazard territories */
  biohazardTerritories: Set<string>;
  
  /** Active faction homelands */
  activeHomelands: Map<string, string | null>;
}
