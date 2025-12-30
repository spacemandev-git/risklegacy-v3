/**
 * WebSocket Message Router
 * 
 * Parses incoming WebSocket messages, validates their structure,
 * and dispatches them to registered handlers.
 */

import type { ServerWebSocket } from 'bun';
import type { ClientMessage } from '@risklegacy/shared';
import { isClientMessage, createServerMessage } from '@risklegacy/shared';
import type { WSData, AuthenticatedWSData } from '../auth/middleware.js';
import { isAuthenticated } from '../auth/middleware.js';
import { connectionManager } from './connection-manager.js';

/**
 * Handler function for a message type
 */
export type MessageHandler<T extends ClientMessage['type']> = (
  ws: ServerWebSocket<WSData>,
  message: Extract<ClientMessage, { type: T }>,
  entry: { userId: string | null; username: string | null }
) => Promise<void> | void;

/**
 * Handler that requires authentication
 */
export type AuthenticatedHandler<T extends ClientMessage['type']> = (
  ws: ServerWebSocket<AuthenticatedWSData>,
  message: Extract<ClientMessage, { type: T }>,
  entry: { userId: string; username: string }
) => Promise<void> | void;

/**
 * Handler registration entry
 */
interface HandlerEntry {
  handler: MessageHandler<any>;
  requiresAuth: boolean;
}

/**
 * Message Router
 * Handles message parsing, validation, and dispatch to handlers.
 */
class MessageRouter {
  private handlers = new Map<string, HandlerEntry>();

  /**
   * Register a handler for a message type
   */
  register<T extends ClientMessage['type']>(
    type: T,
    handler: MessageHandler<T>,
    requiresAuth: boolean = true
  ): void {
    this.handlers.set(type, { handler, requiresAuth });
  }

  /**
   * Register a handler that requires authentication
   */
  registerAuthenticated<T extends ClientMessage['type']>(
    type: T,
    handler: AuthenticatedHandler<T>
  ): void {
    this.handlers.set(type, {
      handler: handler as MessageHandler<T>,
      requiresAuth: true,
    });
  }

  /**
   * Unregister a handler
   */
  unregister(type: ClientMessage['type']): boolean {
    return this.handlers.delete(type);
  }

  /**
   * Check if a handler is registered for a type
   */
  hasHandler(type: string): boolean {
    return this.handlers.has(type);
  }

  /**
   * Get all registered message types
   */
  getRegisteredTypes(): string[] {
    return Array.from(this.handlers.keys());
  }

  /**
   * Parse and dispatch a message
   */
  async dispatch(ws: ServerWebSocket<WSData>, rawMessage: string | Buffer): Promise<void> {
    // Update activity timestamp
    connectionManager.updateActivity(ws);

    // Parse message
    let message: unknown;
    try {
      const messageString = typeof rawMessage === 'string' 
        ? rawMessage 
        : rawMessage.toString('utf-8');
      message = JSON.parse(messageString);
    } catch (error) {
      this.sendError(ws, 'PARSE_ERROR', 'Invalid JSON message');
      return;
    }

    // Validate message structure
    if (!isClientMessage(message)) {
      this.sendError(ws, 'INVALID_MESSAGE', 'Message must have type, payload, and messageId');
      return;
    }

    // Get handler
    const entry = this.handlers.get(message.type);
    if (!entry) {
      this.sendError(ws, 'UNKNOWN_MESSAGE_TYPE', `Unknown message type: ${message.type}`);
      return;
    }

    // Check authentication if required
    if (entry.requiresAuth && !isAuthenticated(ws.data)) {
      this.sendError(ws, 'UNAUTHORIZED', 'Authentication required');
      return;
    }

    // Get connection info
    const connEntry = connectionManager.getConnection(ws);
    const userInfo = {
      userId: connEntry?.userId || null,
      username: connEntry?.username || null,
    };

    // Execute handler
    try {
      await entry.handler(ws, message as any, userInfo);
    } catch (error) {
      console.error(`Error handling message type ${message.type}:`, error);
      this.sendError(
        ws, 
        'HANDLER_ERROR', 
        'An error occurred processing your request',
        process.env.NODE_ENV === 'development' ? String(error) : undefined
      );
    }
  }

  /**
   * Send an error response
   */
  private sendError(
    ws: ServerWebSocket<WSData>, 
    code: string, 
    message: string,
    details?: unknown
  ): void {
    connectionManager.sendError(ws, code, message, details);
  }
}

// Export singleton instance
export const messageRouter = new MessageRouter();

// =============================================================================
// Built-in Handlers
// =============================================================================

/**
 * Register built-in handlers for basic functionality
 */
export function registerBuiltInHandlers(): void {
  // PING handler - doesn't require auth
  messageRouter.register('PING', (ws) => {
    connectionManager.send(ws, createServerMessage('PONG', {}));
  }, false);

  // AUTH handler - handled specially by server, but register for completeness
  // The actual auth logic is in the server module
  messageRouter.register('AUTH', () => {
    // Auth is handled in server.ts before routing
  }, false);

  // REQUEST_STATE handler - requires auth
  messageRouter.registerAuthenticated('REQUEST_STATE', (ws, _message, entry) => {
    const conn = connectionManager.getConnection(ws);
    if (!conn?.roomId) {
      connectionManager.sendError(ws, 'NOT_IN_ROOM', 'You are not in a game or lobby');
      return;
    }
    
    // State request will be handled by game/lobby modules
    // This is a placeholder that can be overridden
    console.log(`State requested by ${entry.username} for room ${conn.roomId}`);
  });
}

// =============================================================================
// Handler Registration Helpers
// =============================================================================

/**
 * Create a handler registry for a module
 * Useful for organizing handlers by domain (lobby, game, etc.)
 */
export function createHandlerRegistry() {
  const handlers: Array<{
    type: ClientMessage['type'];
    handler: MessageHandler<any>;
    requiresAuth: boolean;
  }> = [];

  return {
    /**
     * Add a handler to the registry
     */
    add<T extends ClientMessage['type']>(
      type: T,
      handler: MessageHandler<T>,
      requiresAuth: boolean = true
    ) {
      handlers.push({ type, handler, requiresAuth });
      return this;
    },

    /**
     * Add an authenticated handler
     */
    addAuthenticated<T extends ClientMessage['type']>(
      type: T,
      handler: AuthenticatedHandler<T>
    ) {
      handlers.push({ type, handler: handler as MessageHandler<T>, requiresAuth: true });
      return this;
    },

    /**
     * Register all handlers with the router
     */
    registerAll() {
      for (const { type, handler, requiresAuth } of handlers) {
        messageRouter.register(type, handler, requiresAuth);
      }
    },
  };
}
