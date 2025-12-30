/**
 * Legacy Service
 * 
 * Coordinates post-game legacy changes including:
 * - Winner and held-on reward selection
 * - Board modifications (cities, scars, coins)
 * - Campaign state persistence
 * - Pre-game coin placement
 */

import { prisma } from '../../db/client.js';
import type {
  StickerInventory,
  StickerType,
  PreGameCoinPlacement,
} from './stickers.js';
import {
  createStickerInventory,
  useSticker,
  validatePreGameCoins,
  generateRandomCoinPlacements,
} from './stickers.js';
import type {
  RewardSelection,
  AppliedReward,
  RewardOption,
} from './rewards.js';
import {
  validateWinnerReward,
  validateHeldOnReward,
  applyReward,
  getWinnerRewardOptions,
  getHeldOnRewardOptions,
} from './rewards.js';

// =============================================================================
// Types
// =============================================================================

export interface PostGameState {
  gameId: string;
  campaignId: string;
  gameNumber: number;
  winnerId: string | null;
  heldOnPlayerIds: string[];
  eliminatedPlayerIds: string[];
  phase: PostGamePhase;
  pendingRewards: Map<string, RewardSelection | null>;
  appliedRewards: AppliedReward[];
  packsToUnlock: string[];
  winnerRewardOptions: RewardOption[];
  heldOnRewardOptions: RewardOption[];
}

export type PostGamePhase =
  | 'winner_signing'      // Winner signs the board
  | 'winner_reward'       // Winner selects reward
  | 'held_on_rewards'     // Non-winners select rewards (in reverse order)
  | 'pack_unlocks'        // Any packs that should be unlocked
  | 'complete';           // All legacy changes applied

export interface CampaignLegacyState {
  stickerInventory: StickerInventory;
  cities: Map<string, { type: 'major' | 'minor' | 'capital'; name: string }>;
  scars: Map<string, { id: string; name: string }>;
  coins: Map<string, number>;
  continentBonuses: Map<string, number>;
  fortifications: Set<string>;
  cancelledScars: Set<string>;
  playerWins: Map<string, number>;
}

export interface LegacyChangeResult {
  success: boolean;
  error?: string;
  appliedReward?: AppliedReward;
  packUnlocked?: string;
  newState?: PostGameState;
}

// Board modification types stored in JSON
// Using index signature to make it compatible with Prisma's JsonValue
interface BoardModification {
  [key: string]: unknown;
  type: 'city' | 'scar' | 'coin' | 'fortification' | 'continent_bonus';
  territoryId?: string | undefined;
  continentId?: string | undefined;
  cityType?: 'major' | 'minor' | 'capital';
  name?: string | undefined;
  scarId?: string | undefined;
  cancelled?: boolean;
  modifier?: number;
  isPregame?: boolean;
  placedBy?: string | undefined;
  gameNumber?: number | undefined;
  placedAt?: string | undefined;
}

// =============================================================================
// Campaign Legacy State Management
// =============================================================================

/**
 * Load campaign legacy state from database
 */
