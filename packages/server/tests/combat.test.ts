/**
 * Combat System Tests
 * 
 * Tests for dice rolling, combat resolution, and faction powers.
 */

import { describe, test, expect } from 'bun:test';
import {
  rollDie,
  rollDice,
  rollAttackerDice,
  rollDefenderDice,
  applyMissileBonus,
  compareDice,
  checkSpecialRolls,
  getDiceStats,
} from '../src/game/combat/dice.js';
import {
  getAttackModifiers,
  getDefenseModifiers,
  canUseDefensiveMissile,
  getScarCombatModifiers,
  applyModifiersToDice,
} from '../src/game/combat/powers.js';
import {
  declareAttack,
  resolveCombatRound,
  endCombat,
  retreatFromCombat,
  canPlayerAttack,
} from '../src/game/combat/service.js';
import type { MutableGameState } from '../src/game/state-machine.js';
import type { CampaignFaction, Scar } from '@risklegacy/shared';

// =============================================================================
// Test Helpers
// =============================================================================

function createTestGameState(): MutableGameState {
  const now = new Date();
  return {
    id: 'test-game',
    campaignId: 'test-campaign',
    phase: 'playing',
    turnPhase: 'attack',
    turnNumber: 1,
    currentPlayerId: 'player-1',
    players: new Map([
      ['player-1', {
        playerId: 'player-1',
        faction: {
          id: 'khan',
          name: 'Khan Industries',
          namespace: 'khan',
          troopImage: '',
          threeImage: '',
          hqImage: '',
          starterPowers: [] as any,
          unlockedPowers: [],
          chosenPower: { id: 'khan-power-2', namespace: 'khan', description: '+1 to highest attack die', type: 'starter' as const },
          earnedPowers: [],
        } as CampaignFaction,
        color: '#ff0000',
        troopReserve: 0,
        stars: 0,
        cards: [],
        missions: [],
        missiles: 2,
        isEliminated: false,
        turnOrder: 0,
        canRejoin: false,
      }],
      ['player-2', {
        playerId: 'player-2',
        faction: {
          id: 'enclave',
          name: 'Enclave of the Bear',
          namespace: 'enclave',
          troopImage: '',
          threeImage: '',
          hqImage: '',
          starterPowers: [] as any,
          unlockedPowers: [],
          chosenPower: { id: 'enclave-power-1', namespace: 'enclave', description: '+1 defense', type: 'starter' as const },
          earnedPowers: [],
        } as CampaignFaction,
        color: '#00ff00',
        troopReserve: 0,
        stars: 0,
        cards: [],
        missions: [],
        missiles: 1,
        isEliminated: false,
        turnOrder: 1,
        canRejoin: false,
      }],
    ]),
    turnOrder: ['player-1', 'player-2'],
    eliminatedPlayers: [],
    territories: new Map([
      ['north-america-alaska', {
        territoryId: 'north-america-alaska',
        owner: 'player-1',
        troops: 5,
      }],
      ['north-america-northwest-territory', {
        territoryId: 'north-america-northwest-territory',
        owner: 'player-2',
        troops: 3,
      }],
      ['north-america-alberta', {
        territoryId: 'north-america-alberta',
        owner: 'player-1',
        troops: 2,
      }],
    ]),
    continents: new Map(),
    combat: null,
    recruitment: null,
    troopsToPlace: 0,
    territoryDeckSize: 42,
    territoryDiscardSize: 0,
    starsToWin: 4,
    winner: null,
    createdAt: now,
    updatedAt: now,
    lastActionAt: now,
  };
}

// =============================================================================
// Dice Rolling Tests
// =============================================================================

