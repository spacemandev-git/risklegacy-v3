/**
 * Test Setup Utilities
 * 
 * Provides test utilities for integration testing including:
 * - Mock WebSocket connections
 * - Test database setup/teardown
 * - Test user/campaign/game creation helpers
 */

import { prisma } from '../src/db/client.js';
import { hashPassword } from '../src/auth/password.js';
import { generateToken } from '../src/auth/jwt.js';
import { randomUUID } from 'crypto';

// =============================================================================
// Database Utilities
// =============================================================================

/**
 * Clean up test data from database
 */
export async function cleanupTestData(): Promise<void> {
  // Delete in order to respect foreign keys
  await prisma.chatMessage.deleteMany({});
  await prisma.lobbyPlayer.deleteMany({});
  await prisma.lobby.deleteMany({});
  await prisma.gameMove.deleteMany({});
  await prisma.gamePlayer.deleteMany({});
  await prisma.game.deleteMany({});
  await prisma.boardSignature.deleteMany({});
  await prisma.campaign.deleteMany({});
  await prisma.user.deleteMany({});
}

/**
 * Create a test user with hashed password
 */
export async function createTestUser(
  overrides: Partial<{
    email: string;
    username: string;
    password: string;
  }> = {}
): Promise<{ user: TestUser; token: string; password: string }> {
  const email = overrides.email || `test-${randomUUID()}@example.com`;
  const username = overrides.username || `testuser-${randomUUID().slice(0, 8)}`;
  const password = overrides.password || 'TestPass123!';
  
  const passwordHash = await hashPassword(password);
  
  const user = await prisma.user.create({
    data: {
      email,
      username,
      passwordHash,
    },
  });
  
  const token = generateToken(user.id);
  
  return {
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
    },
    token,
    password,
  };
}

export interface TestUser {
  id: string;
  email: string;
  username: string;
}

/**
 * Create a test campaign
 */
export async function createTestCampaign(
  overrides: Partial<{
    name: string;
    boardVersion: 'original' | 'advanced';
  }> = {}
): Promise<TestCampaign> {
  const campaign = await prisma.campaign.create({
    data: {
      name: overrides.name || `Test Campaign ${randomUUID().slice(0, 8)}`,
      boardVersion: overrides.boardVersion || 'original',
      unlockedPacks: [],
      modifications: [],
      factionStates: [],
    },
  });
  
  return {
    id: campaign.id,
    name: campaign.name,
    boardVersion: campaign.boardVersion as 'original' | 'advanced',
  };
}

export interface TestCampaign {
  id: string;
  name: string;
  boardVersion: 'original' | 'advanced';
}

/**
 * Create a test lobby with host
 */
export async function createTestLobby(
  hostId: string,
  campaignId: string,
  overrides: Partial<{
    maxPlayers: number;
    isPrivate: boolean;
  }> = {}
): Promise<TestLobby> {
  const lobby = await prisma.lobby.create({
    data: {
      hostId,
      campaignId,
      status: 'waiting',
      settings: {
        maxPlayers: overrides.maxPlayers || 5,
        isPrivate: overrides.isPrivate || false,
        turnTimeLimit: 300,
      },
      players: {
        create: {
          userId: hostId,
          isReady: false,
          isSpectator: false,
        },
      },
    },
    include: {
      players: true,
    },
  });
  
  return {
    id: lobby.id,
    hostId: lobby.hostId,
    campaignId: lobby.campaignId,
    playerCount: lobby.players.length,
  };
}

export interface TestLobby {
  id: string;
  hostId: string;
  campaignId: string;
  playerCount: number;
}

/**
 * Create a test game with players
 */
export async function createTestGame(
  campaignId: string,
  playerIds: string[],
  overrides: Partial<{
    status: 'setup' | 'active' | 'completed';
  }> = {}
): Promise<TestGame> {
  const game = await prisma.game.create({
    data: {
      campaignId,
      status: overrides.status || 'active',
      currentState: {
        phase: 'playing',
        turn: 1,
        turnPhase: 'recruit',
        currentPlayerId: playerIds[0],
        territories: {},
        players: Object.fromEntries(
          playerIds.map((id, index) => [
            id,
            {
              id,
              faction: { id: `faction-${index + 1}` },
              troops: 10,
              stars: 0,
              missiles: 0,
              cards: [],
              territories: [],
              continents: [],
              isEliminated: false,
            },
          ])
        ),
      },
      players: {
        create: playerIds.map((userId, index) => ({
          index,
          userId,
          faction: `faction-${index + 1}`,
          isEliminated: false,
          turnOrder: index,
        })),
      },
    },
    include: {
      players: true,
    },
  });
  
  return {
    id: game.id,
    campaignId: game.campaignId,
    status: game.status,
    playerCount: game.players.length,
    currentPlayerId: playerIds[0],
  };
}

