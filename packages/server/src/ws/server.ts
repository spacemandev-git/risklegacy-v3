/**
 * WebSocket Server
 * 
 * Main WebSocket server implementation using Bun's native WebSocket support.
 * Handles connection lifecycle, authentication, and message routing.
 */

import type { ServerWebSocket } from 'bun';
import { createServerMessage } from '@risklegacy/shared';
import type { WSData, AuthenticatedWSData } from '../auth/middleware.js';
import {
  authenticatePendingConnection,
  createPendingAuthData,
  isAuthenticated,
  AUTH_TIMEOUT_MS,
} from '../auth/middleware.js';
import { connectionManager } from './connection-manager.js';
import { messageRouter, registerBuiltInHandlers } from './message-router.js';
import { heartbeatManager } from './heartbeat.js';
import { sessionStore } from './session.js';
import { leaveRoom } from './rooms.js';

/**
 * WebSocket server configuration
 */
export interface WSServerConfig {
  /** Port to listen on */
  port: number;
  /** Whether to require immediate authentication on connection */
  requireAuthOnConnect: boolean;
  /** Timeout for pending authentication (ms) */
  authTimeout: number;
  /** Heartbeat configuration */
  heartbeat: {
    enabled: boolean;
    interval: number;
    timeout: number;
  };
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: WSServerConfig = {
  port: 3000,
  requireAuthOnConnect: false, // Allow connection first, then authenticate
  authTimeout: AUTH_TIMEOUT_MS,
  heartbeat: {
    enabled: true,
    interval: 30000,
    timeout: 90000,
  },
};

/**
 * Server instance reference
 */
let serverInstance: ReturnType<typeof Bun.serve<WSData>> | null = null;

/**
 * Pending auth timeout tracking
 */
const pendingAuthTimeouts = new Map<ServerWebSocket<WSData>, Timer>();

/**
 * Start the WebSocket server
 */
export function startServer(config?: Partial<WSServerConfig>): ReturnType<typeof Bun.serve<WSData>> {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };

  // Register built-in message handlers
  registerBuiltInHandlers();

  // Start heartbeat manager
  heartbeatManager.start(finalConfig.heartbeat);

  // Create Bun server with WebSocket support
  const server = Bun.serve<WSData>({
    port: finalConfig.port,

    // HTTP handler for non-WebSocket requests
    fetch(req, server) {
      const url = new URL(req.url);

      // Health check endpoint
      if (url.pathname === '/health') {
        const stats = connectionManager.getStats();
        return new Response(JSON.stringify({
          status: 'ok',
          connections: stats.totalConnections,
          authenticatedUsers: stats.uniqueUsers,
          activeRooms: stats.activeRooms,
          timestamp: Date.now(),
        }), {
          headers: { 'Content-Type': 'application/json' },
        });
      }

      // Upgrade to WebSocket
      if (url.pathname === '/ws' || url.pathname === '/') {
        const upgraded = server.upgrade(req, {
          data: createPendingAuthData() as WSData,
        });

        if (!upgraded) {
          return new Response('WebSocket upgrade failed', { status: 400 });
        }

        return undefined;
      }

      return new Response('Risk Legacy Game Server', { status: 200 });
    },

    // WebSocket handlers
    websocket: {
      /**
       * Handle new connection
       */
      open(ws) {
        console.log(`New connection from ${ws.remoteAddress}`);
        
        // Add to connection manager
        connectionManager.addConnection(ws);

        // Set authentication timeout
        if (!finalConfig.requireAuthOnConnect) {
          const timeout = setTimeout(() => {
            if (!isAuthenticated(ws.data)) {
              console.log(`Auth timeout for ${ws.remoteAddress}`);
              connectionManager.sendError(ws, 'AUTH_TIMEOUT', 'Authentication timeout');
              ws.close(1008, 'Authentication timeout');
            }
            pendingAuthTimeouts.delete(ws);
          }, finalConfig.authTimeout);

          pendingAuthTimeouts.set(ws, timeout);
        }
      },

      /**
       * Handle incoming message
       */
      async message(ws, message) {
        // Update activity
        connectionManager.updateActivity(ws);

        // Parse message to check for AUTH
        let parsed: any;
        try {
          parsed = JSON.parse(typeof message === 'string' ? message : message.toString());
        } catch {
          connectionManager.sendError(ws, 'PARSE_ERROR', 'Invalid JSON');
          return;
        }

        // Handle AUTH message specially
        if (parsed.type === 'AUTH') {
          await handleAuthMessage(ws, parsed.payload?.token);
          return;
        }

        // Route other messages
        await messageRouter.dispatch(ws, message);
      },

      /**
       * Handle connection close
       */
      close(ws, code, reason) {
        console.log(`Connection closed: ${code} - ${reason}`);

        // Clear auth timeout if pending
        const timeout = pendingAuthTimeouts.get(ws);
        if (timeout) {
          clearTimeout(timeout);
          pendingAuthTimeouts.delete(ws);
        }

        // Get connection entry before removal
        const entry = connectionManager.getConnection(ws);

        // Leave room if in one
        if (entry?.roomId) {
          leaveRoom(ws);
        }

        // Update session for potential reconnection
        if (entry?.userId) {
          const sessionToken = sessionStore.getUserSessionToken(entry.userId);
          if (sessionToken) {
            sessionStore.updateSessionRoom(
              sessionToken,
              entry.roomId,
              entry.roomType,
              entry.isSpectator
            );
          }
        }

        // Remove from connection manager
        connectionManager.removeConnection(ws);
      },

      // Configuration
      perMessageDeflate: true,
      maxPayloadLength: 64 * 1024, // 64KB max message size
      idleTimeout: 120, // 2 minutes idle timeout (Bun handles ping/pong)
    },
  });