describe('Dice Rolling', () => {
  test('rollDie returns value between 1 and 6', () => {
    for (let i = 0; i < 100; i++) {
      const result = rollDie();
      expect(result).toBeGreaterThanOrEqual(1);
      expect(result).toBeLessThanOrEqual(6);
    }
  });

  test('rollDice returns sorted array descending', () => {
    for (let i = 0; i < 50; i++) {
      const dice = rollDice(3);
      expect(dice).toHaveLength(3);
      expect(dice[0]).toBeGreaterThanOrEqual(dice[1]!);
      expect(dice[1]).toBeGreaterThanOrEqual(dice[2]!);
    }
  });

  test('rollAttackerDice validates troop count', () => {
    // Can't attack with 1 troop
    const result1 = rollAttackerDice(1, 1);
    expect(result1.error).toBeDefined();

    // Can attack with 2 troops (max 1 die)
    const result2 = rollAttackerDice(2, 1);
    expect(result2.dice).toHaveLength(1);

    // Can't roll more dice than troops - 1
    const result3 = rollAttackerDice(3, 3);
    expect(result3.error).toBeDefined();

    // Valid roll
    const result4 = rollAttackerDice(5, 3);
    expect(result4.dice).toHaveLength(3);
  });

  test('rollDefenderDice validates troop count', () => {
    // Can defend with 1 troop (max 1 die)
    const result1 = rollDefenderDice(1, 1);
    expect(result1.dice).toHaveLength(1);

    // Can roll 2 dice with 2+ troops
    const result2 = rollDefenderDice(3, 2);
    expect(result2.dice).toHaveLength(2);

    // Can't roll more than 2 dice
    const result3 = rollDefenderDice(5, 3 as any);
    expect(result3.error).toBeDefined();
  });

  test('applyMissileBonus adds to dice values', () => {
    const dice = [5, 3, 1];
    const boosted = applyMissileBonus(dice, 1);
    
    expect(boosted[0]).toBe(6); // 5+1 = 6
    expect(boosted[1]).toBe(4); // 3+1 = 4
    expect(boosted[2]).toBe(2); // 1+1 = 2
  });

  test('applyMissileBonus caps at 6', () => {
    const dice = [6, 5, 4];
    const boosted = applyMissileBonus(dice, 2);
    
    expect(boosted[0]).toBe(6); // Capped at 6
    expect(boosted[1]).toBe(6); // Capped at 6
    expect(boosted[2]).toBe(6); // Capped at 6
  });
});

// =============================================================================
// Dice Comparison Tests
// =============================================================================

describe('Dice Comparison', () => {
  test('attacker wins with higher die', () => {
    const result = compareDice([6], [5]);
    
    expect(result.comparisons).toHaveLength(1);
    expect(result.comparisons[0]!.winner).toBe('attacker');
    expect(result.attackerCasualties).toBe(0);
    expect(result.defenderCasualties).toBe(1);
  });

  test('defender wins ties', () => {
    const result = compareDice([5], [5]);
    
    expect(result.comparisons[0]!.winner).toBe('defender');
    expect(result.attackerCasualties).toBe(1);
    expect(result.defenderCasualties).toBe(0);
  });

  test('compares multiple dice pairs', () => {
    // Attacker: 6, 4; Defender: 5, 5
    // First comparison: 6 > 5 (attacker wins)
    // Second comparison: 4 < 5 (defender wins)
    const result = compareDice([6, 4], [5, 5]);
    
    expect(result.comparisons).toHaveLength(2);
    expect(result.attackerCasualties).toBe(1);
    expect(result.defenderCasualties).toBe(1);
  });

  test('only compares minimum dice count', () => {
    // Attacker: 6, 5, 4; Defender: 3
    // Only first comparison counts
    const result = compareDice([6, 5, 4], [3]);
    
    expect(result.comparisons).toHaveLength(1);
    expect(result.defenderCasualties).toBe(1);
    expect(result.attackerCasualties).toBe(0);
  });

  test('applies missile bonuses', () => {
    // Attacker: 4 (+1 missile = 5); Defender: 5
    // 5 vs 5 = tie, defender wins
    const result = compareDice([4], [5], 1, 0);
    expect(result.comparisons[0]!.winner).toBe('defender');

    // Attacker: 4 (+2 missiles = 6); Defender: 5
    // 6 vs 5 = attacker wins
    const result2 = compareDice([4], [5], 2, 0);
    expect(result2.comparisons[0]!.winner).toBe('attacker');
  });
});

// =============================================================================
// Special Rolls Tests
// =============================================================================

describe('Special Rolls', () => {
  test('detects three of a kind', () => {
    const result = checkSpecialRolls([5, 5, 5]);
    expect(result.isThreeOfAKind).toBe(true);
    expect(result.value).toBe(5);
  });

  test('detects double sixes', () => {
    const result = checkSpecialRolls([6, 6]);
    expect(result.isDoubleSixes).toBe(true);
  });

  test('returns false for normal rolls', () => {
    const result = checkSpecialRolls([6, 5, 4]);
    expect(result.isThreeOfAKind).toBe(false);
    expect(result.isDoubleSixes).toBe(false);
  });
});

// =============================================================================
// Dice Stats Tests
// =============================================================================

describe('Dice Stats', () => {
  test('calculates sum, highest, lowest', () => {
    const stats = getDiceStats([6, 4, 2]);
    
    expect(stats.sum).toBe(12);
    expect(stats.highest).toBe(6);
    expect(stats.lowest).toBe(2);
  });

  test('detects doubles and triples', () => {
    expect(getDiceStats([5, 5, 3]).doubles).toBe(true);
    expect(getDiceStats([5, 5, 5]).triples).toBe(true);
    expect(getDiceStats([6, 5, 4]).doubles).toBe(false);
  });
});

// =============================================================================
// Faction Powers Tests
// =============================================================================

