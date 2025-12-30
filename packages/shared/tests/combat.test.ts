/**
 * Combat logic tests
 */

import { describe, expect, test } from 'bun:test';
import {
  validateAttackerDice,
  validateDefenderDice,
  compareDice,
  resolveCombatRound,
  shouldCombatEnd,
  calculateCombatResult,
  minimumTroopsToMove,
  checkCombatTriggers,
} from '../src/logic/combat.js';

describe('validateAttackerDice', () => {
  test('allows 1-3 dice with enough troops', () => {
    expect(validateAttackerDice(4, 3).valid).toBe(true);
    expect(validateAttackerDice(4, 2).valid).toBe(true);
    expect(validateAttackerDice(4, 1).valid).toBe(true);
  });

  test('rejects attack with less than 2 troops', () => {
    expect(validateAttackerDice(1, 1).valid).toBe(false);
  });

  test('rejects more dice than troops - 1', () => {
    expect(validateAttackerDice(2, 2).valid).toBe(false);
    expect(validateAttackerDice(3, 3).valid).toBe(false);
  });

  test('maxDice is troops - 1, capped at 3', () => {
    expect(validateAttackerDice(2, 1).maxDice).toBe(1);
    expect(validateAttackerDice(3, 1).maxDice).toBe(2);
    expect(validateAttackerDice(4, 1).maxDice).toBe(3);
    expect(validateAttackerDice(10, 1).maxDice).toBe(3);
  });
});

describe('validateDefenderDice', () => {
  test('allows 1-2 dice with enough troops', () => {
    expect(validateDefenderDice(2, 2).valid).toBe(true);
    expect(validateDefenderDice(2, 1).valid).toBe(true);
  });

  test('rejects defense with 0 troops', () => {
    expect(validateDefenderDice(0, 1).valid).toBe(false);
  });

  test('rejects more dice than troops', () => {
    expect(validateDefenderDice(1, 2).valid).toBe(false);
  });

  test('maxDice is troops, capped at 2', () => {
    expect(validateDefenderDice(1, 1).maxDice).toBe(1);
    expect(validateDefenderDice(2, 1).maxDice).toBe(2);
    expect(validateDefenderDice(5, 1).maxDice).toBe(2);
  });
});

describe('compareDice', () => {
  test('higher attacker die wins', () => {
    const result = compareDice(6, 5);
    expect(result.winner).toBe('attacker');
  });

  test('higher defender die wins', () => {
    const result = compareDice(3, 5);
    expect(result.winner).toBe('defender');
  });

  test('ties go to defender', () => {
    const result = compareDice(4, 4);
    expect(result.winner).toBe('defender');
  });

  test('applies modifiers correctly', () => {
    // 3 + 2 = 5 vs 4 + 0 = 4, attacker wins
    const result = compareDice(3, 4, 2, 0);
    expect(result.winner).toBe('attacker');
    expect(result.attackerModifier).toBe(2);
  });
});

describe('resolveCombatRound', () => {
  test('returns correct number of comparisons', () => {
    const round = resolveCombatRound(1, 3, 2);
    expect(round.comparisons.length).toBe(2); // min(3, 2)
  });

  test('casualties sum matches comparison results', () => {
    const round = resolveCombatRound(1, 2, 2);
    const expectedAttackerCasualties = round.comparisons.filter(c => c.winner === 'defender').length;
    const expectedDefenderCasualties = round.comparisons.filter(c => c.winner === 'attacker').length;
    
    expect(round.attackerCasualties).toBe(expectedAttackerCasualties);
    expect(round.defenderCasualties).toBe(expectedDefenderCasualties);
  });

  test('dice are sorted descending', () => {
    const round = resolveCombatRound(1, 3, 2);
    
    // Attacker dice should be sorted
    for (let i = 0; i < round.attackerDice.length - 1; i++) {
      expect(round.attackerDice[i]).toBeGreaterThanOrEqual(round.attackerDice[i + 1]!);
    }
    
    // Defender dice should be sorted
    for (let i = 0; i < round.defenderDice.length - 1; i++) {
      expect(round.defenderDice[i]).toBeGreaterThanOrEqual(round.defenderDice[i + 1]!);
    }
  });
});

describe('shouldCombatEnd', () => {
  test('ends when defender eliminated', () => {
    const result = shouldCombatEnd(5, 0);
    expect(result.ended).toBe(true);
    expect(result.reason).toBe('defender_eliminated');
  });

  test('ends when attacker has only 1 troop', () => {
    const result = shouldCombatEnd(1, 3);
    expect(result.ended).toBe(true);
    expect(result.reason).toBe('attacker_cannot_continue');
  });

  test('continues when both have troops', () => {
    const result = shouldCombatEnd(3, 2);
    expect(result.ended).toBe(false);
  });
});

describe('calculateCombatResult', () => {
  test('attacker wins when territory captured', () => {
    const rounds = [
      { roundNumber: 1, attackerDice: [6], defenderDice: [3], comparisons: [], attackerCasualties: 0, defenderCasualties: 1 },
    ];
    
    const result = calculateCombatResult(rounds, 0);
    expect(result.winner).toBe('attacker');
    expect(result.territoryCaptured).toBe(true);
  });

  test('defender wins when troops remain', () => {
    const rounds = [
      { roundNumber: 1, attackerDice: [3], defenderDice: [6], comparisons: [], attackerCasualties: 1, defenderCasualties: 0 },
    ];
    
    const result = calculateCombatResult(rounds, 2);
    expect(result.winner).toBe('defender');
    expect(result.territoryCaptured).toBe(false);
  });
});

describe('minimumTroopsToMove', () => {
  test('equals dice rolled', () => {
    expect(minimumTroopsToMove(1)).toBe(1);
    expect(minimumTroopsToMove(2)).toBe(2);
    expect(minimumTroopsToMove(3)).toBe(3);
  });
});

describe('checkCombatTriggers', () => {
  test('detects three of a kind', () => {
    const round = {
      roundNumber: 1,
      attackerDice: [5, 5, 5],
      defenderDice: [3, 2],
      comparisons: [],
      attackerCasualties: 0,
      defenderCasualties: 2,
    };
    
    const triggers = checkCombatTriggers(round);
    expect(triggers.some(t => t.type === 'natural_three_of_a_kind')).toBe(true);
  });

  test('detects double sixes on defense', () => {
    const round = {
      roundNumber: 1,
      attackerDice: [5, 4, 3],
      defenderDice: [6, 6],
      comparisons: [],
      attackerCasualties: 2,
      defenderCasualties: 0,
    };
    
    const triggers = checkCombatTriggers(round);
    expect(triggers.some(t => t.type === 'natural_double_sixes')).toBe(true);
  });
});
