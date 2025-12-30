/**
 * Legacy System Module
 * 
 * Handles post-game legacy changes in Risk Legacy:
 * - Sticker inventory tracking (limited quantities)
 * - Pre-game coin placement
 * - Winner and held-on rewards
 * - Board modifications (cities, scars, fortifications)
 * - Pack unlocks
 */

// Sticker inventory system
export {
  type StickerInventory,
  type StickerCount,
  type StickerType,
  type StickerPlacement,
  type PreGameCoinPlacement,
  DEFAULT_STICKER_QUANTITIES,
  PACK_STICKERS,
  createStickerInventory,
  isStickerAvailable,
  getStickerRemaining,
  useSticker,
  useStickers,
  isStickerUnlocked,
  getAvailableStickerTypes,
  WINNER_REWARD_STICKERS,
  HELD_ON_REWARD_STICKERS,
  getAvailableWinnerRewards,
  getAvailableHeldOnRewards,
  getAvailableScarTypes,
  validatePreGameCoins,
  generateRandomCoinPlacements,
  STICKER_DISPLAY_NAMES,
  getStickerDisplayName,
} from './stickers.js';

// Reward system
export {
  type WinnerRewardType,
  type HeldOnRewardType,
  type RewardSelection,
  type RewardValidation,
  type AppliedReward,
  type RewardOption,
  type ScarSelection,
  validateWinnerReward,
  validateHeldOnReward,
  applyReward,
  getWinnerRewardOptions,
  getHeldOnRewardOptions,
  validateScarPlacement,
} from './rewards.js';

// Legacy service
export {
  type PostGameState,
  type PostGamePhase,
  type CampaignLegacyState,
  type LegacyChangeResult,
  loadCampaignLegacyState,
  initializePostGameState,
  selectWinnerReward,
  selectHeldOnReward,
  placePreGameCoins,
  placeRandomPreGameCoins,
  signBoard,
  advanceFromSigning,
  unlockPack,
  processPendingPackUnlocks,
  getStickerInventorySummary,
} from './service.js';

// WebSocket handlers
export {
  registerLegacyHandlers,
  getPostGameState,
  setPostGameState,
  clearPostGameState,
} from './handlers.js';
