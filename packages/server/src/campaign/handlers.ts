/**
 * Campaign WebSocket Handlers
 * 
 * Registers message handlers for campaign-related WebSocket messages.
 */

import { createServerMessage } from '@risklegacy/shared';
import { createHandlerRegistry } from '../ws/message-router.js';
import { connectionManager } from '../ws/connection-manager.js';
import {
  createCampaign,
  getCampaignState,
  listCampaigns,
  getCampaignStats,
  getCampaignGameHistory,
} from './service.js';
import {
  getAllPackDefinitions,
  getUnlockedPackDefinitions,
  getLockedPacks,
} from './unlock-checker.js';

// =============================================================================
// Handler Registration
// =============================================================================

const campaignHandlers = createHandlerRegistry();

/**
 * LIST_CAMPAIGNS - Get list of all campaigns
 */
campaignHandlers.addAuthenticated('LIST_CAMPAIGNS', async (ws, _message, _entry) => {
  const campaigns = await listCampaigns();

  connectionManager.send(ws, createServerMessage('CAMPAIGN_LIST', {
    campaigns: campaigns.map(c => ({
      id: c.id,
      name: c.name,
      boardVersion: c.boardVersion,
      gamesPlayed: c.gamesPlayed,
      unlockedPacks: [], // We don't expose full pack list in summary
      createdAt: c.createdAt.toISOString(),
    })),
  }));
});

/**
 * Register all campaign handlers with the message router
 */
export function registerCampaignHandlers(): void {
  campaignHandlers.registerAll();
  console.log('Campaign handlers registered');
}

// =============================================================================
// Campaign API Functions (for use by other modules)
// =============================================================================

/**
 * Create a new campaign (called from lobby or directly)
 */
export async function handleCreateCampaign(
  name: string,
  boardVersion: 'original' | 'advanced'
) {
  return createCampaign({ name, boardVersion });
}

/**
 * Get campaign state with full details
 */
export async function handleGetCampaignState(campaignId: string) {
  return getCampaignState(campaignId);
}

/**
 * Get campaign statistics
 */
export async function handleGetCampaignStats(campaignId: string) {
  return getCampaignStats(campaignId);
}

/**
 * Get campaign game history
 */
export async function handleGetCampaignHistory(campaignId: string, limit?: number) {
  return getCampaignGameHistory(campaignId, limit);
}

/**
 * Get pack information for a campaign
 */
export async function handleGetPackInfo(campaignId: string) {
  const result = await getCampaignState(campaignId);
  if (!result.success) {
    return null;
  }

  const campaign = result.data;
  return {
    allPacks: getAllPackDefinitions().map(p => ({
      id: p.id,
      name: p.name,
      description: p.description,
    })),
    unlockedPacks: getUnlockedPackDefinitions(campaign.unlockedPacks).map(p => ({
      id: p.id,
      name: p.name,
      description: p.description,
    })),
    lockedPacks: getLockedPacks(campaign.unlockedPacks).map(p => ({
      id: p.id,
      name: p.name,
      description: p.description,
    })),
  };
}
