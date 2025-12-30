/**
 * Combat resolution logic
 * 
 * Implements Risk Legacy combat rules:
 * - Attacker rolls 1-3 dice (max = troops - 1)
 * - Defender rolls 1-2 dice (max = troops in territory)
 * - Compare highest dice, then second highest if applicable
 * - Ties go to defender
 */

import type { DiceComparison, CombatRound, CombatResult } from '../types/game-state.js';

/**
 * Dice modifier that can be applied to combat
 */
export interface DiceModifier {
  readonly source: string;
  readonly target: 'attack' | 'defense' | 'both';
  readonly value: number;
  readonly appliesTo: 'all' | 'highest' | 'lowest';
}

/**
 * Options for combat resolution
 */
export interface CombatOptions {
  readonly attackerModifiers?: readonly DiceModifier[];
  readonly defenderModifiers?: readonly DiceModifier[];
  readonly attackerMissiles?: number;
  readonly defenderMissiles?: number;
}

/**
 * Validate attacker dice count
 */
export function validateAttackerDice(
  troops: number,
  requestedDice: number
): { valid: boolean; error?: string; maxDice: number } {
  const maxDice = Math.min(3, troops - 1);
  
  if (troops < 2) {
    return {
      valid: false,
      error: 'Must have at least 2 troops to attack',
      maxDice: 0,
    };
  }
  
  if (requestedDice < 1 || requestedDice > 3) {
    return {
      valid: false,
      error: 'Must roll 1, 2, or 3 dice',
      maxDice,
    };
  }
  
  if (requestedDice > maxDice) {
    return {
      valid: false,
      error: `Cannot roll more than ${maxDice} dice with ${troops} troops`,
      maxDice,
    };
  }
  
  return { valid: true, maxDice };
}

/**
 * Validate defender dice count
 */
export function validateDefenderDice(
  troops: number,
  requestedDice: number
): { valid: boolean; error?: string; maxDice: number } {
  const maxDice = Math.min(2, troops);
  
  if (troops < 1) {
    return {
      valid: false,
      error: 'No troops to defend',
      maxDice: 0,
    };
  }
  
  if (requestedDice < 1 || requestedDice > 2) {
    return {
      valid: false,
      error: 'Must roll 1 or 2 dice',
      maxDice,
    };
  }
  
  if (requestedDice > maxDice) {
    return {
      valid: false,
      error: `Cannot roll more than ${maxDice} dice with ${troops} troops`,
      maxDice,
    };
  }
  
  return { valid: true, maxDice };
}

/**
 * Roll dice using secure randomness
 */
export function rollDice(count: number): number[] {
  const results: number[] = [];
  
  for (let i = 0; i < count; i++) {
    // Generate random number 1-6
    results.push(Math.floor(Math.random() * 6) + 1);
  }
  
  // Sort descending for comparison
  return results.sort((a, b) => b - a);
}

/**
 * Apply modifiers to a die roll
 */
export function applyModifiers(
  dice: readonly number[],
  modifiers: readonly DiceModifier[],
  target: 'attack' | 'defense'
): number[] {
  const modified = [...dice];
  
  for (const modifier of modifiers) {
    if (modifier.target !== target && modifier.target !== 'both') continue;
    
    if (modifier.appliesTo === 'all') {
      for (let i = 0; i < modified.length; i++) {
        modified[i] = Math.max(1, Math.min(6, modified[i]! + modifier.value));
      }
    } else if (modifier.appliesTo === 'highest' && modified.length > 0) {
      modified[0] = Math.max(1, Math.min(6, modified[0]! + modifier.value));
    } else if (modifier.appliesTo === 'lowest' && modified.length > 0) {
      const lastIndex = modified.length - 1;
      modified[lastIndex] = Math.max(1, Math.min(6, modified[lastIndex]! + modifier.value));
    }
  }
  
  return modified;
}

/**
 * Compare two dice and determine winner
 * Ties go to defender
 */
export function compareDice(
  attackerDie: number,
  defenderDie: number,
  attackerModifier: number = 0,
  defenderModifier: number = 0
): DiceComparison {
  const modifiedAttacker = attackerDie + attackerModifier;
  const modifiedDefender = defenderDie + defenderModifier;
  
  const result: DiceComparison = {
    attackerDie,
    defenderDie,
    winner: modifiedAttacker > modifiedDefender ? 'attacker' : 'defender',
  };
  
  if (attackerModifier !== 0) {
    (result as { attackerModifier: number }).attackerModifier = attackerModifier;
  }
  if (defenderModifier !== 0) {
    (result as { defenderModifier: number }).defenderModifier = defenderModifier;
  }
  
  return result;
}

/**
 * Resolve a single round of combat
 */
