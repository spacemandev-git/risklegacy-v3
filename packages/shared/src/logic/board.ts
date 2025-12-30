/**
 * Board topology loading and validation
 * 
 * Handles loading board configurations from JSON and providing
 * adjacency lookups for game logic.
 */

import type {
  BoardTopology,
  Territory,
  Continent,
  TerritoryId,
  ContinentId,
} from '../types/entities.js';

/**
 * Loaded board with efficient lookup structures
 */
export interface Board {
  readonly version: 'original' | 'advanced';
  readonly territories: ReadonlyMap<TerritoryId, Territory>;
  readonly continents: ReadonlyMap<ContinentId, Continent>;
  readonly adjacencyMap: ReadonlyMap<TerritoryId, ReadonlySet<TerritoryId>>;
  readonly continentTerritories: ReadonlyMap<ContinentId, ReadonlySet<TerritoryId>>;
}

/**
 * Parse board topology JSON into a Board object with lookup maps
 */
export function loadBoardTopology(topology: BoardTopology): Board {
  // Build territory map
  const territories = new Map<TerritoryId, Territory>();
  for (const territory of topology.territories) {
    territories.set(territory.id, territory);
  }

  // Build continent map
  const continents = new Map<ContinentId, Continent>();
  for (const continent of topology.continents) {
    continents.set(continent.id, continent);
  }

  // Build adjacency map (bidirectional lookup)
  const adjacencyMap = new Map<TerritoryId, Set<TerritoryId>>();
  for (const territory of topology.territories) {
    const adjacent = new Set(territory.adjacentTo);
    adjacencyMap.set(territory.id, adjacent);
  }

  // Build continent -> territories map
  const continentTerritories = new Map<ContinentId, Set<TerritoryId>>();
  for (const continent of topology.continents) {
    continentTerritories.set(continent.id, new Set(continent.territories));
  }

  // Validate bidirectional adjacency
  for (const [territoryId, adjacent] of adjacencyMap) {
    for (const neighborId of adjacent) {
      const neighborAdjacent = adjacencyMap.get(neighborId);
      if (!neighborAdjacent?.has(territoryId)) {
        console.warn(
          `Adjacency mismatch: ${territoryId} -> ${neighborId} but not reverse`
        );
      }
    }
  }

  return {
    version: topology.version,
    territories: territories as ReadonlyMap<TerritoryId, Territory>,
    continents: continents as ReadonlyMap<ContinentId, Continent>,
    adjacencyMap: adjacencyMap as ReadonlyMap<TerritoryId, ReadonlySet<TerritoryId>>,
    continentTerritories: continentTerritories as ReadonlyMap<ContinentId, ReadonlySet<TerritoryId>>,
  };
}

/**
 * Check if two territories are adjacent
 */
export function isAdjacent(
  board: Board,
  from: TerritoryId,
  to: TerritoryId
): boolean {
  const adjacent = board.adjacencyMap.get(from);
  return adjacent?.has(to) ?? false;
}

/**
 * Get all territories adjacent to a given territory
 */
export function getAdjacentTerritories(
  board: Board,
  territoryId: TerritoryId
): readonly TerritoryId[] {
  const adjacent = board.adjacencyMap.get(territoryId);
  return adjacent ? Array.from(adjacent) : [];
}

/**
 * Get the continent a territory belongs to
 */
export function getContinentForTerritory(
  board: Board,
  territoryId: TerritoryId
): Continent | undefined {
  const territory = board.territories.get(territoryId);
  if (!territory) return undefined;
  return board.continents.get(territory.continent);
}

/**
 * Get all territories in a continent
 */
export function getTerritoriesInContinent(
  board: Board,
  continentId: ContinentId
): readonly TerritoryId[] {
  const territories = board.continentTerritories.get(continentId);
  return territories ? Array.from(territories) : [];
}

/**
 * Check if a path exists between two territories through controlled territories
 * Uses BFS to find any valid path
 */
export function hasConnectedPath(
  board: Board,
  from: TerritoryId,
  to: TerritoryId,
  controlledTerritories: ReadonlySet<TerritoryId>
): boolean {
  if (from === to) return true;
  if (!controlledTerritories.has(from) || !controlledTerritories.has(to)) {
    return false;
  }

  const visited = new Set<TerritoryId>();
  const queue: TerritoryId[] = [from];

  while (queue.length > 0) {
    const current = queue.shift()!;
    
    if (current === to) return true;
    if (visited.has(current)) continue;
    
    visited.add(current);

    const adjacent = board.adjacencyMap.get(current);
    if (!adjacent) continue;

    for (const neighbor of adjacent) {
      if (!visited.has(neighbor) && controlledTerritories.has(neighbor)) {
        queue.push(neighbor);
      }
    }
  }

  return false;
}

/**
 * Get the shortest path between two territories through controlled territories
 * Returns null if no path exists
 */
export function findPath(
  board: Board,
  from: TerritoryId,
  to: TerritoryId,
  controlledTerritories: ReadonlySet<TerritoryId>
): readonly TerritoryId[] | null {
  if (from === to) return [from];
  if (!controlledTerritories.has(from) || !controlledTerritories.has(to)) {
    return null;
  }

  const visited = new Set<TerritoryId>();
  const queue: { territory: TerritoryId; path: TerritoryId[] }[] = [
    { territory: from, path: [from] },
  ];

  while (queue.length > 0) {
    const { territory: current, path } = queue.shift()!;

    if (current === to) return path;
    if (visited.has(current)) continue;

    visited.add(current);

    const adjacent = board.adjacencyMap.get(current);
    if (!adjacent) continue;

    for (const neighbor of adjacent) {
      if (!visited.has(neighbor) && controlledTerritories.has(neighbor)) {
        queue.push({ territory: neighbor, path: [...path, neighbor] });
      }
    }
  }

  return null;
}

/**
 * Validate a board topology for consistency
 */
export function validateBoardTopology(topology: BoardTopology): string[] {
  const errors: string[] = [];

  // Check all territories exist
  const territoryIds = new Set(topology.territories.map(t => t.id));

  // Validate continent references
  for (const continent of topology.continents) {
    for (const territoryId of continent.territories) {
      if (!territoryIds.has(territoryId)) {
        errors.push(
          `Continent ${continent.id} references non-existent territory ${territoryId}`
        );
      }
    }
  }

  // Validate adjacency references
  for (const territory of topology.territories) {
    for (const adjacentId of territory.adjacentTo) {
      if (!territoryIds.has(adjacentId)) {
        errors.push(
          `Territory ${territory.id} references non-existent adjacent territory ${adjacentId}`
        );
      }
    }
  }

  // Check all territories belong to a continent
  const continentMembership = new Set<TerritoryId>();
  for (const continent of topology.continents) {
    for (const territoryId of continent.territories) {
      if (continentMembership.has(territoryId)) {
        errors.push(`Territory ${territoryId} belongs to multiple continents`);
      }
      continentMembership.add(territoryId);
    }
  }

  for (const territory of topology.territories) {
    if (!continentMembership.has(territory.id)) {
      errors.push(`Territory ${territory.id} does not belong to any continent`);
    }
  }

  return errors;
}
