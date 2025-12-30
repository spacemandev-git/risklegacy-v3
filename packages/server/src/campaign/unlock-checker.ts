/**
 * Pack Unlock Checker
 * 
 * Checks conditions for unlocking sealed packs during gameplay.
 * Based on the unlock conditions defined in assets/unlocks/unlocks.yaml
 */

import type { CampaignState } from '@risklegacy/shared';
import { prisma } from '../db/client.js';
import { getCities } from './service.js';

// =============================================================================
// Types
// =============================================================================

/**
 * Pack definitions with unlock conditions
 */
export interface PackDefinition {
  id: string;
  name: string;
  description: string;
  checkCondition: (context: UnlockContext) => boolean;
}

/**
 * Context provided to unlock condition checkers
 */
export interface UnlockContext {
  campaignId: string;
  campaignState: CampaignState;
  currentGameNumber: number;
  /** Event-specific data for certain triggers */
  eventData?: {
    /** Player who triggered the event */
    playerId?: string;
    /** Number of missiles used in combat */
    missilesUsed?: number;
    /** Troops being placed */
    troopsToPlace?: number;
    /** Whether player has a missile */
    hasMissile?: boolean;
    /** Player eliminated this action */
    eliminatedPlayerId?: string;
    /** Faction eliminated this action */
    eliminatedFactionId?: string;
  };
}

/**
 * Result of checking unlock conditions
 */
export interface UnlockCheckResult {
  packId: string;
  packName: string;
  unlocked: boolean;
  condition: string;
}

// =============================================================================
// Pack Definitions
// =============================================================================

/**
 * All pack definitions with their unlock conditions
 */
export const PACK_DEFINITIONS: PackDefinition[] = [
  {
    id: 'base',
    name: 'Base Pack',
    description: 'Open this pack before the first game.',
    checkCondition: () => true, // Always unlocked
  },
  {
    id: 'minorcities',
    name: 'Minor Cities Pack',
    description: 'Open when all 9 minor cities have been founded.',
    checkCondition: (ctx) => {
      const cities = getCities(ctx.campaignState.modifications);
      const minorCities = cities.filter(c => c.city.type === 'minor');
      return minorCities.length >= 9;
    },
  },
  {
    id: 'eliminated',
    name: 'Eliminated Faction Pack',
    description: 'Open when a faction is eliminated from the game.',
    checkCondition: (ctx) => {
      // This is triggered by an event, not a state check
      return ctx.eventData?.eliminatedFactionId !== undefined;
    },
  },
  {
    id: 'secondwin',
    name: 'Second Win Pack',
    description: 'Open when one person gets to sign the board for a second time.',
    checkCondition: (ctx) => {
      // Check if any player has signed the board twice
      return ctx.campaignState.boardSignatures.some(sig => sig.signCount >= 2);
    },
  },
  {
    id: 'worldcapital',
    name: 'World Capital Pack',
    description: 'Open when the World Capital Mark is about to go on the board.',
    checkCondition: (ctx) => {
      // This is triggered when world capital is being placed
      // Check if there are 3 major cities (which triggers world capital)
      const cities = getCities(ctx.campaignState.modifications);
      const majorCities = cities.filter(c => c.city.type === 'major');
      return majorCities.length >= 3;
    },
  },
  {
    id: 'threemissiles',
    name: 'Three Missiles Pack',
    description: 'Open when three missiles are used on the same combat roll.',
    checkCondition: (ctx) => {
      // This is an event-triggered unlock
      return (ctx.eventData?.missilesUsed || 0) >= 3;
    },
  },
  {
    id: 'thirtytroops',
    name: 'Thirty Troops Pack',
    description: 'Open when someone is about to place 30+ troops on the board and has a missile.',
    checkCondition: (ctx) => {
      // This is an event-triggered unlock
      const { troopsToPlace, hasMissile } = ctx.eventData || {};
      return (troopsToPlace || 0) >= 30 && hasMissile === true;
    },
  },
];

// =============================================================================
// Unlock Checking Functions
// =============================================================================

/**
 * Check all unlock conditions for a campaign
 * Returns packs that should be unlocked but aren't yet
 */
export function checkAllUnlocks(context: UnlockContext): UnlockCheckResult[] {
  const results: UnlockCheckResult[] = [];
  const alreadyUnlocked = new Set(context.campaignState.unlockedPacks);

  for (const pack of PACK_DEFINITIONS) {
    // Skip already unlocked packs
    if (alreadyUnlocked.has(pack.id)) {
      continue;
    }

    const unlocked = pack.checkCondition(context);
    results.push({
      packId: pack.id,
      packName: pack.name,
      unlocked,
      condition: pack.description,
    });
  }

  return results;
}

/**
 * Check a specific pack's unlock condition
 */
export function checkPackUnlock(
  packId: string,
  context: UnlockContext
): UnlockCheckResult | null {
  const pack = PACK_DEFINITIONS.find(p => p.id === packId);
  if (!pack) return null;

  const alreadyUnlocked = context.campaignState.unlockedPacks.includes(packId);
  if (alreadyUnlocked) {
    return {
      packId: pack.id,
      packName: pack.name,
      unlocked: true,
      condition: pack.description,
    };
  }

  return {
    packId: pack.id,
    packName: pack.name,
    unlocked: pack.checkCondition(context),
    condition: pack.description,
  };
}

