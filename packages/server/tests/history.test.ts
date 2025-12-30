/**
 * Move History Tests
 * 
 * Tests for move logging and AI RAG queries.
 */

import { describe, test, expect, beforeEach } from 'bun:test';

import {
  logMove,
  getGameMoves,
  getPlayerMoves,
  getCampaignMoves,
  getTotalMoveCount,
  clearAllMoveLogs,
  createBoardSnapshot,
  queryMoves,
  getPlayerInteractionSummary,
  getAllPlayerInteractions,
  buildPlayerBehaviorProfile,
  queryPlayerActionsAgainstMe,
  queryTruceBreakers,
  queryPlayerTargetHistory,
  type LogMoveInput,
} from '../src/history/index.js';

// =============================================================================
// Test Helpers
// =============================================================================

function createMockGameState(
  turn: number,
  territories: Record<string, { ownerId: string | null; troops: number }>,
  players: Record<string, { troops: number; territories: string[] }>
) {
  const territoryMap: Record<string, {
    id: string;
    ownerId: string | null;
    troops: number;
  }> = {};
  
  for (const [id, state] of Object.entries(territories)) {
    territoryMap[id] = {
      id,
      ownerId: state.ownerId,
      troops: state.troops,
    };
  }
  
  const playerMap: Record<string, {
    id: string;
    faction: { id: string };
    troops: number;
    stars: number;
    missiles: number;
    cards: unknown[];
    territories: string[];
    continents: string[];
    isEliminated: boolean;
  }> = {};
  
  for (const [id, state] of Object.entries(players)) {
    playerMap[id] = {
      id,
      faction: { id: `faction-${id}` },
      troops: state.troops,
      stars: 0,
      missiles: 0,
      cards: [],
      territories: state.territories,
      continents: [],
      isEliminated: false,
    };
  }
  
  return {
    turn,
    turnPhase: 'attack',
    territories: territoryMap,
    players: playerMap,
  };
}

function createBasicMoveInput(overrides: Partial<LogMoveInput> = {}): LogMoveInput {
  const gameStateBefore = createMockGameState(
    1,
    { 't1': { ownerId: 'p1', troops: 5 }, 't2': { ownerId: 'p2', troops: 3 } },
    { 'p1': { troops: 10, territories: ['t1'] }, 'p2': { troops: 8, territories: ['t2'] } }
  );
  
  const gameStateAfter = createMockGameState(
    1,
    { 't1': { ownerId: 'p1', troops: 4 }, 't2': { ownerId: 'p1', troops: 2 } },
    { 'p1': { troops: 10, territories: ['t1', 't2'] }, 'p2': { troops: 6, territories: [] } }
  );
  
  return {
    gameId: 'game-1',
    campaignId: 'campaign-1',
    moveNumber: 1,
    turnNumber: 1,
    playerId: 'p1',
    playerFaction: 'faction-p1',
    actionType: 'attack',
    actionData: {},
    targetPlayerId: 'p2',
    targetFaction: 'faction-p2',
    sourceTerritory: 't1',
    targetTerritory: 't2',
    outcome: 'success',
    gameStateBefore,
    gameStateAfter,
    ...overrides,
  };
}

// =============================================================================
// Tests
// =============================================================================

describe('Board Snapshot Creation', () => {
  test('creates snapshot from game state', () => {
    const gameState = createMockGameState(
      5,
      { 't1': { ownerId: 'p1', troops: 10 } },
      { 'p1': { troops: 15, territories: ['t1'] } }
    );
    
    const snapshot = createBoardSnapshot(gameState);
    
    expect(snapshot.currentTurn).toBe(5);
    expect(snapshot.currentPhase).toBe('attack');
    expect(snapshot.territories).toHaveLength(1);
    expect(snapshot.players).toHaveLength(1);
    expect(snapshot.territories[0].troops).toBe(10);
    expect(snapshot.players[0].territoriesControlled).toBe(1);
  });
});

