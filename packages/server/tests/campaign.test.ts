/**
 * Campaign Module Tests
 * 
 * Tests for campaign creation, state management, and unlock checking.
 */

import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import { prisma } from '../src/db/client.js';
import {
  createCampaign,
  getCampaignState,
  listCampaigns,
  deleteCampaign,
  applyBoardModification,
  applyBoardModifications,
  getCities,
  getScars,
  territoryHasCity,
  updateFactionState,
  addBoardSignature,
  getPlayerWinCount,
  incrementGamesPlayed,
  getCampaignStats,
} from '../src/campaign/service.js';
import {
  checkAllUnlocks,
  checkPackUnlock,
  getNewlyUnlockedPacks,
  getAllPackDefinitions,
  getLockedPacks,
  getUnlockedPackDefinitions,
  type UnlockContext,
} from '../src/campaign/unlock-checker.js';
import type { BoardModification, CampaignFactionState, CityModification, ScarModification } from '@risklegacy/shared';

// =============================================================================
// Test Setup
// =============================================================================

let testUser: { id: string; username: string };

beforeAll(async () => {
  // Create test user
  testUser = await prisma.user.create({
    data: {
      email: 'campaigntest@test.com',
      username: 'CampaignTestUser',
      passwordHash: 'test-hash',
    },
  });
});

afterAll(async () => {
  // Clean up test campaigns (cascade will handle related records)
  await prisma.campaign.deleteMany({
    where: {
      name: { startsWith: 'Test Campaign' },
    },
  });

  // Delete test user
  await prisma.user.delete({
    where: { id: testUser.id },
  });
});

// =============================================================================
// Campaign CRUD Tests
// =============================================================================

describe('Campaign CRUD', () => {
  test('creates campaign with default settings', async () => {
    const result = await createCampaign({
      name: 'Test Campaign CRUD 1',
      boardVersion: 'original',
    });

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.name).toBe('Test Campaign CRUD 1');
    expect(result.data.boardVersion).toBe('original');
    expect(result.data.gamesPlayed).toBe(0);
    expect(result.data.unlockedPacks).toContain('base');
    expect(result.data.modifications).toHaveLength(0);
    expect(result.data.factions).toHaveLength(0);

    // Cleanup
    await deleteCampaign(result.data.id);
  });

  test('creates campaign with advanced board', async () => {
    const result = await createCampaign({
      name: 'Test Campaign CRUD 2',
      boardVersion: 'advanced',
    });

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.boardVersion).toBe('advanced');

    await deleteCampaign(result.data.id);
  });

  test('gets campaign state', async () => {
    const createResult = await createCampaign({
      name: 'Test Campaign CRUD 3',
      boardVersion: 'original',
    });
    expect(createResult.success).toBe(true);
    if (!createResult.success) return;

    const getResult = await getCampaignState(createResult.data.id);
    expect(getResult.success).toBe(true);
    if (!getResult.success) return;

    expect(getResult.data.id).toBe(createResult.data.id);
    expect(getResult.data.name).toBe('Test Campaign CRUD 3');

    await deleteCampaign(createResult.data.id);
  });

  test('lists campaigns', async () => {
    const createResult = await createCampaign({
      name: 'Test Campaign CRUD List',
      boardVersion: 'original',
    });
    expect(createResult.success).toBe(true);
    if (!createResult.success) return;

    const campaigns = await listCampaigns();
    expect(campaigns.length).toBeGreaterThanOrEqual(1);

    const ourCampaign = campaigns.find(c => c.id === createResult.data.id);
    expect(ourCampaign).toBeDefined();
    expect(ourCampaign?.name).toBe('Test Campaign CRUD List');

    await deleteCampaign(createResult.data.id);
  });

  test('deletes campaign', async () => {
    const createResult = await createCampaign({
      name: 'Test Campaign Delete',
      boardVersion: 'original',
    });
    expect(createResult.success).toBe(true);
    if (!createResult.success) return;

    const deleteResult = await deleteCampaign(createResult.data.id);
    expect(deleteResult.success).toBe(true);

    const getResult = await getCampaignState(createResult.data.id);
    expect(getResult.success).toBe(false);
  });

  test('returns error for non-existent campaign', async () => {
    const result = await getCampaignState('non-existent-id');
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.code).toBe('NOT_FOUND');
  });
});

