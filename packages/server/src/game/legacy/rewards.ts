/**
 * Post-Game Rewards System
 * 
 * Handles reward selection and application after a game ends.
 * 
 * Winner Rewards (choose 1):
 * - Name a major city (on territory with minor city or no city)
 * - Place a fortification mark (+1 defense)
 * - Cancel a scar (remove existing scar)
 * - Modify continent bonus (+1 or -1)
 * - Found the World Capital (if unlocked and first use)
 * 
 * Held-On Rewards (for non-winners, choose 1):
 * - Found a minor city
 * - Place a coin (resource bonus)
 */

import type { StickerInventory, StickerType } from './stickers.js';
import {
  isStickerAvailable,
  useSticker,
} from './stickers.js';

// =============================================================================
// Types
// =============================================================================

export type WinnerRewardType =
  | 'found_major_city'
  | 'place_fortification'
  | 'cancel_scar'
  | 'modify_continent_bonus'
  | 'found_world_capital';

export type HeldOnRewardType =
  | 'found_minor_city'
  | 'place_coin';

export interface RewardSelection {
  playerId: string;
  rewardType: WinnerRewardType | HeldOnRewardType;
  targetTerritoryId?: string;
  targetContinentId?: string;
  cityName?: string;
  scarToCancel?: string;
  bonusModifier?: 1 | -1;
}

export interface RewardValidation {
  valid: boolean;
  error?: string;
  stickerType?: StickerType;
}

export interface AppliedReward {
  playerId: string;
  rewardType: WinnerRewardType | HeldOnRewardType;
  stickerType: StickerType;
  target: {
    territoryId?: string | undefined;
    continentId?: string | undefined;
    cityName?: string | undefined;
    scarCancelled?: string | undefined;
  };
  gameNumber: number;
  appliedAt: Date;
}



// =============================================================================
// Reward Validation
// =============================================================================

/**
 * Validate a winner's reward selection
 */
export function validateWinnerReward(
  selection: RewardSelection,
  inventory: StickerInventory,
  unlockedPacks: readonly string[],
  existingCities: Map<string, { type: 'major' | 'minor'; name: string }>,
  existingScars: Map<string, { id: string; name: string }>,
  continentBonuses: Map<string, number>
): RewardValidation {
  const rewardType = selection.rewardType as WinnerRewardType;
  
  switch (rewardType) {
    case 'found_major_city':
      return validateFoundMajorCity(selection, inventory, existingCities);
    
    case 'place_fortification':
      return validatePlaceFortification(selection, inventory);
    
    case 'cancel_scar':
      return validateCancelScar(selection, inventory, existingScars);
    
    case 'modify_continent_bonus':
      return validateModifyContinentBonus(selection, inventory, continentBonuses);
    
    case 'found_world_capital':
      return validateFoundWorldCapital(selection, inventory, unlockedPacks, existingCities);
    
    default:
      return { valid: false, error: `Unknown reward type: ${rewardType}` };
  }
}

/**
 * Validate a non-winner's held-on reward selection
 */
export function validateHeldOnReward(
  selection: RewardSelection,
  inventory: StickerInventory,
  existingCities: Map<string, { type: 'major' | 'minor'; name: string }>,
  existingCoins: Map<string, number>
): RewardValidation {
  const rewardType = selection.rewardType as HeldOnRewardType;
  
  switch (rewardType) {
    case 'found_minor_city':
      return validateFoundMinorCity(selection, inventory, existingCities);
    
    case 'place_coin':
      return validatePlaceCoin(selection, inventory, existingCoins);
    
    default:
      return { valid: false, error: `Unknown reward type: ${rewardType}` };
  }
}

// =============================================================================
// Specific Reward Validators
// =============================================================================

function validateFoundMajorCity(
  selection: RewardSelection,
  inventory: StickerInventory,
  existingCities: Map<string, { type: 'major' | 'minor'; name: string }>
): RewardValidation {
  if (!selection.targetTerritoryId) {
    return { valid: false, error: 'Must specify target territory' };
  }
  
  if (!selection.cityName || selection.cityName.trim().length === 0) {
    return { valid: false, error: 'Must provide city name' };
  }
  
  if (selection.cityName.length > 30) {
    return { valid: false, error: 'City name too long (max 30 characters)' };
  }
  
  // Check if territory already has a major city
  const existingCity = existingCities.get(selection.targetTerritoryId);
  if (existingCity?.type === 'major') {
    return { valid: false, error: 'Territory already has a major city' };
  }
  
  // Check sticker availability
  if (!isStickerAvailable(inventory, 'majorCities')) {
    return { valid: false, error: 'No major city stickers remaining' };
  }
  
  return { valid: true, stickerType: 'majorCities' };
}

function validatePlaceFortification(
  selection: RewardSelection,
  inventory: StickerInventory
): RewardValidation {
  if (!selection.targetTerritoryId) {
    return { valid: false, error: 'Must specify target territory' };
  }
  
  if (!isStickerAvailable(inventory, 'fortificationMarks')) {
    return { valid: false, error: 'No fortification stickers remaining' };
  }
  
  return { valid: true, stickerType: 'fortificationMarks' };
}

