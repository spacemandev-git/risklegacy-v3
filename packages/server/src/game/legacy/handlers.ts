/**
 * Legacy System WebSocket Handlers
 * 
 * Handles post-game legacy operations including:
 * - Pre-game coin placement
 * - Board signing
 * - Winner and held-on reward selection
 * - Pack unlocks
 */

import type { ServerWebSocket } from 'bun';
import { createServerMessage } from '@risklegacy/shared';
import type { WSData } from '../../auth/middleware.js';
import { connectionManager } from '../../ws/connection-manager.js';
import { messageRouter } from '../../ws/message-router.js';
import { prisma } from '../../db/client.js';

// Helper to create server messages with type assertion for new message types
// TODO: Add these message types to @risklegacy/shared
const createLegacyMessage = (type: string, payload: unknown) =>
  (createServerMessage as any)(type, payload);
import type { PreGameCoinPlacement } from './stickers.js';
import type { WinnerRewardType, HeldOnRewardType, RewardSelection } from './rewards.js';
import type { PostGameState } from './service.js';
import {
  placePreGameCoins,
  placeRandomPreGameCoins,
  signBoard,
  advanceFromSigning,
  selectWinnerReward,
  selectHeldOnReward,
  processPendingPackUnlocks,
  getStickerInventorySummary,
  loadCampaignLegacyState,
} from './service.js';
import { getWinnerRewardOptions, getHeldOnRewardOptions } from './rewards.js';

// =============================================================================
// In-Memory State
// =============================================================================

// In-memory store for active post-game states
const postGameStates = new Map<string, PostGameState>();

export function getPostGameState(gameId: string): PostGameState | undefined {
  return postGameStates.get(gameId);
}

export function setPostGameState(gameId: string, state: PostGameState): void {
  postGameStates.set(gameId, state);
}

export function clearPostGameState(gameId: string): void {
  postGameStates.delete(gameId);
}

// =============================================================================
// Handler Registration
// =============================================================================

/**
 * Register legacy handlers with the message router
 * 
 * Note: These message types need to be added to @risklegacy/shared ClientMessage/ServerMessage types.
 * For now we use type assertions to allow registration.
 */
export function registerLegacyHandlers(): void {
  // Type assertion needed until shared package types are updated
  const router = messageRouter as any;
  
  // Pre-game coin placement
  router.register('PLACE_PREGAME_COINS', handlePlacePreGameCoins);
  router.register('PLACE_RANDOM_COINS', handlePlaceRandomCoins);
  
  // Board signing
  router.register('SIGN_BOARD', handleSignBoard);
  
  // Reward selection
  router.register('SELECT_WINNER_REWARD', handleSelectWinnerReward);
  router.register('SELECT_HELD_ON_REWARD', handleSelectHeldOnReward);
  
  // Pack unlocks
  router.register('PROCESS_PACK_UNLOCKS', handleProcessPackUnlocks);
  
  // Queries
  router.register('GET_STICKER_INVENTORY', handleGetStickerInventory);
  router.register('GET_REWARD_OPTIONS', handleGetRewardOptions);
  router.register('GET_POST_GAME_STATE', handleGetPostGameState);
}

// =============================================================================
// Pre-Game Coin Placement Handlers
// =============================================================================

async function handlePlacePreGameCoins(
  ws: ServerWebSocket<WSData>,
  payload: { campaignId: string; placements: PreGameCoinPlacement[] }
): Promise<void> {
  const connEntry = connectionManager.getConnection(ws);
  if (!connEntry?.userId) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'UNAUTHORIZED',
      message: 'Must be authenticated',
    }));
    return;
  }
  
  const result = await placePreGameCoins(payload.campaignId, payload.placements);
  
  if (!result.success) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'COIN_PLACEMENT_ERROR',
      message: result.error || 'Unknown error',
    }));
    return;
  }
  
  connectionManager.send(ws, createLegacyMessage('PREGAME_COINS_PLACED', {
    campaignId: payload.campaignId,
    placements: payload.placements,
  }));
}

async function handlePlaceRandomCoins(
  ws: ServerWebSocket<WSData>,
  payload: { campaignId: string; territoryIds: string[] }
): Promise<void> {
  const connEntry = connectionManager.getConnection(ws);
  if (!connEntry?.userId) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'UNAUTHORIZED',
      message: 'Must be authenticated',
    }));
    return;
  }
  
  const result = await placeRandomPreGameCoins(payload.campaignId, payload.territoryIds);
  
  if (!result.success) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'COIN_PLACEMENT_ERROR',
      message: result.error || 'Unknown error',
    }));
    return;
  }
  
  connectionManager.send(ws, createLegacyMessage('PREGAME_COINS_PLACED', {
    campaignId: payload.campaignId,
    placements: result.placements,
  }));
}

// =============================================================================
// Board Signing Handlers
// =============================================================================