// =============================================================================
// Board Modification Tests
// =============================================================================

describe('Board Modifications', () => {
  let campaignId: string;

  beforeAll(async () => {
    const result = await createCampaign({
      name: 'Test Campaign Modifications',
      boardVersion: 'original',
    });
    if (result.success) {
      campaignId = result.data.id;
    }
  });

  afterAll(async () => {
    if (campaignId) {
      await deleteCampaign(campaignId);
    }
  });

  test('applies city modification', async () => {
    const cityMod: CityModification = {
      type: 'city',
      territoryId: 'north-america-eastern-us',
      city: {
        type: 'minor',
        name: 'Test City',
        population: 1,
      },
      gameNumber: 1,
    };

    const result = await applyBoardModification(campaignId, cityMod);
    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.modifications).toHaveLength(1);
    expect(result.data.modifications[0].type).toBe('city');

    const cities = getCities(result.data.modifications);
    expect(cities).toHaveLength(1);
    expect(cities[0].city.name).toBe('Test City');
  });

  test('applies scar modification', async () => {
    const scarMod: ScarModification = {
      type: 'scar',
      territoryId: 'europe-northern-europe',
      scar: {
        id: 'bunker',
        name: 'Bunker',
        description: '+1 to defense',
        effect: { type: 'bunker' },
      },
      gameNumber: 1,
    };

    const result = await applyBoardModification(campaignId, scarMod);
    expect(result.success).toBe(true);
    if (!result.success) return;

    const scars = getScars(result.data.modifications);
    expect(scars.length).toBeGreaterThanOrEqual(1);
    expect(scars.some(s => s.scar.name === 'Bunker')).toBe(true);
  });

  test('applies multiple modifications', async () => {
    const mods: BoardModification[] = [
      {
        type: 'continent_name',
        continentId: 'asia',
        name: 'The Eastern Realm',
        namedBy: testUser.id,
        gameNumber: 2,
      },
      {
        type: 'continent_bonus',
        continentId: 'asia',
        bonusDelta: 1,
        gameNumber: 2,
      },
    ];

    const result = await applyBoardModifications(campaignId, mods);
    expect(result.success).toBe(true);
    if (!result.success) return;

    // Should have previous mods + 2 new ones
    expect(result.data.modifications.length).toBeGreaterThanOrEqual(4);
  });

  test('checks if territory has city', async () => {
    const result = await getCampaignState(campaignId);
    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(territoryHasCity(result.data.modifications, 'north-america-eastern-us')).toBe(true);
    expect(territoryHasCity(result.data.modifications, 'south-america-brazil')).toBe(false);
  });
});

// =============================================================================
// Faction State Tests
// =============================================================================

describe('Faction State', () => {
  let campaignId: string;

  beforeAll(async () => {
    const result = await createCampaign({
      name: 'Test Campaign Factions',
      boardVersion: 'original',
    });
    if (result.success) {
      campaignId = result.data.id;
    }
  });

  afterAll(async () => {
    if (campaignId) {
      await deleteCampaign(campaignId);
    }
  });

  test('updates faction state', async () => {
    const factionState: CampaignFactionState = {
      factionId: 'khan',
      chosenPower: 'khan-power-1',
      earnedPowers: [],
    };

    const result = await updateFactionState(campaignId, factionState);
    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.factions).toHaveLength(1);
    expect(result.data.factions[0].factionId).toBe('khan');
    expect(result.data.factions[0].chosenPower).toBe('khan-power-1');
  });

  test('updates existing faction', async () => {
    const factionState: CampaignFactionState = {
      factionId: 'khan',
      chosenPower: 'khan-power-1',
      earnedPowers: ['khan-earned-1'],
    };

    const result = await updateFactionState(campaignId, factionState);
    expect(result.success).toBe(true);
    if (!result.success) return;

    // Should still only have 1 faction
    expect(result.data.factions).toHaveLength(1);
    expect(result.data.factions[0].earnedPowers).toContain('khan-earned-1');
  });

  test('adds multiple factions', async () => {
    const factionState: CampaignFactionState = {
      factionId: 'enclave',
      chosenPower: 'enclave-power-2',
      earnedPowers: [],
    };

    const result = await updateFactionState(campaignId, factionState);
    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.factions).toHaveLength(2);
  });
});

