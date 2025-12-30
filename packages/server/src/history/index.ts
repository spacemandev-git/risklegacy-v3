/**
 * Move History Module
 * 
 * Provides move logging and querying capabilities for AI RAG.
 */

// Types
export * from './types.js';

// Logger
export {
  createBoardSnapshot,
  logMove,
  getGameMoves,
  getPlayerMoves,
  getCampaignMoves,
  getTotalMoveCount,
  clearAllMoveLogs,
  clearTruceTracking,
  type LogMoveInput,
} from './logger.js';

// Query
export {
  queryMoves,
  getPlayerInteractionSummary,
  getAllPlayerInteractions,
  buildPlayerBehaviorProfile,
  queryPlayerActionsAgainstMe,
  queryTruceBreakers,
  queryPlayerTargetHistory,
  queryPlayerStartingPreferences,
  queryRecentAggressiveMoves,
} from './query.js';
