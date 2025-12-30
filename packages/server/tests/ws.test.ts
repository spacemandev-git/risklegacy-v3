/**
 * WebSocket Module Tests
 * 
 * Tests for connection manager, message router, and room system.
 */

import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import {
  connectionManager,
} from '../src/ws/connection-manager.js';
import {
  messageRouter,
  registerBuiltInHandlers,
} from '../src/ws/message-router.js';
import {
  roomRegistry,
  joinRoom,
  leaveRoom,
  getRoomMembers,
  getRoomPlayers,
  isUserInRoom,
} from '../src/ws/rooms.js';
import {
  sessionStore,
  getReconnectionInfo,
} from '../src/ws/session.js';
import {
  heartbeatManager,
} from '../src/ws/heartbeat.js';
import type { WSData } from '../src/auth/middleware.js';

// =============================================================================
// Mock WebSocket for testing
// =============================================================================

function createMockWebSocket(data: Partial<WSData> = {}): any {
  const defaultData: WSData = {
    userId: null,
    pendingAuth: true,
    connectedAt: Date.now(),
  } as any;
  
  return {
    data: { ...defaultData, ...data },
    send: () => 1,
    close: () => {},
    remoteAddress: '127.0.0.1',
  };
}

function createAuthenticatedMockWS(userId: string, username: string): any {
  return createMockWebSocket({
    userId,
    username,
    email: `${username.toLowerCase()}@test.com`,
    authenticatedAt: Date.now(),
  } as any);
}

// =============================================================================
// Connection Manager Tests
// =============================================================================

describe('Connection Manager', () => {
  beforeEach(() => {
    // Clear all connections
    const stats = connectionManager.getStats();
    // We can't directly clear, but we can test with new connections
  });

  test('adds and removes connections', () => {
    const ws = createMockWebSocket();
    
    connectionManager.addConnection(ws);
    const entry = connectionManager.getConnection(ws);
    
    expect(entry).not.toBeNull();
    expect(entry?.userId).toBeNull();
    
    connectionManager.removeConnection(ws);
    expect(connectionManager.getConnection(ws)).toBeNull();
  });

  test('tracks authenticated connections', () => {
    const ws = createAuthenticatedMockWS('user-1', 'TestUser');
    
    connectionManager.addConnection(ws);
    connectionManager.authenticateConnection(ws, {
      userId: 'user-1',
      username: 'TestUser',
      email: 'testuser@test.com',
      authenticatedAt: Date.now(),
    });
    
    const entry = connectionManager.getConnection(ws);
    expect(entry?.userId).toBe('user-1');
    expect(entry?.username).toBe('TestUser');
    
    expect(connectionManager.isUserConnected('user-1')).toBe(true);
    expect(connectionManager.getConnectionsByUser('user-1')).toHaveLength(1);
    
    connectionManager.removeConnection(ws);
    expect(connectionManager.isUserConnected('user-1')).toBe(false);
  });

  test('manages room membership', () => {
    const ws = createAuthenticatedMockWS('user-1', 'TestUser');
    connectionManager.addConnection(ws);
    
    connectionManager.joinRoom(ws, 'room-1', 'lobby', false);
    
    const entry = connectionManager.getConnection(ws);
    expect(entry?.roomId).toBe('room-1');
    expect(entry?.roomType).toBe('lobby');
    expect(entry?.isSpectator).toBe(false);
    
    expect(connectionManager.roomExists('room-1')).toBe(true);
    expect(connectionManager.getRoomSize('room-1')).toBe(1);
    
    connectionManager.leaveRoom(ws);
    expect(connectionManager.roomExists('room-1')).toBe(false);
    
    connectionManager.removeConnection(ws);
  });

  test('updates activity timestamp', () => {
    const ws = createMockWebSocket();
    connectionManager.addConnection(ws);
    
    const beforeUpdate = connectionManager.getConnection(ws)?.lastActivity || 0;
    
    // Wait a bit
    Bun.sleepSync(10);
    
    connectionManager.updateActivity(ws);
    const afterUpdate = connectionManager.getConnection(ws)?.lastActivity || 0;
    
    expect(afterUpdate).toBeGreaterThan(beforeUpdate);
    
    connectionManager.removeConnection(ws);
  });

  test('returns correct stats', () => {
    const ws1 = createMockWebSocket();
    const ws2 = createAuthenticatedMockWS('user-2', 'User2');
    
    connectionManager.addConnection(ws1);
    connectionManager.addConnection(ws2);
    connectionManager.authenticateConnection(ws2, {
      userId: 'user-2',
      username: 'User2',
      email: 'user2@test.com',
      authenticatedAt: Date.now(),
    });
    
    const stats = connectionManager.getStats();
    expect(stats.totalConnections).toBeGreaterThanOrEqual(2);
    expect(stats.authenticatedConnections).toBeGreaterThanOrEqual(1);
    
    connectionManager.removeConnection(ws1);
    connectionManager.removeConnection(ws2);
  });
});

