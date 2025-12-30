/**
 * World Capital Pack Mechanics
 * 
 * Unlock condition: When the World Capital Mark is about to go on the board.
 * 
 * Contents:
 * - Lead Faction rules
 * - Private Mission rules
 * - World Capital territory rules
 * - 6 Mission cards
 * - Powers for missions
 * - Rules stickers for the rulebook
 */

import type {
  LeadFactionState,
  PrivateMission,
  MissionCondition,
  WorldCapitalState,
} from './types.js';

// =============================================================================
// Lead Faction
// =============================================================================

/**
 * Calculate the lead faction based on faction win counts
 * 
 * Rule: The faction that is playing that has won the most games is the lead faction.
 * If more than one faction is tied, then there is no lead faction for this game.
 */
export function calculateLeadFaction(
  factionWins: Map<string, number>,
  playingFactions: string[]
): LeadFactionState {
  // Filter to only factions that are playing this game
  const playingFactionWins = new Map<string, number>();
  for (const factionId of playingFactions) {
    const wins = factionWins.get(factionId) || 0;
    playingFactionWins.set(factionId, wins);
  }
  
  // Find the maximum wins
  let maxWins = 0;
  let leadFactionId: string | null = null;
  let isTied = false;
  
  for (const [factionId, wins] of playingFactionWins) {
    if (wins > maxWins) {
      maxWins = wins;
      leadFactionId = factionId;
      isTied = false;
    } else if (wins === maxWins && maxWins > 0) {
      isTied = true;
    }
  }
  
  // If there's a tie or no wins, no lead faction
  if (isTied || maxWins === 0) {
    return {
      leadFactionId: null,
      factionWins: playingFactionWins,
      isTied: isTied && maxWins > 0,
    };
  }
  
  return {
    leadFactionId,
    factionWins: playingFactionWins,
    isTied: false,
  };
}

/**
 * Check if a faction is the lead faction
 */
export function isLeadFaction(
  state: LeadFactionState,
  factionId: string
): boolean {
  return state.leadFactionId === factionId;
}

/**
 * Get lead faction privileges
 */
export interface LeadFactionPrivileges {
  /** Chooses which mission card is face up at game start */
  choosesMission: boolean;
  /** Starts in the World Capital (if it exists) */
  startsInWorldCapital: boolean;
  /** Gets 3 bonus troops in World Capital */
  worldCapitalBonusTroops: number;
}

export function getLeadFactionPrivileges(
  state: LeadFactionState,
  factionId: string,
  worldCapitalExists: boolean
): LeadFactionPrivileges {
  const isLead = isLeadFaction(state, factionId);
  
  return {
    choosesMission: isLead,
    startsInWorldCapital: isLead && worldCapitalExists,
    worldCapitalBonusTroops: isLead && worldCapitalExists ? 3 : 0,
  };
}

// =============================================================================
// Private Missions
// =============================================================================

/**
 * Create a private mission
 * 
 * Private missions are missions that become permanently attached to a faction.
 * After completing, the faction gains a red star and adds the sticker to their
 * faction card (if they have an empty red slot).
 */
export function createPrivateMission(
  id: string,
  name: string,
  description: string,
  condition: MissionCondition
): PrivateMission {
  return {
    id,
    name,
    description,
    condition,
    isPrivate: true,
  };
}

/**
 * World Capital pack mission cards
 */
export const WORLD_CAPITAL_MISSIONS: PrivateMission[] = [
  createPrivateMission(
    'advanced_tactics',
    'Advanced Tactics',
    'When recruiting troops, turn in at least 2 territory cards that have 4+ resources each',
    { type: 'custom', check: 'turned_in_high_value_cards' }
  ),
  createPrivateMission(
    'advanced_training',
    'Advanced Training',
    'When recruiting troops, turn in 10+ troops',
    { type: 'custom', check: 'recruited_ten_plus_troops' }
  ),
  createPrivateMission(
    'forced_occupation',
    'Forced Occupation',
    'Knock out or Eliminate a player who has 3+ resource cards',
    { type: 'custom', check: 'eliminated_rich_player' }
  ),
  createPrivateMission(
    'guerilla_warfare',
    'Guerilla Warfare',
    'Control all the Bunker and Mercenary territories',
    { type: 'custom', check: 'control_all_scar_territories' }
  ),
  createPrivateMission(
    'urban_troop_surge',
    'Urban Troop Surge',
    'Control the World Capital and 3 Major Cities',
    { type: 'custom', check: 'control_capital_and_cities' }
  ),
  createPrivateMission(
    'wide_border',
    'Wide Border',
    'Control 2 continents at the start of your turn',
    { type: 'control_territories', count: 2, filter: 'continents' }
  ),
];

