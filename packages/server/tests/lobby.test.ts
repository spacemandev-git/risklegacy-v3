/**
 * Lobby Module Tests
 * 
 * Tests for lobby creation, management, and game start.
 */

import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import { prisma } from '../src/db/client.js';
import {
  createLobby,
  joinLobby,
  leaveLobby,
  setReady,
  sendChatMessage,
  updateSettings,
  startGame,
  getLobbyState,
  listLobbies,
  closeLobby,
} from '../src/lobby/service.js';
import { connectionManager } from '../src/ws/connection-manager.js';
import type { WSData } from '../src/auth/middleware.js';

// =============================================================================
// Test Setup
// =============================================================================

let testCampaign: { id: string; name: string };
let testUsers: Array<{ id: string; username: string }>;

// Mock WebSocket for testing
function createMockWS(userId: string, username: string): any {
  return {
    data: {
      userId,
      username,
      email: `${username.toLowerCase()}@test.com`,
      authenticatedAt: Date.now(),
    } as WSData,
    send: () => 1,
    close: () => {},
    remoteAddress: '127.0.0.1',
  };
}

beforeAll(async () => {
  // Create test campaign
  testCampaign = await prisma.campaign.create({
    data: {
      name: 'Lobby Test Campaign',
      boardVersion: 'original',
    },
  });

  // Create test users
  const users = await Promise.all([
    prisma.user.create({
      data: {
        email: 'lobbyhost@test.com',
        username: 'LobbyHost',
        passwordHash: 'test-hash',
      },
    }),
    prisma.user.create({
      data: {
        email: 'lobbyplayer2@test.com',
        username: 'LobbyPlayer2',
        passwordHash: 'test-hash',
      },
    }),
    prisma.user.create({
      data: {
        email: 'lobbyplayer3@test.com',
        username: 'LobbyPlayer3',
        passwordHash: 'test-hash',
      },
    }),
    prisma.user.create({
      data: {
        email: 'lobbyspectator@test.com',
        username: 'LobbySpectator',
        passwordHash: 'test-hash',
      },
    }),
  ]);

  testUsers = users.map(u => ({ id: u.id, username: u.username }));
});

afterAll(async () => {
  // Clean up test data
  await prisma.chatMessage.deleteMany({
    where: { lobby: { campaignId: testCampaign.id } },
  });
  await prisma.lobbyPlayer.deleteMany({
    where: { lobby: { campaignId: testCampaign.id } },
  });
  await prisma.lobby.deleteMany({
    where: { campaignId: testCampaign.id },
  });
  await prisma.campaign.delete({
    where: { id: testCampaign.id },
  });
  await prisma.user.deleteMany({
    where: {
      email: {
        in: ['lobbyhost@test.com', 'lobbyplayer2@test.com', 'lobbyplayer3@test.com', 'lobbyspectator@test.com'],
      },
    },
  });
});

// =============================================================================
// Lobby Creation Tests
// =============================================================================

describe('Lobby Creation', () => {
  test('creates lobby with default settings', async () => {
    const host = testUsers[0]!;
    const result = await createLobby(
      host.id,
      host.username,
      testCampaign.id
    );

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.hostId).toBe(host.id);
    expect(result.data.campaignId).toBe(testCampaign.id);
    expect(result.data.settings.maxPlayers).toBe(4);
    expect(result.data.players).toHaveLength(1);
    expect(result.data.players[0].id).toBe(host.id);
    expect(result.data.players[0].isHost).toBe(true);
    expect(result.data.status).toBe('waiting');

    // Cleanup
    await closeLobby(result.data.id);
  });

  test('creates lobby with custom settings', async () => {
    const host = testUsers[0]!;
    const result = await createLobby(
      host.id,
      host.username,
      testCampaign.id,
      {
        maxPlayers: 5,
        allowSpectators: false,
        turnTimeLimit: 600,
      }
    );

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.settings.maxPlayers).toBe(5);
    expect(result.data.settings.allowSpectators).toBe(false);
    expect(result.data.settings.turnTimeLimit).toBe(600);

    await closeLobby(result.data.id);
  });

  test('rejects invalid campaign', async () => {
    const host = testUsers[0]!;
    const result = await createLobby(
      host.id,
      host.username,
      'invalid-campaign-id'
    );

    expect(result.success).toBe(false);
    if (result.success) return;

    expect(result.code).toBe('CAMPAIGN_NOT_FOUND');
  });

  test('rejects invalid max players', async () => {
    const host = testUsers[0]!;
    const result = await createLobby(
      host.id,
      host.username,
      testCampaign.id,
      { maxPlayers: 6 as any }
    );

    expect(result.success).toBe(false);
    if (result.success) return;

    expect(result.code).toBe('INVALID_SETTINGS');
  });
});

// =============================================================================
// Lobby Join/Leave Tests
// =============================================================================