async function handleSignBoard(
  ws: ServerWebSocket<WSData>,
  payload: { gameId: string; territoryId: string }
): Promise<void> {
  const connEntry = connectionManager.getConnection(ws);
  if (!connEntry?.userId) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'UNAUTHORIZED',
      message: 'Must be authenticated',
    }));
    return;
  }
  
  const postGameState = postGameStates.get(payload.gameId);
  if (!postGameState) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'INVALID_STATE',
      message: 'No post-game state found',
    }));
    return;
  }
  
  if (postGameState.phase !== 'winner_signing') {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'INVALID_PHASE',
      message: 'Not in board signing phase',
    }));
    return;
  }
  
  if (connEntry.userId !== postGameState.winnerId) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NOT_WINNER',
      message: 'Only the winner can sign the board',
    }));
    return;
  }
  
  const result = await signBoard(
    postGameState.campaignId,
    connEntry.userId,
    payload.territoryId
  );
  
  if (!result.success) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'SIGN_ERROR',
      message: result.error || 'Unknown error',
    }));
    return;
  }
  
  // Advance to winner reward phase
  const updatedState = advanceFromSigning(postGameState);
  postGameStates.set(payload.gameId, updatedState);
  
  // Broadcast to room
  if (connEntry.roomId) {
    const roomEntries = connectionManager.getRoomEntries(connEntry.roomId);
    for (const roomEntry of roomEntries) {
      connectionManager.send(roomEntry.ws, createLegacyMessage('BOARD_SIGNED', {
        gameId: payload.gameId,
        playerId: connEntry.userId,
        territoryId: payload.territoryId,
        winCount: result.winCount,
        nextPhase: updatedState.phase,
      }));
    }
  }
}

// =============================================================================
// Reward Selection Handlers
// =============================================================================

interface WinnerRewardPayload {
  gameId: string;
  rewardType: WinnerRewardType;
  targetTerritoryId?: string;
  targetContinentId?: string;
  cityName?: string;
  scarToCancel?: string;
  bonusModifier?: 1 | -1;
}

async function handleSelectWinnerReward(
  ws: ServerWebSocket<WSData>,
  payload: WinnerRewardPayload
): Promise<void> {
  const connEntry = connectionManager.getConnection(ws);
  if (!connEntry?.userId) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'UNAUTHORIZED',
      message: 'Must be authenticated',
    }));
    return;
  }
  
  const postGameState = postGameStates.get(payload.gameId);
  if (!postGameState) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'INVALID_STATE',
      message: 'No post-game state found',
    }));
    return;
  }
  
  const selection: RewardSelection = {
    playerId: connEntry.userId,
    rewardType: payload.rewardType,
  };
  
  if (payload.targetTerritoryId) selection.targetTerritoryId = payload.targetTerritoryId;
  if (payload.targetContinentId) selection.targetContinentId = payload.targetContinentId;
  if (payload.cityName) selection.cityName = payload.cityName;
  if (payload.scarToCancel) selection.scarToCancel = payload.scarToCancel;
  if (payload.bonusModifier) selection.bonusModifier = payload.bonusModifier;
  
  const result = await selectWinnerReward(postGameState, selection);
  
  if (!result.success) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'REWARD_ERROR',
      message: result.error || 'Unknown error',
    }));
    return;
  }
  
  // Update stored state
  if (result.newState) {
    postGameStates.set(payload.gameId, result.newState);
  }
  
  // Broadcast to room
  if (connEntry.roomId) {
    const roomEntries = connectionManager.getRoomEntries(connEntry.roomId);
    for (const roomEntry of roomEntries) {
      connectionManager.send(roomEntry.ws, createLegacyMessage('REWARD_APPLIED', {
        gameId: payload.gameId,
        playerId: connEntry.userId,
        reward: result.appliedReward,
        nextPhase: result.newState?.phase,
      }));
    }
  }
}

interface HeldOnRewardPayload {
  gameId: string;
  rewardType: HeldOnRewardType;
  targetTerritoryId?: string;
  cityName?: string;
}

async function handleSelectHeldOnReward(
  ws: ServerWebSocket<WSData>,
  payload: HeldOnRewardPayload
): Promise<void> {
  const connEntry = connectionManager.getConnection(ws);
  if (!connEntry?.userId) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'UNAUTHORIZED',
      message: 'Must be authenticated',
    }));
    return;
  }
  
  const postGameState = postGameStates.get(payload.gameId);
  if (!postGameState) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'INVALID_STATE',
      message: 'No post-game state found',
    }));
    return;
  }
  
  const selection: RewardSelection = {
    playerId: connEntry.userId,
    rewardType: payload.rewardType,
  };
  
  if (payload.targetTerritoryId) selection.targetTerritoryId = payload.targetTerritoryId;
  if (payload.cityName) selection.cityName = payload.cityName;
  
  const result = await selectHeldOnReward(postGameState, selection);
  
  if (!result.success) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'REWARD_ERROR',
      message: result.error || 'Unknown error',
    }));
    return;
  }
  
  // Update stored state
  if (result.newState) {
    postGameStates.set(payload.gameId, result.newState);
  }
  
  // Broadcast to room
  if (connEntry.roomId) {
    const roomEntries = connectionManager.getRoomEntries(connEntry.roomId);
    for (const roomEntry of roomEntries) {
      connectionManager.send(roomEntry.ws, createLegacyMessage('REWARD_APPLIED', {
        gameId: payload.gameId,
        playerId: connEntry.userId,
        reward: result.appliedReward,
        nextPhase: result.newState?.phase,
      }));
    }
  }
}

