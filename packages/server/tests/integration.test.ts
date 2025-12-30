/**
 * Server Integration Tests
 * 
 * Tests that verify cross-module integration:
 * - Move logging and querying integration
 * - State machine turn phase transitions
 * - Combat system dice mechanics
 */

import { describe, test, expect, beforeEach } from 'bun:test';

// Game State Machine
import { canTransitionTurnPhase, canTransitionPhase } from '../src/game/state-machine.js';

// History/Move Logging
import { 
  logMove, 
  getGameMoves, 
  clearAllMoveLogs, 
  queryMoves, 
  getPlayerInteractionSummary,
  buildPlayerBehaviorProfile,
  getAllPlayerInteractions,
} from '../src/history/index.js';

// Combat
import { rollDice, compareDice, applyMissileBonus } from '../src/game/combat/dice.js';

// =============================================================================
// Setup
// =============================================================================

beforeEach(() => {
  clearAllMoveLogs();
});

// =============================================================================
// State Machine Integration Tests
// =============================================================================

describe('State Machine Integration', () => {
  describe('Phase Transitions', () => {
    test('game phases transition in correct order', () => {
      // Setup → faction_select
      expect(canTransitionPhase('setup', 'faction_select')).toBe(true);
      
      // faction_select → starting_position
      expect(canTransitionPhase('faction_select', 'starting_position')).toBe(true);
      
      // starting_position → playing
      expect(canTransitionPhase('starting_position', 'playing')).toBe(true);
      
      // playing → game_over
      expect(canTransitionPhase('playing', 'game_over')).toBe(true);
    });
    
    test('cannot skip game phases', () => {
      expect(canTransitionPhase('setup', 'playing')).toBe(false);
      expect(canTransitionPhase('faction_select', 'game_over')).toBe(false);
    });
  });
  
  describe('Turn Phase Transitions', () => {
    test('turn phases transition in correct order', () => {
      // recruit → attack
      expect(canTransitionTurnPhase('recruit', 'attack')).toBe(true);
      
      // attack → maneuver
      expect(canTransitionTurnPhase('attack', 'maneuver')).toBe(true);
      
      // maneuver → end_turn
      expect(canTransitionTurnPhase('maneuver', 'end_turn')).toBe(true);
    });
    
    test('cannot skip phases', () => {
      // Cannot skip attack phase
      expect(canTransitionTurnPhase('recruit', 'maneuver')).toBe(false);
      
      // Cannot skip maneuver phase
      expect(canTransitionTurnPhase('attack', 'end_turn')).toBe(false);
    });
  });
});

// =============================================================================
// Move Logging Integration Tests
// =============================================================================

