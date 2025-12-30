/**
 * Authentication Middleware
 * 
 * Provides middleware functions for WebSocket authentication
 * and request validation.
 */

import type { ServerWebSocket } from 'bun';
import type { User } from '@risklegacy/shared';
import { verifyToken, extractBearerToken } from './jwt.js';
import { verify } from './service.js';

/**
 * WebSocket data attached to authenticated connections
 */
export interface AuthenticatedWSData {
  userId: string;
  username: string;
  email: string;
  authenticatedAt: number;
}

/**
 * Unauthenticated WebSocket data (pending authentication)
 */
export interface UnauthenticatedWSData {
  userId: null;
  pendingAuth: true;
  connectedAt: number;
}

/**
 * Combined WebSocket data type
 */
export type WSData = AuthenticatedWSData | UnauthenticatedWSData;

/**
 * Check if WebSocket connection is authenticated
 */
export function isAuthenticated(data: WSData): data is AuthenticatedWSData {
  return data.userId !== null;
}

/**
 * Authenticate a WebSocket connection from URL query parameter
 * 
 * Expected URL format: ws://host/path?token=<jwt_token>
 * 
 * @param req - The upgrade request
 * @returns Authentication result with user data or error
 */
export async function authenticateWebSocket(
  req: Request
): Promise<{ success: true; data: AuthenticatedWSData } | { success: false; error: string }> {
  const url = new URL(req.url);
  const token = url.searchParams.get('token');

  if (!token) {
    // Also check Authorization header
    const authHeader = req.headers.get('Authorization');
    const headerToken = extractBearerToken(authHeader);
    
    if (!headerToken) {
      return { success: false, error: 'No authentication token provided' };
    }
    
    return authenticateWithToken(headerToken);
  }

  return authenticateWithToken(token);
}

/**
 * Authenticate with a token string
 */
async function authenticateWithToken(
  token: string
): Promise<{ success: true; data: AuthenticatedWSData } | { success: false; error: string }> {
  const payload = await verifyToken(token);

  if (!payload) {
    return { success: false, error: 'Invalid or expired token' };
  }

  return {
    success: true,
    data: {
      userId: payload.userId,
      username: payload.username,
      email: payload.email,
      authenticatedAt: Date.now(),
    },
  };
}

/**
 * Create unauthenticated WebSocket data for pending connections
 */
export function createPendingAuthData(): UnauthenticatedWSData {
  return {
    userId: null,
    pendingAuth: true,
    connectedAt: Date.now(),
  };
}

/**
 * Authenticate a pending WebSocket connection with a token
 * Used when authentication happens after connection via a message
 * 
 * @param token - The JWT token
 * @returns Updated authentication data or null if failed
 */
export async function authenticatePendingConnection(
  token: string
): Promise<AuthenticatedWSData | null> {
  const result = await authenticateWithToken(token);
  
  if (!result.success) {
    return null;
  }
  
  return result.data;
}

/**
 * Middleware to require authentication for a WebSocket message handler
 * 
 * @param ws - The WebSocket connection
 * @param handler - The handler to execute if authenticated
 * @returns Handler result or sends error message
 */
export function requireAuth<T>(
  ws: ServerWebSocket<WSData>,
  handler: (ws: ServerWebSocket<AuthenticatedWSData>) => T
): T | void {
  if (!isAuthenticated(ws.data)) {
    ws.send(JSON.stringify({
      type: 'ERROR',
      payload: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      },
    }));
    return;
  }

  return handler(ws as ServerWebSocket<AuthenticatedWSData>);
}

/**
 * Extract user info from an authenticated request
 * For HTTP endpoints that need user context
 */
export async function getUserFromRequest(req: Request): Promise<User | null> {
  const authHeader = req.headers.get('Authorization');
  const token = extractBearerToken(authHeader);

  if (!token) {
    return null;
  }

  const result = await verify(token);
  
  if (!result.success) {
    return null;
  }

  return result.data;
}

/**
 * Authentication timeout - close connections that don't authenticate in time
 */
export const AUTH_TIMEOUT_MS = 30000; // 30 seconds

/**
 * Check if a pending connection has timed out
 */
export function hasAuthTimedOut(data: UnauthenticatedWSData): boolean {
  return Date.now() - data.connectedAt > AUTH_TIMEOUT_MS;
}