export async function loadCampaignLegacyState(
  campaignId: string
): Promise<CampaignLegacyState | null> {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: {
      boardSignatures: true,
    },
  });
  
  if (!campaign) {
    return null;
  }
  
  // Parse board modifications from the "modifications" field
  const modifications = (campaign.modifications as unknown as BoardModification[]) || [];
  
  const cities = new Map<string, { type: 'major' | 'minor' | 'capital'; name: string }>();
  const scars = new Map<string, { id: string; name: string }>();
  const coins = new Map<string, number>();
  const continentBonuses = new Map<string, number>();
  const fortifications = new Set<string>();
  const cancelledScars = new Set<string>();
  
  for (const mod of modifications) {
    switch (mod.type) {
      case 'city':
        if (mod.territoryId) {
          cities.set(mod.territoryId, {
            type: mod.cityType || 'minor',
            name: mod.name || 'Unnamed City',
          });
        }
        break;
      case 'scar':
        if (mod.territoryId && mod.scarId) {
          if (!mod.cancelled) {
            scars.set(mod.territoryId, {
              id: mod.scarId,
              name: mod.name || mod.scarId,
            });
          } else {
            cancelledScars.add(`${mod.territoryId}:${mod.scarId}`);
          }
        }
        break;
      case 'coin':
        if (mod.territoryId) {
          coins.set(mod.territoryId, (coins.get(mod.territoryId) || 0) + 1);
        }
        break;
      case 'fortification':
        if (mod.territoryId) {
          fortifications.add(mod.territoryId);
        }
        break;
      case 'continent_bonus':
        if (mod.continentId && mod.modifier !== undefined) {
          const current = continentBonuses.get(mod.continentId) || 0;
          continentBonuses.set(mod.continentId, current + mod.modifier);
        }
        break;
    }
  }
  
  // Create sticker inventory from used counts
  const inventory = createStickerInventory();
  
  // Count used stickers from modifications
  for (const mod of modifications) {
    switch (mod.type) {
      case 'city':
        if (mod.cityType === 'major') {
          useSticker(inventory, 'majorCities');
        } else if (mod.cityType === 'minor') {
          useSticker(inventory, 'minorCities');
        } else if (mod.cityType === 'capital') {
          useSticker(inventory, 'worldCapital');
        }
        break;
      case 'coin':
        if (mod.isPregame) {
          useSticker(inventory, 'pregameCoins');
        } else {
          useSticker(inventory, 'heldOnCoins');
        }
        break;
      case 'fortification':
        useSticker(inventory, 'fortificationMarks');
        break;
      case 'scar':
        if (mod.cancelled) {
          useSticker(inventory, 'cancelScarStickers');
        } else if (mod.scarId) {
          const scarStickerMap: Record<string, StickerType> = {
            bunker: 'bunkerScars',
            ammo_shortage: 'ammoShortageScars',
            mercenary: 'mercenaryScars',
            biohazard: 'biohazardScars',
            cautious: 'cautiousScars',
            primitive: 'primitiveScars',
            purist: 'puristScars',
            short_sighted: 'shortSightedScars',
            unpopular: 'unpopularScars',
          };
          const stickerType = scarStickerMap[mod.scarId];
          if (stickerType) {
            useSticker(inventory, stickerType);
          }
        }
        break;
      case 'continent_bonus':
        if (mod.modifier === 1) {
          useSticker(inventory, 'continentBonusPlus');
        } else if (mod.modifier === -1) {
          useSticker(inventory, 'continentBonusMinus');
        }
        break;
    }
  }
  
  // Build player wins map from board signatures
  const playerWins = new Map<string, number>();
  for (const sig of campaign.boardSignatures) {
    playerWins.set(sig.userId, sig.signCount);
  }
  
  return {
    stickerInventory: inventory,
    cities,
    scars,
    coins,
    continentBonuses,
    fortifications,
    cancelledScars,
    playerWins,
  };
}

/**
 * Initialize post-game state for reward selection
 */
export async function initializePostGameState(
  gameId: string,
  winnerId: string | null,
  heldOnPlayerIds: string[],
  eliminatedPlayerIds: string[]
): Promise<PostGameState | { error: string }> {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    include: { campaign: true },
  });
  
  if (!game) {
    return { error: 'Game not found' };
  }
  
  const legacyState = await loadCampaignLegacyState(game.campaignId);
  if (!legacyState) {
    return { error: 'Campaign not found' };
  }
  
  const unlockedPacks = game.campaign.unlockedPacks || [];
  
  // Determine which packs should be unlocked
  const packsToUnlock = await checkPackUnlocks(game.campaignId, {
    playerEliminated: eliminatedPlayerIds.length > 0,
    allMinorCitiesFounded: legacyState.stickerInventory.minorCities.remaining === 0,
    secondWin: winnerId ? (legacyState.playerWins.get(winnerId) || 0) >= 1 : false,
  });
  
  // Initialize pending rewards
  const pendingRewards = new Map<string, RewardSelection | null>();
  if (winnerId) {
    pendingRewards.set(winnerId, null);
  }
  for (const playerId of heldOnPlayerIds) {
    pendingRewards.set(playerId, null);
  }
  
  return {
    gameId,
    campaignId: game.campaignId,
    gameNumber: game.campaign.gamesPlayed + 1,
    winnerId,
    heldOnPlayerIds,
    eliminatedPlayerIds,
    phase: winnerId ? 'winner_signing' : 'complete',
    pendingRewards,
    appliedRewards: [],
    packsToUnlock,
    winnerRewardOptions: getWinnerRewardOptions(legacyState.stickerInventory, unlockedPacks),
    heldOnRewardOptions: getHeldOnRewardOptions(legacyState.stickerInventory),
  };
}

/**
 * Check which packs should be unlocked
 */