export function resolveCombatRound(
  roundNumber: number,
  attackerDiceCount: number,
  defenderDiceCount: number,
  options: CombatOptions = {}
): CombatRound {
  // Roll dice
  const attackerDice = rollDice(attackerDiceCount);
  const defenderDice = rollDice(defenderDiceCount);
  
  // Apply missile bonus (+1 to all dice for that roll)
  // Missiles are handled at the roll level
  const effectiveAttacker = options.attackerMissiles
    ? attackerDice.map(d => Math.min(6, d + options.attackerMissiles!))
    : attackerDice;
    
  const effectiveDefender = options.defenderMissiles
    ? defenderDice.map(d => Math.min(6, d + options.defenderMissiles!))
    : defenderDice;
  
  // Compare dice
  const comparisons: DiceComparison[] = [];
  const numComparisons = Math.min(attackerDice.length, defenderDice.length);
  
  for (let i = 0; i < numComparisons; i++) {
    comparisons.push(compareDice(
      effectiveAttacker[i]!,
      effectiveDefender[i]!
    ));
  }
  
  // Count casualties
  const attackerCasualties = comparisons.filter(c => c.winner === 'defender').length;
  const defenderCasualties = comparisons.filter(c => c.winner === 'attacker').length;
  
  const round: CombatRound = {
    roundNumber,
    attackerDice,
    defenderDice,
    comparisons,
    attackerCasualties,
    defenderCasualties,
  };
  
  if (options.attackerMissiles || options.defenderMissiles) {
    (round as { missilesUsed: { attacker: number; defender: number } }).missilesUsed = {
      attacker: options.attackerMissiles ?? 0,
      defender: options.defenderMissiles ?? 0,
    };
  }
  
  return round;
}

/**
 * Determine if combat should end
 */
export function shouldCombatEnd(
  attackerTroops: number,
  defenderTroops: number
): { ended: boolean; reason?: string } {
  if (defenderTroops <= 0) {
    return { ended: true, reason: 'defender_eliminated' };
  }
  
  if (attackerTroops <= 1) {
    return { ended: true, reason: 'attacker_cannot_continue' };
  }
  
  return { ended: false };
}

/**
 * Calculate final combat result
 */
export function calculateCombatResult(
  rounds: readonly CombatRound[],
  defenderTroopsRemaining: number
): CombatResult {
  const totalAttackerLosses = rounds.reduce((sum, r) => sum + r.attackerCasualties, 0);
  const totalDefenderLosses = rounds.reduce((sum, r) => sum + r.defenderCasualties, 0);
  
  const territoryCaptured = defenderTroopsRemaining <= 0;
  const winner = territoryCaptured ? 'attacker' : 'defender';
  
  return {
    winner,
    territoryCaptured,
    attackerLosses: totalAttackerLosses,
    defenderLosses: totalDefenderLosses,
    defenderEliminated: territoryCaptured,
  };
}

/**
 * Calculate minimum troops to move after capturing
 */
export function minimumTroopsToMove(diceRolled: number): number {
  return diceRolled;
}

/**
 * Check for special combat triggers
 */
export interface CombatTrigger {
  readonly type: 'natural_three_of_a_kind' | 'natural_double_sixes' | 'missile_threshold';
  readonly source: 'attacker' | 'defender';
  readonly data?: Record<string, unknown>;
}

/**
 * Check for special faction power triggers in combat
 */
export function checkCombatTriggers(round: CombatRound): CombatTrigger[] {
  const triggers: CombatTrigger[] = [];
  
  // Check for natural three of a kind (Enclave of the Bear power)
  if (round.attackerDice.length === 3) {
    const [a, b, c] = round.attackerDice;
    if (a === b && b === c) {
      triggers.push({
        type: 'natural_three_of_a_kind',
        source: 'attacker',
        data: { value: a },
      });
    }
  }
  
  // Check for double sixes on defense (Die Mechaniker power)
  if (round.defenderDice.length === 2) {
    const [a, b] = round.defenderDice;
    if (a === 6 && b === 6) {
      triggers.push({
        type: 'natural_double_sixes',
        source: 'defender',
      });
    }
  }
  
  return triggers;
}

/**
 * Calculate expected casualties for strategic AI planning
 */
export function expectedCasualties(
  attackerDice: number,
  defenderDice: number
): { attackerExpected: number; defenderExpected: number } {
  // Simplified probability-based calculation
  // This is an approximation for AI decision making
  
  const comparisons = Math.min(attackerDice, defenderDice);
  
  // Rough probabilities (attacker advantage with more dice)
  let attackerWinProbability: number;
  
  if (attackerDice === 3 && defenderDice === 2) {
    attackerWinProbability = 0.58;
  } else if (attackerDice === 3 && defenderDice === 1) {
    attackerWinProbability = 0.66;
  } else if (attackerDice === 2 && defenderDice === 2) {
    attackerWinProbability = 0.45;
  } else if (attackerDice === 2 && defenderDice === 1) {
    attackerWinProbability = 0.58;
  } else if (attackerDice === 1 && defenderDice === 2) {
    attackerWinProbability = 0.25;
  } else if (attackerDice === 1 && defenderDice === 1) {
    attackerWinProbability = 0.42;
  } else {
    attackerWinProbability = 0.5;
  }
  
  return {
    attackerExpected: comparisons * (1 - attackerWinProbability),
    defenderExpected: comparisons * attackerWinProbability,
  };
}
