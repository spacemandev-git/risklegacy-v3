/**
 * Game Service
 * 
 * High-level game management: initialization, action processing,
 * state persistence, and player views.
 */

import type {
  GameAction,
  GameState,
  PlayerView,
  SpectatorView,
  TerritoryState,
  ContinentState,
  PlayerGameState,
  CampaignFaction,
  BoardTopology,
} from '@risklegacy/shared';
import { loadBoardTopology, type Board } from '@risklegacy/shared';
import { prisma } from '../db/client.js';
import { getCampaignState, getCities } from '../campaign/index.js';
import type { MutableGameState } from './state-machine.js';
import {
  toReadonlyState,
  getPlayerView,
  getSpectatorView,
  getValidActionTypes,
} from './state-machine.js';
import { validateAction } from './validators.js';
import { executeAction } from './executors.js';

// Board topology cache
import originalTopology from '../../../../assets/board/original-topology.json';
import advancedTopology from '../../../../assets/board/advanced-topology.json';

// =============================================================================
// Types
// =============================================================================

export type GameResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; code: GameErrorCode };

export type GameErrorCode =
  | 'NOT_FOUND'
  | 'INVALID_ACTION'
  | 'VALIDATION_FAILED'
  | 'EXECUTION_FAILED'
  | 'INTERNAL_ERROR';

/** In-memory game state storage */
const activeGames = new Map<string, MutableGameState>();

/** Board cache */
const boardCache = new Map<string, Board>();

// =============================================================================
// Board Management
// =============================================================================

/**
 * Get or load board topology
 */
export function getBoard(version: 'original' | 'advanced'): Board {
  if (boardCache.has(version)) {
    return boardCache.get(version)!;
  }

  const topology = version === 'original' 
    ? originalTopology as BoardTopology
    : advancedTopology as BoardTopology;
  
  const board = loadBoardTopology(topology);
  boardCache.set(version, board);
  
  return board;
}

// =============================================================================
// Game Initialization
// =============================================================================

/**
 * Initialize a new game from a lobby
 */
