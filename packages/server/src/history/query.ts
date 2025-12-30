/**
 * Move History Query Service
 * 
 * Provides query capabilities for AI RAG to analyze player behavior,
 * interaction patterns, and game history.
 */

import {
  getGameMoves,
  getPlayerMoves,
  getCampaignMoves,
} from './logger.js';

import type {
  MoveLog,
  MoveQueryFilter,
  MoveQueryOptions,
  MoveQueryResult,
  PlayerInteractionSummary,
  PlayerBehaviorProfile,
} from './types.js';

// =============================================================================
// Query Filtering
// =============================================================================

/**
 * Apply filters to a move log
 */
function matchesFilter(move: MoveLog, filter: MoveQueryFilter): boolean {
  // Game filter
  if (filter.gameId && move.gameId !== filter.gameId) {
    return false;
  }
  
  // Campaign filter
  if (filter.campaignId && move.campaignId !== filter.campaignId) {
    return false;
  }
  
  // Player filter (actor)
  if (filter.playerId && move.playerId !== filter.playerId) {
    return false;
  }
  
  // Target player filter
  if (filter.targetPlayerId && move.targetPlayerId !== filter.targetPlayerId) {
    return false;
  }
  
  // Action type filter
  if (filter.actionType) {
    const types = Array.isArray(filter.actionType) ? filter.actionType : [filter.actionType];
    if (!types.includes(move.actionType)) {
      return false;
    }
  }
  
  // Outcome filter
  if (filter.outcome) {
    const outcomes = Array.isArray(filter.outcome) ? filter.outcome : [filter.outcome];
    if (!outcomes.includes(move.outcome)) {
      return false;
    }
  }
  
  // Faction filter
  if (filter.faction && move.playerFaction !== filter.faction) {
    return false;
  }
  
  // Date range filter
  if (filter.fromDate && move.timestamp < filter.fromDate) {
    return false;
  }
  if (filter.toDate && move.timestamp > filter.toDate) {
    return false;
  }
  
  // Tag filter
  if (filter.tags && filter.tags.length > 0) {
    const moveTags = move.metadata?.tags || [];
    const hasAllTags = filter.tags.every(tag => moveTags.includes(tag));
    if (!hasAllTags) {
      return false;
    }
  }
  
  // Aggressive only filter
  if (filter.aggressiveOnly && !move.metadata?.wasAggressive) {
    return false;
  }
  
  // Truce breakers only filter
  if (filter.truceBreakersOnly && !move.metadata?.brokeTruce) {
    return false;
  }
  
  return true;
}

/**
 * Sort moves based on options
 */
function sortMoves(
  moves: MoveLog[],
  orderBy: 'timestamp' | 'moveNumber' = 'timestamp',
  direction: 'asc' | 'desc' = 'desc'
): MoveLog[] {
  const sorted = [...moves].sort((a, b) => {
    let comparison: number;
    
    if (orderBy === 'timestamp') {
      comparison = a.timestamp.getTime() - b.timestamp.getTime();
    } else {
      comparison = a.moveNumber - b.moveNumber;
    }
    
    return direction === 'asc' ? comparison : -comparison;
  });
  
  return sorted;
}

// =============================================================================
// Main Query Function
// =============================================================================

/**
 * Query move history with filters and options
 */
export function queryMoves(
  filter: MoveQueryFilter = {},
  options: MoveQueryOptions = {}
): MoveQueryResult {
  // Start with appropriate index based on filter
  let moves: MoveLog[];
  
  if (filter.gameId) {
    moves = getGameMoves(filter.gameId);
  } else if (filter.playerId) {
    moves = getPlayerMoves(filter.playerId);
  } else if (filter.campaignId) {
    moves = getCampaignMoves(filter.campaignId);
  } else {
    // Full scan - get all moves from campaign index
    moves = [];
    // Note: In production, this would need pagination at the storage level
  }
  
  // Apply filters
  const filtered = moves.filter(move => matchesFilter(move, filter));
  
  // Sort
  const sorted = sortMoves(
    filtered,
    options.orderBy || 'timestamp',
    options.orderDirection || 'desc'
  );
  
  // Pagination
  const offset = options.offset || 0;
  const limit = options.limit || 100;
  const paginated = sorted.slice(offset, offset + limit);
  
  // Optionally strip snapshots to reduce payload
  const result = options.includeSnapshots
    ? paginated
    : paginated.map(move => ({
        ...move,
        boardStateBefore: { territories: [], players: [], currentTurn: move.boardStateBefore.currentTurn, currentPhase: move.boardStateBefore.currentPhase },
        boardStateAfter: { territories: [], players: [], currentTurn: move.boardStateAfter.currentTurn, currentPhase: move.boardStateAfter.currentPhase },
      }));
  
  return {
    moves: result,
    total: filtered.length,
    hasMore: offset + limit < filtered.length,
  };
}

// =============================================================================
// Player Interaction Analysis
// =============================================================================

/**
 * Get interaction summary between two players
 */
