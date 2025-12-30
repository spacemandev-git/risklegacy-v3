/**
 * Secure Dice Rolling
 * 
 * Uses Bun's crypto API for cryptographically secure randomness.
 * This ensures fair dice rolls that cannot be predicted.
 */

/**
 * Roll a single die (1-6) using crypto-secure randomness
 */
export function rollDie(): number {
  // Use crypto.getRandomValues for secure randomness
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  
  // Convert to 1-6 range without bias
  // We use rejection sampling to avoid modulo bias
  const max = Math.floor(0xFFFFFFFF / 6) * 6;
  let value = array[0]!;
  
  while (value >= max) {
    crypto.getRandomValues(array);
    value = array[0]!;
  }
  
  return (value % 6) + 1;
}

/**
 * Roll multiple dice, returning sorted (descending) results
 */
export function rollDice(count: number): number[] {
  if (count < 1 || count > 3) {
    throw new Error('Must roll 1-3 dice');
  }
  
  const results: number[] = [];
  for (let i = 0; i < count; i++) {
    results.push(rollDie());
  }
  
  // Sort descending for combat comparison
  return results.sort((a, b) => b - a);
}

/**
 * Roll attacker dice with validation
 */
export function rollAttackerDice(
  troopsInTerritory: number,
  requestedDice: number
): { dice: number[]; error?: string } {
  // Must have at least 2 troops to attack (1 stays behind)
  if (troopsInTerritory < 2) {
    return { dice: [], error: 'Must have at least 2 troops to attack' };
  }
  
  // Maximum dice is min(3, troops - 1)
  const maxDice = Math.min(3, troopsInTerritory - 1);
  
  if (requestedDice < 1 || requestedDice > 3) {
    return { dice: [], error: 'Must roll 1, 2, or 3 dice' };
  }
  
  if (requestedDice > maxDice) {
    return { dice: [], error: `Can only roll up to ${maxDice} dice with ${troopsInTerritory} troops` };
  }
  
  return { dice: rollDice(requestedDice) };
}

/**
 * Roll defender dice with validation
 */
export function rollDefenderDice(
  troopsInTerritory: number,
  requestedDice: number
): { dice: number[]; error?: string } {
  // Must have at least 1 troop to defend
  if (troopsInTerritory < 1) {
    return { dice: [], error: 'No troops to defend' };
  }
  
  // Maximum dice is min(2, troops)
  const maxDice = Math.min(2, troopsInTerritory);
  
  if (requestedDice < 1 || requestedDice > 2) {
    return { dice: [], error: 'Must roll 1 or 2 dice' };
  }
  
  if (requestedDice > maxDice) {
    return { dice: [], error: `Can only roll up to ${maxDice} dice with ${troopsInTerritory} troops` };
  }
  
  return { dice: rollDice(requestedDice) };
}

/**
 * Apply missile bonus to dice
 * Each missile adds +1 to all dice for that roll
 */
export function applyMissileBonus(dice: number[], missileCount: number): number[] {
  if (missileCount <= 0) return dice;
  
  return dice.map(die => Math.min(6, die + missileCount));
}

/**
 * Compare dice and return casualties
 */
export function compareDice(
  attackerDice: number[],
  defenderDice: number[],
  attackerMissiles: number = 0,
  defenderMissiles: number = 0
): {
  comparisons: Array<{
    attackerDie: number;
    defenderDie: number;
    winner: 'attacker' | 'defender';
    attackerBonus: number;
    defenderBonus: number;
  }>;
  attackerCasualties: number;
  defenderCasualties: number;
} {
  // Apply missile bonuses
  const effectiveAttacker = applyMissileBonus(attackerDice, attackerMissiles);
  const effectiveDefender = applyMissileBonus(defenderDice, defenderMissiles);
  
  // Compare highest dice first, then second highest
  const numComparisons = Math.min(attackerDice.length, defenderDice.length);
  const comparisons: Array<{
    attackerDie: number;
    defenderDie: number;
    winner: 'attacker' | 'defender';
    attackerBonus: number;
    defenderBonus: number;
  }> = [];
  
  let attackerCasualties = 0;
  let defenderCasualties = 0;
  
  for (let i = 0; i < numComparisons; i++) {
    const attackerValue = effectiveAttacker[i]!;
    const defenderValue = effectiveDefender[i]!;
    
    // Attacker must beat defender (ties go to defender)
    const winner: 'attacker' | 'defender' = attackerValue > defenderValue ? 'attacker' : 'defender';
    
    if (winner === 'attacker') {
      defenderCasualties++;
    } else {
      attackerCasualties++;
    }
    
    comparisons.push({
      attackerDie: attackerDice[i]!,
      defenderDie: defenderDice[i]!,
      winner,
      attackerBonus: attackerMissiles,
      defenderBonus: defenderMissiles,
    });
  }
  
  return {
    comparisons,
    attackerCasualties,
    defenderCasualties,
  };
}

/**
 * Check for special dice combinations (for faction powers)
 */
export function checkSpecialRolls(dice: number[]): {
  isThreeOfAKind: boolean;
  isDoubleSixes: boolean;
  value: number | null;
} {
  if (dice.length === 3) {
    const [a, b, c] = dice;
    if (a === b && b === c && a !== undefined) {
      return { isThreeOfAKind: true, isDoubleSixes: false, value: a };
    }
  }
  
  if (dice.length === 2) {
    const [a, b] = dice;
    if (a === 6 && b === 6) {
      return { isThreeOfAKind: false, isDoubleSixes: true, value: null };
    }
  }
  
  return { isThreeOfAKind: false, isDoubleSixes: false, value: null };
}

/**
 * Generate dice roll statistics for display
 */
export function getDiceStats(dice: number[]): {
  sum: number;
  highest: number;
  lowest: number;
  doubles: boolean;
  triples: boolean;
} {
  if (dice.length === 0) {
    return { sum: 0, highest: 0, lowest: 0, doubles: false, triples: false };
  }
  
  const sum = dice.reduce((a, b) => a + b, 0);
  const highest = Math.max(...dice);
  const lowest = Math.min(...dice);
  
  // Check for doubles/triples
  const counts = new Map<number, number>();
  for (const die of dice) {
    counts.set(die, (counts.get(die) || 0) + 1);
  }
  
  let doubles = false;
  let triples = false;
  for (const count of counts.values()) {
    if (count >= 2) doubles = true;
    if (count >= 3) triples = true;
  }
  
  return { sum, highest, lowest, doubles, triples };
}
