/**
 * Session Management
 * 
 * Manages session tokens for WebSocket reconnection support.
 * Allows users to reconnect and resume their position in games/lobbies.
 */

// Session token message creation will be handled by auth handlers

/**
 * Session data stored for reconnection
 */
export interface SessionData {
  userId: string;
  username: string;
  email: string;
  roomId: string | null;
  roomType: 'lobby' | 'game' | null;
  isSpectator: boolean;
  createdAt: number;
  lastSeen: number;
}

/**
 * Session store with expiry
 */
class SessionStore {
  private sessions = new Map<string, SessionData>();
  private userSessions = new Map<string, string>(); // userId -> sessionToken
  
  /** Session expiry time (5 minutes for reconnection window) */
  private readonly EXPIRY_MS = 5 * 60 * 1000;
  
  /** Cleanup interval */
  private cleanupInterval: Timer | null = null;

  constructor() {
    // Start cleanup interval
    this.startCleanup();
  }

  /**
   * Generate a session token
   */
  private generateToken(): string {
    const randomBytes = new Uint8Array(32);
    crypto.getRandomValues(randomBytes);
    return Array.from(randomBytes)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  /**
   * Create a new session
   */
  createSession(
    userId: string,
    username: string,
    email: string,
    roomId: string | null = null,
    roomType: 'lobby' | 'game' | null = null,
    isSpectator: boolean = false
  ): string {
    // Remove any existing session for this user
    const existingToken = this.userSessions.get(userId);
    if (existingToken) {
      this.sessions.delete(existingToken);
    }

    const token = this.generateToken();
    const now = Date.now();

    const session: SessionData = {
      userId,
      username,
      email,
      roomId,
      roomType,
      isSpectator,
      createdAt: now,
      lastSeen: now,
    };

    this.sessions.set(token, session);
    this.userSessions.set(userId, token);

    return token;
  }

  /**
   * Get session by token
   */
  getSession(token: string): SessionData | null {
    const session = this.sessions.get(token);
    if (!session) return null;

    // Check if expired
    if (Date.now() - session.lastSeen > this.EXPIRY_MS) {
      this.deleteSession(token);
      return null;
    }

    return session;
  }

  /**
   * Update session room info
   */
  updateSessionRoom(
    token: string,
    roomId: string | null,
    roomType: 'lobby' | 'game' | null,
    isSpectator: boolean = false
  ): boolean {
    const session = this.sessions.get(token);
    if (!session) return false;

    session.roomId = roomId;
    session.roomType = roomType;
    session.isSpectator = isSpectator;
    session.lastSeen = Date.now();

    return true;
  }

  /**
   * Update last seen timestamp
   */
  touchSession(token: string): boolean {
    const session = this.sessions.get(token);
    if (!session) return false;

    session.lastSeen = Date.now();
    return true;
  }

  /**
   * Delete a session
   */
  deleteSession(token: string): boolean {
    const session = this.sessions.get(token);
    if (!session) return false;

    this.userSessions.delete(session.userId);
    this.sessions.delete(token);
    return true;
  }

  /**
   * Delete session by user ID
   */
  deleteUserSession(userId: string): boolean {
    const token = this.userSessions.get(userId);
    if (!token) return false;

    this.sessions.delete(token);
    this.userSessions.delete(userId);
    return true;
  }

  /**
   * Get session token for a user
   */
  getUserSessionToken(userId: string): string | null {
    return this.userSessions.get(userId) || null;
  }

  /**
   * Check if user has an active session
   */
  hasActiveSession(userId: string): boolean {
    const token = this.userSessions.get(userId);
    if (!token) return false;

    const session = this.sessions.get(token);
    if (!session) return false;

    return Date.now() - session.lastSeen <= this.EXPIRY_MS;
  }

  /**
   * Get all active sessions count
   */
  getActiveSessionCount(): number {
    return this.sessions.size;
  }

  /**
   * Start cleanup interval
   */
  private startCleanup(): void {
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 60 * 1000); // Every minute
  }

  /**
   * Stop cleanup interval
   */
  stopCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  /**
   * Clean up expired sessions
   */
  cleanup(): number {
    const now = Date.now();
    let cleaned = 0;

    for (const [token, session] of this.sessions) {
      if (now - session.lastSeen > this.EXPIRY_MS) {
        this.userSessions.delete(session.userId);
        this.sessions.delete(token);
        cleaned++;
      }
    }

    return cleaned;
  }
}

// Export singleton
export const sessionStore = new SessionStore();

// =============================================================================
// Session Token Helpers
// =============================================================================



/**
 * Reconnection info for a session
 */
export interface ReconnectionInfo {
  sessionToken: string;
  roomId: string | null;
  roomType: 'lobby' | 'game' | null;
  isSpectator: boolean;
}

/**
 * Get reconnection info from session
 */
export function getReconnectionInfo(token: string): ReconnectionInfo | null {
  const session = sessionStore.getSession(token);
  if (!session) return null;

  return {
    sessionToken: token,
    roomId: session.roomId,
    roomType: session.roomType,
    isSpectator: session.isSpectator,
  };
}
