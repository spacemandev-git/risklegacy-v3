/**
 * Legacy System Tests
 * 
 * Tests for sticker inventory, rewards, and post-game legacy changes.
 */

import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import {
  // Sticker inventory
  createStickerInventory,
  isStickerAvailable,
  getStickerRemaining,
  useSticker,
  useStickers,
  isStickerUnlocked,
  getAvailableStickerTypes,
  getAvailableWinnerRewards,
  getAvailableHeldOnRewards,
  getAvailableScarTypes,
  validatePreGameCoins,
  generateRandomCoinPlacements,
  getStickerDisplayName,
  DEFAULT_STICKER_QUANTITIES,
  
  // Rewards
  validateWinnerReward,
  validateHeldOnReward,
  applyReward,
  getWinnerRewardOptions,
  getHeldOnRewardOptions,
  validateScarPlacement,
  
  // Types
  type StickerInventory,
  type StickerType,
  type PreGameCoinPlacement,
  type RewardSelection,
} from '../src/game/legacy/index.js';

// =============================================================================
// Sticker Inventory Tests
// =============================================================================

describe('Sticker Inventory', () => {
  test('creates inventory with correct default quantities', () => {
    const inventory = createStickerInventory();
    
    // Check key quantities match user specifications
    expect(inventory.fortificationMarks.total).toBe(5);
    expect(inventory.majorCities.total).toBe(5);
    expect(inventory.minorCities.total).toBe(9);
    expect(inventory.continentBonusPlus.total).toBe(1);
    expect(inventory.continentBonusMinus.total).toBe(1);
    expect(inventory.cancelScarStickers.total).toBe(4);
    expect(inventory.pregameCoins.total).toBe(12);
    expect(inventory.heldOnCoins.total).toBe(41);
    expect(inventory.worldCapital.total).toBe(1);
  });

  test('reports availability correctly', () => {
    const inventory = createStickerInventory();
    
    expect(isStickerAvailable(inventory, 'majorCities')).toBe(true);
    expect(getStickerRemaining(inventory, 'majorCities')).toBe(5);
  });

  test('useSticker decrements remaining', () => {
    const inventory = createStickerInventory();
    
    const result = useSticker(inventory, 'majorCities');
    
    expect(result).toBe(true);
    expect(inventory.majorCities.used).toBe(1);
    expect(inventory.majorCities.remaining).toBe(4);
  });

  test('useSticker fails when none remaining', () => {
    const inventory = createStickerInventory();
    
    // Use all continent bonus stickers (only 1)
    useSticker(inventory, 'continentBonusPlus');
    
    const result = useSticker(inventory, 'continentBonusPlus');
    expect(result).toBe(false);
    expect(inventory.continentBonusPlus.remaining).toBe(0);
  });

  test('useStickers handles multiple at once', () => {
    const inventory = createStickerInventory();
    
    const result = useStickers(inventory, 'pregameCoins', 5);
    
    expect(result).toBe(true);
    expect(inventory.pregameCoins.used).toBe(5);
    expect(inventory.pregameCoins.remaining).toBe(7);
  });

  test('useStickers fails if not enough', () => {
    const inventory = createStickerInventory();
    
    // Try to use 6 major cities (only have 5)
    const result = useStickers(inventory, 'majorCities', 6);
    
    expect(result).toBe(false);
    expect(inventory.majorCities.used).toBe(0);
    expect(inventory.majorCities.remaining).toBe(5);
  });
});

// =============================================================================
// Sticker Unlock Tests
// =============================================================================