function validateCancelScar(
  selection: RewardSelection,
  inventory: StickerInventory,
  existingScars: Map<string, { id: string; name: string }>
): RewardValidation {
  if (!selection.targetTerritoryId) {
    return { valid: false, error: 'Must specify target territory' };
  }
  
  if (!selection.scarToCancel) {
    return { valid: false, error: 'Must specify which scar to cancel' };
  }
  
  // Check if territory has the specified scar
  const territoryScar = existingScars.get(selection.targetTerritoryId);
  if (!territoryScar || territoryScar.id !== selection.scarToCancel) {
    return { valid: false, error: 'Territory does not have this scar' };
  }
  
  if (!isStickerAvailable(inventory, 'cancelScarStickers')) {
    return { valid: false, error: 'No cancel scar stickers remaining' };
  }
  
  return { valid: true, stickerType: 'cancelScarStickers' };
}

function validateModifyContinentBonus(
  selection: RewardSelection,
  inventory: StickerInventory,
  _continentBonuses: Map<string, number>
): RewardValidation {
  if (!selection.targetContinentId) {
    return { valid: false, error: 'Must specify target continent' };
  }
  
  if (selection.bonusModifier !== 1 && selection.bonusModifier !== -1) {
    return { valid: false, error: 'Bonus modifier must be +1 or -1' };
  }
  
  // Check appropriate sticker availability
  const stickerType: StickerType = selection.bonusModifier === 1 
    ? 'continentBonusPlus' 
    : 'continentBonusMinus';
  
  if (!isStickerAvailable(inventory, stickerType)) {
    return { 
      valid: false, 
      error: `No ${selection.bonusModifier > 0 ? '+1' : '-1'} continent bonus stickers remaining` 
    };
  }
  
  return { valid: true, stickerType };
}

function validateFoundWorldCapital(
  selection: RewardSelection,
  inventory: StickerInventory,
  unlockedPacks: readonly string[],
  existingCities: Map<string, { type: 'major' | 'minor'; name: string }>
): RewardValidation {
  if (!selection.targetTerritoryId) {
    return { valid: false, error: 'Must specify target territory' };
  }
  
  // World Capital requires the secondwin pack to be unlocked
  if (!unlockedPacks.includes('secondwin')) {
    return { valid: false, error: 'World Capital not yet unlocked' };
  }
  
  // Must be placed on a major city
  const existingCity = existingCities.get(selection.targetTerritoryId);
  if (existingCity?.type !== 'major') {
    return { valid: false, error: 'World Capital must be placed on a major city' };
  }
  
  if (!isStickerAvailable(inventory, 'worldCapital')) {
    return { valid: false, error: 'World Capital already placed' };
  }
  
  return { valid: true, stickerType: 'worldCapital' };
}

function validateFoundMinorCity(
  selection: RewardSelection,
  inventory: StickerInventory,
  existingCities: Map<string, { type: 'major' | 'minor'; name: string }>
): RewardValidation {
  if (!selection.targetTerritoryId) {
    return { valid: false, error: 'Must specify target territory' };
  }
  
  if (!selection.cityName || selection.cityName.trim().length === 0) {
    return { valid: false, error: 'Must provide city name' };
  }
  
  if (selection.cityName.length > 30) {
    return { valid: false, error: 'City name too long (max 30 characters)' };
  }
  
  // Check if territory already has any city
  if (existingCities.has(selection.targetTerritoryId)) {
    return { valid: false, error: 'Territory already has a city' };
  }
  
  if (!isStickerAvailable(inventory, 'minorCities')) {
    return { valid: false, error: 'No minor city stickers remaining' };
  }
  
  return { valid: true, stickerType: 'minorCities' };
}

function validatePlaceCoin(
  selection: RewardSelection,
  inventory: StickerInventory,
  existingCoins: Map<string, number>
): RewardValidation {
  if (!selection.targetTerritoryId) {
    return { valid: false, error: 'Must specify target territory' };
  }
  
  // Check if territory already has max coins (3)
  const currentCoins = existingCoins.get(selection.targetTerritoryId) ?? 0;
  if (currentCoins >= 3) {
    return { valid: false, error: 'Territory already has maximum coins (3)' };
  }
  
  if (!isStickerAvailable(inventory, 'heldOnCoins')) {
    return { valid: false, error: 'No coin stickers remaining' };
  }
  
  return { valid: true, stickerType: 'heldOnCoins' };
}

// =============================================================================
// Reward Application
// =============================================================================

/**
 * Apply a validated reward and consume the sticker
 */