describe('Faction Powers', () => {
  test('gets attack modifiers for Khan Industries', () => {
    const faction: CampaignFaction = {
      id: 'khan',
      name: 'Khan Industries',
      namespace: 'khan',
      troopImage: '',
      threeImage: '',
      hqImage: '',
      starterPowers: [] as any,
      unlockedPowers: [],
      chosenPower: { id: 'khan-power-2', namespace: 'khan', description: '+1 to highest attack die', type: 'starter' },
      earnedPowers: [],
    };

    const modifiers = getAttackModifiers(faction);
    expect(modifiers.length).toBeGreaterThan(0);
    expect(modifiers[0]!.type).toBe('attack');
  });

  test('gets defense modifiers for Enclave', () => {
    const faction: CampaignFaction = {
      id: 'enclave',
      name: 'Enclave of the Bear',
      namespace: 'enclave',
      troopImage: '',
      threeImage: '',
      hqImage: '',
      starterPowers: [] as any,
      unlockedPowers: [],
      chosenPower: { id: 'enclave-power-1', namespace: 'enclave', description: '+1 defense', type: 'starter' },
      earnedPowers: [],
    };

    const modifiers = getDefenseModifiers(faction);
    expect(modifiers.length).toBeGreaterThan(0);
    expect(modifiers[0]!.type).toBe('defense');
  });

  test('Die Mechaniker can use defensive missiles', () => {
    const mechaniker: CampaignFaction = {
      id: 'mechaniker',
      name: 'Die Mechaniker',
      namespace: 'mechaniker',
      troopImage: '',
      threeImage: '',
      hqImage: '',
      starterPowers: [] as any,
      unlockedPowers: [],
      chosenPower: { id: 'mechaniker-power-1', namespace: 'mechaniker', description: 'Defensive missiles', type: 'starter' },
      earnedPowers: [],
    };

    expect(canUseDefensiveMissile(mechaniker)).toBe(true);
  });

  test('other factions cannot use defensive missiles', () => {
    const khan: CampaignFaction = {
      id: 'khan',
      name: 'Khan Industries',
      namespace: 'khan',
      troopImage: '',
      threeImage: '',
      hqImage: '',
      starterPowers: [] as any,
      unlockedPowers: [],
      chosenPower: { id: 'khan-power-1', namespace: 'khan', description: 'Maneuver', type: 'starter' },
      earnedPowers: [],
    };

    expect(canUseDefensiveMissile(khan)).toBe(false);
  });
});

// =============================================================================
// Scar Effects Tests
// =============================================================================

describe('Scar Effects', () => {
  test('bunker adds defense bonus', () => {
    const bunkerScar: Scar = {
      id: 'bunker',
      name: 'Bunker',
      description: '+1 to defense',
      effect: { type: 'bunker' },
    };

    const modifiers = getScarCombatModifiers(bunkerScar);
    expect(modifiers.length).toBe(1);
    expect(modifiers[0]!.type).toBe('defense');
    expect(modifiers[0]!.value).toBe(1);
  });

  test('ammo shortage reduces attack', () => {
    const ammoScar: Scar = {
      id: 'ammo-shortage',
      name: 'Ammo Shortage',
      description: '-1 to all attack dice',
      effect: { type: 'ammo_shortage' },
    };

    const modifiers = getScarCombatModifiers(ammoScar);
    expect(modifiers.length).toBe(1);
    expect(modifiers[0]!.type).toBe('attack');
    expect(modifiers[0]!.value).toBe(-1);
  });
});

// =============================================================================
// Modifier Application Tests
// =============================================================================

describe('Modifier Application', () => {
  test('applies modifier to all dice', () => {
    const dice = [5, 4, 3];
    const modifiers = [{ source: 'test', type: 'attack' as const, value: 1, appliesTo: 'all' as const, description: 'test' }];
    
    const result = applyModifiersToDice(dice, modifiers);
    expect(result).toEqual([6, 5, 4]);
  });

  test('applies modifier to highest die only', () => {
    const dice = [5, 4, 3];
    const modifiers = [{ source: 'test', type: 'attack' as const, value: 1, appliesTo: 'highest' as const, description: 'test' }];
    
    const result = applyModifiersToDice(dice, modifiers);
    expect(result).toEqual([6, 4, 3]);
  });

  test('applies modifier to lowest die only', () => {
    const dice = [5, 4, 3];
    const modifiers = [{ source: 'test', type: 'attack' as const, value: 1, appliesTo: 'lowest' as const, description: 'test' }];
    
    const result = applyModifiersToDice(dice, modifiers);
    expect(result).toEqual([5, 4, 4]);
  });

  test('clamps values between 1 and 6', () => {
    const dice = [6, 1];
    const modifiers = [{ source: 'test', type: 'attack' as const, value: 2, appliesTo: 'all' as const, description: 'test' }];
    
    const result = applyModifiersToDice(dice, modifiers);
    expect(result).toEqual([6, 3]); // 6 capped, 1+2=3
  });
});