describe('Sticker Unlocks', () => {
  test('base stickers are always unlocked', () => {
    expect(isStickerUnlocked('majorCities', [])).toBe(true);
    expect(isStickerUnlocked('fortificationMarks', [])).toBe(true);
    expect(isStickerUnlocked('bunkerScars', [])).toBe(true);
  });

  test('mercenary scars require eliminated pack', () => {
    expect(isStickerUnlocked('mercenaryScars', [])).toBe(false);
    expect(isStickerUnlocked('mercenaryScars', ['eliminated'])).toBe(true);
  });

  test('biohazard scars require minorcities pack', () => {
    expect(isStickerUnlocked('biohazardScars', [])).toBe(false);
    expect(isStickerUnlocked('biohazardScars', ['minorcities'])).toBe(true);
  });

  test('world capital requires secondwin pack', () => {
    expect(isStickerUnlocked('worldCapital', [])).toBe(false);
    expect(isStickerUnlocked('worldCapital', ['secondwin'])).toBe(true);
  });

  test('faction scars require thirtytroops pack', () => {
    expect(isStickerUnlocked('cautiousScars', [])).toBe(false);
    expect(isStickerUnlocked('cautiousScars', ['thirtytroops'])).toBe(true);
  });

  test('getAvailableStickerTypes respects unlocks', () => {
    const inventory = createStickerInventory();
    
    const noUnlocks = getAvailableStickerTypes(inventory, []);
    const withEliminated = getAvailableStickerTypes(inventory, ['eliminated']);
    
    expect(noUnlocks).not.toContain('mercenaryScars');
    expect(withEliminated).toContain('mercenaryScars');
  });
});

// =============================================================================
// Pre-Game Coin Tests
// =============================================================================

describe('Pre-Game Coins', () => {
  test('validates exactly 12 coins required', () => {
    const placements: PreGameCoinPlacement[] = [
      { territoryId: 't1', coinCount: 1 },
      { territoryId: 't2', coinCount: 1 },
      { territoryId: 't3', coinCount: 1 },
    ];
    
    const result = validatePreGameCoins(placements);
    
    expect(result.valid).toBe(false);
    expect(result.error).toContain('exactly 12');
    expect(result.totalCoins).toBe(3);
  });

  test('accepts valid 12 coin placement', () => {
    const placements: PreGameCoinPlacement[] = Array.from({ length: 12 }, (_, i) => ({
      territoryId: `t${i}`,
      coinCount: 1,
    }));
    
    const result = validatePreGameCoins(placements);
    
    expect(result.valid).toBe(true);
    expect(result.totalCoins).toBe(12);
  });

  test('rejects duplicate territories', () => {
    const placements: PreGameCoinPlacement[] = [
      { territoryId: 't1', coinCount: 1 },
      { territoryId: 't1', coinCount: 1 },
      { territoryId: 't2', coinCount: 10 },
    ];
    
    const result = validatePreGameCoins(placements);
    
    expect(result.valid).toBe(false);
    expect(result.error).toContain('Duplicate');
  });

  test('rejects coin count outside 1-3', () => {
    const placements: PreGameCoinPlacement[] = [
      { territoryId: 't1', coinCount: 4 },
      { territoryId: 't2', coinCount: 8 },
    ];
    
    const result = validatePreGameCoins(placements);
    
    expect(result.valid).toBe(false);
    expect(result.error).toContain('must be 1-3');
  });

  test('generates random placements', () => {
    const territories = Array.from({ length: 42 }, (_, i) => `territory-${i}`);
    
    const placements = generateRandomCoinPlacements(territories);
    
    expect(placements).toHaveLength(12);
    
    const totalCoins = placements.reduce((sum, p) => sum + p.coinCount, 0);
    expect(totalCoins).toBe(12);
    
    // Each territory should be unique
    const uniqueTerritories = new Set(placements.map(p => p.territoryId));
    expect(uniqueTerritories.size).toBe(12);
  });

  test('throws if not enough territories for random placement', () => {
    const territories = ['t1', 't2', 't3'];
    
    expect(() => generateRandomCoinPlacements(territories)).toThrow();
  });
});

// =============================================================================
// Winner Reward Validation Tests
// =============================================================================

