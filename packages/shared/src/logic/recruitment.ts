/**
 * Troop recruitment calculation
 * 
 * Implements the Risk Legacy recruitment rules:
 * - Base: (Territories + Population) / 3, rounded down (minimum 3)
 * - Add continent bonuses for fully controlled continents
 * - Add bonuses from card turn-ins
 * - Add faction-specific bonuses
 */

import type {
  PlayerId,
  TerritoryId,
  ContinentId,
  TerritoryState,
  ContinentState,
  CampaignFaction,
} from '../types/entities.js';

import type { RecruitmentBreakdown } from '../types/game-state.js';

import type { Board } from './board.js';

/**
 * Calculate population from cities in controlled territories
 */
export function calculatePopulation(
  territories: ReadonlyMap<TerritoryId, TerritoryState>,
  playerId: PlayerId
): number {
  let population = 0;

  for (const territory of territories.values()) {
    if (territory.owner === playerId && territory.city) {
      population += territory.city.population;
    }
  }

  return population;
}

/**
 * Count territories controlled by a player
 */
export function countControlledTerritories(
  territories: ReadonlyMap<TerritoryId, TerritoryState>,
  playerId: PlayerId
): number {
  let count = 0;

  for (const territory of territories.values()) {
    if (territory.owner === playerId) {
      count++;
    }
  }

  return count;
}

/**
 * Check if a player controls all territories in a continent
 */
export function controlsContinent(
  board: Board,
  territories: ReadonlyMap<TerritoryId, TerritoryState>,
  continentId: ContinentId,
  playerId: PlayerId
): boolean {
  const continentTerritories = board.continentTerritories.get(continentId);
  if (!continentTerritories) return false;

  for (const territoryId of continentTerritories) {
    const territory = territories.get(territoryId);
    if (!territory || territory.owner !== playerId) {
      return false;
    }
  }

  return true;
}

/**
 * Calculate continent bonuses for a player
 */
export function calculateContinentBonuses(
  board: Board,
  territories: ReadonlyMap<TerritoryId, TerritoryState>,
  continents: ReadonlyMap<ContinentId, ContinentState>,
  playerId: PlayerId
): RecruitmentBreakdown['continentBonuses'] {
  const bonuses: {
    continentId: ContinentId;
    continentName: string;
    bonus: number;
    namedBonus?: number;
  }[] = [];

  for (const [continentId, continent] of board.continents) {
    if (controlsContinent(board, territories, continentId, playerId)) {
      const continentState = continents.get(continentId);
      const baseBonus = continentState?.baseBonus ?? continent.bonus;

      // Check for named continent bonus (only applies to player who named it)
      let namedBonus: number | undefined;
      if (
        continentState?.namedBonus &&
        continentState.namedBonus.namedBy === playerId
      ) {
        namedBonus = continentState.namedBonus.bonusAmount;
      }

      const continentBonus: {
        continentId: ContinentId;
        continentName: string;
        bonus: number;
        namedBonus?: number;
      } = {
        continentId,
        continentName: continentState?.customName ?? continent.name,
        bonus: baseBonus,
      };
      
      if (namedBonus !== undefined) {
        continentBonus.namedBonus = namedBonus;
      }
      
      bonuses.push(continentBonus);
    }
  }

  return bonuses;
}

/**
 * Check if faction has round-up bonus (Imperial Balkania power)
 */
function hasRoundUpBonus(faction: CampaignFaction): boolean {
  // Check if the faction's chosen power or earned powers include the round-up ability
  const roundUpDescription = 'round up when dividing';
  
  if (faction.chosenPower.description.toLowerCase().includes(roundUpDescription)) {
    return true;
  }
  
  for (const power of faction.earnedPowers) {
    if (power.description.toLowerCase().includes(roundUpDescription)) {
      return true;
    }
  }
  
  return false;
}

/**
 * Calculate total troop recruitment for a player
 */
