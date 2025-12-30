/**
 * Recruitment logic tests
 */

import { describe, expect, test } from 'bun:test';
import {
  calculatePopulation,
  countControlledTerritories,
  calculateCardSetValue,
  isValidCardSet,
} from '../src/logic/recruitment.js';

import type { TerritoryState } from '../src/types/entities.js';

// Helper to create mock territory state
function createTerritoryState(
  territoryId: string,
  owner: string | null,
  troops: number,
  city?: { type: 'minor' | 'major' | 'world_capital'; name: string; population: 1 | 2 | 5 }
): TerritoryState {
  return {
    territoryId,
    owner,
    troops,
    city: city ? { ...city, foundedBy: undefined } : undefined,
  };
}

describe('calculatePopulation', () => {
  test('returns 0 with no cities', () => {
    const territories = new Map<string, TerritoryState>([
      ['t1', createTerritoryState('t1', 'player1', 3)],
      ['t2', createTerritoryState('t2', 'player1', 2)],
    ]);
    
    expect(calculatePopulation(territories, 'player1')).toBe(0);
  });

  test('counts minor city as 1', () => {
    const territories = new Map<string, TerritoryState>([
      ['t1', createTerritoryState('t1', 'player1', 3, { type: 'minor', name: 'City', population: 1 })],
    ]);
    
    expect(calculatePopulation(territories, 'player1')).toBe(1);
  });

  test('counts major city as 2', () => {
    const territories = new Map<string, TerritoryState>([
      ['t1', createTerritoryState('t1', 'player1', 3, { type: 'major', name: 'City', population: 2 })],
    ]);
    
    expect(calculatePopulation(territories, 'player1')).toBe(2);
  });

  test('counts world capital as 5', () => {
    const territories = new Map<string, TerritoryState>([
      ['t1', createTerritoryState('t1', 'player1', 3, { type: 'world_capital', name: 'Capital', population: 5 })],
    ]);
    
    expect(calculatePopulation(territories, 'player1')).toBe(5);
  });

  test('only counts cities in controlled territories', () => {
    const territories = new Map<string, TerritoryState>([
      ['t1', createTerritoryState('t1', 'player1', 3, { type: 'major', name: 'City', population: 2 })],
      ['t2', createTerritoryState('t2', 'player2', 3, { type: 'major', name: 'City2', population: 2 })],
    ]);
    
    expect(calculatePopulation(territories, 'player1')).toBe(2);
  });

  test('sums multiple cities', () => {
    const territories = new Map<string, TerritoryState>([
      ['t1', createTerritoryState('t1', 'player1', 3, { type: 'minor', name: 'City1', population: 1 })],
      ['t2', createTerritoryState('t2', 'player1', 3, { type: 'major', name: 'City2', population: 2 })],
      ['t3', createTerritoryState('t3', 'player1', 3, { type: 'minor', name: 'City3', population: 1 })],
    ]);
    
    expect(calculatePopulation(territories, 'player1')).toBe(4);
  });
});

describe('countControlledTerritories', () => {
  test('counts only owned territories', () => {
    const territories = new Map<string, TerritoryState>([
      ['t1', createTerritoryState('t1', 'player1', 3)],
      ['t2', createTerritoryState('t2', 'player1', 2)],
      ['t3', createTerritoryState('t3', 'player2', 1)],
      ['t4', createTerritoryState('t4', null, 0)],
    ]);
    
    expect(countControlledTerritories(territories, 'player1')).toBe(2);
    expect(countControlledTerritories(territories, 'player2')).toBe(1);
  });
});

describe('calculateCardSetValue', () => {
  test('first set is worth 4', () => {
    expect(calculateCardSetValue(0)).toBe(4);
  });

  test('escalates correctly', () => {
    expect(calculateCardSetValue(1)).toBe(6);
    expect(calculateCardSetValue(2)).toBe(8);
    expect(calculateCardSetValue(3)).toBe(10);
    expect(calculateCardSetValue(4)).toBe(12);
    expect(calculateCardSetValue(5)).toBe(15);
  });

  test('increases by 5 after fixed values', () => {
    expect(calculateCardSetValue(6)).toBe(20);
    expect(calculateCardSetValue(7)).toBe(25);
    expect(calculateCardSetValue(8)).toBe(30);
  });
});

describe('isValidCardSet', () => {
  test('rejects sets with wrong count', () => {
    expect(isValidCardSet(['infantry', 'infantry'])).toBe(false);
    expect(isValidCardSet(['infantry', 'infantry', 'infantry', 'cavalry'])).toBe(false);
  });

  test('accepts three of a kind', () => {
    expect(isValidCardSet(['infantry', 'infantry', 'infantry'])).toBe(true);
    expect(isValidCardSet(['cavalry', 'cavalry', 'cavalry'])).toBe(true);
    expect(isValidCardSet(['artillery', 'artillery', 'artillery'])).toBe(true);
  });

  test('accepts one of each', () => {
    expect(isValidCardSet(['infantry', 'cavalry', 'artillery'])).toBe(true);
  });

  test('wild cards can substitute', () => {
    expect(isValidCardSet(['infantry', 'infantry', 'wild'])).toBe(true);
    expect(isValidCardSet(['infantry', 'wild', 'wild'])).toBe(true);
    expect(isValidCardSet(['infantry', 'cavalry', 'wild'])).toBe(true);
  });
});