async function checkPackUnlocks(
  campaignId: string,
  conditions: {
    playerEliminated: boolean;
    allMinorCitiesFounded: boolean;
    secondWin: boolean;
  }
): Promise<string[]> {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
  });
  
  if (!campaign) return [];
  
  const unlockedPacks = campaign.unlockedPacks || [];
  const newPacks: string[] = [];
  
  if (conditions.playerEliminated && !unlockedPacks.includes('eliminated')) {
    newPacks.push('eliminated');
  }
  if (conditions.allMinorCitiesFounded && !unlockedPacks.includes('minorcities')) {
    newPacks.push('minorcities');
  }
  if (conditions.secondWin && !unlockedPacks.includes('secondwin')) {
    newPacks.push('secondwin');
  }
  
  return newPacks;
}

// =============================================================================
// Reward Selection
// =============================================================================

/**
 * Process winner reward selection
 */
export async function selectWinnerReward(
  postGameState: PostGameState,
  selection: RewardSelection
): Promise<LegacyChangeResult> {
  if (postGameState.phase !== 'winner_reward') {
    return { success: false, error: 'Not in winner reward phase' };
  }
  
  if (selection.playerId !== postGameState.winnerId) {
    return { success: false, error: 'Only winner can select winner reward' };
  }
  
  const legacyState = await loadCampaignLegacyState(postGameState.campaignId);
  if (!legacyState) {
    return { success: false, error: 'Campaign not found' };
  }
  
  const campaign = await prisma.campaign.findUnique({
    where: { id: postGameState.campaignId },
  });
  const unlockedPacks = campaign?.unlockedPacks || [];
  
  // For validation, convert city types to exclude 'capital' for existing cities map
  const existingCities = new Map<string, { type: 'major' | 'minor'; name: string }>();
  for (const [tid, city] of legacyState.cities) {
    if (city.type !== 'capital') {
      existingCities.set(tid, { type: city.type, name: city.name });
    }
  }
  
  const validation = validateWinnerReward(
    selection,
    legacyState.stickerInventory,
    unlockedPacks,
    existingCities,
    legacyState.scars,
    legacyState.continentBonuses
  );
  
  if (!validation.valid) {
    return { success: false, error: validation.error || 'Invalid reward' };
  }
  
  const applied = applyReward(
    selection,
    validation,
    legacyState.stickerInventory,
    postGameState.gameNumber
  );
  
  if ('error' in applied) {
    return { success: false, error: applied.error };
  }
  
  await persistReward(postGameState.campaignId, applied);
  
  postGameState.pendingRewards.set(selection.playerId, selection);
  postGameState.appliedRewards.push(applied);
  
  // Move to next phase
  if (postGameState.heldOnPlayerIds.length > 0) {
    postGameState.phase = 'held_on_rewards';
  } else if (postGameState.packsToUnlock.length > 0) {
    postGameState.phase = 'pack_unlocks';
  } else {
    postGameState.phase = 'complete';
  }
  
  return { success: true, appliedReward: applied, newState: postGameState };
}

/**
 * Process held-on player reward selection
 */
export async function selectHeldOnReward(
  postGameState: PostGameState,
  selection: RewardSelection
): Promise<LegacyChangeResult> {
  if (postGameState.phase !== 'held_on_rewards') {
    return { success: false, error: 'Not in held-on rewards phase' };
  }
  
  if (!postGameState.heldOnPlayerIds.includes(selection.playerId)) {
    return { success: false, error: 'Player is not eligible for held-on reward' };
  }
  
  if (postGameState.pendingRewards.get(selection.playerId) !== null) {
    return { success: false, error: 'Player has already selected a reward' };
  }
  
  const legacyState = await loadCampaignLegacyState(postGameState.campaignId);
  if (!legacyState) {
    return { success: false, error: 'Campaign not found' };
  }
  
  // For validation, convert city types to exclude 'capital' for existing cities map
  const existingCities = new Map<string, { type: 'major' | 'minor'; name: string }>();
  for (const [tid, city] of legacyState.cities) {
    if (city.type !== 'capital') {
      existingCities.set(tid, { type: city.type, name: city.name });
    }
  }
  
  const validation = validateHeldOnReward(
    selection,
    legacyState.stickerInventory,
    existingCities,
    legacyState.coins
  );
  
  if (!validation.valid) {
    return { success: false, error: validation.error || 'Invalid reward' };
  }
  
  const applied = applyReward(
    selection,
    validation,
    legacyState.stickerInventory,
    postGameState.gameNumber
  );
  
  if ('error' in applied) {
    return { success: false, error: applied.error };
  }
  
  await persistReward(postGameState.campaignId, applied);
  
  postGameState.pendingRewards.set(selection.playerId, selection);
  postGameState.appliedRewards.push(applied);
  
  // Check if all held-on players have selected
  const allSelected = postGameState.heldOnPlayerIds.every(
    id => postGameState.pendingRewards.get(id) !== null
  );
  
  if (allSelected) {
    if (postGameState.packsToUnlock.length > 0) {
      postGameState.phase = 'pack_unlocks';
    } else {
      postGameState.phase = 'complete';
    }
  }
  
  return { success: true, appliedReward: applied, newState: postGameState };
}