// =============================================================================
// Message Router Tests
// =============================================================================

describe('Message Router', () => {
  beforeEach(() => {
    registerBuiltInHandlers();
  });

  test('has built-in handlers registered', () => {
    expect(messageRouter.hasHandler('PING')).toBe(true);
    expect(messageRouter.hasHandler('AUTH')).toBe(true);
  });

  test('registers custom handlers', () => {
    let handlerCalled = false;
    
    messageRouter.register('LIST_LOBBIES', () => {
      handlerCalled = true;
    }, true);
    
    expect(messageRouter.hasHandler('LIST_LOBBIES')).toBe(true);
    
    messageRouter.unregister('LIST_LOBBIES');
    expect(messageRouter.hasHandler('LIST_LOBBIES')).toBe(false);
  });

  test('returns registered types', () => {
    const types = messageRouter.getRegisteredTypes();
    expect(types).toContain('PING');
    expect(types).toContain('AUTH');
  });
});

// =============================================================================
// Room Registry Tests
// =============================================================================

describe('Room Registry', () => {
  test('creates and retrieves rooms', () => {
    const room = roomRegistry.createRoom('test-room', 'lobby', { testKey: 'testValue' });
    
    expect(room.id).toBe('test-room');
    expect(room.type).toBe('lobby');
    expect(room.metadata.testKey).toBe('testValue');
    
    const retrieved = roomRegistry.getRoom('test-room');
    expect(retrieved).not.toBeNull();
    expect(retrieved?.id).toBe('test-room');
    
    roomRegistry.deleteRoom('test-room');
    expect(roomRegistry.getRoom('test-room')).toBeNull();
  });

  test('filters rooms by type', () => {
    roomRegistry.createRoom('lobby-1', 'lobby');
    roomRegistry.createRoom('lobby-2', 'lobby');
    roomRegistry.createRoom('game-1', 'game');
    
    const lobbies = roomRegistry.getRoomsByType('lobby');
    const games = roomRegistry.getRoomsByType('game');
    
    expect(lobbies.length).toBeGreaterThanOrEqual(2);
    expect(games.length).toBeGreaterThanOrEqual(1);
    
    // Cleanup
    roomRegistry.deleteRoom('lobby-1');
    roomRegistry.deleteRoom('lobby-2');
    roomRegistry.deleteRoom('game-1');
  });

  test('updates room metadata', () => {
    roomRegistry.createRoom('meta-room', 'lobby', { key1: 'value1' });
    
    roomRegistry.updateMetadata('meta-room', { key2: 'value2' });
    
    const room = roomRegistry.getRoom('meta-room');
    expect(room?.metadata.key1).toBe('value1');
    expect(room?.metadata.key2).toBe('value2');
    
    roomRegistry.deleteRoom('meta-room');
  });
});

// =============================================================================
// Room Operations Tests
// =============================================================================