// =============================================================================
// Combat Declaration Tests
// =============================================================================

describe('Combat Declaration', () => {
  test('declares attack successfully', () => {
    const state = createTestGameState();
    
    const result = declareAttack(
      state,
      'player-1',
      'north-america-alaska',
      'north-america-northwest-territory'
    );

    expect(result.success).toBe(true);
    expect(result.combat).toBeDefined();
    expect(result.combat!.attackerId).toBe('player-1');
    expect(result.combat!.defenderId).toBe('player-2');
    expect(result.maxAttackerDice).toBe(3);
    expect(result.maxDefenderDice).toBe(2);
  });

  test('rejects attack on own territory', () => {
    const state = createTestGameState();
    
    const result = declareAttack(
      state,
      'player-1',
      'north-america-alaska',
      'north-america-alberta'
    );

    expect(result.success).toBe(false);
    expect(result.error).toContain('own territory');
  });

  test('rejects attack with insufficient troops', () => {
    const state = createTestGameState();
    
    // Set Alaska to only 1 troop
    state.territories.set('north-america-alaska', {
      territoryId: 'north-america-alaska',
      owner: 'player-1',
      troops: 1,
    });
    
    const result = declareAttack(
      state,
      'player-1',
      'north-america-alaska',
      'north-america-northwest-territory'
    );

    expect(result.success).toBe(false);
    expect(result.error).toContain('2 troops');
  });
});

// =============================================================================
// Combat Resolution Tests
// =============================================================================

describe('Combat Resolution', () => {
  test('resolves combat round', () => {
    const state = createTestGameState();
    
    // Declare attack first
    declareAttack(
      state,
      'player-1',
      'north-america-alaska',
      'north-america-northwest-territory'
    );

    const result = resolveCombatRound(state, 3, 2);
    
    if ('error' in result) {
      throw new Error(result.error);
    }

    expect(result.round.roundNumber).toBe(1);
    expect(result.round.attackerDice).toHaveLength(3);
    expect(result.round.defenderDice).toHaveLength(2);
    expect(result.round.comparisons).toHaveLength(2);
  });

  test('tracks casualties across rounds', () => {
    const state = createTestGameState();
    
    // Give attacker more troops for sustained combat
    state.territories.set('north-america-alaska', {
      territoryId: 'north-america-alaska',
      owner: 'player-1',
      troops: 10,
    });
    
    declareAttack(
      state,
      'player-1',
      'north-america-alaska',
      'north-america-northwest-territory'
    );

    // First round
    const result1 = resolveCombatRound(state, 3, 2);
    if ('error' in result1) throw new Error(result1.error);
    expect(result1.round.roundNumber).toBe(1);
    
    // If combat hasn't ended, do another round
    if (!result1.combatEnded && state.combat!.attackerTroops >= 1) {
      const diceCount = Math.min(3, state.combat!.attackerTroops) as 1 | 2 | 3;
      const result2 = resolveCombatRound(state, diceCount, 1);
      if ('error' in result2) throw new Error(result2.error);
      expect(result2.round.roundNumber).toBe(2);
    }
  });
});

// =============================================================================
// Combat End Tests
// =============================================================================

describe('Combat End', () => {
  test('ends combat with retreat', () => {
    const state = createTestGameState();
    
    declareAttack(
      state,
      'player-1',
      'north-america-alaska',
      'north-america-northwest-territory'
    );

    resolveCombatRound(state, 3, 2);
    
    const result = retreatFromCombat(state);
    
    expect(result.success).toBe(true);
    expect(state.combat?.isActive).toBe(false);
    expect(state.combat?.result?.winner).toBe('defender');
  });
});

// =============================================================================
// Can Attack Tests
// =============================================================================

describe('Can Attack', () => {
  test('player can attack during attack phase', () => {
    const state = createTestGameState();
    
    expect(canPlayerAttack(state, 'player-1')).toBe(true);
  });

  test('player cannot attack outside attack phase', () => {
    const state = createTestGameState();
    state.turnPhase = 'recruit';
    
    expect(canPlayerAttack(state, 'player-1')).toBe(false);
  });

  test('player cannot attack when not their turn', () => {
    const state = createTestGameState();
    
    expect(canPlayerAttack(state, 'player-2')).toBe(false);
  });

  test('player cannot attack during active combat', () => {
    const state = createTestGameState();
    
    declareAttack(
      state,
      'player-1',
      'north-america-alaska',
      'north-america-northwest-territory'
    );
    
    expect(canPlayerAttack(state, 'player-1')).toBe(false);
  });
});
