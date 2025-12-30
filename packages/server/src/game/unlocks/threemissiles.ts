/**
 * Three Missiles Pack Mechanics
 * 
 * Unlock condition: When three missiles are used on the same combat roll.
 * 
 * Contents:
 * - Fallout Territory rules
 * - Mutant Faction and powers
 * - Missile Powers (brown slot)
 * - Bringer of Nuclear Fire bonus
 * - Event cards
 * - Rules stickers for the rulebook
 */

import type {
  FalloutTerritory,
  FalloutEffects,
  MutantFactionState,
  MissilePower,
  MissilePowerId,
  MissilePowerEffect,
  BringerOfNuclearFireState,
} from './types.js';

// =============================================================================
// Fallout Territory
// =============================================================================

/**
 * Create a fallout territory when 3+ missiles are used in same combat
 * 
 * The territory where combat occurred becomes a fallout territory permanently.
 */
export function createFalloutTerritory(
  territoryId: string,
  gameNumber: number
): FalloutTerritory {
  return {
    territoryId,
    createdAt: new Date(),
    createdInGame: gameNumber,
  };
}

/**
 * Get the effects that apply to a fallout territory
 */
export function getFalloutEffects(): FalloutEffects {
  return {
    troopLossOnEntry: true,    // Lose half troops (round up) when expanding/conquering
    cannotRecruit: true,        // Cannot place troops here
    cannotManeuver: true,       // Cannot maneuver through
    endOfTurnLoss: 1,           // Lose 1 troop at end of turn if controlling
    cannotModify: true,         // Cannot be marked, scarred, or modified
  };
}

/**
 * Check if a territory is a fallout territory
 */
export function isFalloutTerritory(
  falloutTerritories: FalloutTerritory[],
  territoryId: string
): boolean {
  return falloutTerritories.some(f => f.territoryId === territoryId);
}

/**
 * Calculate troop loss when entering fallout territory
 * 
 * Rule: When a faction expands into or conquers the fallout territory,
 * it immediately loses half its troops (round up).
 */
export function calculateFalloutTroopLoss(
  troopsEntering: number
): number {
  return Math.ceil(troopsEntering / 2);
}

/**
 * Get troops remaining after fallout entry
 */
export function getTroopsAfterFalloutEntry(
  troopsEntering: number
): number {
  const loss = calculateFalloutTroopLoss(troopsEntering);
  return Math.max(1, troopsEntering - loss); // At least 1 troop survives
}

/**
 * Check if troops can be placed in a territory
 * Fallout territories cannot have troops placed in them
 */
export function canPlaceTroopsInFallout(
  falloutTerritories: FalloutTerritory[],
  territoryId: string,
  isMutant: boolean
): boolean {
  if (!isFalloutTerritory(falloutTerritories, territoryId)) {
    return true;
  }
  
  // Mutants are unaffected by fallout territory rules
  if (isMutant) {
    return true;
  }
  
  return false;
}

/**
 * Check if troops can maneuver through a territory
 * Cannot maneuver through fallout territories
 */
export function canManeuverThroughFallout(
  falloutTerritories: FalloutTerritory[],
  territoryId: string,
  isMutant: boolean
): boolean {
  if (!isFalloutTerritory(falloutTerritories, territoryId)) {
    return true;
  }
  
  // Mutants are unaffected
  if (isMutant) {
    return true;
  }
  
  return false;
}

/**
 * Get end-of-turn troop loss for controlling fallout territory
 * 
 * Rule: Remove 1 troop from the fallout territory at the end of your turn
 * if you control it.
 */
export function getFalloutEndOfTurnLoss(
  falloutTerritories: FalloutTerritory[],
  controlledTerritories: string[],
  isMutant: boolean
): Map<string, number> {
  const losses = new Map<string, number>();
  
  if (isMutant) {
    // Mutants don't suffer fallout end-of-turn losses
    return losses;
  }
  
  for (const territoryId of controlledTerritories) {
    if (isFalloutTerritory(falloutTerritories, territoryId)) {
      losses.set(territoryId, 1);
    }
  }
  
  return losses;
}

