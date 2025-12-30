/**
 * Campaign Service
 * 
 * Handles campaign creation, state management, and board modifications.
 * Campaigns persist across multiple games, tracking legacy changes.
 */

import type {
  CampaignState,
  CampaignInfo,
  BoardModification,
  CampaignFactionState,
  CreateCampaignRequest,
} from '@risklegacy/shared';
import { prisma } from '../db/client.js';

// =============================================================================
// Types
// =============================================================================

export type CampaignResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; code: CampaignErrorCode };

export type CampaignErrorCode =
  | 'NOT_FOUND'
  | 'NAME_EXISTS'
  | 'INVALID_BOARD_VERSION'
  | 'MODIFICATION_FAILED'
  | 'INTERNAL_ERROR';

/**
 * Mutable version for internal state management
 */
interface MutableCampaignState {
  id: string;
  name: string;
  boardVersion: 'original' | 'advanced';
  createdAt: Date;
  updatedAt: Date;
  gamesPlayed: number;
  unlockedPacks: string[];
  modifications: BoardModification[];
  factions: CampaignFactionState[];
  boardSignatures: Array<{
    playerId: string;
    username: string;
    signCount: number;
  }>;
}

/**
 * Convert to readonly CampaignState
 */
function toReadonlyState(state: MutableCampaignState): CampaignState {
  return {
    ...state,
    unlockedPacks: [...state.unlockedPacks],
    modifications: [...state.modifications],
    factions: [...state.factions],
    boardSignatures: state.boardSignatures.map(s => ({ ...s })),
  } as CampaignState;
}

// =============================================================================
// Campaign CRUD
// =============================================================================

/**
 * Create a new campaign
 */
export async function createCampaign(
  request: CreateCampaignRequest
): Promise<CampaignResult<CampaignState>> {
  try {
    // Validate board version
    if (!['original', 'advanced'].includes(request.boardVersion)) {
      return {
        success: false,
        error: 'Invalid board version',
        code: 'INVALID_BOARD_VERSION',
      };
    }

    // Create campaign in database
    const dbCampaign = await prisma.campaign.create({
      data: {
        name: request.name,
        boardVersion: request.boardVersion,
        gamesPlayed: 0,
        unlockedPacks: ['base'], // Base pack is always unlocked
        modifications: [],
        factionStates: [],
      },
    });

    const state: MutableCampaignState = {
      id: dbCampaign.id,
      name: dbCampaign.name,
      boardVersion: dbCampaign.boardVersion as 'original' | 'advanced',
      createdAt: dbCampaign.createdAt,
      updatedAt: dbCampaign.updatedAt,
      gamesPlayed: 0,
      unlockedPacks: ['base'],
      modifications: [],
      factions: [],
      boardSignatures: [],
    };

    return { success: true, data: toReadonlyState(state) };
  } catch (error) {
    console.error('Error creating campaign:', error);
    return {
      success: false,
      error: 'Failed to create campaign',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * Get campaign state by ID
 */
export async function getCampaignState(
  campaignId: string
): Promise<CampaignResult<CampaignState>> {
  try {
    const dbCampaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: {
        boardSignatures: {
          include: {
            user: { select: { id: true, username: true } },
          },
        },
      },
    });

    if (!dbCampaign) {
      return {
        success: false,
        error: 'Campaign not found',
        code: 'NOT_FOUND',
      };
    }

    const state: MutableCampaignState = {
      id: dbCampaign.id,
      name: dbCampaign.name,
      boardVersion: dbCampaign.boardVersion as 'original' | 'advanced',
      createdAt: dbCampaign.createdAt,
      updatedAt: dbCampaign.updatedAt,
      gamesPlayed: dbCampaign.gamesPlayed,
      unlockedPacks: dbCampaign.unlockedPacks,
      modifications: dbCampaign.modifications as unknown as BoardModification[],
      factions: dbCampaign.factionStates as unknown as CampaignFactionState[],
      boardSignatures: dbCampaign.boardSignatures.map(sig => ({
        playerId: sig.userId,
        username: sig.user.username,
        signCount: sig.signCount,
      })),
    };

    return { success: true, data: toReadonlyState(state) };
  } catch (error) {
    console.error('Error getting campaign state:', error);
    return {
      success: false,
      error: 'Failed to get campaign',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * List all campaigns
 */
export async function listCampaigns(): Promise<CampaignInfo[]> {
  const campaigns = await prisma.campaign.findMany({
    orderBy: { updatedAt: 'desc' },
    include: {
      games: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { createdAt: true },
      },
    },
  });

  return campaigns.map(c => ({
    id: c.id,
    name: c.name,
    boardVersion: c.boardVersion as 'original' | 'advanced',
    gamesPlayed: c.gamesPlayed,
    unlockedPackCount: c.unlockedPacks.length,
    lastPlayedAt: c.games[0]?.createdAt || c.createdAt,
    createdAt: c.createdAt,
  }));
}

/**
 * Delete a campaign
 */
export async function deleteCampaign(
  campaignId: string
): Promise<CampaignResult<void>> {
  try {
    // Check if campaign exists
    const existing = await prisma.campaign.findUnique({
      where: { id: campaignId },
    });

    if (!existing) {
      return {
        success: false,
        error: 'Campaign not found',
        code: 'NOT_FOUND',
      };
    }

    // Delete cascade will handle related records
    await prisma.campaign.delete({
      where: { id: campaignId },
    });

    return { success: true, data: undefined };
  } catch (error) {
    console.error('Error deleting campaign:', error);
    return {
      success: false,
      error: 'Failed to delete campaign',
      code: 'INTERNAL_ERROR',
    };
  }
}

// =============================================================================
// Board Modifications
// =============================================================================

/**
 * Apply a board modification to a campaign
 */
export async function applyBoardModification(
  campaignId: string,
  modification: BoardModification
): Promise<CampaignResult<CampaignState>> {
  try {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
    });

    if (!campaign) {
      return {
        success: false,
        error: 'Campaign not found',
        code: 'NOT_FOUND',
      };
    }

    const currentMods = campaign.modifications as unknown as BoardModification[];
    const newMods = [...currentMods, modification];

    await prisma.campaign.update({
      where: { id: campaignId },
      data: {
        modifications: newMods as any,
      },
    });

    return getCampaignState(campaignId);
  } catch (error) {
    console.error('Error applying modification:', error);
    return {
      success: false,
      error: 'Failed to apply modification',
      code: 'MODIFICATION_FAILED',
    };
  }
}

/**
 * Apply multiple board modifications at once
 */
export async function applyBoardModifications(
  campaignId: string,
  modifications: BoardModification[]
): Promise<CampaignResult<CampaignState>> {
  try {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
    });

    if (!campaign) {
      return {
        success: false,
        error: 'Campaign not found',
        code: 'NOT_FOUND',
      };
    }

    const currentMods = campaign.modifications as unknown as BoardModification[];
    const newMods = [...currentMods, ...modifications];

    await prisma.campaign.update({
      where: { id: campaignId },
      data: {
        modifications: newMods as any,
      },
    });

    return getCampaignState(campaignId);
  } catch (error) {
    console.error('Error applying modifications:', error);
    return {
      success: false,
      error: 'Failed to apply modifications',
      code: 'MODIFICATION_FAILED',
    };
  }
}