describe('Move Logging Integration', () => {
  const createBaseState = () => ({
    turn: 1,
    turnPhase: 'attack',
    territories: {},
    players: {
      p1: { id: 'p1', faction: { id: 'f1' }, troops: 10, stars: 0, missiles: 0, cards: [], territories: [], continents: [], isEliminated: false },
      p2: { id: 'p2', faction: { id: 'f2' }, troops: 10, stars: 0, missiles: 0, cards: [], territories: [], continents: [], isEliminated: false },
      p3: { id: 'p3', faction: { id: 'f3' }, troops: 10, stars: 0, missiles: 0, cards: [], territories: [], continents: [], isEliminated: false },
    },
  });
  
  describe('Full Game Logging', () => {
    test('logs complete game sequence', () => {
      const baseState = createBaseState();
      
      // Turn 1: p1 recruits and attacks p2
      logMove({
        gameId: 'game-1',
        campaignId: 'campaign-1',
        moveNumber: 1,
        turnNumber: 1,
        playerId: 'p1',
        playerFaction: 'f1',
        actionType: 'recruit',
        actionData: { troops: 5, territory: 't1' },
        outcome: 'success',
        gameStateBefore: baseState,
        gameStateAfter: baseState,
      });
      
      logMove({
        gameId: 'game-1',
        campaignId: 'campaign-1',
        moveNumber: 2,
        turnNumber: 1,
        playerId: 'p1',
        playerFaction: 'f1',
        actionType: 'attack',
        actionData: { from: 't1', to: 't2' },
        targetPlayerId: 'p2',
        targetFaction: 'f2',
        sourceTerritory: 't1',
        targetTerritory: 't2',
        outcome: 'success',
        combatDetails: {
          attackerDice: [6, 5, 3],
          defenderDice: [4, 2],
          attackerLosses: 0,
          defenderLosses: 2,
          attackerMissiles: 0,
          defenderMissiles: 0,
          territoryCaptured: true,
          defenderEliminated: false,
        },
        gameStateBefore: baseState,
        gameStateAfter: baseState,
      });
      
      // Turn 2: p2 attacks p1
      logMove({
        gameId: 'game-1',
        campaignId: 'campaign-1',
        moveNumber: 3,
        turnNumber: 2,
        playerId: 'p2',
        playerFaction: 'f2',
        actionType: 'attack',
        actionData: { from: 't3', to: 't1' },
        targetPlayerId: 'p1',
        targetFaction: 'f1',
        sourceTerritory: 't3',
        targetTerritory: 't1',
        outcome: 'success',
        gameStateBefore: baseState,
        gameStateAfter: baseState,
      });
      
      const moves = getGameMoves('game-1');
      expect(moves).toHaveLength(3);
    });
    
    test('tracks interactions across multiple games', () => {
      const baseState = createBaseState();
      
      // Game 1: p1 attacks p2 twice
      for (let i = 0; i < 2; i++) {
        logMove({
          gameId: 'game-1',
          campaignId: 'campaign-1',
          moveNumber: i + 1,
          turnNumber: i + 1,
          playerId: 'p1',
          playerFaction: 'f1',
          actionType: 'attack',
          actionData: {},
          targetPlayerId: 'p2',
          targetFaction: 'f2',
          outcome: 'success',
          gameStateBefore: baseState,
          gameStateAfter: baseState,
        });
      }
      
      // Game 2: p1 attacks p2 once more
      logMove({
        gameId: 'game-2',
        campaignId: 'campaign-1',
        moveNumber: 1,
        turnNumber: 1,
        playerId: 'p1',
        playerFaction: 'f1',
        actionType: 'attack',
        actionData: {},
        targetPlayerId: 'p2',
        targetFaction: 'f2',
        outcome: 'success',
        gameStateBefore: baseState,
        gameStateAfter: baseState,
      });
      
      // Query across campaign
      const summary = getPlayerInteractionSummary('p1', 'p2', 'campaign-1');
      expect(summary.attacksByA).toBe(3);
    });
  });
  
  describe('Query Integration', () => {
    test('filters work together correctly', () => {
      const baseState = createBaseState();
      
      // Log varied moves
      for (let i = 1; i <= 10; i++) {
        logMove({
          gameId: 'query-game',
          campaignId: 'query-campaign',
          moveNumber: i,
          turnNumber: Math.ceil(i / 2),
          playerId: i % 3 === 0 ? 'p1' : i % 3 === 1 ? 'p2' : 'p3',
          playerFaction: `f${(i % 3) || 3}`,
          actionType: i % 4 === 0 ? 'recruit' : 'attack',
          actionData: {},
          targetPlayerId: i % 4 !== 0 ? 'p1' : undefined,
          outcome: 'success',
          gameStateBefore: baseState,
          gameStateAfter: baseState,
        });
      }
      
      // Query attacks by p2 against p1
      const p2Attacks = queryMoves({
        gameId: 'query-game',
        playerId: 'p2',
        targetPlayerId: 'p1',
        actionType: 'attack',
      });
      
      expect(p2Attacks.moves.every(m => m.playerId === 'p2')).toBe(true);
      expect(p2Attacks.moves.every(m => m.actionType === 'attack')).toBe(true);
    });
    
    test('pagination works correctly', () => {
      const baseState = createBaseState();
      
      // Log 20 moves
      for (let i = 1; i <= 20; i++) {
        logMove({
          gameId: 'pagination-game',
          campaignId: 'pagination-campaign',
          moveNumber: i,
          turnNumber: i,
          playerId: 'p1',
          playerFaction: 'f1',
          actionType: 'recruit',
          actionData: {},
          outcome: 'success',
          gameStateBefore: baseState,
          gameStateAfter: baseState,
        });
      }
      
      const page1 = queryMoves(
        { gameId: 'pagination-game' },
        { limit: 5, offset: 0 }
      );
      const page2 = queryMoves(
        { gameId: 'pagination-game' },
        { limit: 5, offset: 5 }
      );
      
      expect(page1.moves).toHaveLength(5);
      expect(page2.moves).toHaveLength(5);
      expect(page1.hasMore).toBe(true);
      expect(page1.total).toBe(20);
      
      // Ensure different moves
      const page1Ids = new Set(page1.moves.map(m => m.id));
      for (const move of page2.moves) {
        expect(page1Ids.has(move.id)).toBe(false);
      }
    });
  });
  
  describe('Behavior Profile Integration', () => {
    test('builds accurate player profile', () => {
      const baseState = createBaseState();
      
      // p1 makes many attacks (aggressive player)
      for (let i = 1; i <= 10; i++) {
        logMove({
          gameId: `profile-game-${Math.ceil(i / 5)}`,
          campaignId: 'profile-campaign',
          moveNumber: i,
          turnNumber: i,
          playerId: 'p1',
          playerFaction: 'f1',
          actionType: i % 5 === 0 ? 'recruit' : 'attack',
          actionData: {},
          targetPlayerId: i % 5 !== 0 ? 'p2' : undefined,
          outcome: 'success',
          gameStateBefore: baseState,
          gameStateAfter: baseState,
        });
      }
      
      const profile = buildPlayerBehaviorProfile('p1', 'profile-campaign');
      
      expect(profile.gamesAnalyzed).toBe(2);
      expect(profile.favoriteTargets).toContain('p2');
      expect(profile.aggressionLevel).toBeGreaterThan(0);
    });
    
    test('tracks all player interactions', () => {
      const baseState = createBaseState();
      
      // p1 attacks multiple players
      logMove({
        gameId: 'multi-game',
        campaignId: 'multi-campaign',
        moveNumber: 1,
        turnNumber: 1,
        playerId: 'p1',
        playerFaction: 'f1',
        actionType: 'attack',
        actionData: {},
        targetPlayerId: 'p2',
        outcome: 'success',
        gameStateBefore: baseState,
        gameStateAfter: baseState,
      });
      
      logMove({
        gameId: 'multi-game',
        campaignId: 'multi-campaign',
        moveNumber: 2,
        turnNumber: 2,
        playerId: 'p1',
        playerFaction: 'f1',
        actionType: 'attack',
        actionData: {},
        targetPlayerId: 'p3',
        outcome: 'success',
        gameStateBefore: baseState,
        gameStateAfter: baseState,
      });
      
      const interactions = getAllPlayerInteractions('p1', 'multi-campaign');
      
      expect(interactions).toHaveLength(2);
      expect(interactions.map(i => i.playerBId).sort()).toEqual(['p2', 'p3']);
    });
  });
});