describe('Move Logging', () => {
  beforeEach(() => {
    clearAllMoveLogs();
  });
  
  test('logs a move and retrieves by game', () => {
    const input = createBasicMoveInput();
    const logged = logMove(input);
    
    expect(logged.id).toBeDefined();
    expect(logged.gameId).toBe('game-1');
    expect(logged.playerId).toBe('p1');
    expect(logged.targetPlayerId).toBe('p2');
    
    const gameMoves = getGameMoves('game-1');
    expect(gameMoves).toHaveLength(1);
    expect(gameMoves[0].id).toBe(logged.id);
  });
  
  test('indexes by player', () => {
    const input = createBasicMoveInput();
    logMove(input);
    
    // Both attacker and defender should be indexed
    const attackerMoves = getPlayerMoves('p1');
    const defenderMoves = getPlayerMoves('p2');
    
    expect(attackerMoves).toHaveLength(1);
    expect(defenderMoves).toHaveLength(1);
  });
  
  test('indexes by campaign', () => {
    const input = createBasicMoveInput();
    logMove(input);
    
    const campaignMoves = getCampaignMoves('campaign-1');
    expect(campaignMoves).toHaveLength(1);
  });
  
  test('tracks total move count', () => {
    expect(getTotalMoveCount()).toBe(0);
    
    logMove(createBasicMoveInput({ moveNumber: 1 }));
    logMove(createBasicMoveInput({ moveNumber: 2 }));
    logMove(createBasicMoveInput({ moveNumber: 3 }));
    
    expect(getTotalMoveCount()).toBe(3);
  });
  
  test('logs combat details', () => {
    const input = createBasicMoveInput({
      combatDetails: {
        attackerDice: [6, 5, 3],
        defenderDice: [4, 2],
        attackerLosses: 0,
        defenderLosses: 2,
        attackerMissiles: 1,
        defenderMissiles: 0,
        territoryCaptured: true,
        defenderEliminated: false,
      },
    });
    
    const logged = logMove(input);
    
    expect(logged.combatDetails).toBeDefined();
    expect(logged.combatDetails?.attackerDice).toEqual([6, 5, 3]);
    expect(logged.combatDetails?.territoryCaptured).toBe(true);
  });
});

describe('Move Metadata Analysis', () => {
  beforeEach(() => {
    clearAllMoveLogs();
  });
  
  test('tags attack moves', () => {
    const input = createBasicMoveInput();
    const logged = logMove(input);
    
    expect(logged.metadata?.tags).toContain('attack');
  });
  
  test('detects aggressive moves (first attack)', () => {
    const input = createBasicMoveInput();
    const logged = logMove(input);
    
    // First attack is considered aggressive
    expect(logged.metadata?.wasAggressive).toBe(true);
    expect(logged.metadata?.tags).toContain('aggressive');
  });
  
  test('detects territory captures', () => {
    const input = createBasicMoveInput({
      combatDetails: {
        attackerDice: [6],
        defenderDice: [1],
        attackerLosses: 0,
        defenderLosses: 1,
        attackerMissiles: 0,
        defenderMissiles: 0,
        territoryCaptured: true,
        defenderEliminated: false,
      },
    });
    
    const logged = logMove(input);
    
    expect(logged.metadata?.tags).toContain('territory-captured');
  });
  
  test('detects player eliminations', () => {
    const input = createBasicMoveInput({
      combatDetails: {
        attackerDice: [6],
        defenderDice: [1],
        attackerLosses: 0,
        defenderLosses: 1,
        attackerMissiles: 0,
        defenderMissiles: 0,
        territoryCaptured: true,
        defenderEliminated: true,
      },
    });
    
    const logged = logMove(input);
    
    expect(logged.metadata?.tags).toContain('player-eliminated');
  });
  
  test('detects missile usage', () => {
    const input = createBasicMoveInput({
      combatDetails: {
        attackerDice: [6],
        defenderDice: [1],
        attackerLosses: 0,
        defenderLosses: 1,
        attackerMissiles: 2,
        defenderMissiles: 0,
        territoryCaptured: false,
        defenderEliminated: false,
      },
    });
    
    const logged = logMove(input);
    
    expect(logged.metadata?.tags).toContain('missiles-used');
  });
});