  serverInstance = server;
  console.log(`🎲 Risk Legacy WebSocket Server running on port ${finalConfig.port}`);

  return server;
}

/**
 * Handle AUTH message
 */
async function handleAuthMessage(
  ws: ServerWebSocket<WSData>,
  token: string | undefined
): Promise<void> {
  if (!token) {
    connectionManager.send(ws, createServerMessage('AUTH_ERROR', {
      code: 'MISSING_TOKEN',
      message: 'Authentication token required',
    }));
    return;
  }

  // Try to authenticate
  const authData = await authenticatePendingConnection(token);

  if (!authData) {
    connectionManager.send(ws, createServerMessage('AUTH_ERROR', {
      code: 'INVALID_TOKEN',
      message: 'Invalid or expired token',
    }));
    return;
  }

  // Clear pending auth timeout
  const timeout = pendingAuthTimeouts.get(ws);
  if (timeout) {
    clearTimeout(timeout);
    pendingAuthTimeouts.delete(ws);
  }

  // Update WebSocket data
  (ws.data as AuthenticatedWSData).userId = authData.userId;
  (ws.data as AuthenticatedWSData).username = authData.username;
  (ws.data as AuthenticatedWSData).email = authData.email;
  (ws.data as AuthenticatedWSData).authenticatedAt = authData.authenticatedAt;
  // Remove pending flag
  delete (ws.data as any).pendingAuth;

  // Update connection manager
  connectionManager.authenticateConnection(ws, authData);

  // Create session for reconnection
  const sessionToken = sessionStore.createSession(
    authData.userId,
    authData.username,
    authData.email
  );

  // Check if user was in a room and should be reconnected
  const existingSession = sessionStore.getSession(sessionToken);

  if (existingSession?.roomId && existingSession.roomType) {
    // Could reconnect to room here - will be implemented in lobby/game modules
    console.log(`User ${authData.username} can reconnect to ${existingSession.roomType} ${existingSession.roomId}`);
  }

  // Send success response
  connectionManager.send(ws, createServerMessage('AUTH_SUCCESS', {
    userId: authData.userId,
    user: {
      id: authData.userId,
      email: authData.email,
      username: authData.username,
      createdAt: new Date(),
      stats: {
        gamesPlayed: 0,
        gamesWon: 0,
        totalTroopsDeployed: 0,
        totalTerritoriesConquered: 0,
        totalPlayersEliminated: 0,
      },
    },
  }));

  console.log(`User authenticated: ${authData.username} (${authData.userId})`);
}

/**
 * Stop the WebSocket server
 */
export function stopServer(): void {
  if (serverInstance) {
    serverInstance.stop();
    serverInstance = null;
  }

  heartbeatManager.stop();
  sessionStore.stopCleanup();

  console.log('Server stopped');
}

/**
 * Get server instance
 */
export function getServer(): ReturnType<typeof Bun.serve<WSData>> | null {
  return serverInstance;
}

/**
 * Get server statistics
 */
export function getServerStats(): {
  running: boolean;
  port: number | null;
  connections: ReturnType<typeof connectionManager.getStats>;
  heartbeat: boolean;
  sessions: number;
} {
  return {
    running: serverInstance !== null,
    port: serverInstance?.port || null,
    connections: connectionManager.getStats(),
    heartbeat: heartbeatManager.isActive(),
    sessions: sessionStore.getActiveSessionCount(),
  };
}
