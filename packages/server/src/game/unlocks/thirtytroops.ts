/**
 * Thirty Troops Pack Mechanics
 * 
 * Unlock condition: When someone is about to place 30+ troops on the board
 * and has a missile.
 * 
 * Contents:
 * - Alien Island territory
 * - Ruins markers (destroyed cities)
 * - Alien Faction
 * - 5 Faction scar stickers
 * - Event cards
 * - Territory cards for Alien Island
 * - Rules stickers for the rulebook
 */

import type {
  AlienIsland,
  RuinsMarker,
  FactionScar,
  FactionScarId,
} from './types.js';

// =============================================================================
// Alien Island Territory
// =============================================================================

/**
 * Alien Island configuration
 * 
 * Rule: Alien Island is a territory connected to two other territories via sea-lines.
 * It is the 8th island on this board. It is not part of any continent.
 */
export const ALIEN_ISLAND_CONFIG = {
  // Default connections - these would be set during pack unlock
  defaultConnections: ['australia-western-australia', 'asia-india'] as [string, string],
};

/**
 * Create the Alien Island territory
 */
export function createAlienIsland(
  territoryId: string,
  connections: [string, string]
): AlienIsland {
  return {
    territoryId,
    connections,
    continentId: null, // Not part of any continent
  };
}

/**
 * Check if a territory is the Alien Island
 */
export function isAlienIsland(
  alienIsland: AlienIsland | null,
  territoryId: string
): boolean {
  return alienIsland?.territoryId === territoryId;
}

/**
 * Get Alien Island connections (sea-lines)
 */
export function getAlienIslandConnections(
  alienIsland: AlienIsland | null
): string[] {
  if (!alienIsland) {
    return [];
  }
  return [...alienIsland.connections];
}

/**
 * Check if Alien Island provides continent bonus
 * (It doesn't - not part of any continent)
 */
export function alienIslandProvidesContinentBonus(): boolean {
  return false;
}

/**
 * Get Alien Island territory value (for counting territories)
 */
export function getAlienIslandValue(): number {
  return 1; // Counts as 1 territory for recruitment
}

// =============================================================================
// Ruins Markers
// =============================================================================

/**
 * Create a ruins marker when Alien destroys a city
 * 
 * Rule: When the Alien player destroys a city and replaces it with a ruin,
 * that territory no longer contains a city. A ruin cannot be fortified
 * and is not considered a city. You can rebuild a city over a ruin.
 */
export function createRuinsMarker(
  territoryId: string,
  originalCityName: string,
  originalCityType: 'major' | 'minor',
  gameNumber: number
): RuinsMarker {
  return {
    territoryId,
    originalCityName,
    originalCityType,
    destroyedInGame: gameNumber,
    canRebuild: true,
    cannotFortify: true,
  };
}

/**
 * Check if a territory has ruins
 */
export function hasRuins(
  ruins: RuinsMarker[],
  territoryId: string
): boolean {
  return ruins.some(r => r.territoryId === territoryId);
}

/**
 * Get ruins marker for a territory
 */
export function getRuinsMarker(
  ruins: RuinsMarker[],
  territoryId: string
): RuinsMarker | null {
  return ruins.find(r => r.territoryId === territoryId) || null;
}

/**
 * Check if a territory counts as a city (ruins don't count)
 */
export function territoryCountsAsCity(
  cityTerritories: Set<string>,
  ruins: RuinsMarker[],
  territoryId: string
): boolean {
  // If it's ruins, it's not a city
  if (hasRuins(ruins, territoryId)) {
    return false;
  }
  
  // Otherwise check if it has a city
  return cityTerritories.has(territoryId);
}

/**
 * Check if a territory can be fortified
 * Ruins cannot be fortified
 */
export function canFortifyTerritory(
  ruins: RuinsMarker[],
  territoryId: string
): boolean {
  return !hasRuins(ruins, territoryId);
}

/**
 * Check if a city can be rebuilt on ruins
 */
export function canRebuildCityOnRuins(
  ruins: RuinsMarker[],
  territoryId: string
): boolean {
  const marker = getRuinsMarker(ruins, territoryId);
  return marker?.canRebuild ?? false;
}

/**
 * Rebuild city on ruins (removes the ruins marker)
 */
export function rebuildCityOnRuins(
  ruins: RuinsMarker[],
  territoryId: string
): { success: boolean; updatedRuins: RuinsMarker[] } {
  if (!canRebuildCityOnRuins(ruins, territoryId)) {
    return { success: false, updatedRuins: ruins };
  }
  
  const updatedRuins = ruins.filter(r => r.territoryId !== territoryId);
  return { success: true, updatedRuins };
}

// =============================================================================
// Alien Faction
// =============================================================================

/**
 * Check if a faction is the Alien faction
 */
export function isAlienFaction(factionId: string): boolean {
  return factionId === 'alien' || factionId === 'aliens';
}

/**
 * Alien faction special ability - destroy cities
 */
export interface AlienDestroyResult {
  canDestroy: boolean;
  ruinsCreated: RuinsMarker | null;
}

export function alienDestroyCity(
  factionId: string,
  territoryId: string,
  cityName: string,
  cityType: 'major' | 'minor',
  gameNumber: number
): AlienDestroyResult {
  if (!isAlienFaction(factionId)) {
    return { canDestroy: false, ruinsCreated: null };
  }
  
  const ruins = createRuinsMarker(territoryId, cityName, cityType, gameNumber);
  return { canDestroy: true, ruinsCreated: ruins };
}

// =============================================================================
// Faction Scars
// =============================================================================

/**
 * Faction scar definitions
 * These are negative permanent modifiers applied to factions
 */
