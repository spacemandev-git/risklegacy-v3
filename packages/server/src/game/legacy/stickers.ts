/**
 * Sticker Inventory System
 * 
 * Tracks the limited quantities of stickers available in Risk Legacy.
 * Each sticker type has a fixed quantity that cannot be exceeded.
 * 
 * Sticker Categories:
 * - Pre-game: Placed before first game starts (coins)
 * - Winner: Rewards for game winner
 * - Held-on: Rewards for non-winners who survived
 * - Pack unlocks: Special stickers from opened packs
 */

// =============================================================================
// Types
// =============================================================================

export interface StickerInventory {
  // Pre-game stickers (placed before first game)
  pregameCoins: StickerCount;
  
  // Winner reward stickers
  fortificationMarks: StickerCount;
  majorCities: StickerCount;
  cancelScarStickers: StickerCount;
  continentBonusPlus: StickerCount;
  continentBonusMinus: StickerCount;
  
  // Held-on (non-winner) reward stickers
  heldOnCoins: StickerCount;
  minorCities: StickerCount;
  
  // Pack unlock stickers
  worldCapital: StickerCount;
  
  // Scars (from base game)
  bunkerScars: StickerCount;
  ammoShortageScars: StickerCount;
  
  // Scars from packs (unlocked when pack is opened)
  mercenaryScars: StickerCount;
  biohazardScars: StickerCount;
  
  // Thirty Troops pack faction scars
  cautiousScars: StickerCount;
  primitiveScars: StickerCount;
  puristScars: StickerCount;
  shortSightedScars: StickerCount;
  unpopularScars: StickerCount;
  
  // Special stickers
  ruinsMarks: StickerCount;
}

export interface StickerCount {
  total: number;
  used: number;
  remaining: number;
}

export type StickerType = keyof StickerInventory;

export interface StickerPlacement {
  stickerId: string;
  stickerType: StickerType;
  territoryId?: string;
  continentId?: string;
  placedBy: string;
  placedInGame: number;
  placedAt: Date;
}

// =============================================================================
// Default Quantities
// =============================================================================

/**
 * Initial sticker quantities for a new campaign
 */
export const DEFAULT_STICKER_QUANTITIES: Record<StickerType, number> = {
  // Pre-game (12 coins placed before first game)
  pregameCoins: 12,
  
  // Winner rewards
  fortificationMarks: 5,
  majorCities: 5,
  cancelScarStickers: 4,
  continentBonusPlus: 1,
  continentBonusMinus: 1,
  
  // Held-on rewards
  heldOnCoins: 41,  // Total coins available for non-winners
  minorCities: 9,
  
  // Pack unlocks (initially locked)
  worldCapital: 1,
  
  // Base scars
  bunkerScars: 3,
  ammoShortageScars: 3,
  
  // Pack scars (available after unlock)
  mercenaryScars: 3,
  biohazardScars: 3,
  
  // Faction scars from thirty troops pack
  cautiousScars: 1,
  primitiveScars: 1,
  puristScars: 1,
  shortSightedScars: 1,
  unpopularScars: 1,
  
  // Special marks
  ruinsMarks: 1,
};

// =============================================================================
// Sticker Availability by Pack
// =============================================================================

/**
 * Maps which packs unlock which sticker types
 */
export const PACK_STICKERS: Record<string, StickerType[]> = {
  base: [
    'pregameCoins',
    'fortificationMarks',
    'majorCities',
    'cancelScarStickers',
    'continentBonusPlus',
    'continentBonusMinus',
    'heldOnCoins',
    'minorCities',
    'bunkerScars',
    'ammoShortageScars',
  ],
  eliminated: [
    'mercenaryScars',
  ],
  minorcities: [
    'biohazardScars',
  ],
  secondwin: [
    'worldCapital',
  ],
  thirtytroops: [
    'cautiousScars',
    'primitiveScars',
    'puristScars',
    'shortSightedScars',
    'unpopularScars',
    'ruinsMarks',
  ],
};

// =============================================================================
// Inventory Functions
// =============================================================================

/**
 * Create a new sticker inventory with default quantities
 */
export function createStickerInventory(): StickerInventory {
  const inventory: Partial<StickerInventory> = {};
  
  for (const [key, total] of Object.entries(DEFAULT_STICKER_QUANTITIES)) {
    inventory[key as StickerType] = {
      total,
      used: 0,
      remaining: total,
    };
  }
  
  return inventory as StickerInventory;
}

/**
 * Check if a sticker type is available (has remaining stock)
 */
export function isStickerAvailable(
  inventory: StickerInventory,
  stickerType: StickerType
): boolean {
  const count = inventory[stickerType];
  return count.remaining > 0;
}

/**
 * Get remaining count for a sticker type
 */
export function getStickerRemaining(
  inventory: StickerInventory,
  stickerType: StickerType
): number {
  return inventory[stickerType].remaining;
}

/**
 * Use a sticker (decrease remaining count)
 * Returns false if no stickers remaining
 */
export function useSticker(
  inventory: StickerInventory,
  stickerType: StickerType
): boolean {
  const count = inventory[stickerType];
  
  if (count.remaining <= 0) {
    return false;
  }
  
  count.used++;
  count.remaining--;
  return true;
}

/**
 * Use multiple stickers
 */
export function useStickers(
  inventory: StickerInventory,
  stickerType: StickerType,
  quantity: number
): boolean {
  const count = inventory[stickerType];
  
  if (count.remaining < quantity) {
    return false;
  }
  
  count.used += quantity;
  count.remaining -= quantity;
  return true;
}

/**
 * Check if a sticker type is unlocked based on opened packs
 */