describe('Lobby Join/Leave', () => {
  let lobbyId: string;

  beforeAll(async () => {
    const host = testUsers[0]!;
    const result = await createLobby(host.id, host.username, testCampaign.id);
    if (result.success) {
      lobbyId = result.data.id;
    }
  });

  afterAll(async () => {
    if (lobbyId) {
      await closeLobby(lobbyId);
    }
  });

  test('player can join lobby', async () => {
    const player = testUsers[1]!;
    const ws = createMockWS(player.id, player.username);
    connectionManager.addConnection(ws);

    const result = await joinLobby(lobbyId, player.id, player.username, ws, false);

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.players.length).toBeGreaterThanOrEqual(2);
    const joinedPlayer = result.data.players.find(p => p.id === player.id);
    expect(joinedPlayer).toBeDefined();
    expect(joinedPlayer?.isHost).toBe(false);

    connectionManager.removeConnection(ws);
  });

  test('spectator can join lobby', async () => {
    const spectator = testUsers[3]!;
    const ws = createMockWS(spectator.id, spectator.username);
    connectionManager.addConnection(ws);

    const result = await joinLobby(lobbyId, spectator.id, spectator.username, ws, true);

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.spectators.length).toBeGreaterThanOrEqual(1);
    const joinedSpectator = result.data.spectators.find(s => s.id === spectator.id);
    expect(joinedSpectator).toBeDefined();

    connectionManager.removeConnection(ws);
  });

  test('cannot join non-existent lobby', async () => {
    const player = testUsers[1]!;
    const ws = createMockWS(player.id, player.username);
    connectionManager.addConnection(ws);

    const result = await joinLobby('non-existent-id', player.id, player.username, ws, false);

    expect(result.success).toBe(false);
    if (result.success) return;

    expect(result.code).toBe('NOT_FOUND');

    connectionManager.removeConnection(ws);
  });

  test('player can leave lobby', async () => {
    const player = testUsers[2]!;
    const ws = createMockWS(player.id, player.username);
    connectionManager.addConnection(ws);

    // Join first
    await joinLobby(lobbyId, player.id, player.username, ws, false);

    // Leave
    const result = await leaveLobby(lobbyId, player.id, player.username, ws, 'left');

    expect(result.success).toBe(true);

    // Verify player is gone
    const state = await getLobbyState(lobbyId);
    const leftPlayer = state?.players.find(p => p.id === player.id);
    expect(leftPlayer).toBeUndefined();

    connectionManager.removeConnection(ws);
  });
});

// =============================================================================
// Ready State Tests
// =============================================================================

describe('Ready State', () => {
  let lobbyId: string;

  beforeAll(async () => {
    const host = testUsers[0]!;
    const result = await createLobby(host.id, host.username, testCampaign.id);
    if (result.success) {
      lobbyId = result.data.id;
    }
  });

  afterAll(async () => {
    if (lobbyId) {
      await closeLobby(lobbyId);
    }
  });

  test('player can toggle ready state', async () => {
    const player = testUsers[1]!;
    const ws = createMockWS(player.id, player.username);
    connectionManager.addConnection(ws);
    await joinLobby(lobbyId, player.id, player.username, ws, false);

    // Set ready
    const readyResult = await setReady(lobbyId, player.id, true);
    expect(readyResult.success).toBe(true);

    let state = await getLobbyState(lobbyId);
    let playerState = state?.players.find(p => p.id === player.id);
    expect(playerState?.isReady).toBe(true);

    // Unready
    const unreadyResult = await setReady(lobbyId, player.id, false);
    expect(unreadyResult.success).toBe(true);

    state = await getLobbyState(lobbyId);
    playerState = state?.players.find(p => p.id === player.id);
    expect(playerState?.isReady).toBe(false);

    connectionManager.removeConnection(ws);
  });
});

// =============================================================================
// Chat Tests
// =============================================================================

describe('Chat', () => {
  let lobbyId: string;

  beforeAll(async () => {
    const host = testUsers[0]!;
    const result = await createLobby(host.id, host.username, testCampaign.id);
    if (result.success) {
      lobbyId = result.data.id;
    }
  });

  afterAll(async () => {
    if (lobbyId) {
      await closeLobby(lobbyId);
    }
  });

  test('can send chat message', async () => {
    const host = testUsers[0]!;
    const result = await sendChatMessage(
      lobbyId,
      host.id,
      host.username,
      'Hello, everyone!'
    );

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.message).toBe('Hello, everyone!');
    expect(result.data.username).toBe(host.username);
    expect(result.data.isSystem).toBe(false);

    // Verify in lobby state
    const state = await getLobbyState(lobbyId);
    const chatMsg = state?.recentChat.find(m => m.message === 'Hello, everyone!');
    expect(chatMsg).toBeDefined();
  });

  test('chat message is truncated if too long', async () => {
    const host = testUsers[0]!;
    const longMessage = 'a'.repeat(600);
    
    const result = await sendChatMessage(
      lobbyId,
      host.id,
      host.username,
      longMessage
    );

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.message.length).toBe(500);
  });
});

// =============================================================================
// Settings Update Tests
// =============================================================================