/**
 * Get all modifications of a specific type
 */
export function getModificationsByType<T extends BoardModification['type']>(
  modifications: readonly BoardModification[],
  type: T
): Extract<BoardModification, { type: T }>[] {
  return modifications.filter(m => m.type === type) as Extract<BoardModification, { type: T }>[];
}

/**
 * Get all cities placed in a campaign
 */
export function getCities(modifications: readonly BoardModification[]) {
  return getModificationsByType(modifications, 'city');
}

/**
 * Get all scars placed in a campaign
 */
export function getScars(modifications: readonly BoardModification[]) {
  return getModificationsByType(modifications, 'scar');
}

/**
 * Get continent name modifications
 */
export function getContinentNames(modifications: readonly BoardModification[]) {
  return getModificationsByType(modifications, 'continent_name');
}

/**
 * Check if a territory has a city
 */
export function territoryHasCity(
  modifications: readonly BoardModification[],
  territoryId: string
): boolean {
  return getCities(modifications).some(c => c.territoryId === territoryId);
}

/**
 * Check if a territory has a scar
 */
export function territoryHasScar(
  modifications: readonly BoardModification[],
  territoryId: string
): boolean {
  return getScars(modifications).some(s => s.territoryId === territoryId);
}

// =============================================================================
// Faction Management
// =============================================================================

/**
 * Update faction state in a campaign
 */
