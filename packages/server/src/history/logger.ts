/**
 * Move Logger Service
 * 
 * Captures rich context for every game move to support AI RAG queries.
 * Each move is logged with before/after board snapshots and metadata
 * about player interactions.
 */

import { randomUUID } from 'crypto';
import type {
  MoveLog,
  ActionType,
  ActionOutcome,
  BoardSnapshot,
  TerritorySnapshot,
  PlayerSnapshot,
  CombatDetails,
  MoveMetadata,
} from './types.js';

// =============================================================================
// Board Snapshot Creation
// =============================================================================

/**
 * Territory state for snapshot creation
 */
interface TerritoryState {
  id: string;
  ownerId: string | null;
  troops: number;
  city?: { type: 'major' | 'minor'; name: string };
  scar?: { type: string };
  hq?: { playerId: string };
}

/**
 * Player state for snapshot creation
 */
interface PlayerState {
  id: string;
  faction: { id: string };
  troops: number;
  stars: number;
  missiles: number;
  cards: unknown[];
  territories: string[];
  continents: string[];
  isEliminated: boolean;
}

/**
 * Game state for snapshot creation
 */
interface GameStateForSnapshot {
  turn: number;
  turnPhase: string;
  territories: Map<string, TerritoryState> | Record<string, TerritoryState>;
  players: Map<string, PlayerState> | Record<string, PlayerState>;
}

/**
 * Create a territory snapshot from territory state
 */
function createTerritorySnapshot(territory: TerritoryState): TerritorySnapshot {
  return {
    id: territory.id,
    ownerId: territory.ownerId,
    troops: territory.troops,
    hasCity: !!territory.city,
    cityType: territory.city?.type,
    hasScar: !!territory.scar,
    scarType: territory.scar?.type,
    hasHQ: !!territory.hq,
  };
}

/**
 * Create a player snapshot from player state
 */
function createPlayerSnapshot(player: PlayerState): PlayerSnapshot {
  return {
    id: player.id,
    factionId: player.faction.id,
    troops: player.troops,
    stars: player.stars,
    missiles: player.missiles,
    cardCount: player.cards.length,
    territoriesControlled: player.territories.length,
    continentsControlled: player.continents,
    isEliminated: player.isEliminated,
  };
}

/**
 * Create a complete board snapshot from game state
 */
export function createBoardSnapshot(gameState: GameStateForSnapshot): BoardSnapshot {
  // Handle both Map and Record for territories
  const territories = gameState.territories instanceof Map
    ? Array.from(gameState.territories.values())
    : Object.values(gameState.territories);
    
  // Handle both Map and Record for players
  const players = gameState.players instanceof Map
    ? Array.from(gameState.players.values())
    : Object.values(gameState.players);
  
  return {
    territories: territories.map(createTerritorySnapshot),
    players: players.map(createPlayerSnapshot),
    currentTurn: gameState.turn,
    currentPhase: gameState.turnPhase,
  };
}

// =============================================================================
// Metadata Analysis
// =============================================================================

/**
 * In-memory tracking for truce detection
 * Key: `${playerA}-${playerB}`, Value: last attack turn
 */
const lastAttackTurns = new Map<string, number>();

/**
 * Number of turns without attack to consider a truce
 */
const TRUCE_THRESHOLD = 3;

/**
 * Analyze if a move breaks an implied truce
 */
function checkTruceBreak(
  attackerId: string,
  defenderId: string,
  currentTurn: number,
  gameId: string
): boolean {
  const key = `${gameId}-${attackerId}-${defenderId}`;
  const lastAttack = lastAttackTurns.get(key);
  
  if (lastAttack === undefined) {
    // First attack ever - not a truce break
    return false;
  }
  
  const turnsSinceLastAttack = currentTurn - lastAttack;
  return turnsSinceLastAttack >= TRUCE_THRESHOLD;
}

/**
 * Record an attack for truce tracking
 */
function recordAttack(
  attackerId: string,
  defenderId: string,
  currentTurn: number,
  gameId: string
): void {
  const key = `${gameId}-${attackerId}-${defenderId}`;
  lastAttackTurns.set(key, currentTurn);
}

/**
 * Clear truce tracking for a game
 */
export function clearTruceTracking(gameId: string): void {
  for (const key of lastAttackTurns.keys()) {
    if (key.startsWith(`${gameId}-`)) {
      lastAttackTurns.delete(key);
    }
  }
}

/**
 * Analyze a move for metadata tags
 */