describe('Winner Reward Validation', () => {
  test('validates found major city', () => {
    const inventory = createStickerInventory();
    const cities = new Map<string, { type: 'major' | 'minor'; name: string }>();
    const scars = new Map<string, { id: string; name: string }>();
    const bonuses = new Map<string, number>();
    
    const selection: RewardSelection = {
      playerId: 'player-1',
      rewardType: 'found_major_city',
      targetTerritoryId: 'territory-1',
      cityName: 'New Capital',
    };
    
    const result = validateWinnerReward(
      selection,
      inventory,
      [],
      cities,
      scars,
      bonuses
    );
    
    expect(result.valid).toBe(true);
    expect(result.stickerType).toBe('majorCities');
  });

  test('rejects major city on existing major city', () => {
    const inventory = createStickerInventory();
    const cities = new Map([
      ['territory-1', { type: 'major' as const, name: 'Existing City' }],
    ]);
    const scars = new Map<string, { id: string; name: string }>();
    const bonuses = new Map<string, number>();
    
    const selection: RewardSelection = {
      playerId: 'player-1',
      rewardType: 'found_major_city',
      targetTerritoryId: 'territory-1',
      cityName: 'New City',
    };
    
    const result = validateWinnerReward(
      selection,
      inventory,
      [],
      cities,
      scars,
      bonuses
    );
    
    expect(result.valid).toBe(false);
    expect(result.error).toContain('already has a major city');
  });

  test('validates cancel scar', () => {
    const inventory = createStickerInventory();
    const cities = new Map<string, { type: 'major' | 'minor'; name: string }>();
    const scars = new Map([
      ['territory-1', { id: 'bunker', name: 'Bunker' }],
    ]);
    const bonuses = new Map<string, number>();
    
    const selection: RewardSelection = {
      playerId: 'player-1',
      rewardType: 'cancel_scar',
      targetTerritoryId: 'territory-1',
      scarToCancel: 'bunker',
    };
    
    const result = validateWinnerReward(
      selection,
      inventory,
      [],
      cities,
      scars,
      bonuses
    );
    
    expect(result.valid).toBe(true);
    expect(result.stickerType).toBe('cancelScarStickers');
  });

  test('rejects cancel scar on territory without scar', () => {
    const inventory = createStickerInventory();
    const cities = new Map<string, { type: 'major' | 'minor'; name: string }>();
    const scars = new Map<string, { id: string; name: string }>();
    const bonuses = new Map<string, number>();
    
    const selection: RewardSelection = {
      playerId: 'player-1',
      rewardType: 'cancel_scar',
      targetTerritoryId: 'territory-1',
      scarToCancel: 'bunker',
    };
    
    const result = validateWinnerReward(
      selection,
      inventory,
      [],
      cities,
      scars,
      bonuses
    );
    
    expect(result.valid).toBe(false);
    expect(result.error).toContain('does not have this scar');
  });

  test('validates continent bonus modification', () => {
    const inventory = createStickerInventory();
    const cities = new Map<string, { type: 'major' | 'minor'; name: string }>();
    const scars = new Map<string, { id: string; name: string }>();
    const bonuses = new Map<string, number>();
    
    const selection: RewardSelection = {
      playerId: 'player-1',
      rewardType: 'modify_continent_bonus',
      targetContinentId: 'north-america',
      bonusModifier: 1,
    };
    
    const result = validateWinnerReward(
      selection,
      inventory,
      [],
      cities,
      scars,
      bonuses
    );
    
    expect(result.valid).toBe(true);
    expect(result.stickerType).toBe('continentBonusPlus');
  });

  test('rejects world capital without pack', () => {
    const inventory = createStickerInventory();
    const cities = new Map([
      ['territory-1', { type: 'major' as const, name: 'Big City' }],
    ]);
    const scars = new Map<string, { id: string; name: string }>();
    const bonuses = new Map<string, number>();
    
    const selection: RewardSelection = {
      playerId: 'player-1',
      rewardType: 'found_world_capital',
      targetTerritoryId: 'territory-1',
    };
    
    const result = validateWinnerReward(
      selection,
      inventory,
      [], // No packs unlocked
      cities,
      scars,
      bonuses
    );
    
    expect(result.valid).toBe(false);
    expect(result.error).toContain('not yet unlocked');
  });

  test('accepts world capital with secondwin pack', () => {
    const inventory = createStickerInventory();
    const cities = new Map([
      ['territory-1', { type: 'major' as const, name: 'Big City' }],
    ]);
    const scars = new Map<string, { id: string; name: string }>();
    const bonuses = new Map<string, number>();
    
    const selection: RewardSelection = {
      playerId: 'player-1',
      rewardType: 'found_world_capital',
      targetTerritoryId: 'territory-1',
    };
    
    const result = validateWinnerReward(
      selection,
      inventory,
      ['secondwin'],
      cities,
      scars,
      bonuses
    );
    
    expect(result.valid).toBe(true);
    expect(result.stickerType).toBe('worldCapital');
  });
});