/**
 * Get newly unlocked packs (ones that should unlock based on current state)
 */
export function getNewlyUnlockedPacks(context: UnlockContext): UnlockCheckResult[] {
  return checkAllUnlocks(context).filter(r => r.unlocked);
}

/**
 * Unlock a pack in the database
 */
export async function unlockPack(
  campaignId: string,
  packId: string
): Promise<boolean> {
  try {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
    });

    if (!campaign) return false;

    // Check if already unlocked
    if (campaign.unlockedPacks.includes(packId)) {
      return true; // Already unlocked
    }

    // Add to unlocked packs
    await prisma.campaign.update({
      where: { id: campaignId },
      data: {
        unlockedPacks: {
          push: packId,
        },
      },
    });

    return true;
  } catch (error) {
    console.error('Error unlocking pack:', error);
    return false;
  }
}

/**
 * Unlock multiple packs at once
 */
export async function unlockPacks(
  campaignId: string,
  packIds: string[]
): Promise<string[]> {
  const unlocked: string[] = [];

  for (const packId of packIds) {
    if (await unlockPack(campaignId, packId)) {
      unlocked.push(packId);
    }
  }

  return unlocked;
}

/**
 * Check and unlock any newly eligible packs
 * Returns list of packs that were unlocked
 */
export async function checkAndUnlockPacks(
  context: UnlockContext
): Promise<UnlockCheckResult[]> {
  const newlyUnlocked = getNewlyUnlockedPacks(context);

  const results: UnlockCheckResult[] = [];
  for (const pack of newlyUnlocked) {
    const success = await unlockPack(context.campaignId, pack.packId);
    if (success) {
      results.push(pack);
    }
  }

  return results;
}

// =============================================================================
// Event-Triggered Unlock Helpers
// =============================================================================

/**
 * Check for unlocks after a player is eliminated
 */
export async function checkEliminationUnlock(
  campaignId: string,
  campaignState: CampaignState,
  gameNumber: number,
  eliminatedFactionId: string
): Promise<UnlockCheckResult[]> {
  const context: UnlockContext = {
    campaignId,
    campaignState,
    currentGameNumber: gameNumber,
    eventData: {
      eliminatedFactionId,
    },
  };

  return checkAndUnlockPacks(context);
}

/**
 * Check for unlocks after missiles used in combat
 */
export async function checkMissileUnlock(
  campaignId: string,
  campaignState: CampaignState,
  gameNumber: number,
  missilesUsed: number
): Promise<UnlockCheckResult[]> {
  const context: UnlockContext = {
    campaignId,
    campaignState,
    currentGameNumber: gameNumber,
    eventData: {
      missilesUsed,
    },
  };

  return checkAndUnlockPacks(context);
}

/**
 * Check for unlocks before troop placement
 */
export async function checkTroopPlacementUnlock(
  campaignId: string,
  campaignState: CampaignState,
  gameNumber: number,
  troopsToPlace: number,
  hasMissile: boolean
): Promise<UnlockCheckResult[]> {
  const context: UnlockContext = {
    campaignId,
    campaignState,
    currentGameNumber: gameNumber,
    eventData: {
      troopsToPlace,
      hasMissile,
    },
  };

  return checkAndUnlockPacks(context);
}

/**
 * Check for unlocks after a player wins (for second win pack)
 */
export async function checkWinUnlock(
  campaignId: string,
  campaignState: CampaignState,
  gameNumber: number,
  winnerId: string
): Promise<UnlockCheckResult[]> {
  // First, we need to check with updated board signatures
  // This should be called AFTER the signature is added
  const context: UnlockContext = {
    campaignId,
    campaignState,
    currentGameNumber: gameNumber,
    eventData: {
      playerId: winnerId,
    },
  };

  return checkAndUnlockPacks(context);
}

/**
 * Check for unlocks after a city is founded
 */
export async function checkCityUnlock(
  campaignId: string,
  campaignState: CampaignState,
  gameNumber: number
): Promise<UnlockCheckResult[]> {
  const context: UnlockContext = {
    campaignId,
    campaignState,
    currentGameNumber: gameNumber,
  };

  return checkAndUnlockPacks(context);
}

// =============================================================================
// Pack Info
// =============================================================================

/**
 * Get pack definition by ID
 */
export function getPackDefinition(packId: string): PackDefinition | undefined {
  return PACK_DEFINITIONS.find(p => p.id === packId);
}

/**
 * Get all pack definitions
 */
export function getAllPackDefinitions(): PackDefinition[] {
  return [...PACK_DEFINITIONS];
}

/**
 * Get list of locked packs for a campaign
 */
export function getLockedPacks(unlockedPacks: readonly string[]): PackDefinition[] {
  const unlockedSet = new Set(unlockedPacks);
  return PACK_DEFINITIONS.filter(p => !unlockedSet.has(p.id));
}

/**
 * Get list of unlocked packs for a campaign
 */
export function getUnlockedPackDefinitions(unlockedPacks: readonly string[]): PackDefinition[] {
  const unlockedSet = new Set(unlockedPacks);
  return PACK_DEFINITIONS.filter(p => unlockedSet.has(p.id));
}
