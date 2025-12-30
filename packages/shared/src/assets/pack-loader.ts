/**
 * Pack loader for Risk Legacy game assets
 * 
 * Loads all unlock packs and their contents from the assets directory.
 * Designed to work both in Node.js/Bun (server) and browser (with bundled assets).
 */

import type {
  PackRegistry,
  LoadedPack,
  LoadedDeck,
  YamlCard,
  FactionCard,
  PowerCard,
  TerritoryCardDef,
  ScarCard,
  EventCard,
  MissionCardDef,
  RuleCard,
} from './types.js';

import {
  parseDeckFile,
  parseCardsFile,
  parseUnlocksFile,
} from './yaml-parser.js';

// =============================================================================
// File System Loader (for server-side)
// =============================================================================

/**
 * Load a text file from the file system
 */
async function loadTextFile(path: string): Promise<string> {
  // Use Bun's file API if available, otherwise fall back to fs
  if (typeof Bun !== 'undefined') {
    const file = Bun.file(path);
    return file.text();
  }
  
  // Fallback for Node.js
  const fs = await import('fs/promises');
  return fs.readFile(path, 'utf-8');
}

/**
 * Check if a path exists
 */
async function pathExists(path: string): Promise<boolean> {
  try {
    if (typeof Bun !== 'undefined') {
      const file = Bun.file(path);
      return await file.exists();
    }
    
    const fs = await import('fs/promises');
    await fs.access(path);
    return true;
  } catch {
    return false;
  }
}



// =============================================================================
// Deck Loader
// =============================================================================

/**
 * Load a deck and its cards from a directory
 */
async function loadDeck<T extends YamlCard>(
  packPath: string,
  category: string
): Promise<LoadedDeck<T> | undefined> {
  const categoryPath = `${packPath}/${category}`;
  const deckPath = `${categoryPath}/deck.yaml`;
  const cardsPath = `${categoryPath}/cards.yaml`;
  
  // Check if the required files exist (not the directory)
  if (!(await pathExists(deckPath)) || !(await pathExists(cardsPath))) {
    return undefined;
  }
  
  try {
    const deckContent = await loadTextFile(deckPath);
    const cardsContent = await loadTextFile(cardsPath);
    
    const deck = parseDeckFile(deckContent);
    const cards = parseCardsFile<T>(cardsContent);
    
    return { deck, cards };
  } catch (error) {
    console.warn(`Failed to load deck ${category} from ${packPath}:`, error);
    return undefined;
  }
}

// =============================================================================
// Pack Loader
// =============================================================================

/**
 * Load a single pack and all its contents
 */
async function loadPack(
  assetsPath: string,
  packId: string,
  description: string
): Promise<LoadedPack> {
  const packPath = `${assetsPath}/unlocks/${packId}`;
  
  const pack: LoadedPack = {
    id: packId,
    description,
    factions: await loadDeck<FactionCard>(packPath, 'factions'),
    powers: await loadDeck<PowerCard>(packPath, 'powers'),
    territories: await loadDeck<TerritoryCardDef>(packPath, 'territories'),
    scars: await loadDeck<ScarCard>(packPath, 'scars'),
    events: await loadDeck<EventCard>(packPath, 'events'),
    missions: await loadDeck<MissionCardDef>(packPath, 'missions'),
    rules: await loadDeck<RuleCard>(packPath, 'rules'),
    stickersheet: await loadDeck<YamlCard>(packPath, 'stickersheet'),
  };
  
  return pack;
}

/**
 * Load all packs from the assets directory
 */
export async function loadAllPacks(assetsPath: string): Promise<PackRegistry> {
  const unlocksPath = `${assetsPath}/unlocks/unlocks.yaml`;
  
  // Load unlocks definition
  const unlocksContent = await loadTextFile(unlocksPath);
  const unlocksDef = parseUnlocksFile(unlocksContent);
  
  // Load each pack
  const packs = new Map<string, LoadedPack>();
  const allCards = new Map<string, YamlCard>();
  const packOrder: string[] = [];
  
  for (const [packId, packDef] of Object.entries(unlocksDef.packs)) {
    try {
      const pack = await loadPack(assetsPath, packId, packDef.description);
      packs.set(packId, pack);
      packOrder.push(packId);
      
      // Index all cards by namespace
      const deckTypes = [
        pack.factions,
        pack.powers,
        pack.territories,
        pack.scars,
        pack.events,
        pack.missions,
        pack.rules,
        pack.stickersheet,
      ];
      
      for (const deck of deckTypes) {
        if (deck) {
          for (const card of deck.cards) {
            allCards.set(card.namespace, card);
          }
        }
      }
    } catch (error) {
      console.warn(`Failed to load pack ${packId}:`, error);
    }
  }
  
  return {
    packs: packs as ReadonlyMap<string, LoadedPack>,
    allCards: allCards as ReadonlyMap<string, YamlCard>,
    packOrder,
  };
}

// =============================================================================
// Query Functions
// =============================================================================

/**
 * Get a pack by ID
 */
export function getPack(registry: PackRegistry, packId: string): LoadedPack | undefined {
  return registry.packs.get(packId);
}

/**
 * Get a card by namespace
 */
export function getCard(registry: PackRegistry, namespace: string): YamlCard | undefined {
  return registry.allCards.get(namespace);
}

/**
 * Get all cards of a specific type from a pack
 */
export function getCardsFromPack<T extends YamlCard>(
  registry: PackRegistry,
  packId: string,
  category: 'factions' | 'powers' | 'territories' | 'scars' | 'events' | 'missions' | 'rules' | 'stickersheet'
): readonly T[] {
  const pack = registry.packs.get(packId);
  if (!pack) return [];
  
  const deck = pack[category] as LoadedDeck<T> | undefined;
  return deck?.cards ?? [];
}

/**
 * Get all factions across all packs
 */
export function getAllFactions(registry: PackRegistry): FactionCard[] {
  const factions: FactionCard[] = [];
  
  for (const pack of registry.packs.values()) {
    if (pack.factions) {
      factions.push(...pack.factions.cards);
    }
  }
  
  return factions;
}

/**
 * Get all powers for a specific faction
 */
export function getPowersForFaction(
  registry: PackRegistry,
  factionNamespace: string
): PowerCard[] {
  const factionName = factionNamespace.split('.')[0]!;
  const powers: PowerCard[] = [];
  
  for (const pack of registry.packs.values()) {
    if (pack.powers) {
      for (const power of pack.powers.cards) {
        // Power namespaces are like "khan_1.powers.base.risklegacy.spacemandev"
        const powerFaction = power.namespace.split('_')[0]!;
        if (powerFaction === factionName) {
          powers.push(power);
        }
      }
    }
  }
  
  return powers;
}

/**
 * Get unlocked packs based on campaign state
 */
export function getUnlockedPacks(
  registry: PackRegistry,
  unlockedPackIds: readonly string[]
): LoadedPack[] {
  const packs: LoadedPack[] = [];
  
  for (const packId of unlockedPackIds) {
    const pack = registry.packs.get(packId);
    if (pack) {
      packs.push(pack);
    }
  }
  
  return packs;
}

/**
 * Get pack unlock conditions
 */
export function getPackUnlockConditions(registry: PackRegistry): Map<string, string> {
  const conditions = new Map<string, string>();
  
  for (const pack of registry.packs.values()) {
    conditions.set(pack.id, pack.description);
  }
  
  return conditions;
}
