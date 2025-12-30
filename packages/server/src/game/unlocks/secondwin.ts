/**
 * Second Win Pack Mechanics
 * 
 * Unlock condition: When one person gets to sign the board for a second time.
 * 
 * Contents:
 * - Homeland mechanic
 * - Resource card bonus for homeland
 * - 8 Mission cards
 * - Event cards
 * - World Capital sticker
 * - Rules stickers for the rulebook
 */

import type { FactionHomeland, ResourceCardDrawOptions } from './types.js';

// =============================================================================
// Homeland Tracking
// =============================================================================

/**
 * Initialize homeland tracking for a faction
 */
export function initializeFactionHomeland(factionId: string): FactionHomeland {
  return {
    factionId,
    startingLocations: new Map(),
    homeland: null,
  };
}

/**
 * Record a faction's starting location for a game
 * @param homeland Current homeland state
 * @param continentId The continent where the faction started this game
 */
export function recordStartingLocation(
  homeland: FactionHomeland,
  continentId: string
): FactionHomeland {
  const newLocations = new Map(homeland.startingLocations);
  const currentCount = newLocations.get(continentId) || 0;
  newLocations.set(continentId, currentCount + 1);
  
  // Determine homeland (continent with most starts)
  const newHomeland = calculateHomeland(newLocations);
  
  return {
    ...homeland,
    startingLocations: newLocations,
    homeland: newHomeland,
  };
}

/**
 * Calculate the homeland continent based on starting locations
 * Returns null if there's a tie for most starts
 */
export function calculateHomeland(
  startingLocations: Map<string, number>
): string | null {
  if (startingLocations.size === 0) {
    return null;
  }
  
  let maxCount = 0;
  let homeland: string | null = null;
  let hasTie = false;
  
  for (const [continentId, count] of startingLocations) {
    if (count > maxCount) {
      maxCount = count;
      homeland = continentId;
      hasTie = false;
    } else if (count === maxCount) {
      hasTie = true;
    }
  }
  
  // If there's a tie, faction does not have a homeland
  return hasTie ? null : homeland;
}

/**
 * Get the homeland continent for a faction
 */
export function getFactionHomeland(homeland: FactionHomeland): string | null {
  return homeland.homeland;
}

/**
 * Check if a faction has a homeland
 */
export function hasFactionHomeland(homeland: FactionHomeland): boolean {
  return homeland.homeland !== null;
}

/**
 * Get starting location counts for display
 */
export function getStartingLocationCounts(
  homeland: FactionHomeland
): Array<{ continentId: string; count: number }> {
  return Array.from(homeland.startingLocations.entries())
    .map(([continentId, count]) => ({ continentId, count }))
    .sort((a, b) => b.count - a.count);
}

// =============================================================================
// Resource Card Homeland Bonus
// =============================================================================

/**
 * Get resource card draw options with homeland bonus
 * 
 * Rule: At the end of your turn, when you draw a resource card,
 * you may draw a face up card containing a territory in your homeland,
 * even if you do not currently control that territory.
 */
export function getResourceCardDrawOptions(
  hasHomeland: boolean,
  homeland: string | null,
  faceUpCards: Array<{ cardId: string; territoryId: string; continentId: string }>,
  _controlledTerritories: string[]
): ResourceCardDrawOptions {
  // Filter to cards in homeland
  const homelandCards = hasHomeland && homeland
    ? faceUpCards
        .filter(card => card.continentId === homeland)
        .map(card => card.cardId)
    : [];
  
  return {
    homelandBonus: hasHomeland && homeland !== null,
    faceUpCards: faceUpCards.map(c => c.cardId),
    homelandCards,
  };
}

/**
 * Check if a player can draw a specific face-up card
 */
export function canDrawFaceUpCard(
  cardTerritoryId: string,
  cardContinentId: string,
  controlledTerritories: string[],
  hasHomeland: boolean,
  homeland: string | null
): boolean {
  // Normal rule: must control the territory
  if (controlledTerritories.includes(cardTerritoryId)) {
    return true;
  }
  
  // Homeland bonus: can draw if card is in homeland
  if (hasHomeland && homeland && cardContinentId === homeland) {
    return true;
  }
  
  return false;
}

// =============================================================================
// Second Win Mission Cards
// =============================================================================

export interface SecondWinMission {
  id: string;
  name: string;
  description: string;
  condition: SecondWinMissionCondition;
}

export type SecondWinMissionCondition =
  | { type: 'amphibious_onslaught'; seaConnectedTerritories: number }
  | { type: 'explore_the_world'; continentsPresent: number }
  | { type: 'imperial_might'; troops: number }
  | { type: 'reign_of_terror'; eliminatedPlayers: number }
  | { type: 'superior_infrastructure'; citiesControlled: number }
  | { type: 'unexpected_attack'; conqueredFromWeaker: boolean }
  | { type: 'urban_assault'; citiesConqueredInTurn: number }
  | { type: 'world_capital'; controlWorldCapital: boolean };