// =============================================================================
// Held-On Reward Validation Tests
// =============================================================================

describe('Held-On Reward Validation', () => {
  test('validates found minor city', () => {
    const inventory = createStickerInventory();
    const cities = new Map<string, { type: 'major' | 'minor'; name: string }>();
    const coins = new Map<string, number>();
    
    const selection: RewardSelection = {
      playerId: 'player-2',
      rewardType: 'found_minor_city',
      targetTerritoryId: 'territory-1',
      cityName: 'Small Town',
    };
    
    const result = validateHeldOnReward(selection, inventory, cities, coins);
    
    expect(result.valid).toBe(true);
    expect(result.stickerType).toBe('minorCities');
  });

  test('rejects minor city on territory with city', () => {
    const inventory = createStickerInventory();
    const cities = new Map([
      ['territory-1', { type: 'minor' as const, name: 'Existing Town' }],
    ]);
    const coins = new Map<string, number>();
    
    const selection: RewardSelection = {
      playerId: 'player-2',
      rewardType: 'found_minor_city',
      targetTerritoryId: 'territory-1',
      cityName: 'Another Town',
    };
    
    const result = validateHeldOnReward(selection, inventory, cities, coins);
    
    expect(result.valid).toBe(false);
    expect(result.error).toContain('already has a city');
  });

  test('validates place coin', () => {
    const inventory = createStickerInventory();
    const cities = new Map<string, { type: 'major' | 'minor'; name: string }>();
    const coins = new Map<string, number>();
    
    const selection: RewardSelection = {
      playerId: 'player-2',
      rewardType: 'place_coin',
      targetTerritoryId: 'territory-1',
    };
    
    const result = validateHeldOnReward(selection, inventory, cities, coins);
    
    expect(result.valid).toBe(true);
    expect(result.stickerType).toBe('heldOnCoins');
  });

  test('rejects coin on territory with max coins', () => {
    const inventory = createStickerInventory();
    const cities = new Map<string, { type: 'major' | 'minor'; name: string }>();
    const coins = new Map([
      ['territory-1', 3], // Max coins
    ]);
    
    const selection: RewardSelection = {
      playerId: 'player-2',
      rewardType: 'place_coin',
      targetTerritoryId: 'territory-1',
    };
    
    const result = validateHeldOnReward(selection, inventory, cities, coins);
    
    expect(result.valid).toBe(false);
    expect(result.error).toContain('maximum coins');
  });
});

// =============================================================================
// Reward Application Tests
// =============================================================================