export function applyReward(
  selection: RewardSelection,
  validation: RewardValidation,
  inventory: StickerInventory,
  gameNumber: number
): AppliedReward | { error: string } {
  if (!validation.valid || !validation.stickerType) {
    return { error: validation.error || 'Invalid reward' };
  }
  
  // Consume the sticker
  const consumed = useSticker(inventory, validation.stickerType);
  if (!consumed) {
    return { error: 'Failed to consume sticker' };
  }
  
  return {
    playerId: selection.playerId,
    rewardType: selection.rewardType,
    stickerType: validation.stickerType,
    target: {
      territoryId: selection.targetTerritoryId,
      continentId: selection.targetContinentId,
      cityName: selection.cityName,
      scarCancelled: selection.scarToCancel,
    },
    gameNumber,
    appliedAt: new Date(),
  };
}

// =============================================================================
// Reward Options Generation
// =============================================================================

export interface RewardOption {
  type: WinnerRewardType | HeldOnRewardType;
  available: boolean;
  remaining: number;
  description: string;
  requiresTarget: 'territory' | 'continent' | 'scar' | 'none';
  requiresName?: boolean;
}

/**
 * Get available reward options for the winner
 */
export function getWinnerRewardOptions(
  inventory: StickerInventory,
  unlockedPacks: readonly string[]
): RewardOption[] {
  const options: RewardOption[] = [
    {
      type: 'found_major_city',
      available: isStickerAvailable(inventory, 'majorCities'),
      remaining: inventory.majorCities.remaining,
      description: 'Found a major city (name a territory)',
      requiresTarget: 'territory',
      requiresName: true,
    },
    {
      type: 'place_fortification',
      available: isStickerAvailable(inventory, 'fortificationMarks'),
      remaining: inventory.fortificationMarks.remaining,
      description: 'Place a fortification (+1 defense)',
      requiresTarget: 'territory',
    },
    {
      type: 'cancel_scar',
      available: isStickerAvailable(inventory, 'cancelScarStickers'),
      remaining: inventory.cancelScarStickers.remaining,
      description: 'Cancel a scar on a territory',
      requiresTarget: 'scar',
    },
    {
      type: 'modify_continent_bonus',
      available: 
        isStickerAvailable(inventory, 'continentBonusPlus') ||
        isStickerAvailable(inventory, 'continentBonusMinus'),
      remaining: 
        inventory.continentBonusPlus.remaining + 
        inventory.continentBonusMinus.remaining,
      description: 'Modify a continent bonus (+1 or -1)',
      requiresTarget: 'continent',
    },
  ];
  
  // Add World Capital option if unlocked
  if (unlockedPacks.includes('secondwin')) {
    options.push({
      type: 'found_world_capital',
      available: isStickerAvailable(inventory, 'worldCapital'),
      remaining: inventory.worldCapital.remaining,
      description: 'Found the World Capital (on a major city)',
      requiresTarget: 'territory',
    });
  }
  
  return options;
}

/**
 * Get available reward options for non-winners (held-on)
 */
export function getHeldOnRewardOptions(
  inventory: StickerInventory
): RewardOption[] {
  return [
    {
      type: 'found_minor_city',
      available: isStickerAvailable(inventory, 'minorCities'),
      remaining: inventory.minorCities.remaining,
      description: 'Found a minor city (name a territory)',
      requiresTarget: 'territory',
      requiresName: true,
    },
    {
      type: 'place_coin',
      available: isStickerAvailable(inventory, 'heldOnCoins'),
      remaining: inventory.heldOnCoins.remaining,
      description: 'Place a coin (resource bonus)',
      requiresTarget: 'territory',
    },
  ];
}

// =============================================================================
// Scar Application (during game)
// =============================================================================

export interface ScarSelection {
  playerId: string;
  scarType: StickerType;
  targetTerritoryId: string;
}

/**
 * Validate scar placement
 */
export function validateScarPlacement(
  selection: ScarSelection,
  inventory: StickerInventory,
  unlockedPacks: readonly string[],
  existingScars: Map<string, { id: string; name: string }>
): RewardValidation {
  // Check if scar type is unlocked
  const scarPacks: Record<StickerType, string> = {
    bunkerScars: 'base',
    ammoShortageScars: 'base',
    mercenaryScars: 'eliminated',
    biohazardScars: 'minorcities',
    cautiousScars: 'thirtytroops',
    primitiveScars: 'thirtytroops',
    puristScars: 'thirtytroops',
    shortSightedScars: 'thirtytroops',
    unpopularScars: 'thirtytroops',
  } as Record<StickerType, string>;
  
  const requiredPack = scarPacks[selection.scarType];
  if (!requiredPack) {
    return { valid: false, error: 'Invalid scar type' };
  }
  
  if (requiredPack !== 'base' && !unlockedPacks.includes(requiredPack)) {
    return { valid: false, error: `Scar type requires ${requiredPack} pack` };
  }
  
  // Check if territory already has a scar
  if (existingScars.has(selection.targetTerritoryId)) {
    return { valid: false, error: 'Territory already has a scar' };
  }
  
  // Check availability
  if (!isStickerAvailable(inventory, selection.scarType)) {
    return { valid: false, error: 'No scars of this type remaining' };
  }
  
  return { valid: true, stickerType: selection.scarType };
}