/**
 * Check if a territory can be modified (marked, scarred, etc.)
 * Fallout territories cannot be modified
 */
export function canModifyFalloutTerritory(
  falloutTerritories: FalloutTerritory[],
  territoryId: string
): boolean {
  return !isFalloutTerritory(falloutTerritories, territoryId);
}

// =============================================================================
// Mutant Faction
// =============================================================================

/**
 * Initialize mutant faction state
 */
export function initializeMutantFaction(isInPlay: boolean): MutantFactionState {
  return {
    isInPlay,
    falloutImmune: true,
    treatFalloutAsBiohazard: true,
  };
}

/**
 * Check if a faction is the mutant faction
 */
export function isMutantFaction(factionId: string): boolean {
  // The mutant faction has a specific ID
  return factionId === 'mutant' || factionId === 'mutants';
}

/**
 * Get how mutant treats fallout territory
 * 
 * Rule: Mutants are unaffected by the fallout territory rules,
 * and should treat it like a bio-hazard territory.
 */
export function getMutantFalloutTreatment(
  isMutant: boolean
): 'normal' | 'biohazard' | 'immune' {
  if (!isMutant) {
    return 'normal';
  }
  
  // Mutants treat fallout as biohazard (minor penalty instead of severe)
  return 'biohazard';
}

// =============================================================================
// Missile Powers (Brown Slot)
// =============================================================================

/**
 * Missile power definitions
 * 
 * Rule: A faction with an empty brown slot gains a Missile power (player's choice)
 * the next time it earns a red star token during a game (starting tokens do not count).
 * Once per turn, you may discard 1 Missile to use the power.
 */
export const MISSILE_POWERS: Record<MissilePowerId, MissilePower> = {
  missile_power_1: {
    id: 'missile_power_1',
    name: 'Nuclear Arsenal',
    description: 'Discard 1 missile: Add 1 to all attack dice this combat',
    missileCost: 1,
    effect: { type: 'extra_dice', count: 1 },
  },
  missile_power_2: {
    id: 'missile_power_2',
    name: 'Tactical Strike',
    description: 'Discard 1 missile: Reroll up to 2 of your dice',
    missileCost: 1,
    effect: { type: 'reroll', count: 2 },
  },
  missile_power_3: {
    id: 'missile_power_3',
    name: 'Rapid Deployment',
    description: 'Discard 1 missile: Make an additional maneuver this turn',
    missileCost: 1,
    effect: { type: 'extra_maneuver' },
  },
  missile_power_4: {
    id: 'missile_power_4',
    name: 'Scorched Earth',
    description: 'Discard 1 missile: Defender loses 1 additional troop in this combat',
    missileCost: 1,
    effect: { type: 'custom', id: 'extra_defender_loss' },
  },
};

/**
 * Get available missile powers
 */
export function getAvailableMissilePowers(): MissilePower[] {
  return Object.values(MISSILE_POWERS);
}

/**
 * Check if faction can gain a missile power
 */
export function canGainMissilePower(
  hasEmptyBrownSlot: boolean,
  earnedStarThisGame: boolean,
  isStartingToken: boolean
): boolean {
  // Must have empty brown slot
  if (!hasEmptyBrownSlot) {
    return false;
  }
  
  // Must earn a star during the game (not starting token)
  if (!earnedStarThisGame || isStartingToken) {
    return false;
  }
  
  return true;
}

/**
 * Check if a missile power can be used
 */
export function canUseMissilePower(
  power: MissilePower,
  missilesAvailable: number,
  usedPowerThisTurn: boolean
): boolean {
  // Can only use once per turn
  if (usedPowerThisTurn) {
    return false;
  }
  
  // Must have enough missiles
  if (missilesAvailable < power.missileCost) {
    return false;
  }
  
  return true;
}