describe('Settings Update', () => {
  let lobbyId: string;

  beforeAll(async () => {
    const host = testUsers[0]!;
    const result = await createLobby(host.id, host.username, testCampaign.id);
    if (result.success) {
      lobbyId = result.data.id;
    }
  });

  afterAll(async () => {
    if (lobbyId) {
      await closeLobby(lobbyId);
    }
  });

  test('host can update settings', async () => {
    const host = testUsers[0]!;
    const result = await updateSettings(lobbyId, host.id, {
      maxPlayers: 5,
      turnTimeLimit: 120,
    });

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.settings.maxPlayers).toBe(5);
    expect(result.data.settings.turnTimeLimit).toBe(120);
  });

  test('non-host cannot update settings', async () => {
    const player = testUsers[1]!;
    const result = await updateSettings(lobbyId, player.id, {
      maxPlayers: 3,
    });

    expect(result.success).toBe(false);
    if (result.success) return;

    expect(result.code).toBe('NOT_HOST');
  });
});

// =============================================================================
// Lobby Discovery Tests
// =============================================================================

describe('Lobby Discovery', () => {
  test('lists open lobbies', async () => {
    const host = testUsers[0]!;
    
    // Create a public lobby
    const createResult = await createLobby(host.id, host.username, testCampaign.id);
    expect(createResult.success).toBe(true);
    if (!createResult.success) return;

    const lobbies = await listLobbies();

    expect(lobbies.length).toBeGreaterThanOrEqual(1);
    const ourLobby = lobbies.find(l => l.id === createResult.data.id);
    expect(ourLobby).toBeDefined();
    expect(ourLobby?.hostUsername).toBe(host.username);

    await closeLobby(createResult.data.id);
  });

  test('filters lobbies by campaign', async () => {
    const host = testUsers[0]!;
    const createResult = await createLobby(host.id, host.username, testCampaign.id);
    expect(createResult.success).toBe(true);
    if (!createResult.success) return;

    const lobbies = await listLobbies(testCampaign.id);

    expect(lobbies.length).toBeGreaterThanOrEqual(1);
    lobbies.forEach(l => {
      expect(l.campaignName).toBe(testCampaign.name);
    });

    await closeLobby(createResult.data.id);
  });
});

// =============================================================================
// Game Start Tests
// =============================================================================

describe('Game Start', () => {
  test('cannot start with less than 3 players', async () => {
    const host = testUsers[0]!;
    const createResult = await createLobby(host.id, host.username, testCampaign.id);
    expect(createResult.success).toBe(true);
    if (!createResult.success) return;

    const result = await startGame(createResult.data.id, host.id);

    expect(result.success).toBe(false);
    if (result.success) return;

    expect(result.code).toBe('NOT_ENOUGH_PLAYERS');

    await closeLobby(createResult.data.id);
  });

  test('cannot start if players not ready', async () => {
    const host = testUsers[0]!;
    const player2 = testUsers[1]!;
    const player3 = testUsers[2]!;

    const createResult = await createLobby(host.id, host.username, testCampaign.id);
    expect(createResult.success).toBe(true);
    if (!createResult.success) return;

    // Add players
    const ws2 = createMockWS(player2.id, player2.username);
    const ws3 = createMockWS(player3.id, player3.username);
    connectionManager.addConnection(ws2);
    connectionManager.addConnection(ws3);

    await joinLobby(createResult.data.id, player2.id, player2.username, ws2, false);
    await joinLobby(createResult.data.id, player3.id, player3.username, ws3, false);

    // Don't set ready
    const result = await startGame(createResult.data.id, host.id);

    expect(result.success).toBe(false);
    if (result.success) return;

    expect(result.code).toBe('NOT_ALL_READY');

    connectionManager.removeConnection(ws2);
    connectionManager.removeConnection(ws3);
    await closeLobby(createResult.data.id);
  });

  test('host can start game when all ready', async () => {
    const host = testUsers[0]!;
    const player2 = testUsers[1]!;
    const player3 = testUsers[2]!;

    const createResult = await createLobby(host.id, host.username, testCampaign.id);
    expect(createResult.success).toBe(true);
    if (!createResult.success) return;

    // Add players
    const ws2 = createMockWS(player2.id, player2.username);
    const ws3 = createMockWS(player3.id, player3.username);
    connectionManager.addConnection(ws2);
    connectionManager.addConnection(ws3);

    await joinLobby(createResult.data.id, player2.id, player2.username, ws2, false);
    await joinLobby(createResult.data.id, player3.id, player3.username, ws3, false);

    // Set ready
    await setReady(createResult.data.id, player2.id, true);
    await setReady(createResult.data.id, player3.id, true);

    // Start game
    const result = await startGame(createResult.data.id, host.id);

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.gameId).toBeDefined();

    // Verify lobby state changed
    const state = await getLobbyState(createResult.data.id);
    expect(state?.status).toBe('starting');
    expect(state?.gameId).toBe(result.data.gameId);

    connectionManager.removeConnection(ws2);
    connectionManager.removeConnection(ws3);

    // Cleanup game
    await prisma.game.delete({ where: { id: result.data.gameId } });
    await closeLobby(createResult.data.id);
  });
});
