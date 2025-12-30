/**
 * WebSocket Connection Manager
 * 
 * Manages all active WebSocket connections, tracks authenticated users,
 * and provides utilities for sending messages to specific users or groups.
 */

import type { ServerWebSocket } from 'bun';
import type { ServerMessage } from '@risklegacy/shared';
import { createServerMessage } from '@risklegacy/shared';
import type { WSData, AuthenticatedWSData } from '../auth/middleware.js';
import { isAuthenticated } from '../auth/middleware.js';

/**
 * Connection entry tracking a single WebSocket connection
 */
export interface ConnectionEntry {
  ws: ServerWebSocket<WSData>;
  userId: string | null;
  username: string | null;
  connectedAt: number;
  lastActivity: number;
  /** Current room the connection is in (lobby or game) */
  roomId: string | null;
  /** Type of room */
  roomType: 'lobby' | 'game' | null;
  /** Is this user a spectator in the current room? */
  isSpectator: boolean;
}

/**
 * Connection Manager singleton
 * Tracks all active WebSocket connections and provides utilities
 * for messaging and room management.
 */
class ConnectionManager {
  /** All active connections by WebSocket reference */
  private connections = new Map<ServerWebSocket<WSData>, ConnectionEntry>();
  
  /** User ID to WebSocket mapping (for authenticated users) */
  private userConnections = new Map<string, Set<ServerWebSocket<WSData>>>();
  
  /** Room ID to connections mapping */
  private rooms = new Map<string, Set<ServerWebSocket<WSData>>>();

  /**
   * Add a new connection
   */
  addConnection(ws: ServerWebSocket<WSData>): void {
    const entry: ConnectionEntry = {
      ws,
      userId: isAuthenticated(ws.data) ? ws.data.userId : null,
      username: isAuthenticated(ws.data) ? ws.data.username : null,
      connectedAt: Date.now(),
      lastActivity: Date.now(),
      roomId: null,
      roomType: null,
      isSpectator: false,
    };

    this.connections.set(ws, entry);

    // Track by user ID if authenticated
    if (entry.userId) {
      this.addUserConnection(entry.userId, ws);
    }
  }

  /**
   * Remove a connection
   */
  removeConnection(ws: ServerWebSocket<WSData>): ConnectionEntry | null {
    const entry = this.connections.get(ws);
    if (!entry) return null;

    // Remove from user tracking
    if (entry.userId) {
      this.removeUserConnection(entry.userId, ws);
    }

    // Remove from room
    if (entry.roomId) {
      this.leaveRoom(ws);
    }

    this.connections.delete(ws);
    return entry;
  }

  /**
   * Get connection entry for a WebSocket
   */
  getConnection(ws: ServerWebSocket<WSData>): ConnectionEntry | null {
    return this.connections.get(ws) || null;
  }

  /**
   * Update connection after authentication
   */
  authenticateConnection(ws: ServerWebSocket<WSData>, data: AuthenticatedWSData): void {
    const entry = this.connections.get(ws);
    if (!entry) return;

    // Remove from old user tracking if switching users (shouldn't happen normally)
    if (entry.userId && entry.userId !== data.userId) {
      this.removeUserConnection(entry.userId, ws);
    }

    entry.userId = data.userId;
    entry.username = data.username;
    entry.lastActivity = Date.now();

    this.addUserConnection(data.userId, ws);
  }

  /**
   * Update last activity timestamp
   */
  updateActivity(ws: ServerWebSocket<WSData>): void {
    const entry = this.connections.get(ws);
    if (entry) {
      entry.lastActivity = Date.now();
    }
  }

  // ==========================================================================
  // User Connection Management
  // ==========================================================================

  private addUserConnection(userId: string, ws: ServerWebSocket<WSData>): void {
    let userWsSet = this.userConnections.get(userId);
    if (!userWsSet) {
      userWsSet = new Set();
      this.userConnections.set(userId, userWsSet);
    }
    userWsSet.add(ws);
  }

  private removeUserConnection(userId: string, ws: ServerWebSocket<WSData>): void {
    const userWsSet = this.userConnections.get(userId);
    if (userWsSet) {
      userWsSet.delete(ws);
      if (userWsSet.size === 0) {
        this.userConnections.delete(userId);
      }
    }
  }

  /**
   * Get all connections for a user (they may have multiple tabs/devices)
   */
  getConnectionsByUser(userId: string): ServerWebSocket<WSData>[] {
    const userWsSet = this.userConnections.get(userId);
    return userWsSet ? Array.from(userWsSet) : [];
  }

  /**
   * Check if a user is currently connected
   */
  isUserConnected(userId: string): boolean {
    const userWsSet = this.userConnections.get(userId);
    return userWsSet !== undefined && userWsSet.size > 0;
  }

  // ==========================================================================
  // Room Management
  // ==========================================================================