export function getPlayerInteractionSummary(
  playerAId: string,
  playerBId: string,
  campaignId?: string
): PlayerInteractionSummary {
  // Get moves involving player A
  let moves = getPlayerMoves(playerAId);
  
  // Filter to campaign if specified
  if (campaignId) {
    moves = moves.filter(m => m.campaignId === campaignId);
  }
  
  // Analyze interactions
  let attacksByA = 0;
  let attacksByB = 0;
  let territoriesTakenByA = 0;
  let territoriesTakenByB = 0;
  let eliminationsByA = 0;
  let eliminationsByB = 0;
  let lastInteraction: Date | null = null;
  let playerAFaction = '';
  let playerBFaction = '';
  
  for (const move of moves) {
    // Track factions
    if (move.playerId === playerAId) {
      playerAFaction = move.playerFaction;
    }
    if (move.playerId === playerBId) {
      playerBFaction = move.playerFaction;
    }
    if (move.targetPlayerId === playerAId && move.targetFaction) {
      playerAFaction = move.targetFaction;
    }
    if (move.targetPlayerId === playerBId && move.targetFaction) {
      playerBFaction = move.targetFaction;
    }
    
    // Count attacks A -> B
    if (move.playerId === playerAId && move.targetPlayerId === playerBId) {
      if (move.actionType === 'attack') {
        attacksByA++;
        
        if (move.combatDetails?.territoryCaptured) {
          territoriesTakenByA++;
        }
        if (move.combatDetails?.defenderEliminated) {
          eliminationsByA++;
        }
        
        if (!lastInteraction || move.timestamp > lastInteraction) {
          lastInteraction = move.timestamp;
        }
      }
    }
    
    // Count attacks B -> A
    if (move.playerId === playerBId && move.targetPlayerId === playerAId) {
      if (move.actionType === 'attack') {
        attacksByB++;
        
        if (move.combatDetails?.territoryCaptured) {
          territoriesTakenByB++;
        }
        if (move.combatDetails?.defenderEliminated) {
          eliminationsByB++;
        }
        
        if (!lastInteraction || move.timestamp > lastInteraction) {
          lastInteraction = move.timestamp;
        }
      }
    }
  }
  
  // Calculate hostility score
  // Positive = A more hostile to B, Negative = B more hostile to A
  const hostilityScore = 
    (attacksByA - attacksByB) * 1 +
    (territoriesTakenByA - territoriesTakenByB) * 2 +
    (eliminationsByA - eliminationsByB) * 10;
  
  return {
    playerAId,
    playerAFaction,
    playerBId,
    playerBFaction,
    attacksByA,
    attacksByB,
    territoriesTakenByA,
    territoriesTakenByB,
    eliminationsByA,
    eliminationsByB,
    lastInteraction,
    hostilityScore,
  };
}

/**
 * Get all interactions for a player with other players
 */
export function getAllPlayerInteractions(
  playerId: string,
  campaignId?: string
): PlayerInteractionSummary[] {
  let moves = getPlayerMoves(playerId);
  
  if (campaignId) {
    moves = moves.filter(m => m.campaignId === campaignId);
  }
  
  // Find all other players this player has interacted with
  const otherPlayers = new Set<string>();
  
  for (const move of moves) {
    if (move.playerId === playerId && move.targetPlayerId) {
      otherPlayers.add(move.targetPlayerId);
    }
    if (move.targetPlayerId === playerId && move.playerId !== playerId) {
      otherPlayers.add(move.playerId);
    }
  }
  
  // Build interaction summaries
  return Array.from(otherPlayers).map(otherId =>
    getPlayerInteractionSummary(playerId, otherId, campaignId)
  );
}

// =============================================================================
// Player Behavior Analysis
// =============================================================================

/**
 * Build a behavior profile for a player based on their history
 */