export function calculateRecruitment(
  board: Board,
  territories: ReadonlyMap<TerritoryId, TerritoryState>,
  continents: ReadonlyMap<ContinentId, ContinentState>,
  playerId: PlayerId,
  faction: CampaignFaction,
  cardBonus: number = 0
): RecruitmentBreakdown {
  // Count territories
  const territoriesControlled = countControlledTerritories(territories, playerId);

  // Calculate population from cities
  const totalPopulation = calculatePopulation(territories, playerId);

  // Base recruitment: (territories + population) / 3
  const rawBase = territoriesControlled + totalPopulation;
  
  // Check for round-up faction bonus (Imperial Balkania)
  const roundUp = hasRoundUpBonus(faction);
  
  let baseRecruitment: number;
  if (roundUp) {
    baseRecruitment = Math.ceil(rawBase / 3);
  } else {
    baseRecruitment = Math.floor(rawBase / 3);
  }
  
  // Minimum of 3 troops
  baseRecruitment = Math.max(baseRecruitment, 3);

  // Calculate continent bonuses
  const continentBonuses = calculateContinentBonuses(
    board,
    territories,
    continents,
    playerId
  );

  // Sum up total continent bonus
  const totalContinentBonus = continentBonuses.reduce(
    (sum, bonus) => sum + bonus.bonus + (bonus.namedBonus ?? 0),
    0
  );

  // Faction bonus (could be from certain powers, currently 0)
  const factionBonus = 0;

  // Calculate total
  const totalRecruitment =
    baseRecruitment + totalContinentBonus + cardBonus + factionBonus;

  return {
    territoriesControlled,
    totalPopulation,
    baseRecruitment,
    continentBonuses,
    cardBonus,
    factionBonus,
    totalRecruitment,
  };
}

/**
 * Calculate card set value
 * 
 * Card sets have escalating values as more sets are turned in during a campaign.
 * Initial values: 4, 6, 8, 10, 12, 15, 20, 25, 30...
 */
export function calculateCardSetValue(setsAlreadyTurnedIn: number): number {
  // Standard Risk Legacy card values
  const fixedValues = [4, 6, 8, 10, 12, 15];
  
  if (setsAlreadyTurnedIn < fixedValues.length) {
    return fixedValues[setsAlreadyTurnedIn]!;
  }
  
  // After the fixed values, increase by 5 each time
  return 15 + (setsAlreadyTurnedIn - fixedValues.length + 1) * 5;
}

/**
 * Check if a set of cards is a valid turn-in set
 * 
 * Valid sets:
 * - Three of a kind (same symbol, wilds can substitute)
 * - One of each (different symbols, wilds can substitute)
 */
export function isValidCardSet(symbols: readonly string[]): boolean {
  if (symbols.length !== 3) return false;
  
  // Count each symbol type
  const counts = new Map<string, number>();
  for (const symbol of symbols) {
    counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
  }
  
  const wildCount = counts.get('wild') ?? 0;
  const nonWildSymbols = Array.from(counts.keys()).filter(k => k !== 'wild');
  
  // Check for 3 of a kind (including wilds)
  // e.g., infantry+infantry+wild, or infantry+wild+wild, or wild+wild+wild
  for (const symbol of nonWildSymbols) {
    const count = counts.get(symbol) ?? 0;
    if (count + wildCount >= 3) {
      return true;
    }
  }
  
  // 3 wilds is valid
  if (wildCount >= 3) {
    return true;
  }
  
  // Check for 1 of each (with wild counting as any)
  // Need 3 different "effective" symbols
  // e.g., infantry+cavalry+artillery, or infantry+cavalry+wild
  const uniqueNonWild = nonWildSymbols.length;
  if (uniqueNonWild + wildCount >= 3 && uniqueNonWild >= 1) {
    // Make sure we're not double-counting (2 of same + wild is 3 of kind, not 1 of each)
    // Only valid as "1 of each" if all non-wilds are different (count = 1)
    const allSingles = nonWildSymbols.every(s => counts.get(s) === 1);
    if (allSingles) {
      return true;
    }
  }
  
  return false;
}

/**
 * Calculate bonus troops for controlling a territory matching a turned-in card
 */
export function calculateTerritoryCardBonus(
  cardTerritoryIds: readonly TerritoryId[],
  controlledTerritories: ReadonlySet<TerritoryId>
): number {
  let bonus = 0;
  
  for (const territoryId of cardTerritoryIds) {
    if (controlledTerritories.has(territoryId)) {
      bonus += 2; // +2 troops per matching territory you control
    }
  }
  
  return bonus;
}