function analyzeMove(
  actionType: ActionType,
  playerId: string,
  targetPlayerId: string | undefined,
  boardBefore: BoardSnapshot,
  boardAfter: BoardSnapshot,
  combatDetails: CombatDetails | undefined,
  turnNumber: number,
  gameId: string
): MoveMetadata {
  const metadata: MoveMetadata = {
    tags: [],
  };
  
  // Calculate troop differential
  const playerBefore = boardBefore.players.find(p => p.id === playerId);
  const playerAfter = boardAfter.players.find(p => p.id === playerId);
  
  if (playerBefore && playerAfter) {
    metadata.troopDifferential = playerAfter.troops - playerBefore.troops;
    metadata.territoryChange = playerAfter.territoriesControlled - playerBefore.territoriesControlled;
  }
  
  // Analyze attack-specific metadata
  if (actionType === 'attack' && targetPlayerId) {
    const targetBefore = boardBefore.players.find(p => p.id === targetPlayerId);
    
    // Check if this was aggressive (target hadn't attacked us recently)
    const reverseKey = `${gameId}-${targetPlayerId}-${playerId}`;
    const targetLastAttack = lastAttackTurns.get(reverseKey);
    if (!targetLastAttack || turnNumber - targetLastAttack > TRUCE_THRESHOLD) {
      metadata.wasAggressive = true;
      metadata.tags?.push('aggressive');
    } else {
      metadata.wasDefensive = true;
      metadata.tags?.push('defensive');
    }
    
    // Check for truce break
    if (checkTruceBreak(playerId, targetPlayerId, turnNumber, gameId)) {
      metadata.brokeTruce = true;
      metadata.tags?.push('truce-breaker');
    }
    
    // Check if opportunistic (attacking weakened player)
    if (targetBefore && playerBefore) {
      const troopRatio = targetBefore.troops / playerBefore.troops;
      if (troopRatio < 0.5) {
        metadata.wasOpportunistic = true;
        metadata.tags?.push('opportunistic');
      }
    }
    
    // Record this attack for future truce tracking
    recordAttack(playerId, targetPlayerId, turnNumber, gameId);
    
    // Combat-specific tags (only if combat details present)
    if (combatDetails) {
      if (combatDetails.territoryCaptured) {
        metadata.tags?.push('territory-captured');
      }
      if (combatDetails.defenderEliminated) {
        metadata.tags?.push('player-eliminated');
      }
      if (combatDetails.attackerMissiles > 0 || combatDetails.defenderMissiles > 0) {
        metadata.tags?.push('missiles-used');
      }
    }
  }
  
  // Add action-specific tags
  metadata.tags?.push(actionType);
  
  return metadata;
}

// =============================================================================
// Move Log Storage
// =============================================================================

/**
 * In-memory move log storage
 * In production, this would be persisted to database
 */
const moveLogStore: MoveLog[] = [];

/**
 * Index for fast lookups by game
 */
const gameIndex = new Map<string, MoveLog[]>();

/**
 * Index for fast lookups by player
 */
const playerIndex = new Map<string, MoveLog[]>();

/**
 * Index for fast lookups by campaign
 */
const campaignIndex = new Map<string, MoveLog[]>();

/**
 * Add a move to indexes
 */
function indexMove(move: MoveLog): void {
  // Game index
  if (!gameIndex.has(move.gameId)) {
    gameIndex.set(move.gameId, []);
  }
  gameIndex.get(move.gameId)!.push(move);
  
  // Player index (both actor and target)
  if (!playerIndex.has(move.playerId)) {
    playerIndex.set(move.playerId, []);
  }
  playerIndex.get(move.playerId)!.push(move);
  
  if (move.targetPlayerId) {
    if (!playerIndex.has(move.targetPlayerId)) {
      playerIndex.set(move.targetPlayerId, []);
    }
    playerIndex.get(move.targetPlayerId)!.push(move);
  }
  
  // Campaign index
  if (!campaignIndex.has(move.campaignId)) {
    campaignIndex.set(move.campaignId, []);
  }
  campaignIndex.get(move.campaignId)!.push(move);
}

// =============================================================================
// Logger Service
// =============================================================================

/**
 * Input for logging a move
 */
export interface LogMoveInput {
  gameId: string;
  campaignId: string;
  moveNumber: number;
  turnNumber: number;
  playerId: string;
  playerFaction: string;
  actionType: ActionType;
  actionData: Record<string, unknown>;
  targetPlayerId?: string;
  targetFaction?: string;
  sourceTerritory?: string;
  targetTerritory?: string;
  outcome: ActionOutcome;
  combatDetails?: CombatDetails;
  gameStateBefore: GameStateForSnapshot;
  gameStateAfter: GameStateForSnapshot;
}

/**
 * Log a game move with full context
 */
export function logMove(input: LogMoveInput): MoveLog {
  const boardStateBefore = createBoardSnapshot(input.gameStateBefore);
  const boardStateAfter = createBoardSnapshot(input.gameStateAfter);
  
  const metadata = analyzeMove(
    input.actionType,
    input.playerId,
    input.targetPlayerId,
    boardStateBefore,
    boardStateAfter,
    input.combatDetails,
    input.turnNumber,
    input.gameId
  );
  
  const moveLog: MoveLog = {
    id: randomUUID(),
    gameId: input.gameId,
    campaignId: input.campaignId,
    moveNumber: input.moveNumber,
    turnNumber: input.turnNumber,
    playerId: input.playerId,
    playerFaction: input.playerFaction,
    actionType: input.actionType,
    actionData: input.actionData,
    targetPlayerId: input.targetPlayerId,
    targetFaction: input.targetFaction,
    sourceTerritory: input.sourceTerritory,
    targetTerritory: input.targetTerritory,
    outcome: input.outcome,
    combatDetails: input.combatDetails,
    boardStateBefore,
    boardStateAfter,
    timestamp: new Date(),
    metadata,
  };
  
  // Store and index
  moveLogStore.push(moveLog);
  indexMove(moveLog);
  
  return moveLog;
}

/**
 * Get all moves for a game
 */
export function getGameMoves(gameId: string): MoveLog[] {
  return gameIndex.get(gameId) || [];
}

/**
 * Get all moves involving a player (as actor or target)
 */
export function getPlayerMoves(playerId: string): MoveLog[] {
  return playerIndex.get(playerId) || [];
}

/**
 * Get all moves in a campaign
 */
export function getCampaignMoves(campaignId: string): MoveLog[] {
  return campaignIndex.get(campaignId) || [];
}

/**
 * Get total move count
 */
export function getTotalMoveCount(): number {
  return moveLogStore.length;
}

/**
 * Clear all move logs (for testing)
 */
export function clearAllMoveLogs(): void {
  moveLogStore.length = 0;
  gameIndex.clear();
  playerIndex.clear();
  campaignIndex.clear();
  lastAttackTurns.clear();
}