/**
 * Persist a reward to the database
 */
async function persistReward(
  campaignId: string,
  reward: AppliedReward
): Promise<void> {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
  });
  
  if (!campaign) return;
  
  const modifications = (campaign.modifications as unknown as BoardModification[]) || [];
  
  let modification: Record<string, unknown> | null = null;
  
  switch (reward.rewardType) {
    case 'found_major_city':
      modification = {
        type: 'city',
        cityType: 'major',
        territoryId: reward.target.territoryId,
        name: reward.target.cityName,
        placedBy: reward.playerId,
        gameNumber: reward.gameNumber,
        placedAt: reward.appliedAt.toISOString(),
      };
      break;
    
    case 'found_minor_city':
      modification = {
        type: 'city',
        cityType: 'minor',
        territoryId: reward.target.territoryId,
        name: reward.target.cityName,
        placedBy: reward.playerId,
        gameNumber: reward.gameNumber,
        placedAt: reward.appliedAt.toISOString(),
      };
      break;
    
    case 'found_world_capital':
      modification = {
        type: 'city',
        cityType: 'capital',
        territoryId: reward.target.territoryId,
        name: 'World Capital',
        placedBy: reward.playerId,
        gameNumber: reward.gameNumber,
        placedAt: reward.appliedAt.toISOString(),
      };
      break;
    
    case 'place_fortification':
      modification = {
        type: 'fortification',
        territoryId: reward.target.territoryId,
        placedBy: reward.playerId,
        gameNumber: reward.gameNumber,
        placedAt: reward.appliedAt.toISOString(),
      };
      break;
    
    case 'cancel_scar':
      modification = {
        type: 'scar',
        territoryId: reward.target.territoryId,
        scarId: reward.target.scarCancelled,
        cancelled: true,
        placedBy: reward.playerId,
        gameNumber: reward.gameNumber,
        placedAt: reward.appliedAt.toISOString(),
      };
      break;
    
    case 'modify_continent_bonus':
      modification = {
        type: 'continent_bonus',
        continentId: reward.target.continentId,
        modifier: reward.stickerType === 'continentBonusPlus' ? 1 : -1,
        placedBy: reward.playerId,
        gameNumber: reward.gameNumber,
        placedAt: reward.appliedAt.toISOString(),
      };
      break;
    
    case 'place_coin':
      modification = {
        type: 'coin',
        territoryId: reward.target.territoryId,
        isPregame: false,
        placedBy: reward.playerId,
        gameNumber: reward.gameNumber,
        placedAt: reward.appliedAt.toISOString(),
      };
      break;
  }
  
  if (modification) {
    await prisma.campaign.update({
      where: { id: campaignId },
      data: {
        modifications: [...modifications, modification] as any,
      },
    });
  }
}

// =============================================================================
// Pre-Game Coin Placement
// =============================================================================

/**
 * Place pre-game coins before the first game
 */
export async function placePreGameCoins(
  campaignId: string,
  placements: PreGameCoinPlacement[]
): Promise<{ success: boolean; error?: string }> {
  const validation = validatePreGameCoins(placements);
  if (!validation.valid) {
    return { success: false, error: validation.error || 'Invalid coin placement' };
  }
  
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
  });
  
  if (!campaign) {
    return { success: false, error: 'Campaign not found' };
  }
  
  if (campaign.gamesPlayed > 0) {
    return { success: false, error: 'Pre-game coins can only be placed before the first game' };
  }
  
  const modifications = (campaign.modifications as unknown as BoardModification[]) || [];
  const existingCoins = modifications.filter(m => m.type === 'coin' && m.isPregame);
  if (existingCoins.length > 0) {
    return { success: false, error: 'Pre-game coins already placed' };
  }
  
  const coinMods: Record<string, unknown>[] = placements.flatMap(p => 
    Array.from({ length: p.coinCount }, () => ({
      type: 'coin',
      territoryId: p.territoryId,
      isPregame: true,
      placedAt: new Date().toISOString(),
    }))
  );
  
  await prisma.campaign.update({
    where: { id: campaignId },
    data: {
      modifications: [...modifications, ...coinMods] as any,
    },
  });
  
  return { success: true };
}