describe('Move Querying', () => {
  beforeEach(() => {
    clearAllMoveLogs();
    
    // Log some test moves
    for (let i = 1; i <= 10; i++) {
      logMove(createBasicMoveInput({
        gameId: i <= 5 ? 'game-1' : 'game-2',
        campaignId: 'campaign-1',
        moveNumber: i,
        turnNumber: Math.ceil(i / 2),
        playerId: i % 2 === 0 ? 'p1' : 'p2',
        targetPlayerId: i % 2 === 0 ? 'p2' : 'p1',
        actionType: i % 3 === 0 ? 'maneuver' : 'attack',
        outcome: i % 4 === 0 ? 'failure' : 'success',
      }));
    }
  });
  
  test('queries by game ID', () => {
    const result = queryMoves({ gameId: 'game-1' });
    
    expect(result.moves).toHaveLength(5);
    expect(result.total).toBe(5);
  });
  
  test('queries by action type', () => {
    const result = queryMoves({ 
      campaignId: 'campaign-1',
      actionType: 'attack' 
    });
    
    // 10 moves, every 3rd is maneuver, so 7 attacks
    expect(result.moves.every(m => m.actionType === 'attack')).toBe(true);
  });
  
  test('queries by outcome', () => {
    const result = queryMoves({ 
      campaignId: 'campaign-1',
      outcome: 'failure' 
    });
    
    expect(result.moves.every(m => m.outcome === 'failure')).toBe(true);
  });
  
  test('applies pagination', () => {
    const page1 = queryMoves({ campaignId: 'campaign-1' }, { limit: 3, offset: 0 });
    const page2 = queryMoves({ campaignId: 'campaign-1' }, { limit: 3, offset: 3 });
    
    expect(page1.moves).toHaveLength(3);
    expect(page1.hasMore).toBe(true);
    expect(page2.moves).toHaveLength(3);
    
    // Ensure different moves
    const page1Ids = new Set(page1.moves.map(m => m.id));
    const page2Ids = new Set(page2.moves.map(m => m.id));
    
    for (const id of page2Ids) {
      expect(page1Ids.has(id)).toBe(false);
    }
  });
  
  test('sorts by timestamp', () => {
    const result = queryMoves(
      { campaignId: 'campaign-1' },
      { orderBy: 'timestamp', orderDirection: 'asc' }
    );
    
    for (let i = 1; i < result.moves.length; i++) {
      expect(result.moves[i].timestamp.getTime())
        .toBeGreaterThanOrEqual(result.moves[i - 1].timestamp.getTime());
    }
  });
});

describe('Player Interaction Summary', () => {
  beforeEach(() => {
    clearAllMoveLogs();
    
    // P1 attacks P2 3 times
    for (let i = 0; i < 3; i++) {
      logMove(createBasicMoveInput({
        gameId: 'game-1',
        campaignId: 'campaign-1',
        moveNumber: i + 1,
        turnNumber: i + 1,
        playerId: 'p1',
        targetPlayerId: 'p2',
        combatDetails: {
          attackerDice: [6],
          defenderDice: [1],
          attackerLosses: 0,
          defenderLosses: 1,
          attackerMissiles: 0,
          defenderMissiles: 0,
          territoryCaptured: i === 2, // Last attack captures
          defenderEliminated: false,
        },
      }));
    }
    
    // P2 attacks P1 once
    logMove(createBasicMoveInput({
      gameId: 'game-1',
      campaignId: 'campaign-1',
      moveNumber: 4,
      turnNumber: 4,
      playerId: 'p2',
      targetPlayerId: 'p1',
    }));
  });
  
  test('calculates interaction summary', () => {
    const summary = getPlayerInteractionSummary('p1', 'p2', 'campaign-1');
    
    expect(summary.attacksByA).toBe(3);
    expect(summary.attacksByB).toBe(1);
    expect(summary.territoriesTakenByA).toBe(1);
    expect(summary.territoriesTakenByB).toBe(0);
    expect(summary.hostilityScore).toBeGreaterThan(0); // P1 more hostile to P2
  });
  
  test('gets all player interactions', () => {
    const interactions = getAllPlayerInteractions('p1', 'campaign-1');
    
    expect(interactions).toHaveLength(1);
    expect(interactions[0].playerBId).toBe('p2');
  });
});

