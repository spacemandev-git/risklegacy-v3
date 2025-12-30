/**
 * Game State Machine Tests
 * 
 * Tests for game phases, turns, and action validation.
 */

import { describe, test, expect } from 'bun:test';
import {
  PHASE_TRANSITIONS,
  TURN_TRANSITIONS,
  canTransitionPhase,
  canTransitionTurnPhase,
  getNextPlayer,
  getValidActionTypes,
  type MutableGameState,
} from '../src/game/state-machine.js';
import {
  validateRecruit,
  validateAttack,
  validateManeuver,
} from '../src/game/validators.js';
import { getBoard } from '../src/game/service.js';

// =============================================================================
// Test Helpers
// =============================================================================

function createTestGameState(overrides: Partial<MutableGameState> = {}): MutableGameState {
  const now = new Date();
  return {
    id: 'test-game-1',
    campaignId: 'test-campaign-1',
    phase: 'playing',
    turnPhase: 'recruit',
    turnNumber: 1,
    currentPlayerId: 'player-1',
    players: new Map([
      ['player-1', {
        playerId: 'player-1',
        faction: { id: 'khan', name: 'Khan Industries' } as any,
        color: '#ff0000',
        troopReserve: 0,
        stars: 0,
        cards: [],
        missions: [],
        missiles: 1,
        isEliminated: false,
        turnOrder: 0,
        canRejoin: false,
      }],
      ['player-2', {
        playerId: 'player-2',
        faction: { id: 'enclave', name: 'Enclave of the Bear' } as any,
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
      ['player-3', {
        playerId: 'player-3',
        faction: { id: 'balkania', name: 'Imperial Balkania' } as any,
        color: '#0000ff',
        troopReserve: 0,
        stars: 0,
        cards: [],
        missions: [],
        missiles: 0,
        isEliminated: false,
        turnOrder: 2,
        canRejoin: false,
      }],
    ]),
    turnOrder: ['player-1', 'player-2', 'player-3'],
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
    troopsToPlace: 5,
    territoryDeckSize: 42,
    territoryDiscardSize: 0,
    starsToWin: 4,
    winner: null,
    createdAt: now,
    updatedAt: now,
    lastActionAt: now,
    ...overrides,
  };
}

// =============================================================================
// Phase Transition Tests
// =============================================================================

describe('Phase Transitions', () => {
  test('defines valid game phase transitions', () => {
    expect(PHASE_TRANSITIONS.length).toBeGreaterThanOrEqual(5);
    
    // Check expected transitions exist
    expect(canTransitionPhase('setup', 'faction_select')).toBe(true);
    expect(canTransitionPhase('faction_select', 'starting_position')).toBe(true);
    expect(canTransitionPhase('starting_position', 'playing')).toBe(true);
    expect(canTransitionPhase('playing', 'game_over')).toBe(true);
    expect(canTransitionPhase('game_over', 'post_game')).toBe(true);
  });

  test('rejects invalid game phase transitions', () => {
    expect(canTransitionPhase('setup', 'playing')).toBe(false);
    expect(canTransitionPhase('playing', 'setup')).toBe(false);
    expect(canTransitionPhase('game_over', 'playing')).toBe(false);
  });

  test('defines valid turn phase transitions', () => {
    expect(TURN_TRANSITIONS.length).toBeGreaterThanOrEqual(4);
    
    expect(canTransitionTurnPhase('recruit', 'attack')).toBe(true);
    expect(canTransitionTurnPhase('attack', 'maneuver')).toBe(true);
    expect(canTransitionTurnPhase('maneuver', 'end_turn')).toBe(true);
    expect(canTransitionTurnPhase('end_turn', 'recruit')).toBe(true);
  });

  test('rejects invalid turn phase transitions', () => {
    expect(canTransitionTurnPhase('recruit', 'maneuver')).toBe(false);
    expect(canTransitionTurnPhase('attack', 'recruit')).toBe(false);
    expect(canTransitionTurnPhase('end_turn', 'attack')).toBe(false);
  });
});

// =============================================================================
// Turn Management Tests
// =============================================================================

describe('Turn Management', () => {
  test('gets next player in order', () => {
    const state = createTestGameState();
    
    // Player 1's turn, next should be player 2
    expect(getNextPlayer(state)).toBe('player-2');
  });

  test('skips eliminated players', () => {
    const state = createTestGameState({
      currentPlayerId: 'player-1',
      eliminatedPlayers: ['player-2'],
    });
    
    // Player 2 is eliminated, should skip to player 3
    expect(getNextPlayer(state)).toBe('player-3');
  });

  test('wraps around to first player', () => {
    const state = createTestGameState({
      currentPlayerId: 'player-3',
    });
    
    // After player 3, goes back to player 1
    expect(getNextPlayer(state)).toBe('player-1');
  });
});

// =============================================================================
// Valid Actions Tests
// =============================================================================

describe('Valid Actions', () => {
  test('recruit phase allows recruit and turn_in_cards', () => {
    const state = createTestGameState({
      phase: 'playing',
      turnPhase: 'recruit',
      troopsToPlace: 5,
    });
    
    // Add cards to player
    state.players.get('player-1')!.cards = [
      { id: 'c1', territoryId: 't1', territoryName: 'T1', symbol: 'infantry', stars: 0 },
      { id: 'c2', territoryId: 't2', territoryName: 'T2', symbol: 'cavalry', stars: 0 },
      { id: 'c3', territoryId: 't3', territoryName: 'T3', symbol: 'artillery', stars: 0 },
    ] as any;
    
    const actions = getValidActionTypes(state, 'player-1');
    
    expect(actions).toContain('recruit');
    expect(actions).toContain('turn_in_cards');
  });

  test('attack phase allows attack and end_turn', () => {
    const state = createTestGameState({
      phase: 'playing',
      turnPhase: 'attack',
      troopsToPlace: 0,
    });
    
    const actions = getValidActionTypes(state, 'player-1');
    
    expect(actions).toContain('attack');
    expect(actions).toContain('end_turn');
  });

  test('non-current player has no actions', () => {
    const state = createTestGameState({
      phase: 'playing',
      turnPhase: 'recruit',
      currentPlayerId: 'player-1',
    });
    
    const actions = getValidActionTypes(state, 'player-2');
    
    expect(actions).toHaveLength(0);
  });
});

// =============================================================================
// Validator Tests
// =============================================================================

describe('Recruit Validator', () => {
  const board = getBoard('original');

  test('accepts valid recruit action', () => {
    const state = createTestGameState({
      troopsToPlace: 5,
    });
    
    const result = validateRecruit(state, 'player-1', {
      type: 'recruit',
      placements: [
        { territoryId: 'north-america-alaska', troops: 3 },
        { territoryId: 'north-america-alberta', troops: 2 },
      ],
    }, board);
    
    expect(result.valid).toBe(true);
  });

  test('rejects recruit on enemy territory', () => {
    const state = createTestGameState({
      troopsToPlace: 5,
    });
    
    const result = validateRecruit(state, 'player-1', {
      type: 'recruit',
      placements: [
        { territoryId: 'north-america-northwest-territory', troops: 3 },
      ],
    }, board);
    
    expect(result.valid).toBe(false);
    expect(result.code).toBe('NOT_YOUR_TERRITORY');
  });

  test('rejects placing more troops than available', () => {
    const state = createTestGameState({
      troopsToPlace: 3,
    });
    
    const result = validateRecruit(state, 'player-1', {
      type: 'recruit',
      placements: [
        { territoryId: 'north-america-alaska', troops: 5 },
      ],
    }, board);
    
    expect(result.valid).toBe(false);
    expect(result.code).toBe('NOT_ENOUGH_TROOPS');
  });
});

describe('Attack Validator', () => {
  const board = getBoard('original');

  test('accepts valid attack action', () => {
    const state = createTestGameState({
      turnPhase: 'attack',
    });
    
    const result = validateAttack(state, 'player-1', {
      type: 'attack',
      from: 'north-america-alaska',
      to: 'north-america-northwest-territory',
      diceCount: 3,
    }, board);
    
    expect(result.valid).toBe(true);
  });

  test('rejects attack with too few troops', () => {
    const state = createTestGameState({
      turnPhase: 'attack',
    });
    
    // Set Alaska to only 1 troop
    state.territories.set('north-america-alaska', {
      territoryId: 'north-america-alaska',
      owner: 'player-1',
      troops: 1,
    });
    
    const result = validateAttack(state, 'player-1', {
      type: 'attack',
      from: 'north-america-alaska',
      to: 'north-america-northwest-territory',
      diceCount: 1,
    }, board);
    
    expect(result.valid).toBe(false);
    expect(result.code).toBe('NOT_ENOUGH_TROOPS');
  });

  test('rejects attack on own territory', () => {
    const state = createTestGameState({
      turnPhase: 'attack',
    });
    
    const result = validateAttack(state, 'player-1', {
      type: 'attack',
      from: 'north-america-alaska',
      to: 'north-america-alberta',
      diceCount: 2,
    }, board);
    
    expect(result.valid).toBe(false);
    expect(result.code).toBe('NOT_YOUR_TERRITORY');
  });
});

describe('Maneuver Validator', () => {
  const board = getBoard('original');

  test('accepts valid maneuver between connected territories', () => {
    const state = createTestGameState({
      turnPhase: 'maneuver',
    });
    
    const result = validateManeuver(state, 'player-1', {
      type: 'maneuver',
      from: 'north-america-alaska',
      to: 'north-america-alberta',
      troops: 2,
    }, board);
    
    expect(result.valid).toBe(true);
  });

  test('rejects moving all troops', () => {
    const state = createTestGameState({
      turnPhase: 'maneuver',
    });
    
    const result = validateManeuver(state, 'player-1', {
      type: 'maneuver',
      from: 'north-america-alaska',
      to: 'north-america-alberta',
      troops: 5, // All 5 troops
    }, board);
    
    expect(result.valid).toBe(false);
    expect(result.code).toBe('NOT_ENOUGH_TROOPS');
  });
});

// =============================================================================
// Board Loading Tests
// =============================================================================

describe('Board Loading', () => {
  test('loads original board topology', () => {
    const board = getBoard('original');
    
    expect(board.version).toBe('original');
    expect(board.territories.size).toBe(42);
    expect(board.continents.size).toBe(6);
  });

  test('loads advanced board topology', () => {
    const board = getBoard('advanced');
    
    expect(board.version).toBe('advanced');
    expect(board.territories.size).toBeGreaterThan(0);
  });

  test('provides adjacency lookups', () => {
    const board = getBoard('original');
    
    const alaskaNeighbors = board.adjacencyMap.get('north-america-alaska');
    expect(alaskaNeighbors).toBeDefined();
    expect(alaskaNeighbors!.has('north-america-northwest-territory')).toBe(true);
    expect(alaskaNeighbors!.has('asia-kamchatka')).toBe(true);
  });
});