export interface TestGame {
  id: string;
  campaignId: string;
  status: string;
  playerCount: number;
  currentPlayerId: string;
}

// =============================================================================
// Mock WebSocket
// =============================================================================

/**
 * Mock WebSocket for testing message handling
 */
export class MockWebSocket {
  public sentMessages: unknown[] = [];
  public closed: boolean = false;
  public readyState: number = 1; // WebSocket.OPEN
  
  public data: Record<string, unknown> = {};
  
  send(message: string | Buffer): void {
    if (typeof message === 'string') {
      try {
        this.sentMessages.push(JSON.parse(message));
      } catch {
        this.sentMessages.push(message);
      }
    } else {
      this.sentMessages.push(message);
    }
  }
  
  close(): void {
    this.closed = true;
    this.readyState = 3; // WebSocket.CLOSED
  }
  
  getLastMessage<T = unknown>(): T | undefined {
    return this.sentMessages[this.sentMessages.length - 1] as T | undefined;
  }
  
  getMessagesOfType<T = unknown>(type: string): T[] {
    return this.sentMessages.filter(
      (m): m is T => typeof m === 'object' && m !== null && (m as Record<string, unknown>).type === type
    );
  }
  
  clearMessages(): void {
    this.sentMessages = [];
  }
}

/**
 * Create a mock authenticated WebSocket connection
 */
export function createMockConnection(userId: string): {
  ws: MockWebSocket;
  connectionId: string;
} {
  return {
    ws: new MockWebSocket(),
    connectionId: randomUUID(),
  };
}

// =============================================================================
// Game State Helpers
// =============================================================================

/**
 * Create a minimal game state for testing
 */
export function createTestGameState(options: {
  players: string[];
  currentPlayerId?: string;
  phase?: string;
  turnPhase?: string;
  turn?: number;
}): Record<string, unknown> {
  const { players, currentPlayerId, phase = 'playing', turnPhase = 'recruit', turn = 1 } = options;
  
  return {
    phase,
    turn,
    turnPhase,
    currentPlayerId: currentPlayerId || players[0],
    territories: {},
    players: Object.fromEntries(
      players.map((id, index) => [
        id,
        {
          id,
          faction: { id: `faction-${index + 1}` },
          troops: 10,
          stars: 0,
          missiles: 0,
          cards: [],
          territories: [],
          continents: [],
          isEliminated: false,
        },
      ])
    ),
  };
}

/**
 * Create territory state for testing
 */
export function createTestTerritoryState(
  id: string,
  ownerId: string | null,
  troops: number = 1
): Record<string, unknown> {
  return {
    id,
    ownerId,
    troops,
    city: null,
    scar: null,
    hq: null,
  };
}

// =============================================================================
// Assertion Helpers
// =============================================================================

/**
 * Wait for a condition to be true
 */
export async function waitFor(
  condition: () => boolean | Promise<boolean>,
  timeout: number = 1000,
  interval: number = 50
): Promise<void> {
  const start = Date.now();
  
  while (Date.now() - start < timeout) {
    if (await condition()) {
      return;
    }
    await new Promise(resolve => setTimeout(resolve, interval));
  }
  
  throw new Error(`Condition not met within ${timeout}ms`);
}

/**
 * Assert that a WebSocket received a message of a specific type
 */
export function assertReceivedMessage(
  ws: MockWebSocket,
  type: string,
  predicate?: (message: unknown) => boolean
): unknown {
  const messages = ws.getMessagesOfType(type);
  
  if (messages.length === 0) {
    throw new Error(`Expected to receive message of type "${type}" but none received`);
  }
  
  if (predicate) {
    const matching = messages.find(predicate);
    if (!matching) {
      throw new Error(`Received message of type "${type}" but none matched predicate`);
    }
    return matching;
  }
  
  return messages[0];
}

/**
 * Assert no error messages received
 */
export function assertNoErrors(ws: MockWebSocket): void {
  const errors = ws.getMessagesOfType('error');
  if (errors.length > 0) {
    throw new Error(`Unexpected error messages: ${JSON.stringify(errors)}`);
  }
}