/**
 * Generate and place random pre-game coins
 */
export async function placeRandomPreGameCoins(
  campaignId: string,
  territoryIds: string[]
): Promise<{ success: boolean; error?: string; placements?: PreGameCoinPlacement[] }> {
  try {
    const placements = generateRandomCoinPlacements(territoryIds);
    const result = await placePreGameCoins(campaignId, placements);
    
    if (result.success) {
      return { ...result, placements };
    }
    
    return result;
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Unknown error' };
  }
}

// =============================================================================
// Board Signing
// =============================================================================

/**
 * Sign the board as the winner (using userId, one signature per user per campaign)
 */
export async function signBoard(
  campaignId: string,
  winnerId: string,
  _territoryId: string // Note: territory not stored, kept for API compatibility
): Promise<{ success: boolean; error?: string; winCount?: number }> {
  // Check if user already has a signature in this campaign
  const existingSignature = await prisma.boardSignature.findUnique({
    where: {
      campaignId_userId: {
        campaignId,
        userId: winnerId,
      },
    },
  });
  
  if (existingSignature) {
    // Increment sign count
    const updated = await prisma.boardSignature.update({
      where: { id: existingSignature.id },
      data: { signCount: existingSignature.signCount + 1 },
    });
    return { success: true, winCount: updated.signCount };
  }
  
  // Create new signature
  await prisma.boardSignature.create({
    data: {
      campaignId,
      userId: winnerId,
      signCount: 1,
    },
  });
  
  return { success: true, winCount: 1 };
}

/**
 * Move to winner reward phase after signing
 */
export function advanceFromSigning(
  postGameState: PostGameState
): PostGameState {
  if (postGameState.phase === 'winner_signing') {
    postGameState.phase = 'winner_reward';
  }
  return postGameState;
}

// =============================================================================
// Pack Unlocks
// =============================================================================

/**
 * Unlock a pack
 */
export async function unlockPack(
  campaignId: string,
  packId: string
): Promise<{ success: boolean; error?: string }> {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
  });
  
  if (!campaign) {
    return { success: false, error: 'Campaign not found' };
  }
  
  const unlockedPacks = campaign.unlockedPacks || [];
  
  if (unlockedPacks.includes(packId)) {
    return { success: false, error: 'Pack already unlocked' };
  }
  
  await prisma.campaign.update({
    where: { id: campaignId },
    data: {
      unlockedPacks: [...unlockedPacks, packId],
    },
  });
  
  return { success: true };
}

/**
 * Process all pending pack unlocks
 */
export async function processPendingPackUnlocks(
  postGameState: PostGameState
): Promise<{ success: boolean; unlockedPacks: string[] }> {
  const unlockedPacks: string[] = [];
  
  for (const packId of postGameState.packsToUnlock) {
    const result = await unlockPack(postGameState.campaignId, packId);
    if (result.success) {
      unlockedPacks.push(packId);
    }
  }
  
  postGameState.phase = 'complete';
  postGameState.packsToUnlock = [];
  
  return { success: true, unlockedPacks };
}

// =============================================================================
// Campaign Stats
// =============================================================================

/**
 * Get sticker inventory summary for campaign
 */
export async function getStickerInventorySummary(
  campaignId: string
): Promise<{
  available: Record<StickerType, number>;
  used: Record<StickerType, number>;
  total: Record<StickerType, number>;
} | null> {
  const legacyState = await loadCampaignLegacyState(campaignId);
  if (!legacyState) return null;
  
  const available: Record<string, number> = {};
  const used: Record<string, number> = {};
  const total: Record<string, number> = {};
  
  for (const [key, count] of Object.entries(legacyState.stickerInventory)) {
    const c = count as { total: number; used: number; remaining: number };
    available[key] = c.remaining;
    used[key] = c.used;
    total[key] = c.total;
  }
  
  return {
    available: available as Record<StickerType, number>,
    used: used as Record<StickerType, number>,
    total: total as Record<StickerType, number>,
  };
}
