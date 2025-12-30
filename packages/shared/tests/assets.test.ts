/**
 * Asset loading tests
 */

import { describe, expect, test, beforeAll } from 'bun:test';
import { resolve } from 'path';
import {
  loadAllPacks,
  getPack,
  getCard,
  getAllFactions,
  loadBoardTopologyFile,
} from '../src/assets/index.js';
import { loadBoardTopology, validateBoardTopology } from '../src/logic/board.js';
import type { PackRegistry } from '../src/assets/types.js';

// Path to assets directory
const ASSETS_PATH = resolve(__dirname, '../../../assets');

describe('Asset Loading', () => {
  let registry: PackRegistry;

  beforeAll(async () => {
    registry = await loadAllPacks(ASSETS_PATH);
  });

  test('loads all 7 packs', () => {
    expect(registry.packs.size).toBe(7);
    expect(registry.packOrder).toContain('base');
    expect(registry.packOrder).toContain('minorcities');
    expect(registry.packOrder).toContain('eliminated');
    expect(registry.packOrder).toContain('secondwin');
    expect(registry.packOrder).toContain('worldcapital');
    expect(registry.packOrder).toContain('threemissiles');
    expect(registry.packOrder).toContain('thirtytroops');
  });

  test('base pack contains factions', () => {
    const basePack = getPack(registry, 'base');
    expect(basePack).toBeDefined();
    expect(basePack?.factions).toBeDefined();
    expect(basePack?.factions?.cards.length).toBe(5);
  });

  test('base pack contains 5 factions with correct names', () => {
    const factions = getAllFactions(registry);
    const factionNames = factions.map(f => f.data.name);
    
    expect(factionNames).toContain('Imperial Balkania');
    expect(factionNames).toContain('Enclave of the Bear');
    expect(factionNames).toContain('Khan Industries');
    expect(factionNames).toContain('Die Mechaniker');
    expect(factionNames).toContain('Saharan Republic');
  });

  test('base pack contains 10 starter powers (2 per faction)', () => {
    const basePack = getPack(registry, 'base');
    expect(basePack?.powers?.cards.length).toBe(10);
    
    // All should be starter type
    for (const power of basePack?.powers?.cards ?? []) {
      expect(power.data.type).toBe('starter');
    }
  });

  test('base pack contains territory cards', () => {
    const basePack = getPack(registry, 'base');
    expect(basePack?.territories).toBeDefined();
    expect(basePack?.territories?.cards.length).toBeGreaterThan(40);
  });

  test('can look up cards by namespace', () => {
    const card = getCard(registry, 'balkania.factions.base.risklegacy.spacemandev');
    expect(card).toBeDefined();
    expect(card?.data.name).toBe('Imperial Balkania');
  });

  test('all cards are indexed', () => {
    expect(registry.allCards.size).toBeGreaterThan(0);
    
    // Every card should have a namespace
    for (const [namespace, card] of registry.allCards) {
      expect(namespace).toBeTruthy();
      expect(card.namespace).toBe(namespace);
    }
  });
});

describe('Board Topology', () => {
  test('loads original board topology', async () => {
    const topology = await loadBoardTopologyFile(`${ASSETS_PATH}/board/original-topology.json`);
    
    expect(topology.version).toBe('original');
    expect(topology.continents.length).toBe(6);
    expect(topology.territories.length).toBe(42);
  });

  test('original board has correct continent bonuses', async () => {
    const topology = await loadBoardTopologyFile(`${ASSETS_PATH}/board/original-topology.json`);
    
    const continentBonuses = new Map(
      topology.continents.map(c => [c.id, c.bonus])
    );
    
    expect(continentBonuses.get('north-america')).toBe(5);
    expect(continentBonuses.get('south-america')).toBe(2);
    expect(continentBonuses.get('europe')).toBe(5);
    expect(continentBonuses.get('africa')).toBe(3);
    expect(continentBonuses.get('asia')).toBe(7);
    expect(continentBonuses.get('australia')).toBe(2);
  });

  test('board topology validates correctly', async () => {
    const topology = await loadBoardTopologyFile(`${ASSETS_PATH}/board/original-topology.json`);
    const errors = validateBoardTopology(topology);
    
    expect(errors).toEqual([]);
  });

  test('board can be loaded into game logic', async () => {
    const topology = await loadBoardTopologyFile(`${ASSETS_PATH}/board/original-topology.json`);
    const board = loadBoardTopology(topology);
    
    expect(board.territories.size).toBe(42);
    expect(board.continents.size).toBe(6);
    
    // Test adjacency lookup
    expect(board.adjacencyMap.get('north-america-alaska')).toBeDefined();
    expect(board.adjacencyMap.get('north-america-alaska')?.has('asia-kamchatka')).toBe(true);
  });
});