/**
 * Check if faction can complete a private mission
 */
export function canCompletePrivateMission(
  factionPrivateMissions: PrivateMission[],
  _hasEmptyRedSlot: boolean
): boolean {
  // Must have a private mission to complete
  if (factionPrivateMissions.length === 0) {
    return false;
  }
  
  // Can always complete for the star, sticker only added if red slot available
  return true;
}

/**
 * Result of completing a private mission
 */
export interface PrivateMissionResult {
  earnedStar: boolean;
  addedSticker: boolean;
  stickerAddedToSlot: 'red' | null;
}

/**
 * Complete a private mission
 */
export function completePrivateMission(
  hasEmptyRedSlot: boolean
): PrivateMissionResult {
  return {
    earnedStar: true,
    addedSticker: hasEmptyRedSlot,
    stickerAddedToSlot: hasEmptyRedSlot ? 'red' : null,
  };
}

// =============================================================================
// World Capital Territory Rules
// =============================================================================

/**
 * Initialize World Capital state
 */
export function initializeWorldCapital(
  territoryId: string,
  originalPlacerId: string | null
): WorldCapitalState {
  return {
    territoryId,
    population: 5, // World Capital always has population 5
    originalPlacerId,
    leadFactionBonus: true,
  };
}

/**
 * Get World Capital bonuses
 */
export interface WorldCapitalBonuses {
  /** Population (troop value) */
  population: number;
  /** Lead faction starts here */
  leadFactionStart: boolean;
  /** Lead faction gets bonus troops here */
  leadFactionBonusTroops: number;
}

export function getWorldCapitalBonuses(
  state: WorldCapitalState | null,
  isLeadFaction: boolean
): WorldCapitalBonuses {
  if (!state) {
    return {
      population: 0,
      leadFactionStart: false,
      leadFactionBonusTroops: 0,
    };
  }
  
  return {
    population: state.population,
    leadFactionStart: isLeadFaction && state.leadFactionBonus,
    leadFactionBonusTroops: isLeadFaction && state.leadFactionBonus ? 3 : 0,
  };
}

/**
 * Check if a player can start in a territory
 * 
 * Rule: If the world capital was placed on top of a Major City,
 * the player who originally placed the major city can no longer start in this territory.
 */
export function canStartInWorldCapital(
  state: WorldCapitalState | null,
  playerId: string
): boolean {
  if (!state) {
    return false; // No world capital
  }
  
  // Original major city placer cannot start here
  if (state.originalPlacerId === playerId) {
    return false;
  }
  
  return true;
}

/**
 * Get World Capital starting rules for all players
 */
export interface WorldCapitalStartingRules {
  /** Territory ID of world capital */
  territoryId: string;
  /** Players who cannot start here */
  excludedPlayers: string[];
  /** Lead faction that starts here */
  leadFactionStartsHere: string | null;
  /** If no lead faction, world capital starts unoccupied */
  startsUnoccupied: boolean;
}

export function getWorldCapitalStartingRules(
  capitalState: WorldCapitalState | null,
  leadFactionState: LeadFactionState | null
): WorldCapitalStartingRules | null {
  if (!capitalState || !capitalState.territoryId) {
    return null;
  }
  
  const excludedPlayers: string[] = [];
  if (capitalState.originalPlacerId) {
    excludedPlayers.push(capitalState.originalPlacerId);
  }
  
  const leadFactionId = leadFactionState?.leadFactionId || null;
  
  return {
    territoryId: capitalState.territoryId,
    excludedPlayers,
    leadFactionStartsHere: leadFactionId,
    startsUnoccupied: leadFactionId === null,
  };
}

// =============================================================================
// World Capital Powers
// =============================================================================

export interface WorldCapitalPower {
  id: string;
  name: string;
  description: string;
  type: 'mission'; // Powers for completing missions
}

export const WORLD_CAPITAL_POWERS: WorldCapitalPower[] = [
  {
    id: 'strategic_planner',
    name: 'Strategic Planner',
    description: 'Once per turn, you may look at the top card of the territory deck',
    type: 'mission',
  },
  {
    id: 'inspiring_leader',
    name: 'Inspiring Leader',
    description: 'Gain 1 extra troop when recruiting in a city you control',
    type: 'mission',
  },
  {
    id: 'iron_will',
    name: 'Iron Will',
    description: '+1 to defense in territories with 4+ troops',
    type: 'mission',
  },
];