export async function initializeGame(
  gameId: string,
  campaignId: string,
  playerData: Array<{
    id: string;
    username: string;
    color: string;
  }>
): Promise<GameResult<GameState>> {
  try {
    // Load campaign state
    const campaignResult = await getCampaignState(campaignId);
    if (!campaignResult.success) {
      return {
        success: false,
        error: 'Failed to load campaign',
        code: 'INTERNAL_ERROR',
      };
    }
    const campaign = campaignResult.data;

    // Load board
    const board = getBoard(campaign.boardVersion);

    // Initialize territory states from board topology with campaign modifications
    const territories = new Map<string, TerritoryState>();
    const campaignCities = getCities(campaign.modifications);

    for (const [territoryId] of board.territories) {
      // Check for campaign modifications (cities, scars)
      const cityMod = campaignCities.find(c => c.territoryId === territoryId);

      const territoryState: TerritoryState = {
        territoryId,
        owner: null,
        troops: 0,
      };
      
      // Add city if present (avoid undefined for exactOptionalPropertyTypes)
      if (cityMod?.city) {
        (territoryState as any).city = cityMod.city;
      }
      
      territories.set(territoryId, territoryState);
    }

    // Initialize continent states
    const continents = new Map<string, ContinentState>();
    for (const [continentId, continent] of board.continents) {
      // Check for campaign modifications (name changes, bonus changes)
      const nameMod = campaign.modifications.find(
        m => m.type === 'continent_name' && m.continentId === continentId
      );
      const bonusMod = campaign.modifications.find(
        m => m.type === 'continent_bonus' && m.continentId === continentId
      );

      const continentState: ContinentState = {
        continentId,
        name: continent.name,
        baseBonus: continent.bonus + (bonusMod?.type === 'continent_bonus' ? bonusMod.bonusDelta : 0),
        controlledBy: null,
      };
      
      // Add optional properties if present
      if (nameMod?.type === 'continent_name') {
        (continentState as any).customName = nameMod.name;
        (continentState as any).namedBonus = {
          namedBy: nameMod.namedBy,
          bonusAmount: 1, // +1 for naming
        };
      }
      
      continents.set(continentId, continentState);
    }

    // Initialize player states
    const players = new Map<string, PlayerGameState>();
    const turnOrder: string[] = [];

    // Shuffle player order
    const shuffledPlayers = [...playerData].sort(() => Math.random() - 0.5);

    for (let i = 0; i < shuffledPlayers.length; i++) {
      const p = shuffledPlayers[i]!;
      turnOrder.push(p.id);

      // Create placeholder player state (faction will be selected in game)
      const playerState: PlayerGameState = {
        playerId: p.id,
        faction: null as unknown as CampaignFaction, // Will be set during faction select
        color: p.color,
        troopReserve: 0,
        stars: 0,
        cards: [],
        missions: [],
        missiles: 0,
        isEliminated: false,
        turnOrder: i,
        canRejoin: false,
      };
      players.set(p.id, playerState);
    }

    // Calculate stars to win based on player count and campaign progress
    const starsToWin = calculateStarsToWin(shuffledPlayers.length, campaign.gamesPlayed);

    // Create initial game state
    const now = new Date();
    const gameState: MutableGameState = {
      id: gameId,
      campaignId,
      phase: 'setup',
      turnPhase: 'recruit',
      turnNumber: 0,
      currentPlayerId: turnOrder[0]!,
      players,
      turnOrder,
      eliminatedPlayers: [],
      territories,
      continents,
      combat: null,
      recruitment: null,
      troopsToPlace: 0,
      territoryDeckSize: 44, // Standard Risk deck size
      territoryDiscardSize: 0,
      starsToWin,
      winner: null,
      createdAt: now,
      updatedAt: now,
      lastActionAt: now,
    };

    // Store in memory
    activeGames.set(gameId, gameState);

    // Update database game record
    await prisma.game.update({
      where: { id: gameId },
      data: {
        status: 'PLAYING',
        currentState: serializeGameState(gameState),
      },
    });

    return { success: true, data: toReadonlyState(gameState) };
  } catch (error) {
    console.error('Error initializing game:', error);
    return {
      success: false,
      error: 'Failed to initialize game',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * Calculate stars needed to win based on player count
 */
function calculateStarsToWin(playerCount: number, _gamesPlayed: number): number {
  // Base: 4 stars for 3-4 players, 3 stars for 5 players
  // Campaign modification can change this
  if (playerCount >= 5) return 3;
  return 4;
}

// =============================================================================
// Game State Access
// =============================================================================

/**
 * Get game state (from memory or database)
 */
export async function getGameState(gameId: string): Promise<GameResult<GameState>> {
  // Try memory first
  const memoryState = activeGames.get(gameId);
  if (memoryState) {
    return { success: true, data: toReadonlyState(memoryState) };
  }

  // Load from database
  try {
    const dbGame = await prisma.game.findUnique({
      where: { id: gameId },
    });

    if (!dbGame) {
      return { success: false, error: 'Game not found', code: 'NOT_FOUND' };
    }

    if (!dbGame.currentState || Object.keys(dbGame.currentState as object).length === 0) {
      return { success: false, error: 'Game state not initialized', code: 'NOT_FOUND' };
    }

    // Deserialize and cache
    const gameState = deserializeGameState(dbGame.currentState as any);
    activeGames.set(gameId, gameState);

    return { success: true, data: toReadonlyState(gameState) };
  } catch (error) {
    console.error('Error getting game state:', error);
    return { success: false, error: 'Failed to get game state', code: 'INTERNAL_ERROR' };
  }
}

/**
 * Get player view of game
 */
export async function getGamePlayerView(
  gameId: string,
  playerId: string
): Promise<GameResult<PlayerView>> {
  const stateResult = await getGameState(gameId);
  if (!stateResult.success) {
    return stateResult;
  }

  const state = activeGames.get(gameId);
  if (!state) {
    return { success: false, error: 'Game not in memory', code: 'INTERNAL_ERROR' };
  }

  if (!state.players.has(playerId)) {
    return { success: false, error: 'Player not in game', code: 'NOT_FOUND' };
  }

  try {
    const view = getPlayerView(state, playerId);
    return { success: true, data: view };
  } catch (error) {
    console.error('Error getting player view:', error);
    return { success: false, error: 'Failed to get player view', code: 'INTERNAL_ERROR' };
  }
}

/**
 * Get spectator view of game
 */
export async function getGameSpectatorView(gameId: string): Promise<GameResult<SpectatorView>> {
  const stateResult = await getGameState(gameId);
  if (!stateResult.success) {
    return stateResult;
  }

  const state = activeGames.get(gameId);
  if (!state) {
    return { success: false, error: 'Game not in memory', code: 'INTERNAL_ERROR' };
  }

  try {
    const view = getSpectatorView(state);
    return { success: true, data: view };
  } catch (error) {
    console.error('Error getting spectator view:', error);
    return { success: false, error: 'Failed to get spectator view', code: 'INTERNAL_ERROR' };
  }
}

// =============================================================================
// Action Processing
// =============================================================================

/**
 * Process a game action
 */
export async function processAction(
  gameId: string,
  playerId: string,
  action: GameAction
): Promise<GameResult<{ state: GameState; changes: any[] }>> {
  // Get current state
  const state = activeGames.get(gameId);
  if (!state) {
    // Try to load from database
    const loadResult = await getGameState(gameId);
    if (!loadResult.success) {
      return loadResult;
    }
  }

  const gameState = activeGames.get(gameId)!;
  const board = getBoard(gameState.campaignId.includes('advanced') ? 'advanced' : 'original');

  // Validate action
  const validation = validateAction(gameState, playerId, action, board);
  if (!validation.valid) {
    return {
      success: false,
      error: validation.error || 'Validation failed',
      code: 'VALIDATION_FAILED',
    };
  }

  // Execute action
  const execution = executeAction(gameState, playerId, action, board);
  if (!execution.success) {
    return {
      success: false,
      error: execution.error || 'Execution failed',
      code: 'EXECUTION_FAILED',
    };
  }

  // Log the move
  await logGameMove(gameId, playerId, action, execution.changes);

  // Persist state
  await persistGameState(gameId, gameState);

  return {
    success: true,
    data: {
      state: toReadonlyState(gameState),
      changes: execution.changes,
    },
  };
}

/**
 * Get valid actions for a player
 */
export function getValidActions(gameId: string, playerId: string): string[] {
  const state = activeGames.get(gameId);
  if (!state) return [];
  
  return getValidActionTypes(state, playerId);
}

// =============================================================================
// Game Persistence
// =============================================================================

/**
 * Persist game state to database
 */
async function persistGameState(gameId: string, state: MutableGameState): Promise<void> {
  try {
    await prisma.game.update({
      where: { id: gameId },
      data: {
        status: state.winner ? 'COMPLETED' : 'PLAYING',
        winnerId: state.winner,
        currentState: serializeGameState(state),
      },
    });
  } catch (error) {
    console.error('Error persisting game state:', error);
  }
}

/**
 * Log a game move
 */
async function logGameMove(
  gameId: string,
  playerId: string,
  action: GameAction,
  _changes: any[]
): Promise<void> {
  try {
    // Get current move count and turn number
    const moveCount = await prisma.gameMove.count({
      where: { gameId },
    });

    const game = activeGames.get(gameId);
    const turnNumber = game?.turnNumber || 1;

    await prisma.gameMove.create({
      data: {
        gameId,
        playerId,
        moveNumber: moveCount + 1,
        turnNumber,
        actionType: action.type,
        actionData: action as any,
        success: true,
      },
    });
  } catch (error) {
    console.error('Error logging game move:', error);
  }
}

// =============================================================================
// Serialization
// =============================================================================

/**
 * Serialize game state for database storage
 */
function serializeGameState(state: MutableGameState): object {
  return {
    ...state,
    players: Array.from(state.players.entries()),
    territories: Array.from(state.territories.entries()),
    continents: Array.from(state.continents.entries()),
    createdAt: state.createdAt.toISOString(),
    updatedAt: state.updatedAt.toISOString(),
    lastActionAt: state.lastActionAt.toISOString(),
  };
}

/**
 * Deserialize game state from database
 */
function deserializeGameState(data: any): MutableGameState {
  return {
    ...data,
    players: new Map(data.players),
    territories: new Map(data.territories),
    continents: new Map(data.continents),
    createdAt: new Date(data.createdAt),
    updatedAt: new Date(data.updatedAt),
    lastActionAt: new Date(data.lastActionAt),
  };
}

// =============================================================================
// Game Cleanup
// =============================================================================

/**
 * Remove game from memory
 */
export function unloadGame(gameId: string): void {
  activeGames.delete(gameId);
}

/**
 * Get list of active games in memory
 */
export function getActiveGameIds(): string[] {
  return Array.from(activeGames.keys());
}

/**
 * Force reload game from database
 */
export async function reloadGame(gameId: string): Promise<GameResult<GameState>> {
  activeGames.delete(gameId);
  return getGameState(gameId);
}