describe('Reward Application', () => {
  test('applies reward and consumes sticker', () => {
    const inventory = createStickerInventory();
    
    const selection: RewardSelection = {
      playerId: 'player-1',
      rewardType: 'place_fortification',
      targetTerritoryId: 'territory-1',
    };
    
    const validation = { valid: true, stickerType: 'fortificationMarks' as StickerType };
    const result = applyReward(selection, validation, inventory, 5);
    
    expect('error' in result).toBe(false);
    if (!('error' in result)) {
      expect(result.playerId).toBe('player-1');
      expect(result.rewardType).toBe('place_fortification');
      expect(result.gameNumber).toBe(5);
      expect(result.stickerType).toBe('fortificationMarks');
    }
    
    expect(inventory.fortificationMarks.remaining).toBe(4);
  });

  test('fails application if validation invalid', () => {
    const inventory = createStickerInventory();
    
    const selection: RewardSelection = {
      playerId: 'player-1',
      rewardType: 'place_fortification',
      targetTerritoryId: 'territory-1',
    };
    
    const validation = { valid: false, error: 'Something wrong' };
    const result = applyReward(selection, validation, inventory, 5);
    
    expect('error' in result).toBe(true);
    if ('error' in result) {
      expect(result.error).toBe('Something wrong');
    }
  });
});

// =============================================================================
// Reward Options Tests
// =============================================================================

describe('Reward Options', () => {
  test('getWinnerRewardOptions returns base options', () => {
    const inventory = createStickerInventory();
    const options = getWinnerRewardOptions(inventory, []);
    
    expect(options.length).toBeGreaterThanOrEqual(4);
    
    const types = options.map(o => o.type);
    expect(types).toContain('found_major_city');
    expect(types).toContain('place_fortification');
    expect(types).toContain('cancel_scar');
    expect(types).toContain('modify_continent_bonus');
    
    // World capital should NOT be present without secondwin pack
    expect(types).not.toContain('found_world_capital');
  });

  test('getWinnerRewardOptions includes world capital with pack', () => {
    const inventory = createStickerInventory();
    const options = getWinnerRewardOptions(inventory, ['secondwin']);
    
    const types = options.map(o => o.type);
    expect(types).toContain('found_world_capital');
  });

  test('getHeldOnRewardOptions returns held-on options', () => {
    const inventory = createStickerInventory();
    const options = getHeldOnRewardOptions(inventory);
    
    const types = options.map(o => o.type);
    expect(types).toContain('found_minor_city');
    expect(types).toContain('place_coin');
  });

  test('options show availability status', () => {
    const inventory = createStickerInventory();
    
    // Use all major cities
    for (let i = 0; i < 5; i++) {
      useSticker(inventory, 'majorCities');
    }
    
    const options = getWinnerRewardOptions(inventory, []);
    const majorCityOption = options.find(o => o.type === 'found_major_city');
    
    expect(majorCityOption?.available).toBe(false);
    expect(majorCityOption?.remaining).toBe(0);
  });
});

// =============================================================================
// Scar Placement Tests
// =============================================================================

describe('Scar Placement', () => {
  test('validates base scar placement', () => {
    const inventory = createStickerInventory();
    const scars = new Map<string, { id: string; name: string }>();
    
    const result = validateScarPlacement(
      {
        playerId: 'player-1',
        scarType: 'bunkerScars',
        targetTerritoryId: 'territory-1',
      },
      inventory,
      [],
      scars
    );
    
    expect(result.valid).toBe(true);
    expect(result.stickerType).toBe('bunkerScars');
  });

  test('rejects scar on territory with existing scar', () => {
    const inventory = createStickerInventory();
    const scars = new Map([
      ['territory-1', { id: 'bunker', name: 'Bunker' }],
    ]);
    
    const result = validateScarPlacement(
      {
        playerId: 'player-1',
        scarType: 'ammoShortageScars',
        targetTerritoryId: 'territory-1',
      },
      inventory,
      [],
      scars
    );
    
    expect(result.valid).toBe(false);
    expect(result.error).toContain('already has a scar');
  });

  test('rejects pack scar without unlock', () => {
    const inventory = createStickerInventory();
    const scars = new Map<string, { id: string; name: string }>();
    
    const result = validateScarPlacement(
      {
        playerId: 'player-1',
        scarType: 'mercenaryScars',
        targetTerritoryId: 'territory-1',
      },
      inventory,
      [], // No packs unlocked
      scars
    );
    
    expect(result.valid).toBe(false);
    expect(result.error).toContain('requires');
  });

  test('accepts pack scar with unlock', () => {
    const inventory = createStickerInventory();
    const scars = new Map<string, { id: string; name: string }>();
    
    const result = validateScarPlacement(
      {
        playerId: 'player-1',
        scarType: 'mercenaryScars',
        targetTerritoryId: 'territory-1',
      },
      inventory,
      ['eliminated'],
      scars
    );
    
    expect(result.valid).toBe(true);
    expect(result.stickerType).toBe('mercenaryScars');
  });
});