export const FACTION_SCARS: Record<FactionScarId, Omit<FactionScar, 'appliedTo'>> = {
  cautious: {
    id: 'cautious',
    name: 'Cautious',
    description: 'Cannot attack with more than 2 dice',
    effect: { type: 'combat_penalty', side: 'attack', amount: 1 },
  },
  primitive: {
    id: 'primitive',
    name: 'Primitive',
    description: 'Cannot use missiles',
    effect: { type: 'custom', id: 'no_missiles' },
  },
  purist: {
    id: 'purist',
    name: 'Purist',
    description: 'Cannot place troops in territories with scars',
    effect: { type: 'custom', id: 'no_scar_recruit' },
  },
  short_sighted: {
    id: 'short_sighted',
    name: 'Short-sighted',
    description: 'Cannot see face-up territory cards',
    effect: { type: 'custom', id: 'no_faceup_cards' },
  },
  unpopular: {
    id: 'unpopular',
    name: 'Unpopular',
    description: '-2 troops when recruiting',
    effect: { type: 'recruitment_penalty', amount: 2 },
  },
};

/**
 * Apply a faction scar to a faction
 */
export function applyFactionScar(
  scarId: FactionScarId,
  factionId: string
): FactionScar {
  const scarDef = FACTION_SCARS[scarId];
  return {
    ...scarDef,
    appliedTo: factionId,
  };
}

/**
 * Get all scars applied to a faction
 */
export function getFactionScars(
  scars: FactionScar[],
  factionId: string
): FactionScar[] {
  return scars.filter(s => s.appliedTo === factionId);
}

/**
 * Check if faction has a specific scar
 */
export function factionHasScar(
  scars: FactionScar[],
  factionId: string,
  scarId: FactionScarId
): boolean {
  return scars.some(s => s.appliedTo === factionId && s.id === scarId);
}

/**
 * Get recruitment penalty from faction scars
 */
export function getFactionRecruitmentPenalty(
  scars: FactionScar[],
  factionId: string
): number {
  let penalty = 0;
  
  for (const scar of getFactionScars(scars, factionId)) {
    if (scar.effect.type === 'recruitment_penalty') {
      penalty += scar.effect.amount;
    }
  }
  
  return penalty;
}

/**
 * Check if faction can use missiles (Primitive scar prevents this)
 */
export function factionCanUseMissiles(
  scars: FactionScar[],
  factionId: string
): boolean {
  return !factionHasScar(scars, factionId, 'primitive');
}

/**
 * Get max attack dice for faction (Cautious scar limits to 2)
 */
export function getFactionMaxAttackDice(
  scars: FactionScar[],
  factionId: string
): number {
  if (factionHasScar(scars, factionId, 'cautious')) {
    return 2;
  }
  return 3;
}

/**
 * Check if faction can recruit to scarred territories (Purist prevents this)
 */
export function factionCanRecruitToScarredTerritory(
  scars: FactionScar[],
  factionId: string
): boolean {
  return !factionHasScar(scars, factionId, 'purist');
}

/**
 * Check if faction can see face-up cards (Short-sighted prevents this)
 */
export function factionCanSeeFaceUpCards(
  scars: FactionScar[],
  factionId: string
): boolean {
  return !factionHasScar(scars, factionId, 'short_sighted');
}

// =============================================================================
// Thirty Troops Event Cards
// =============================================================================

export interface ThirtyTroopsEvent {
  id: string;
  name: string;
  description: string;
  effect: ThirtyTroopsEventEffect;
  quantity: number;
}

export type ThirtyTroopsEventEffect =
  | { type: 'beam_down'; effect: 'alien_reinforcement' }
  | { type: 'die_humans'; effect: 'alien_attack_bonus' }
  | { type: 'mysterious_island'; effect: 'alien_island_bonus' };

export const THIRTY_TROOPS_EVENTS: ThirtyTroopsEvent[] = [
  {
    id: 'beam_down_1',
    name: 'Beam Down',
    description: 'Alien faction receives 3 bonus troops on Alien Island',
    effect: { type: 'beam_down', effect: 'alien_reinforcement' },
    quantity: 2,
  },
  {
    id: 'die_humans_1',
    name: 'Die Humans!',
    description: 'Alien faction gets +1 to all attack dice this turn',
    effect: { type: 'die_humans', effect: 'alien_attack_bonus' },
    quantity: 3,
  },
  {
    id: 'mysterious_island_1',
    name: 'Mysterious Island',
    description: 'Alien Island gains a temporary defensive bonus',
    effect: { type: 'mysterious_island', effect: 'alien_island_bonus' },
    quantity: 2,
  },
];

// =============================================================================
// Thirty Troops Trigger Detection
// =============================================================================

/**
 * Check if the 30-troops condition was triggered
 */
export function checkThirtyTroopsTrigger(
  troopsAboutToPlace: number,
  hasMissile: boolean
): boolean {
  return troopsAboutToPlace >= 30 && hasMissile;
}

/**
 * Get result of triggering 30 troops
 */
export interface ThirtyTroopsTriggerResult {
  triggered: boolean;
  alienIslandUnlocked: boolean;
  packShouldUnlock: boolean;
}

export function handleThirtyTroopsTrigger(
  troopsAboutToPlace: number,
  hasMissile: boolean,
  packAlreadyUnlocked: boolean
): ThirtyTroopsTriggerResult {
  const triggered = checkThirtyTroopsTrigger(troopsAboutToPlace, hasMissile);
  
  if (!triggered) {
    return {
      triggered: false,
      alienIslandUnlocked: false,
      packShouldUnlock: false,
    };
  }
  
  return {
    triggered: true,
    alienIslandUnlocked: true,
    packShouldUnlock: !packAlreadyUnlocked,
  };
}
