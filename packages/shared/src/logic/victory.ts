/**
 * Victory condition checking
 * 
 * Risk Legacy victory: Control 4 Red Stars simultaneously
 * (this number may change during campaign)
 * 
 * Red Star sources:
 * - HQ you control: 1 star
 * - Major Cities you control: 1 star each
 * - World Capital you control: 1 star
 * - Red Star tokens: variable
 */

import type {
  PlayerId,
  TerritoryId,
  TerritoryState,
  PlayerGameState,
} from '../types/entities.js';

/**
 * Breakdown of a player's Red Stars
 */
export interface StarBreakdown {
  readonly playerId: PlayerId;
  readonly totalStars: number;
  readonly hasVictory: boolean;
  readonly sources: readonly StarSource[];
}

/**
 * Individual source of Red Stars
 */
export interface StarSource {
  readonly type: 'hq' | 'major_city' | 'world_capital' | 'token';
  readonly count: number;
  readonly territoryId?: TerritoryId;
  readonly territoryName?: string;
}

/**
 * Count Red Stars from controlled territories
 */
export function countStarsFromTerritories(
  territories: ReadonlyMap<TerritoryId, TerritoryState>,
  playerId: PlayerId
): { stars: number; sources: StarSource[] } {
  let stars = 0;
  const sources: StarSource[] = [];
  
  for (const [territoryId, territory] of territories) {
    if (territory.owner !== playerId) continue;
    
    // Check for HQ
    if (territory.hq?.owner === playerId) {
      stars += 1;
      sources.push({
        type: 'hq',
        count: 1,
        territoryId,
      });
    }
    
    // Check for cities
    if (territory.city) {
      if (territory.city.type === 'major') {
        stars += 1;
        sources.push({
          type: 'major_city',
          count: 1,
          territoryId,
          territoryName: territory.city.name,
        });
      } else if (territory.city.type === 'world_capital') {
        stars += 1;
        sources.push({
          type: 'world_capital',
          count: 1,
          territoryId,
          territoryName: territory.city.name,
        });
      }
      // Minor cities don't grant stars
    }
  }
  
  return { stars, sources };
}

/**
 * Get complete star breakdown for a player
 */
export function getStarBreakdown(
  territories: ReadonlyMap<TerritoryId, TerritoryState>,
  playerState: PlayerGameState,
  starsToWin: number = 4
): StarBreakdown {
  const playerId = playerState.playerId;
  
  // Stars from territories
  const { stars: territoryStars, sources } = countStarsFromTerritories(
    territories,
    playerId
  );
  
  // Stars from tokens (stored in player state)
  const tokenStars = playerState.stars;
  if (tokenStars > 0) {
    sources.push({
      type: 'token',
      count: tokenStars,
    });
  }
  
  const totalStars = territoryStars + tokenStars;
  
  return {
    playerId,
    totalStars,
    hasVictory: totalStars >= starsToWin,
    sources,
  };
}

/**
 * Check if a player has achieved victory
 */
export function checkVictory(
  territories: ReadonlyMap<TerritoryId, TerritoryState>,
  playerState: PlayerGameState,
  starsToWin: number = 4
): boolean {
  const breakdown = getStarBreakdown(territories, playerState, starsToWin);
  return breakdown.hasVictory;
}

/**
 * Check all players for victory
 */
export function findWinner(
  territories: ReadonlyMap<TerritoryId, TerritoryState>,
  players: ReadonlyMap<PlayerId, PlayerGameState>,
  starsToWin: number = 4
): PlayerId | null {
  for (const [playerId, playerState] of players) {
    if (playerState.isEliminated) continue;
    
    if (checkVictory(territories, playerState, starsToWin)) {
      return playerId;
    }
  }
  
  return null;
}

/**
 * Calculate how close each player is to victory
 * Useful for AI decision making
 */
export function getVictoryProximity(
  territories: ReadonlyMap<TerritoryId, TerritoryState>,
  players: ReadonlyMap<PlayerId, PlayerGameState>,
  starsToWin: number = 4
): Map<PlayerId, { stars: number; needed: number; percentage: number }> {
  const result = new Map<PlayerId, { stars: number; needed: number; percentage: number }>();
  
  for (const [playerId, playerState] of players) {
    if (playerState.isEliminated) continue;
    
    const breakdown = getStarBreakdown(territories, playerState, starsToWin);
    result.set(playerId, {
      stars: breakdown.totalStars,
      needed: Math.max(0, starsToWin - breakdown.totalStars),
      percentage: (breakdown.totalStars / starsToWin) * 100,
    });
  }
  
  return result;
}

/**
 * Find potential star targets for a player
 */
export function findStarTargets(
  territories: ReadonlyMap<TerritoryId, TerritoryState>,
  playerId: PlayerId
): readonly { territoryId: TerritoryId; type: 'hq' | 'major_city' | 'world_capital'; owner: PlayerId | null }[] {
  const targets: { territoryId: TerritoryId; type: 'hq' | 'major_city' | 'world_capital'; owner: PlayerId | null }[] = [];
  
  for (const [territoryId, territory] of territories) {
    // Skip territories the player already controls
    if (territory.owner === playerId) continue;
    
    // Check for HQs
    if (territory.hq && territory.hq.owner !== playerId) {
      targets.push({
        territoryId,
        type: 'hq',
        owner: territory.owner,
      });
    }
    
    // Check for major cities and world capital
    if (territory.city) {
      if (territory.city.type === 'major') {
        targets.push({
          territoryId,
          type: 'major_city',
          owner: territory.owner,
        });
      } else if (territory.city.type === 'world_capital') {
        targets.push({
          territoryId,
          type: 'world_capital',
          owner: territory.owner,
        });
      }
    }
  }
  
  return targets;
}

/**
 * Check if eliminating a player would cause their HQ to be demolished
 */
export function wouldDemolishHq(
  territories: ReadonlyMap<TerritoryId, TerritoryState>,
  targetPlayerId: PlayerId
): boolean {
  for (const territory of territories.values()) {
    if (territory.hq?.owner === targetPlayerId) {
      return true;
    }
  }
  return false;
}

/**
 * Count remaining players (not eliminated)
 */
export function countRemainingPlayers(
  players: ReadonlyMap<PlayerId, PlayerGameState>
): number {
  let count = 0;
  for (const player of players.values()) {
    if (!player.isEliminated) {
      count++;
    }
  }
  return count;
}

/**
 * Check if a player is eliminated (controls 0 territories)
 */
export function isPlayerEliminated(
  territories: ReadonlyMap<TerritoryId, TerritoryState>,
  playerId: PlayerId
): boolean {
  for (const territory of territories.values()) {
    if (territory.owner === playerId) {
      return false;
    }
  }
  return true;
}