export function isStickerUnlocked(
  stickerType: StickerType,
  unlockedPacks: readonly string[]
): boolean {
  // Base pack stickers are always available
  if (PACK_STICKERS.base?.includes(stickerType)) {
    return true;
  }
  
  // Check other packs
  for (const pack of unlockedPacks) {
    if (PACK_STICKERS[pack]?.includes(stickerType)) {
      return true;
    }
  }
  
  return false;
}

/**
 * Get all available sticker types for current campaign state
 */
export function getAvailableStickerTypes(
  inventory: StickerInventory,
  unlockedPacks: readonly string[]
): StickerType[] {
  const available: StickerType[] = [];
  
  for (const stickerType of Object.keys(inventory) as StickerType[]) {
    if (
      isStickerUnlocked(stickerType, unlockedPacks) &&
      isStickerAvailable(inventory, stickerType)
    ) {
      available.push(stickerType);
    }
  }
  
  return available;
}

// =============================================================================
// Reward Category Helpers
// =============================================================================

/**
 * Winner reward sticker types
 */
export const WINNER_REWARD_STICKERS: StickerType[] = [
  'fortificationMarks',
  'majorCities',
  'cancelScarStickers',
  'continentBonusPlus',
  'continentBonusMinus',
];

/**
 * Held-on (non-winner) reward sticker types
 */
export const HELD_ON_REWARD_STICKERS: StickerType[] = [
  'heldOnCoins',
  'minorCities',
];

/**
 * Get available winner rewards
 */
export function getAvailableWinnerRewards(
  inventory: StickerInventory,
  unlockedPacks: readonly string[]
): StickerType[] {
  return WINNER_REWARD_STICKERS.filter(type =>
    isStickerUnlocked(type, unlockedPacks) &&
    isStickerAvailable(inventory, type)
  );
}

/**
 * Get available held-on rewards
 */
export function getAvailableHeldOnRewards(
  inventory: StickerInventory,
  unlockedPacks: readonly string[]
): StickerType[] {
  return HELD_ON_REWARD_STICKERS.filter(type =>
    isStickerUnlocked(type, unlockedPacks) &&
    isStickerAvailable(inventory, type)
  );
}

/**
 * Get available scar types
 */
export function getAvailableScarTypes(
  inventory: StickerInventory,
  unlockedPacks: readonly string[]
): StickerType[] {
  const scarTypes: StickerType[] = [
    'bunkerScars',
    'ammoShortageScars',
    'mercenaryScars',
    'biohazardScars',
    'cautiousScars',
    'primitiveScars',
    'puristScars',
    'shortSightedScars',
    'unpopularScars',
  ];
  
  return scarTypes.filter(type =>
    isStickerUnlocked(type, unlockedPacks) &&
    isStickerAvailable(inventory, type)
  );
}

// =============================================================================
// Pre-Game Coin Placement
// =============================================================================

export interface PreGameCoinPlacement {
  territoryId: string;
  coinCount: number;
}

/**
 * Validate pre-game coin placements (must use exactly 12 coins)
 */
export function validatePreGameCoins(
  placements: PreGameCoinPlacement[]
): { valid: boolean; error?: string; totalCoins: number } {
  const totalCoins = placements.reduce((sum, p) => sum + p.coinCount, 0);
  
  if (totalCoins !== 12) {
    return {
      valid: false,
      error: `Must place exactly 12 coins (placed ${totalCoins})`,
      totalCoins,
    };
  }
  
  // Each territory can only have coins placed once
  const territories = new Set<string>();
  for (const placement of placements) {
    if (territories.has(placement.territoryId)) {
      return {
        valid: false,
        error: `Duplicate territory: ${placement.territoryId}`,
        totalCoins,
      };
    }
    territories.add(placement.territoryId);
    
    if (placement.coinCount < 1 || placement.coinCount > 3) {
      return {
        valid: false,
        error: `Invalid coin count for ${placement.territoryId}: ${placement.coinCount} (must be 1-3)`,
        totalCoins,
      };
    }
  }
  
  return { valid: true, totalCoins };
}

/**
 * Generate random pre-game coin placements across 12 territories
 */
export function generateRandomCoinPlacements(
  territoryIds: string[]
): PreGameCoinPlacement[] {
  if (territoryIds.length < 12) {
    throw new Error('Need at least 12 territories for coin placement');
  }
  
  // Shuffle territories
  const shuffled = [...territoryIds].sort(() => Math.random() - 0.5);
  
  // Take first 12 and give each 1 coin
  return shuffled.slice(0, 12).map(territoryId => ({
    territoryId,
    coinCount: 1,
  }));
}

// =============================================================================
// Sticker Display Names
// =============================================================================

export const STICKER_DISPLAY_NAMES: Record<StickerType, string> = {
  pregameCoins: 'Pre-game Coin',
  fortificationMarks: 'Fortification',
  majorCities: 'Major City',
  cancelScarStickers: 'Cancel Scar',
  continentBonusPlus: '+1 Continent Bonus',
  continentBonusMinus: '-1 Continent Bonus',
  heldOnCoins: 'Coin (Held On)',
  minorCities: 'Minor City',
  worldCapital: 'World Capital',
  bunkerScars: 'Bunker Scar',
  ammoShortageScars: 'Ammo Shortage Scar',
  mercenaryScars: 'Mercenary Scar',
  biohazardScars: 'Biohazard Scar',
  cautiousScars: 'Cautious Scar',
  primitiveScars: 'Primitive Scar',
  puristScars: 'Purist Scar',
  shortSightedScars: 'Short-sighted Scar',
  unpopularScars: 'Unpopular Scar',
  ruinsMarks: 'Ruins',
};

/**
 * Get display name for a sticker type
 */
export function getStickerDisplayName(stickerType: StickerType): string {
  return STICKER_DISPLAY_NAMES[stickerType] || stickerType;
}
