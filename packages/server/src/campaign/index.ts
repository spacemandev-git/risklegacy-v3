/**
 * Campaign Module
 * 
 * Exports campaign service, unlock checker, and handlers.
 */

// Service functions
export {
  createCampaign,
  getCampaignState,
  listCampaigns,
  deleteCampaign,
  applyBoardModification,
  applyBoardModifications,
  getModificationsByType,
  getCities,
  getScars,
  getContinentNames,
  territoryHasCity,
  territoryHasScar,
  updateFactionState,
  addFactionPower,
  addBoardSignature,
  getPlayerWinCount,
  incrementGamesPlayed,
  getCampaignGameHistory,
  getCampaignStats,
  type CampaignResult,
  type CampaignErrorCode,
} from './service.js';

// Unlock checker
export {
  PACK_DEFINITIONS,
  checkAllUnlocks,
  checkPackUnlock,
  getNewlyUnlockedPacks,
  unlockPack,
  unlockPacks,
  checkAndUnlockPacks,
  checkEliminationUnlock,
  checkMissileUnlock,
  checkTroopPlacementUnlock,
  checkWinUnlock,
  checkCityUnlock,
  getPackDefinition,
  getAllPackDefinitions,
  getLockedPacks,
  getUnlockedPackDefinitions,
  type PackDefinition,
  type UnlockContext,
  type UnlockCheckResult,
} from './unlock-checker.js';

// Handler registration
export {
  registerCampaignHandlers,
  handleCreateCampaign,
  handleGetCampaignState,
  handleGetCampaignStats,
  handleGetCampaignHistory,
  handleGetPackInfo,
} from './handlers.js';