/**
 * Apply missile power effect
 */
export interface MissilePowerResult {
  missilesUsed: number;
  effect: MissilePowerEffect;
  description: string;
}

export function useMissilePower(
  power: MissilePower
): MissilePowerResult {
  return {
    missilesUsed: power.missileCost,
    effect: power.effect,
    description: power.description,
  };
}

// =============================================================================
// Bringer of Nuclear Fire
// =============================================================================

/**
 * Check if Bringer of Nuclear Fire bonus applies
 * 
 * Rule: At the start of the game, the Bringer of Nuclear Fire faction receives
 * 2 Missile tokens as long as the mutant faction is also playing.
 * These are in addition to any tokens received by the player.
 */
export function createBringerOfNuclearFire(
  factionId: string,
  mutantFactionIsPlaying: boolean
): BringerOfNuclearFireState {
  return {
    factionId,
    bonusMissiles: mutantFactionIsPlaying ? 2 : 0,
  };
}

/**
 * Get starting missiles for Bringer of Nuclear Fire
 */
export function getBringerStartingMissiles(
  state: BringerOfNuclearFireState | null,
  factionId: string
): number {
  if (!state || state.factionId !== factionId) {
    return 0;
  }
  
  return state.bonusMissiles;
}

// =============================================================================
// Three Missiles Event Cards
// =============================================================================

export interface ThreeMissilesEvent {
  id: string;
  name: string;
  description: string;
  effect: ThreeMissilesEventEffect;
  quantity: number;
}

export type ThreeMissilesEventEffect =
  | { type: 'agent_of_chaos'; effect: 'missile_bonus' }
  | { type: 'fallout'; effect: 'spread_fallout' }
  | { type: 'mutants_evolve'; effect: 'mutant_power' };

export const THREE_MISSILES_EVENTS: ThreeMissilesEvent[] = [
  {
    id: 'agent_of_chaos_1',
    name: 'Agent of Chaos',
    description: 'Each player with a missile gains 1 additional missile',
    effect: { type: 'agent_of_chaos', effect: 'missile_bonus' },
    quantity: 3,
  },
  {
    id: 'fallout_1',
    name: 'Fallout',
    description: 'The fallout territory expands to an adjacent territory (if any)',
    effect: { type: 'fallout', effect: 'spread_fallout' },
    quantity: 3,
  },
  {
    id: 'mutants_evolve_1',
    name: 'Mutants Evolve',
    description: 'The mutant faction gains a special power',
    effect: { type: 'mutants_evolve', effect: 'mutant_power' },
    quantity: 2,
  },
];

// =============================================================================
// Nuclear Trigger Detection
// =============================================================================

/**
 * Check if the 3-missile condition was triggered
 */
export function checkThreeMissilesTrigger(
  missilesUsedInCombat: number
): boolean {
  return missilesUsedInCombat >= 3;
}

/**
 * Get the result of triggering 3 missiles
 */
export interface ThreeMissilesTriggerResult {
  triggered: boolean;
  falloutCreated: boolean;
  bringerOfNuclearFireFaction: string | null;
  packShouldUnlock: boolean;
}

export function handleThreeMissilesTrigger(
  missilesUsedInCombat: number,
  _combatTerritoryId: string,
  attackingFactionId: string,
  packAlreadyUnlocked: boolean
): ThreeMissilesTriggerResult {
  const triggered = checkThreeMissilesTrigger(missilesUsedInCombat);
  
  if (!triggered) {
    return {
      triggered: false,
      falloutCreated: false,
      bringerOfNuclearFireFaction: null,
      packShouldUnlock: false,
    };
  }
  
  return {
    triggered: true,
    falloutCreated: true, // Combat territory becomes fallout
    bringerOfNuclearFireFaction: attackingFactionId, // Attacker becomes Bringer
    packShouldUnlock: !packAlreadyUnlocked,
  };
}