// =============================================================================
// Pack Unlock Handlers
// =============================================================================

async function handleProcessPackUnlocks(
  ws: ServerWebSocket<WSData>,
  payload: { gameId: string }
): Promise<void> {
  const connEntry = connectionManager.getConnection(ws);
  if (!connEntry?.userId) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'UNAUTHORIZED',
      message: 'Must be authenticated',
    }));
    return;
  }
  
  const postGameState = postGameStates.get(payload.gameId);
  if (!postGameState) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'INVALID_STATE',
      message: 'No post-game state found',
    }));
    return;
  }
  
  if (postGameState.phase !== 'pack_unlocks') {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'INVALID_PHASE',
      message: 'Not in pack unlocks phase',
    }));
    return;
  }
  
  const result = await processPendingPackUnlocks(postGameState);
  
  // Update stored state
  postGameStates.set(payload.gameId, postGameState);
  
  // Broadcast to room
  if (connEntry.roomId) {
    const roomEntries = connectionManager.getRoomEntries(connEntry.roomId);
    for (const roomEntry of roomEntries) {
      connectionManager.send(roomEntry.ws, createLegacyMessage('PACKS_UNLOCKED', {
        gameId: payload.gameId,
        unlockedPacks: result.unlockedPacks,
        nextPhase: postGameState.phase,
      }));
    }
  }
}

// =============================================================================
// Query Handlers
// =============================================================================

async function handleGetStickerInventory(
  ws: ServerWebSocket<WSData>,
  payload: { campaignId: string }
): Promise<void> {
  const connEntry = connectionManager.getConnection(ws);
  if (!connEntry?.userId) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'UNAUTHORIZED',
      message: 'Must be authenticated',
    }));
    return;
  }
  
  const inventory = await getStickerInventorySummary(payload.campaignId);
  
  if (!inventory) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NOT_FOUND',
      message: 'Campaign not found',
    }));
    return;
  }
  
  connectionManager.send(ws, createLegacyMessage('STICKER_INVENTORY', {
    campaignId: payload.campaignId,
    inventory,
  }));
}

async function handleGetRewardOptions(
  ws: ServerWebSocket<WSData>,
  payload: { campaignId: string; isWinner: boolean }
): Promise<void> {
  const connEntry = connectionManager.getConnection(ws);
  if (!connEntry?.userId) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'UNAUTHORIZED',
      message: 'Must be authenticated',
    }));
    return;
  }
  
  const legacyState = await loadCampaignLegacyState(payload.campaignId);
  if (!legacyState) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NOT_FOUND',
      message: 'Campaign not found',
    }));
    return;
  }
  
  // Get unlocked packs from campaign
  const campaign = await prisma.campaign.findUnique({
    where: { id: payload.campaignId },
  });
  const unlockedPacks = (campaign?.unlockedPacks as string[]) || [];
  
  const options = payload.isWinner
    ? getWinnerRewardOptions(legacyState.stickerInventory, unlockedPacks)
    : getHeldOnRewardOptions(legacyState.stickerInventory);
  
  connectionManager.send(ws, createLegacyMessage('REWARD_OPTIONS', {
    campaignId: payload.campaignId,
    isWinner: payload.isWinner,
    options,
  }));
}

async function handleGetPostGameState(
  ws: ServerWebSocket<WSData>,
  payload: { gameId: string }
): Promise<void> {
  const connEntry = connectionManager.getConnection(ws);
  if (!connEntry?.userId) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'UNAUTHORIZED',
      message: 'Must be authenticated',
    }));
    return;
  }
  
  const postGameState = postGameStates.get(payload.gameId);
  
  if (!postGameState) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NOT_FOUND',
      message: 'No post-game state found',
    }));
    return;
  }
  
  // Convert Map to array for JSON serialization
  const pendingRewardsArray = Array.from(postGameState.pendingRewards.entries()).map(
    ([playerId, selection]) => ({ playerId, selection })
  );
  
  connectionManager.send(ws, createLegacyMessage('POST_GAME_STATE', {
    gameId: payload.gameId,
    campaignId: postGameState.campaignId,
    gameNumber: postGameState.gameNumber,
    phase: postGameState.phase,
    winnerId: postGameState.winnerId,
    heldOnPlayerIds: postGameState.heldOnPlayerIds,
    eliminatedPlayerIds: postGameState.eliminatedPlayerIds,
    pendingRewards: pendingRewardsArray,
    appliedRewards: postGameState.appliedRewards,
    packsToUnlock: postGameState.packsToUnlock,
    winnerRewardOptions: postGameState.winnerRewardOptions,
    heldOnRewardOptions: postGameState.heldOnRewardOptions,
  }));
}