export function buildPlayerBehaviorProfile(
  playerId: string,
  campaignId?: string
): PlayerBehaviorProfile {
  let moves = getPlayerMoves(playerId);
  
  if (campaignId) {
    moves = moves.filter(m => m.campaignId === campaignId);
  }
  
  // Filter to moves made by this player
  const playerMoves = moves.filter(m => m.playerId === playerId);
  
  if (playerMoves.length === 0) {
    return {
      playerId,
      aggressionLevel: 0.5,
      truceBreakerScore: 0,
      opportunismScore: 0,
      averageTurnDuration: 0,
      winRate: 0,
      favoriteTargets: [],
      preferredContinents: [],
      gamesAnalyzed: 0,
    };
  }
  
  // Count games
  const games = new Set(playerMoves.map(m => m.gameId));
  
  // Count attacks
  const attacks = playerMoves.filter(m => m.actionType === 'attack');
  const totalActions = playerMoves.length;
  
  // Count aggressive and truce-breaking moves
  const aggressiveCount = attacks.filter(m => m.metadata?.wasAggressive).length;
  const truceBreakerMoves = attacks.filter(m => m.metadata?.brokeTruce).length;
  const opportunisticMoves = attacks.filter(m => m.metadata?.wasOpportunistic).length;
  
  // Use aggressive count in aggression calculation
  const aggressionFromAggressive = attacks.length > 0 ? aggressiveCount / attacks.length : 0;
  
  // Count targets
  const targetCounts = new Map<string, number>();
  for (const attack of attacks) {
    if (attack.targetPlayerId) {
      targetCounts.set(
        attack.targetPlayerId,
        (targetCounts.get(attack.targetPlayerId) || 0) + 1
      );
    }
  }
  
  // Sort targets by frequency
  const favoriteTargets = Array.from(targetCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([playerId]) => playerId);
  
  // Analyze starting positions
  const startingMoves = playerMoves.filter(m => m.actionType === 'starting_position');
  const continentCounts = new Map<string, number>();
  
  for (const move of startingMoves) {
    const continentId = move.actionData.continentId as string | undefined;
    if (continentId) {
      continentCounts.set(continentId, (continentCounts.get(continentId) || 0) + 1);
    }
  }
  
  const preferredContinents = Array.from(continentCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([continentId]) => continentId);
  
  // Combine attack frequency and aggression ratio
  const attackRatio = attacks.length > 0 ? attacks.length / totalActions : 0.5;
  const combinedAggression = (attackRatio + aggressionFromAggressive) / 2;
  
  return {
    playerId,
    aggressionLevel: combinedAggression,
    truceBreakerScore: attacks.length > 0 ? truceBreakerMoves / attacks.length : 0,
    opportunismScore: attacks.length > 0 ? opportunisticMoves / attacks.length : 0,
    averageTurnDuration: 0, // Would need turn timing data
    winRate: 0, // Would need game outcome data
    favoriteTargets,
    preferredContinents,
    gamesAnalyzed: games.size,
  };
}

// =============================================================================
// RAG-Specific Queries
// =============================================================================

/**
 * Query for RAG: "What has player X done to me?"
 */
export function queryPlayerActionsAgainstMe(
  myPlayerId: string,
  theirPlayerId: string,
  campaignId?: string
): MoveQueryResult {
  const filter: MoveQueryFilter = {
    playerId: theirPlayerId,
    targetPlayerId: myPlayerId,
    actionType: 'attack',
  };
  if (campaignId) filter.campaignId = campaignId;
  
  return queryMoves(filter, {
    limit: 50,
    orderBy: 'timestamp',
    orderDirection: 'desc',
  });
}

/**
 * Query for RAG: "Has player X ever betrayed anyone?"
 */
export function queryTruceBreakers(
  playerId: string,
  campaignId?: string
): MoveQueryResult {
  const filter: MoveQueryFilter = {
    playerId,
    truceBreakersOnly: true,
  };
  if (campaignId) filter.campaignId = campaignId;
  
  return queryMoves(filter, {
    limit: 50,
    orderBy: 'timestamp',
    orderDirection: 'desc',
  });
}

/**
 * Query for RAG: "Who does player X usually attack?"
 */
export function queryPlayerTargetHistory(
  playerId: string,
  campaignId?: string
): { targetId: string; attackCount: number; faction: string }[] {
  const filter: MoveQueryFilter = {
    playerId,
    actionType: 'attack',
  };
  if (campaignId) filter.campaignId = campaignId;
  
  const attacks = queryMoves(filter, { limit: 1000 });
  
  const targetCounts = new Map<string, { count: number; faction: string }>();
  
  for (const move of attacks.moves) {
    if (move.targetPlayerId) {
      const existing = targetCounts.get(move.targetPlayerId);
      if (existing) {
        existing.count++;
      } else {
        targetCounts.set(move.targetPlayerId, {
          count: 1,
          faction: move.targetFaction || 'unknown',
        });
      }
    }
  }
  
  return Array.from(targetCounts.entries())
    .map(([targetId, data]) => ({
      targetId,
      attackCount: data.count,
      faction: data.faction,
    }))
    .sort((a, b) => b.attackCount - a.attackCount);
}

/**
 * Query for RAG: "What territories does player X like to start in?"
 */
export function queryPlayerStartingPreferences(
  playerId: string,
  campaignId?: string
): { territoryId: string; count: number }[] {
  const filter: MoveQueryFilter = {
    playerId,
    actionType: 'starting_position',
  };
  if (campaignId) filter.campaignId = campaignId;
  
  const startingMoves = queryMoves(filter, { limit: 100 });
  
  const territoryCounts = new Map<string, number>();
  
  for (const move of startingMoves.moves) {
    const territoryId = move.targetTerritory;
    if (territoryId) {
      territoryCounts.set(territoryId, (territoryCounts.get(territoryId) || 0) + 1);
    }
  }
  
  return Array.from(territoryCounts.entries())
    .map(([territoryId, count]) => ({ territoryId, count }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Query for RAG: "Recent aggressive moves in this campaign"
 */
export function queryRecentAggressiveMoves(
  campaignId: string,
  limit: number = 20
): MoveQueryResult {
  return queryMoves(
    {
      campaignId,
      aggressiveOnly: true,
    },
    {
      limit,
      orderBy: 'timestamp',
      orderDirection: 'desc',
    }
  );
}