export const SECOND_WIN_MISSIONS: SecondWinMission[] = [
  {
    id: 'amphibious_onslaught',
    name: 'Amphibious Onslaught',
    description: 'Control 4 territories connected by sea-lines at the start of your turn',
    condition: { type: 'amphibious_onslaught', seaConnectedTerritories: 4 },
  },
  {
    id: 'explore_the_world',
    name: 'Explore the World',
    description: 'Have troops in all 6 continents at the start of your turn',
    condition: { type: 'explore_the_world', continentsPresent: 6 },
  },
  {
    id: 'imperial_might',
    name: 'Imperial Might',
    description: 'Control 20+ troops on the board at the start of your turn',
    condition: { type: 'imperial_might', troops: 20 },
  },
  {
    id: 'reign_of_terror',
    name: 'Reign of Terror',
    description: 'Eliminate 2 players in a single game',
    condition: { type: 'reign_of_terror', eliminatedPlayers: 2 },
  },
  {
    id: 'superior_infrastructure',
    name: 'Superior Infrastructure',
    description: 'Control 4 cities at the start of your turn',
    condition: { type: 'superior_infrastructure', citiesControlled: 4 },
  },
  {
    id: 'unexpected_attack',
    name: 'Unexpected Attack',
    description: 'Conquer a territory from a player who had more troops than you at the start of your turn',
    condition: { type: 'unexpected_attack', conqueredFromWeaker: true },
  },
  {
    id: 'urban_assault',
    name: 'Urban Assault',
    description: 'Conquer 2 city territories in a single turn',
    condition: { type: 'urban_assault', citiesConqueredInTurn: 2 },
  },
  {
    id: 'world_capital',
    name: 'World Capital',
    description: 'Control the World Capital at the start of your turn',
    condition: { type: 'world_capital', controlWorldCapital: true },
  },
];

/**
 * Check if a mission condition is met
 */
export function checkMissionCondition(
  mission: SecondWinMission,
  gameState: {
    controlledTerritories: string[];
    territoryContinents: Map<string, string>;
    territorySeaConnections: Map<string, string[]>;
    totalTroops: number;
    eliminatedByPlayer: number;
    citiesControlled: number;
    conqueredFromStronger: boolean;
    citiesConqueredThisTurn: number;
    worldCapitalTerritoryId: string | null;
  }
): boolean {
  const condition = mission.condition;
  
  switch (condition.type) {
    case 'amphibious_onslaught': {
      // Count territories connected by sea
      let seaConnected = 0;
      for (const territoryId of gameState.controlledTerritories) {
        const seaConnections = gameState.territorySeaConnections.get(territoryId) || [];
        if (seaConnections.length > 0) {
          seaConnected++;
        }
      }
      return seaConnected >= condition.seaConnectedTerritories;
    }
    
    case 'explore_the_world': {
      // Count continents with presence
      const continents = new Set<string>();
      for (const territoryId of gameState.controlledTerritories) {
        const continent = gameState.territoryContinents.get(territoryId);
        if (continent) {
          continents.add(continent);
        }
      }
      return continents.size >= condition.continentsPresent;
    }
    
    case 'imperial_might':
      return gameState.totalTroops >= condition.troops;
    
    case 'reign_of_terror':
      return gameState.eliminatedByPlayer >= condition.eliminatedPlayers;
    
    case 'superior_infrastructure':
      return gameState.citiesControlled >= condition.citiesControlled;
    
    case 'unexpected_attack':
      return condition.conqueredFromWeaker && gameState.conqueredFromStronger;
    
    case 'urban_assault':
      return gameState.citiesConqueredThisTurn >= condition.citiesConqueredInTurn;
    
    case 'world_capital':
      return condition.controlWorldCapital && 
        gameState.worldCapitalTerritoryId !== null &&
        gameState.controlledTerritories.includes(gameState.worldCapitalTerritoryId);
    
    default:
      return false;
  }
}

// =============================================================================
// Second Win Events
// =============================================================================

export interface SecondWinEvent {
  id: string;
  name: string;
  description: string;
}

export const SECOND_WIN_EVENTS: SecondWinEvent[] = [
  {
    id: 'homeland_defense',
    name: 'Homeland Defense',
    description: 'Each faction gains +1 defense in their homeland this turn',
  },
  {
    id: 'homeland_rally',
    name: 'Homeland Rally',
    description: 'Each faction places 2 bonus troops in their homeland',
  },
];