  /**
   * Join a room (lobby or game)
   */
  joinRoom(
    ws: ServerWebSocket<WSData>,
    roomId: string,
    roomType: 'lobby' | 'game',
    isSpectator: boolean = false
  ): void {
    const entry = this.connections.get(ws);
    if (!entry) return;

    // Leave current room if in one
    if (entry.roomId) {
      this.leaveRoom(ws);
    }

    // Join new room
    let roomSet = this.rooms.get(roomId);
    if (!roomSet) {
      roomSet = new Set();
      this.rooms.set(roomId, roomSet);
    }
    roomSet.add(ws);

    entry.roomId = roomId;
    entry.roomType = roomType;
    entry.isSpectator = isSpectator;
  }

  /**
   * Leave current room
   */
  leaveRoom(ws: ServerWebSocket<WSData>): string | null {
    const entry = this.connections.get(ws);
    if (!entry || !entry.roomId) return null;

    const roomId = entry.roomId;
    const roomSet = this.rooms.get(roomId);
    if (roomSet) {
      roomSet.delete(ws);
      if (roomSet.size === 0) {
        this.rooms.delete(roomId);
      }
    }

    entry.roomId = null;
    entry.roomType = null;
    entry.isSpectator = false;

    return roomId;
  }

  /**
   * Get all connections in a room
   */
  getRoomConnections(roomId: string): ServerWebSocket<WSData>[] {
    const roomSet = this.rooms.get(roomId);
    return roomSet ? Array.from(roomSet) : [];
  }

  /**
   * Get all connection entries in a room
   */
  getRoomEntries(roomId: string): ConnectionEntry[] {
    const connections = this.getRoomConnections(roomId);
    return connections
      .map(ws => this.connections.get(ws))
      .filter((entry): entry is ConnectionEntry => entry !== undefined);
  }

  /**
   * Check if a room exists and has connections
   */
  roomExists(roomId: string): boolean {
    const roomSet = this.rooms.get(roomId);
    return roomSet !== undefined && roomSet.size > 0;
  }

  /**
   * Get count of connections in a room
   */
  getRoomSize(roomId: string): number {
    const roomSet = this.rooms.get(roomId);
    return roomSet ? roomSet.size : 0;
  }

  // ==========================================================================
  // Messaging
  // ==========================================================================

  /**
   * Send a message to a specific WebSocket
   */
  send(ws: ServerWebSocket<WSData>, message: ServerMessage): boolean {
    try {
      ws.send(JSON.stringify(message));
      return true;
    } catch (error) {
      console.error('Failed to send message:', error);
      return false;
    }
  }

  /**
   * Send a message to a user (all their connections)
   */
  sendToUser(userId: string, message: ServerMessage): number {
    const connections = this.getConnectionsByUser(userId);
    let sent = 0;
    for (const ws of connections) {
      if (this.send(ws, message)) {
        sent++;
      }
    }
    return sent;
  }

  /**
   * Send a message to all connections in a room
   */
  sendToRoom(roomId: string, message: ServerMessage, excludeWs?: ServerWebSocket<WSData>): number {
    const connections = this.getRoomConnections(roomId);
    let sent = 0;
    for (const ws of connections) {
      if (ws !== excludeWs && this.send(ws, message)) {
        sent++;
      }
    }
    return sent;
  }

  /**
   * Send a message to all authenticated connections
   */
  broadcast(message: ServerMessage, excludeWs?: ServerWebSocket<WSData>): number {
    let sent = 0;
    for (const [ws, entry] of this.connections) {
      if (ws !== excludeWs && entry.userId && this.send(ws, message)) {
        sent++;
      }
    }
    return sent;
  }

  /**
   * Send an error message
   */
  sendError(ws: ServerWebSocket<WSData>, code: string, message: string, details?: unknown): void {
    this.send(ws, createServerMessage('ERROR', { code, message, details }));
  }

  // ==========================================================================
  // Statistics & Cleanup
  // ==========================================================================

  /**
   * Get connection statistics
   */
  getStats(): {
    totalConnections: number;
    authenticatedConnections: number;
    uniqueUsers: number;
    activeRooms: number;
  } {
    let authenticated = 0;
    for (const entry of this.connections.values()) {
      if (entry.userId) authenticated++;
    }

    return {
      totalConnections: this.connections.size,
      authenticatedConnections: authenticated,
      uniqueUsers: this.userConnections.size,
      activeRooms: this.rooms.size,
    };
  }

  /**
   * Get all connections that have been inactive for longer than the threshold
   */
  getInactiveConnections(thresholdMs: number): ServerWebSocket<WSData>[] {
    const now = Date.now();
    const inactive: ServerWebSocket<WSData>[] = [];

    for (const [ws, entry] of this.connections) {
      if (now - entry.lastActivity > thresholdMs) {
        inactive.push(ws);
      }
    }

    return inactive;
  }

  /**
   * Close all inactive connections
   */
  closeInactiveConnections(thresholdMs: number): number {
    const inactive = this.getInactiveConnections(thresholdMs);
    for (const ws of inactive) {
      try {
        ws.close(1000, 'Inactive connection');
      } catch {
        // Connection may already be closed
      }
      this.removeConnection(ws);
    }
    return inactive.length;
  }
}

// Export singleton instance
export const connectionManager = new ConnectionManager();