// =============================================================================
// Board Signature Tests
// =============================================================================

describe('Board Signatures', () => {
  let campaignId: string;

  beforeAll(async () => {
    const result = await createCampaign({
      name: 'Test Campaign Signatures',
      boardVersion: 'original',
    });
    if (result.success) {
      campaignId = result.data.id;
    }
  });

  afterAll(async () => {
    if (campaignId) {
      await deleteCampaign(campaignId);
    }
  });

  test('adds board signature', async () => {
    const result = await addBoardSignature(campaignId, testUser.id);
    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.boardSignatures).toHaveLength(1);
    expect(result.data.boardSignatures[0].playerId).toBe(testUser.id);
    expect(result.data.boardSignatures[0].signCount).toBe(1);
  });

  test('increments signature count on second win', async () => {
    const result = await addBoardSignature(campaignId, testUser.id);
    expect(result.success).toBe(true);
    if (!result.success) return;

    const signature = result.data.boardSignatures.find(s => s.playerId === testUser.id);
    expect(signature?.signCount).toBe(2);
  });

  test('gets player win count', async () => {
    const count = await getPlayerWinCount(campaignId, testUser.id);
    expect(count).toBe(2);
  });
});

// =============================================================================
// Games Played Tests
// =============================================================================

describe('Games Played', () => {
  let campaignId: string;

  beforeAll(async () => {
    const result = await createCampaign({
      name: 'Test Campaign Games',
      boardVersion: 'original',
    });
    if (result.success) {
      campaignId = result.data.id;
    }
  });

  afterAll(async () => {
    if (campaignId) {
      await deleteCampaign(campaignId);
    }
  });

  test('increments games played', async () => {
    const result1 = await incrementGamesPlayed(campaignId);
    expect(result1.success).toBe(true);
    if (!result1.success) return;
    expect(result1.data).toBe(1);

    const result2 = await incrementGamesPlayed(campaignId);
    expect(result2.success).toBe(true);
    if (!result2.success) return;
    expect(result2.data).toBe(2);

    const state = await getCampaignState(campaignId);
    expect(state.success).toBe(true);
    if (!state.success) return;
    expect(state.data.gamesPlayed).toBe(2);
  });
});

// =============================================================================
// Unlock Checker Tests
// =============================================================================

