/**
 * Room Management System
 * 
 * Higher-level room management for lobbies and games.
 * Provides abstractions over the connection manager for game-specific needs.
 */

import type { ServerWebSocket } from 'bun';
import type { ServerMessage } from '@risklegacy/shared';
import type { WSData } from '../auth/middleware.js';
import { connectionManager } from './connection-manager.js';

// =============================================================================
// Room Types
// =============================================================================

/**
 * Room types supported by the system
 */
export type RoomType = 'lobby' | 'game';

/**
 * Base room information
 */
export interface RoomInfo {
  id: string;
  type: RoomType;
  createdAt: number;
  metadata: Record<string, unknown>;
}

/**
 * Member information within a room
 */
export interface RoomMember {
  odcontinue: string;
  username: string;
  isSpectator: boolean;
  joinedAt: number;
}

// =============================================================================
// Room Registry
// =============================================================================

/**
 * Active room tracking
 */
class RoomRegistry {
  private rooms = new Map<string, RoomInfo>();

  /**
   * Create a new room
   */
  createRoom(id: string, type: RoomType, metadata: Record<string, unknown> = {}): RoomInfo {
    const room: RoomInfo = {
      id,
      type,
      createdAt: Date.now(),
      metadata,
    };
    this.rooms.set(id, room);
    return room;
  }

  /**
   * Get room info
   */
  getRoom(id: string): RoomInfo | null {
    return this.rooms.get(id) || null;
  }

  /**
   * Check if room exists
   */
  hasRoom(id: string): boolean {
    return this.rooms.has(id);
  }

  /**
   * Delete a room
   */
  deleteRoom(id: string): boolean {
    return this.rooms.delete(id);
  }

  /**
   * Get all rooms of a type
   */
  getRoomsByType(type: RoomType): RoomInfo[] {
    const result: RoomInfo[] = [];
    for (const room of this.rooms.values()) {
      if (room.type === type) {
        result.push(room);
      }
    }
    return result;
  }

  /**
   * Update room metadata
   */
  updateMetadata(id: string, metadata: Partial<Record<string, unknown>>): boolean {
    const room = this.rooms.get(id);
    if (!room) return false;
    
    room.metadata = { ...room.metadata, ...metadata };
    return true;
  }

  /**
   * Get room count
   */
  getRoomCount(): number {
    return this.rooms.size;
  }

  /**
   * Clean up empty rooms
   */
  cleanupEmptyRooms(): number {
    let cleaned = 0;
    for (const [id] of this.rooms) {
      if (!connectionManager.roomExists(id)) {
        this.rooms.delete(id);
        cleaned++;
      }
    }
    return cleaned;
  }
}

export const roomRegistry = new RoomRegistry();

// =============================================================================
// Room Operations
// =============================================================================

/**
 * Join a user to a room
 */
export function joinRoom(
  ws: ServerWebSocket<WSData>,
  roomId: string,
  roomType: RoomType,
  isSpectator: boolean = false
): boolean {
  // Create room if it doesn't exist
  if (!roomRegistry.hasRoom(roomId)) {
    roomRegistry.createRoom(roomId, roomType);
  }

  // Join via connection manager
  connectionManager.joinRoom(ws, roomId, roomType, isSpectator);
  
  return true;
}

/**
 * Leave current room
 */
export function leaveRoom(ws: ServerWebSocket<WSData>): string | null {
  const leftRoomId = connectionManager.leaveRoom(ws);
  
  // Clean up room if empty
  if (leftRoomId && !connectionManager.roomExists(leftRoomId)) {
    roomRegistry.deleteRoom(leftRoomId);
  }
  
  return leftRoomId;
}

/**
 * Get all members in a room
 */
export function getRoomMembers(roomId: string): RoomMember[] {
  const entries = connectionManager.getRoomEntries(roomId);
  return entries
    .filter(e => e.userId !== null)
    .map(e => ({
      odcontinue: e.userId!,
      username: e.username!,
      isSpectator: e.isSpectator,
      joinedAt: e.connectedAt,
    }));
}

/**
 * Get players (non-spectators) in a room
 */
export function getRoomPlayers(roomId: string): RoomMember[] {
  return getRoomMembers(roomId).filter(m => !m.isSpectator);
}

/**
 * Get spectators in a room
 */
export function getRoomSpectators(roomId: string): RoomMember[] {
  return getRoomMembers(roomId).filter(m => m.isSpectator);
}

/**
 * Check if a user is in a room
 */
export function isUserInRoom(userId: string, roomId: string): boolean {
  const entries = connectionManager.getRoomEntries(roomId);
  return entries.some(e => e.userId === userId);
}

/**
 * Get the room a user is currently in
 */