describe('Room Operations', () => {
  test('joins and leaves rooms', () => {
    const ws = createAuthenticatedMockWS('user-1', 'Player1');
    connectionManager.addConnection(ws);
    connectionManager.authenticateConnection(ws, {
      userId: 'user-1',
      username: 'Player1',
      email: 'player1@test.com',
      authenticatedAt: Date.now(),
    });
    
    joinRoom(ws, 'test-lobby', 'lobby', false);
    
    expect(isUserInRoom('user-1', 'test-lobby')).toBe(true);
    
    const leftRoom = leaveRoom(ws);
    expect(leftRoom).toBe('test-lobby');
    expect(isUserInRoom('user-1', 'test-lobby')).toBe(false);
    
    connectionManager.removeConnection(ws);
  });

  test('separates players and spectators', () => {
    const player = createAuthenticatedMockWS('player-1', 'Player');
    const spectator = createAuthenticatedMockWS('spectator-1', 'Spectator');
    
    connectionManager.addConnection(player);
    connectionManager.addConnection(spectator);
    
    connectionManager.authenticateConnection(player, {
      userId: 'player-1',
      username: 'Player',
      email: 'player@test.com',
      authenticatedAt: Date.now(),
    });
    connectionManager.authenticateConnection(spectator, {
      userId: 'spectator-1',
      username: 'Spectator',
      email: 'spectator@test.com',
      authenticatedAt: Date.now(),
    });
    
    joinRoom(player, 'mixed-room', 'lobby', false);
    joinRoom(spectator, 'mixed-room', 'lobby', true);
    
    const allMembers = getRoomMembers('mixed-room');
    const players = getRoomPlayers('mixed-room');
    
    expect(allMembers.length).toBe(2);
    expect(players.length).toBe(1);
    
    leaveRoom(player);
    leaveRoom(spectator);
    connectionManager.removeConnection(player);
    connectionManager.removeConnection(spectator);
  });
});

// =============================================================================
// Session Store Tests
// =============================================================================

describe('Session Store', () => {
  test('creates and retrieves sessions', () => {
    const token = sessionStore.createSession(
      'user-session-1',
      'SessionUser',
      'sessionuser@test.com'
    );
    
    expect(token).toBeDefined();
    expect(token.length).toBe(64); // 32 bytes = 64 hex chars
    
    const session = sessionStore.getSession(token);
    expect(session).not.toBeNull();
    expect(session?.userId).toBe('user-session-1');
    expect(session?.username).toBe('SessionUser');
    
    sessionStore.deleteSession(token);
    expect(sessionStore.getSession(token)).toBeNull();
  });

  test('updates session room info', () => {
    const token = sessionStore.createSession(
      'user-room-1',
      'RoomUser',
      'roomuser@test.com'
    );
    
    sessionStore.updateSessionRoom(token, 'lobby-123', 'lobby', false);
    
    const session = sessionStore.getSession(token);
    expect(session?.roomId).toBe('lobby-123');
    expect(session?.roomType).toBe('lobby');
    
    sessionStore.deleteSession(token);
  });

  test('provides reconnection info', () => {
    const token = sessionStore.createSession(
      'reconnect-user',
      'ReconnectUser',
      'reconnect@test.com',
      'game-456',
      'game',
      false
    );
    
    const info = getReconnectionInfo(token);
    expect(info).not.toBeNull();
    expect(info?.roomId).toBe('game-456');
    expect(info?.roomType).toBe('game');
    
    sessionStore.deleteSession(token);
  });

  test('tracks user sessions', () => {
    const token1 = sessionStore.createSession('track-user', 'TrackUser', 'track@test.com');
    
    expect(sessionStore.hasActiveSession('track-user')).toBe(true);
    expect(sessionStore.getUserSessionToken('track-user')).toBe(token1);
    
    // Creating a new session replaces the old one
    const token2 = sessionStore.createSession('track-user', 'TrackUser', 'track@test.com');
    expect(token2).not.toBe(token1);
    expect(sessionStore.getSession(token1)).toBeNull();
    expect(sessionStore.getSession(token2)).not.toBeNull();
    
    sessionStore.deleteSession(token2);
  });
});

// =============================================================================
// Heartbeat Manager Tests
// =============================================================================

describe('Heartbeat Manager', () => {
  afterEach(() => {
    heartbeatManager.stop();
  });

  test('starts and stops', () => {
    expect(heartbeatManager.isActive()).toBe(false);
    
    heartbeatManager.start({ enabled: true, interval: 1000, timeout: 3000 });
    expect(heartbeatManager.isActive()).toBe(true);
    
    heartbeatManager.stop();
    expect(heartbeatManager.isActive()).toBe(false);
  });

  test('respects disabled config', () => {
    heartbeatManager.start({ enabled: false });
    expect(heartbeatManager.isActive()).toBe(false);
  });

  test('returns config', () => {
    heartbeatManager.start({ interval: 5000, timeout: 15000, enabled: true });
    
    const config = heartbeatManager.getConfig();
    expect(config.interval).toBe(5000);
    expect(config.timeout).toBe(15000);
    expect(config.enabled).toBe(true);
    
    heartbeatManager.stop();
  });
});