describe('Unlock Checker', () => {
  test('gets all pack definitions', () => {
    const packs = getAllPackDefinitions();
    expect(packs.length).toBeGreaterThanOrEqual(7);
    expect(packs.some(p => p.id === 'base')).toBe(true);
    expect(packs.some(p => p.id === 'minorcities')).toBe(true);
  });

  test('gets locked packs', () => {
    const unlockedPacks = ['base'];
    const locked = getLockedPacks(unlockedPacks);
    
    expect(locked.length).toBeGreaterThanOrEqual(6);
    expect(locked.some(p => p.id === 'base')).toBe(false);
    expect(locked.some(p => p.id === 'minorcities')).toBe(true);
  });

  test('gets unlocked pack definitions', () => {
    const unlockedPacks = ['base', 'eliminated'];
    const unlocked = getUnlockedPackDefinitions(unlockedPacks);
    
    expect(unlocked).toHaveLength(2);
    expect(unlocked.some(p => p.id === 'base')).toBe(true);
    expect(unlocked.some(p => p.id === 'eliminated')).toBe(true);
  });

  test('checks minor cities unlock condition', async () => {
    // Create campaign with 9 minor cities
    const result = await createCampaign({
      name: 'Test Campaign Unlock Cities',
      boardVersion: 'original',
    });
    expect(result.success).toBe(true);
    if (!result.success) return;

    // Add 9 minor cities
    const cityMods: BoardModification[] = [];
    for (let i = 0; i < 9; i++) {
      cityMods.push({
        type: 'city',
        territoryId: `territory-${i}`,
        city: {
          type: 'minor',
          name: `City ${i}`,
          population: 1,
        },
        gameNumber: 1,
      });
    }

    await applyBoardModifications(result.data.id, cityMods);

    // Get updated state
    const stateResult = await getCampaignState(result.data.id);
    expect(stateResult.success).toBe(true);
    if (!stateResult.success) return;

    // Check unlock
    const context: UnlockContext = {
      campaignId: result.data.id,
      campaignState: stateResult.data,
      currentGameNumber: 1,
    };

    const minorCitiesCheck = checkPackUnlock('minorcities', context);
    expect(minorCitiesCheck?.unlocked).toBe(true);

    await deleteCampaign(result.data.id);
  });

  test('checks three missiles unlock condition', async () => {
    const result = await createCampaign({
      name: 'Test Campaign Unlock Missiles',
      boardVersion: 'original',
    });
    expect(result.success).toBe(true);
    if (!result.success) return;

    const context: UnlockContext = {
      campaignId: result.data.id,
      campaignState: result.data,
      currentGameNumber: 1,
      eventData: {
        missilesUsed: 3,
      },
    };

    const missileCheck = checkPackUnlock('threemissiles', context);
    expect(missileCheck?.unlocked).toBe(true);

    await deleteCampaign(result.data.id);
  });

  test('checks thirty troops unlock condition', async () => {
    const result = await createCampaign({
      name: 'Test Campaign Unlock Troops',
      boardVersion: 'original',
    });
    expect(result.success).toBe(true);
    if (!result.success) return;

    // Without missile - should not unlock
    const context1: UnlockContext = {
      campaignId: result.data.id,
      campaignState: result.data,
      currentGameNumber: 1,
      eventData: {
        troopsToPlace: 35,
        hasMissile: false,
      },
    };

    const check1 = checkPackUnlock('thirtytroops', context1);
    expect(check1?.unlocked).toBe(false);

    // With missile - should unlock
    const context2: UnlockContext = {
      campaignId: result.data.id,
      campaignState: result.data,
      currentGameNumber: 1,
      eventData: {
        troopsToPlace: 35,
        hasMissile: true,
      },
    };

    const check2 = checkPackUnlock('thirtytroops', context2);
    expect(check2?.unlocked).toBe(true);

    await deleteCampaign(result.data.id);
  });

  test('gets newly unlocked packs', async () => {
    const result = await createCampaign({
      name: 'Test Campaign New Unlocks',
      boardVersion: 'original',
    });
    expect(result.success).toBe(true);
    if (!result.success) return;

    // Set up context with missiles used
    const context: UnlockContext = {
      campaignId: result.data.id,
      campaignState: result.data,
      currentGameNumber: 1,
      eventData: {
        missilesUsed: 3,
      },
    };

    const newUnlocks = getNewlyUnlockedPacks(context);
    expect(newUnlocks.some(u => u.packId === 'threemissiles')).toBe(true);

    await deleteCampaign(result.data.id);
  });
});

// =============================================================================
// Campaign Stats Tests
// =============================================================================

describe('Campaign Stats', () => {
  test('gets campaign statistics', async () => {
    const result = await createCampaign({
      name: 'Test Campaign Stats',
      boardVersion: 'original',
    });
    expect(result.success).toBe(true);
    if (!result.success) return;

    // Add some modifications
    await applyBoardModification(result.data.id, {
      type: 'city',
      territoryId: 'test-territory',
      city: { type: 'minor', name: 'Test City', population: 1 },
      gameNumber: 1,
    });

    await incrementGamesPlayed(result.data.id);

    const stats = await getCampaignStats(result.data.id);
    expect(stats).not.toBeNull();
    expect(stats?.gamesPlayed).toBe(1);
    expect(stats?.totalCities).toBe(1);
    expect(stats?.unlockedPacks).toBe(1); // Just base

    await deleteCampaign(result.data.id);
  });
});