// =============================================================================
// Combat Dice Integration Tests
// =============================================================================

describe('Combat Dice Integration', () => {
  test('dice rolling produces valid results', () => {
    for (let i = 0; i < 100; i++) {
      const dice = rollDice(3);
      
      expect(dice).toHaveLength(3);
      expect(dice.every(d => d >= 1 && d <= 6)).toBe(true);
      // Should be sorted descending
      expect(dice[0]).toBeGreaterThanOrEqual(dice[1]);
      expect(dice[1]).toBeGreaterThanOrEqual(dice[2]);
    }
  });
  
  test('dice comparison follows game rules', () => {
    // Attacker wins with higher die
    const result1 = compareDice([6], [5], 0, 0);
    expect(result1.attackerCasualties).toBe(0);
    expect(result1.defenderCasualties).toBe(1);
    
    // Defender wins ties
    const result2 = compareDice([5], [5], 0, 0);
    expect(result2.attackerCasualties).toBe(1);
    expect(result2.defenderCasualties).toBe(0);
    
    // Multiple dice comparison
    const result3 = compareDice([6, 5], [5, 4], 0, 0);
    expect(result3.defenderCasualties).toBe(2);
  });
  
  test('missile bonus applies correctly', () => {
    const dice = [3, 2, 1];
    const boosted = applyMissileBonus(dice, 2);
    
    expect(boosted).toEqual([5, 4, 3]);
    
    // Cap at 6
    const highDice = [5, 4, 3];
    const cappedBoosted = applyMissileBonus(highDice, 3);
    expect(cappedBoosted).toEqual([6, 6, 6]);
  });
});

// =============================================================================
// Cross-Module Integration Tests
// =============================================================================

describe('Cross-Module Integration', () => {
  test('combat details are logged correctly', () => {
    const baseState = {
      turn: 1,
      turnPhase: 'attack',
      territories: {},
      players: {
        attacker: { id: 'attacker', faction: { id: 'khan' }, troops: 10, stars: 0, missiles: 2, cards: [], territories: [], continents: [], isEliminated: false },
        defender: { id: 'defender', faction: { id: 'enclave' }, troops: 5, stars: 0, missiles: 0, cards: [], territories: [], continents: [], isEliminated: false },
      },
    };
    
    // Simulate combat with dice
    const attackerDice = rollDice(3);
    const defenderDice = rollDice(2);
    const boostedAttacker = applyMissileBonus(attackerDice, 1);
    const result = compareDice(boostedAttacker, defenderDice, 1, 0);
    
    // Log the combat
    const move = logMove({
      gameId: 'combat-log-game',
      campaignId: 'combat-log-campaign',
      moveNumber: 1,
      turnNumber: 1,
      playerId: 'attacker',
      playerFaction: 'khan',
      actionType: 'attack',
      actionData: { from: 't1', to: 't2', dice: 3 },
      targetPlayerId: 'defender',
      targetFaction: 'enclave',
      sourceTerritory: 't1',
      targetTerritory: 't2',
      outcome: 'success',
      combatDetails: {
        attackerDice: boostedAttacker,
        defenderDice,
        attackerLosses: result.attackerLosses,
        defenderLosses: result.defenderLosses,
        attackerMissiles: 1,
        defenderMissiles: 0,
        territoryCaptured: false,
        defenderEliminated: false,
      },
      gameStateBefore: baseState,
      gameStateAfter: baseState,
    });
    
    // Verify logging
    expect(move.combatDetails).toBeDefined();
    expect(move.combatDetails!.attackerMissiles).toBe(1);
    expect(move.metadata?.tags).toContain('missiles-used');
  });
});
