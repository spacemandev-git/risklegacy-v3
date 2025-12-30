/**
 * Eliminated Pack Mechanics
 * 
 * Unlock condition: When a faction is eliminated from the game.
 * 
 * Contents:
 * - 6 Comeback powers (blue powers for knocked out/eliminated factions)
 * - 3 Mercenary scar cards
 * - Rules stickers for the rulebook
 */

import type { ComebackPower, ComebackPowerId } from './types.js';

// =============================================================================
// Comeback Power Definitions
// =============================================================================

export const COMEBACK_POWERS: Record<ComebackPowerId, Omit<ComebackPower, 'assigned' | 'assignedTo'>> = {
  resourceful: {
    id: 'resourceful',
    name: 'Resourceful',
    description: 'As long as you expanded into a city territory, you draw a resource card, even if you didn\'t conquer a territory.',
  },
  stealthy: {
    id: 'stealthy',
    name: 'Stealthy',
    description: 'You may place some or all of your recruited troops into one unmarked, unoccupied territory. This is not an expansion.',
  },
  well_armed: {
    id: 'well_armed',
    name: 'Well-Armed',
    description: 'Add 1 to all your attack dice when attacking an HQ.',
  },
  mobile: {
    id: 'mobile',
    name: 'Mobile',
    description: 'At the start of your turn, you may move one HQ you control to an adjacent territory you control. HQs cannot share a territory.',
  },
  convincing: {
    id: 'convincing',
    name: 'Convincing',
    description: 'You gain one extra troop in Mercenary territories.',
  },
  well_supplied: {
    id: 'well_supplied',
    name: 'Well-Supplied',
    description: 'When defending, you are unaffected by Ammo Shortage scars.',
  },
};

// =============================================================================
// Comeback Power Management
// =============================================================================

/**
 * Initialize all comeback powers as unassigned
 */
export function initializeComebackPowers(): ComebackPower[] {
  return Object.values(COMEBACK_POWERS).map(power => ({
    ...power,
    assigned: false,
    assignedTo: undefined,
  }));
}

/**
 * Get available (unassigned) comeback powers
 */
export function getAvailableComebackPowers(powers: ComebackPower[]): ComebackPower[] {
  return powers.filter(p => !p.assigned);
}

/**
 * Assign a comeback power to a faction
 * Called when a faction is knocked out or eliminated
 */
export function assignComebackPower(
  powers: ComebackPower[],
  powerId: ComebackPowerId,
  factionId: string
): { success: boolean; error?: string } {
  const power = powers.find(p => p.id === powerId);
  
  if (!power) {
    return { success: false, error: 'Power not found' };
  }
  
  if (power.assigned) {
    return { success: false, error: 'Power already assigned' };
  }
  
  // Check if faction already has a comeback power
  const existingPower = powers.find(p => p.assignedTo === factionId);
  if (existingPower) {
    return { success: false, error: 'Faction already has a comeback power' };
  }
  
  power.assigned = true;
  power.assignedTo = factionId;
  
  return { success: true };
}

/**
 * Get the comeback power for a faction (if any)
 */
export function getFactionComebackPower(
  powers: ComebackPower[],
  factionId: string
): ComebackPower | null {
  return powers.find(p => p.assignedTo === factionId) || null;
}

// =============================================================================
// Comeback Power Effects
// =============================================================================

/**
 * Check if faction can draw resource card with Resourceful power
 * @param expandedIntoCityTerritory Whether the faction expanded into a city territory this turn
 * @param conqueredTerritory Whether the faction conquered any territory this turn
 */
export function canDrawResourceCardWithResourceful(
  hasPower: boolean,
  expandedIntoCityTerritory: boolean,
  conqueredTerritory: boolean
): boolean {
  // Normal rule: draw card if conquered territory
  if (conqueredTerritory) return true;
  
  // Resourceful: draw card if expanded into city territory
  if (hasPower && expandedIntoCityTerritory) return true;
  
  return false;
}

/**
 * Check if faction can place troops in unoccupied territory with Stealthy power
 */
export function getStealthyPlacementOptions(
  hasPower: boolean,
  unoccupiedTerritories: string[],
  markedTerritories: Set<string>
): string[] {
  if (!hasPower) return [];
  
  // Can place in unmarked, unoccupied territories
  return unoccupiedTerritories.filter(t => !markedTerritories.has(t));
}

/**
 * Get attack bonus from Well-Armed when attacking HQ
 */
export function getWellArmedAttackBonus(
  hasPower: boolean,
  targetHasHQ: boolean
): number {
  if (hasPower && targetHasHQ) {
    return 1; // +1 to all attack dice
  }
  return 0;
}

/**
 * Check if faction can move HQ with Mobile power
 */
export function getMobileHQMoveOptions(
  hasPower: boolean,
  hqTerritoryId: string,
  controlledTerritories: string[],
  adjacencyMap: Map<string, string[]>,
  territoriesWithHQ: Set<string>
): string[] {
  if (!hasPower) return [];
  
  const adjacent = adjacencyMap.get(hqTerritoryId) || [];
  
  // Can move to adjacent controlled territories that don't have an HQ
  return adjacent.filter(t => 
    controlledTerritories.includes(t) && 
    !territoriesWithHQ.has(t)
  );
}

/**
 * Get bonus troops from Convincing in mercenary territories
 */
export function getConvincingBonusTroops(
  hasPower: boolean,
  mercenaryTerritoriesControlled: number
): number {
  if (!hasPower) return 0;
  
  // +1 troop per mercenary territory controlled
  return mercenaryTerritoriesControlled;
}

/**
 * Check if faction ignores Ammo Shortage when defending with Well-Supplied
 */
export function isImmuneToAmmoShortageDefense(
  hasPower: boolean
): boolean {
  return hasPower;
}

// =============================================================================
// Mercenary Scar Effects
// =============================================================================

/**
 * Get the recruitment bonus for mercenary territories
 * (Used with Convincing power)
 */
export function getMercenaryScarEffect(
  territoryHasMercenaryScar: boolean
): { bonusTroops: number } {
  return {
    bonusTroops: territoryHasMercenaryScar ? 1 : 0,
  };
}

/**
 * Check if a territory has a mercenary scar
 */
export function isMercenaryTerritory(
  territoryScars: Map<string, string>,
  territoryId: string
): boolean {
  return territoryScars.get(territoryId) === 'mercenary';
}

/**
 * Get all mercenary territories
 */
export function getMercenaryTerritories(
  territoryScars: Map<string, string>
): string[] {
  const mercenaryTerritories: string[] = [];
  for (const [territoryId, scarType] of territoryScars) {
    if (scarType === 'mercenary') {
      mercenaryTerritories.push(territoryId);
    }
  }
  return mercenaryTerritories;
}