export function getUserRoom(ws: ServerWebSocket<WSData>): { roomId: string; roomType: RoomType } | null {
  const entry = connectionManager.getConnection(ws);
  if (!entry?.roomId || !entry.roomType) return null;
  
  return {
    roomId: entry.roomId,
    roomType: entry.roomType,
  };
}

// =============================================================================
// Room Messaging
// =============================================================================

/**
 * Send a message to all members in a room
 */
export function broadcastToRoom(
  roomId: string,
  message: ServerMessage,
  excludeWs?: ServerWebSocket<WSData>
): number {
  return connectionManager.sendToRoom(roomId, message, excludeWs);
}

/**
 * Send a message to all players (non-spectators) in a room
 */
export function broadcastToPlayers(
  roomId: string,
  message: ServerMessage,
  excludeWs?: ServerWebSocket<WSData>
): number {
  const entries = connectionManager.getRoomEntries(roomId);
  let sent = 0;
  
  for (const entry of entries) {
    if (!entry.isSpectator && entry.ws !== excludeWs) {
      if (connectionManager.send(entry.ws, message)) {
        sent++;
      }
    }
  }
  
  return sent;
}

/**
 * Send a message to all spectators in a room
 */
export function broadcastToSpectators(
  roomId: string,
  message: ServerMessage
): number {
  const entries = connectionManager.getRoomEntries(roomId);
  let sent = 0;
  
  for (const entry of entries) {
    if (entry.isSpectator) {
      if (connectionManager.send(entry.ws, message)) {
        sent++;
      }
    }
  }
  
  return sent;
}

/**
 * Send different messages to players and spectators
 */
export function broadcastDifferentiated(
  roomId: string,
  playerMessage: ServerMessage,
  spectatorMessage: ServerMessage
): { players: number; spectators: number } {
  const entries = connectionManager.getRoomEntries(roomId);
  let players = 0;
  let spectators = 0;
  
  for (const entry of entries) {
    const message = entry.isSpectator ? spectatorMessage : playerMessage;
    if (connectionManager.send(entry.ws, message)) {
      if (entry.isSpectator) {
        spectators++;
      } else {
        players++;
      }
    }
  }
  
  return { players, spectators };
}

/**
 * Send a personalized message to each player in a room
 * Useful for sending game state where each player sees different info
 */
export function broadcastPersonalized(
  roomId: string,
  getMessageForUser: (userId: string, isSpectator: boolean) => ServerMessage | null
): number {
  const entries = connectionManager.getRoomEntries(roomId);
  let sent = 0;
  
  for (const entry of entries) {
    if (!entry.userId) continue;
    
    const message = getMessageForUser(entry.userId, entry.isSpectator);
    if (message && connectionManager.send(entry.ws, message)) {
      sent++;
    }
  }
  
  return sent;
}

// =============================================================================
// Lobby-Specific Helpers
// =============================================================================

/**
 * Create a lobby room
 */
export function createLobby(lobbyId: string, hostId: string, campaignId: string): RoomInfo {
  return roomRegistry.createRoom(lobbyId, 'lobby', {
    hostId,
    campaignId,
    createdAt: Date.now(),
  });
}

/**
 * Get lobby info
 */
export function getLobbyInfo(lobbyId: string): RoomInfo | null {
  const room = roomRegistry.getRoom(lobbyId);
  if (!room || room.type !== 'lobby') return null;
  return room;
}

/**
 * Check if user is lobby host
 */
export function isLobbyHost(lobbyId: string, userId: string): boolean {
  const room = roomRegistry.getRoom(lobbyId);
  return room?.metadata.hostId === userId;
}

// =============================================================================
// Game-Specific Helpers
// =============================================================================

/**
 * Create a game room (typically from a lobby)
 */
export function createGame(
  gameId: string,
  lobbyId: string,
  campaignId: string,
  playerIds: string[]
): RoomInfo {
  return roomRegistry.createRoom(gameId, 'game', {
    lobbyId,
    campaignId,
    playerIds,
    startedAt: Date.now(),
  });
}

/**
 * Get game info
 */
export function getGameInfo(gameId: string): RoomInfo | null {
  const room = roomRegistry.getRoom(gameId);
  if (!room || room.type !== 'game') return null;
  return room;
}

/**
 * Migrate players from lobby to game
 */
export function migrateLobbyToGame(lobbyId: string, gameId: string): number {
  const lobbyConnections = connectionManager.getRoomConnections(lobbyId);
  let migrated = 0;
  
  for (const ws of lobbyConnections) {
    const entry = connectionManager.getConnection(ws);
    if (!entry) continue;
    
    // Leave lobby and join game, preserving spectator status
    connectionManager.leaveRoom(ws);
    connectionManager.joinRoom(ws, gameId, 'game', entry.isSpectator);
    migrated++;
  }
  
  // Clean up old lobby
  roomRegistry.deleteRoom(lobbyId);
  
  return migrated;
}