describe('Player Behavior Profile', () => {
  beforeEach(() => {
    clearAllMoveLogs();
    
    // Log varied moves for p1
    for (let i = 0; i < 10; i++) {
      logMove(createBasicMoveInput({
        gameId: `game-${Math.floor(i / 5) + 1}`,
        campaignId: 'campaign-1',
        moveNumber: i + 1,
        turnNumber: i + 1,
        playerId: 'p1',
        targetPlayerId: i % 2 === 0 ? 'p2' : 'p3',
        actionType: i % 3 === 0 ? 'recruit' : 'attack',
      }));
    }
  });
  
  test('builds behavior profile', () => {
    const profile = buildPlayerBehaviorProfile('p1', 'campaign-1');
    
    expect(profile.playerId).toBe('p1');
    expect(profile.gamesAnalyzed).toBe(2);
    expect(profile.aggressionLevel).toBeGreaterThan(0);
    expect(profile.favoriteTargets).toContain('p2');
  });
  
  test('returns default profile for unknown player', () => {
    const profile = buildPlayerBehaviorProfile('unknown-player');
    
    expect(profile.playerId).toBe('unknown-player');
    expect(profile.aggressionLevel).toBe(0.5);
    expect(profile.gamesAnalyzed).toBe(0);
  });
});

describe('RAG-Specific Queries', () => {
  beforeEach(() => {
    clearAllMoveLogs();
    
    // Setup: P2 attacks P1 multiple times
    for (let i = 0; i < 5; i++) {
      logMove(createBasicMoveInput({
        gameId: 'game-1',
        campaignId: 'campaign-1',
        moveNumber: i + 1,
        turnNumber: i + 1,
        playerId: 'p2',
        targetPlayerId: 'p1',
      }));
    }
  });
  
  test('queryPlayerActionsAgainstMe returns attacks against player', () => {
    const result = queryPlayerActionsAgainstMe('p1', 'p2', 'campaign-1');
    
    expect(result.moves).toHaveLength(5);
    expect(result.moves.every(m => m.playerId === 'p2')).toBe(true);
    expect(result.moves.every(m => m.targetPlayerId === 'p1')).toBe(true);
  });
  
  test('queryPlayerTargetHistory shows who player attacks', () => {
    const targets = queryPlayerTargetHistory('p2', 'campaign-1');
    
    expect(targets).toHaveLength(1);
    expect(targets[0].targetId).toBe('p1');
    expect(targets[0].attackCount).toBe(5);
  });
});

describe('Truce Detection', () => {
  beforeEach(() => {
    clearAllMoveLogs();
  });
  
  test('detects truce breaking after gap in attacks', () => {
    // Initial attack at turn 1
    logMove(createBasicMoveInput({
      gameId: 'game-1',
      campaignId: 'campaign-1',
      moveNumber: 1,
      turnNumber: 1,
      playerId: 'p1',
      targetPlayerId: 'p2',
    }));
    
    // Attack again at turn 10 (long gap = truce break)
    const laterAttack = logMove(createBasicMoveInput({
      gameId: 'game-1',
      campaignId: 'campaign-1',
      moveNumber: 2,
      turnNumber: 10,
      playerId: 'p1',
      targetPlayerId: 'p2',
    }));
    
    expect(laterAttack.metadata?.brokeTruce).toBe(true);
    expect(laterAttack.metadata?.tags).toContain('truce-breaker');
  });
  
  test('does not flag consecutive attacks as truce breaks', () => {
    // Attack at turn 1
    logMove(createBasicMoveInput({
      gameId: 'game-1',
      campaignId: 'campaign-1',
      moveNumber: 1,
      turnNumber: 1,
      playerId: 'p1',
      targetPlayerId: 'p2',
    }));
    
    // Attack again at turn 2 (no gap)
    const secondAttack = logMove(createBasicMoveInput({
      gameId: 'game-1',
      campaignId: 'campaign-1',
      moveNumber: 2,
      turnNumber: 2,
      playerId: 'p1',
      targetPlayerId: 'p2',
    }));
    
    expect(secondAttack.metadata?.brokeTruce).toBeFalsy();
  });
  
  test('queryTruceBreakers finds truce-breaking moves', () => {
    // Set up a truce break
    logMove(createBasicMoveInput({
      gameId: 'game-1',
      campaignId: 'campaign-1',
      moveNumber: 1,
      turnNumber: 1,
      playerId: 'p1',
      targetPlayerId: 'p2',
    }));
    
    logMove(createBasicMoveInput({
      gameId: 'game-1',
      campaignId: 'campaign-1',
      moveNumber: 2,
      turnNumber: 10,
      playerId: 'p1',
      targetPlayerId: 'p2',
    }));
    
    const result = queryTruceBreakers('p1', 'campaign-1');
    
    expect(result.moves).toHaveLength(1);
    expect(result.moves[0].metadata?.brokeTruce).toBe(true);
  });
});