// =============================================================================
// Display Names Tests
// =============================================================================

describe('Sticker Display Names', () => {
  test('returns human-readable names', () => {
    expect(getStickerDisplayName('majorCities')).toBe('Major City');
    expect(getStickerDisplayName('fortificationMarks')).toBe('Fortification');
    expect(getStickerDisplayName('bunkerScars')).toBe('Bunker Scar');
    expect(getStickerDisplayName('worldCapital')).toBe('World Capital');
  });
});

// =============================================================================
// Sticker Limits Tests (User Requirements)
// =============================================================================

describe('Sticker Limits (User Requirements)', () => {
  test('exactly 5 fortification marks', () => {
    expect(DEFAULT_STICKER_QUANTITIES.fortificationMarks).toBe(5);
    
    const inventory = createStickerInventory();
    for (let i = 0; i < 5; i++) {
      expect(useSticker(inventory, 'fortificationMarks')).toBe(true);
    }
    expect(useSticker(inventory, 'fortificationMarks')).toBe(false);
  });

  test('exactly 5 major cities', () => {
    expect(DEFAULT_STICKER_QUANTITIES.majorCities).toBe(5);
    
    const inventory = createStickerInventory();
    for (let i = 0; i < 5; i++) {
      expect(useSticker(inventory, 'majorCities')).toBe(true);
    }
    expect(useSticker(inventory, 'majorCities')).toBe(false);
  });

  test('exactly 9 minor cities', () => {
    expect(DEFAULT_STICKER_QUANTITIES.minorCities).toBe(9);
    
    const inventory = createStickerInventory();
    for (let i = 0; i < 9; i++) {
      expect(useSticker(inventory, 'minorCities')).toBe(true);
    }
    expect(useSticker(inventory, 'minorCities')).toBe(false);
  });

  test('exactly 1 +1 continent bonus', () => {
    expect(DEFAULT_STICKER_QUANTITIES.continentBonusPlus).toBe(1);
    
    const inventory = createStickerInventory();
    expect(useSticker(inventory, 'continentBonusPlus')).toBe(true);
    expect(useSticker(inventory, 'continentBonusPlus')).toBe(false);
  });

  test('exactly 1 -1 continent bonus', () => {
    expect(DEFAULT_STICKER_QUANTITIES.continentBonusMinus).toBe(1);
    
    const inventory = createStickerInventory();
    expect(useSticker(inventory, 'continentBonusMinus')).toBe(true);
    expect(useSticker(inventory, 'continentBonusMinus')).toBe(false);
  });

  test('exactly 4 cancel scar stickers', () => {
    expect(DEFAULT_STICKER_QUANTITIES.cancelScarStickers).toBe(4);
    
    const inventory = createStickerInventory();
    for (let i = 0; i < 4; i++) {
      expect(useSticker(inventory, 'cancelScarStickers')).toBe(true);
    }
    expect(useSticker(inventory, 'cancelScarStickers')).toBe(false);
  });

  test('exactly 12 pregame coins', () => {
    expect(DEFAULT_STICKER_QUANTITIES.pregameCoins).toBe(12);
  });

  test('exactly 41 held-on coins', () => {
    expect(DEFAULT_STICKER_QUANTITIES.heldOnCoins).toBe(41);
  });

  test('total coins equals 53 (12 pregame + 41 held-on)', () => {
    const totalCoins = DEFAULT_STICKER_QUANTITIES.pregameCoins + DEFAULT_STICKER_QUANTITIES.heldOnCoins;
    expect(totalCoins).toBe(53);
  });
});