export async function updateFactionState(
  campaignId: string,
  factionState: CampaignFactionState
): Promise<CampaignResult<CampaignState>> {
  try {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
    });

    if (!campaign) {
      return {
        success: false,
        error: 'Campaign not found',
        code: 'NOT_FOUND',
      };
    }

    const currentFactions = campaign.factionStates as unknown as CampaignFactionState[];
    const existingIndex = currentFactions.findIndex(f => f.factionId === factionState.factionId);

    let newFactions: CampaignFactionState[];
    if (existingIndex >= 0) {
      newFactions = [...currentFactions];
      newFactions[existingIndex] = factionState;
    } else {
      newFactions = [...currentFactions, factionState];
    }

    await prisma.campaign.update({
      where: { id: campaignId },
      data: {
        factionStates: newFactions as any,
      },
    });

    return getCampaignState(campaignId);
  } catch (error) {
    console.error('Error updating faction state:', error);
    return {
      success: false,
      error: 'Failed to update faction state',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * Add earned power to a faction
 */
export async function addFactionPower(
  campaignId: string,
  factionId: string,
  powerId: string
): Promise<CampaignResult<CampaignState>> {
  try {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
    });

    if (!campaign) {
      return {
        success: false,
        error: 'Campaign not found',
        code: 'NOT_FOUND',
      };
    }

    const currentFactions = campaign.factionStates as unknown as CampaignFactionState[];
    const factionIndex = currentFactions.findIndex(f => f.factionId === factionId);

    if (factionIndex < 0) {
      return {
        success: false,
        error: 'Faction not found in campaign',
        code: 'NOT_FOUND',
      };
    }

    const faction = currentFactions[factionIndex]!;
    const newFaction: CampaignFactionState = {
      ...faction,
      earnedPowers: [...faction.earnedPowers, powerId],
    };

    const newFactions = [...currentFactions];
    newFactions[factionIndex] = newFaction;

    await prisma.campaign.update({
      where: { id: campaignId },
      data: {
        factionStates: newFactions as any,
      },
    });

    return getCampaignState(campaignId);
  } catch (error) {
    console.error('Error adding faction power:', error);
    return {
      success: false,
      error: 'Failed to add faction power',
      code: 'INTERNAL_ERROR',
    };
  }
}

// =============================================================================
// Board Signatures (Winners)
// =============================================================================

/**
 * Add or update a board signature (winner signing the board)
 */
export async function addBoardSignature(
  campaignId: string,
  userId: string
): Promise<CampaignResult<CampaignState>> {
  try {
    // Check if signature already exists
    const existing = await prisma.boardSignature.findUnique({
      where: {
        campaignId_userId: {
          campaignId,
          userId,
        },
      },
    });

    if (existing) {
      // Increment sign count
      await prisma.boardSignature.update({
        where: { id: existing.id },
        data: { signCount: { increment: 1 } },
      });
    } else {
      // Create new signature
      await prisma.boardSignature.create({
        data: {
          campaignId,
          userId,
          signCount: 1,
        },
      });
    }

    return getCampaignState(campaignId);
  } catch (error) {
    console.error('Error adding board signature:', error);
    return {
      success: false,
      error: 'Failed to add board signature',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * Get number of times a player has won in a campaign
 */
export async function getPlayerWinCount(
  campaignId: string,
  userId: string
): Promise<number> {
  const signature = await prisma.boardSignature.findUnique({
    where: {
      campaignId_userId: {
        campaignId,
        userId,
      },
    },
  });

  return signature?.signCount || 0;
}

// =============================================================================
// Game Count Management
// =============================================================================

/**
 * Increment games played count
 */
export async function incrementGamesPlayed(
  campaignId: string
): Promise<CampaignResult<number>> {
  try {
    const updated = await prisma.campaign.update({
      where: { id: campaignId },
      data: {
        gamesPlayed: { increment: 1 },
      },
    });

    return { success: true, data: updated.gamesPlayed };
  } catch (error) {
    console.error('Error incrementing games played:', error);
    return {
      success: false,
      error: 'Failed to update games played',
      code: 'INTERNAL_ERROR',
    };
  }
}

// =============================================================================
// Campaign History
// =============================================================================

/**
 * Get game history for a campaign
 */
export async function getCampaignGameHistory(
  campaignId: string,
  limit: number = 20
) {
  return prisma.game.findMany({
    where: { campaignId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      players: {
        include: {
          user: { select: { id: true, username: true } },
        },
      },
    },
  });
}

/**
 * Get campaign statistics
 */
export async function getCampaignStats(campaignId: string) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: {
      games: {
        select: {
          id: true,
          winnerId: true,
          status: true,
        },
      },
      boardSignatures: {
        include: {
          user: { select: { username: true } },
        },
        orderBy: { signCount: 'desc' },
      },
    },
  });

  if (!campaign) {
    return null;
  }

  const modifications = campaign.modifications as unknown as BoardModification[];
  
  return {
    gamesPlayed: campaign.gamesPlayed,
    gamesCompleted: campaign.games.filter(g => g.status === 'COMPLETED').length,
    unlockedPacks: campaign.unlockedPacks.length,
    totalCities: getCities(modifications).length,
    totalScars: getScars(modifications).length,
    continentsNamed: getContinentNames(modifications).length,
    topWinners: campaign.boardSignatures.slice(0, 5).map(s => ({
      username: s.user.username,
      wins: s.signCount,
    })),
  };
}
