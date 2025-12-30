/**
 * Heartbeat System
 * 
 * Manages connection health through ping/pong mechanism.
 * Detects and cleans up dead connections.
 */

import type { ServerWebSocket } from 'bun';
import type { WSData } from '../auth/middleware.js';
import { connectionManager } from './connection-manager.js';

/**
 * Heartbeat configuration
 */
export interface HeartbeatConfig {
  /** Interval between heartbeat checks (ms) */
  interval: number;
  /** Time after which a connection is considered dead (ms) */
  timeout: number;
  /** Whether to enable heartbeat */
  enabled: boolean;
}

/**
 * Default heartbeat configuration
 */
export const DEFAULT_HEARTBEAT_CONFIG: HeartbeatConfig = {
  interval: 30 * 1000,    // 30 seconds
  timeout: 90 * 1000,     // 90 seconds (3 missed heartbeats)
  enabled: true,
};

/**
 * Heartbeat Manager
 * Monitors connection health and cleans up dead connections.
 */
class HeartbeatManager {
  private config: HeartbeatConfig = DEFAULT_HEARTBEAT_CONFIG;
  private intervalId: Timer | null = null;
  private isRunning = false;

  /**
   * Start the heartbeat system
   */
  start(config?: Partial<HeartbeatConfig>): void {
    if (this.isRunning) {
      console.warn('Heartbeat already running');
      return;
    }

    if (config) {
      this.config = { ...this.config, ...config };
    }

    if (!this.config.enabled) {
      console.log('Heartbeat disabled');
      return;
    }

    this.isRunning = true;
    this.intervalId = setInterval(() => {
      this.check();
    }, this.config.interval);

    console.log(`Heartbeat started (interval: ${this.config.interval}ms, timeout: ${this.config.timeout}ms)`);
  }

  /**
   * Stop the heartbeat system
   */
  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    console.log('Heartbeat stopped');
  }

  /**
   * Check all connections and clean up dead ones
   */
  check(): { checked: number; closed: number } {
    const inactive = connectionManager.getInactiveConnections(this.config.timeout);
    
    let closed = 0;
    for (const ws of inactive) {
      try {
        const entry = connectionManager.getConnection(ws);
        console.log(`Closing inactive connection: ${entry?.username || 'unknown'}`);
        
        ws.close(1000, 'Connection timeout');
        connectionManager.removeConnection(ws);
        closed++;
      } catch (error) {
        // Connection may already be closed
        connectionManager.removeConnection(ws);
        closed++;
      }
    }

    const stats = connectionManager.getStats();
    
    if (closed > 0) {
      console.log(`Heartbeat: closed ${closed} inactive connections. Active: ${stats.totalConnections}`);
    }

    return {
      checked: stats.totalConnections,
      closed,
    };
  }

  /**
   * Get current configuration
   */
  getConfig(): HeartbeatConfig {
    return { ...this.config };
  }

  /**
   * Check if heartbeat is running
   */
  isActive(): boolean {
    return this.isRunning;
  }
}

// Export singleton
export const heartbeatManager = new HeartbeatManager();

// =============================================================================
// Connection Health Helpers
// =============================================================================

/**
 * Mark a connection as alive (called when receiving any message)
 */
export function markConnectionAlive(ws: ServerWebSocket<WSData>): void {
  connectionManager.updateActivity(ws);
}

/**
 * Get connection health status
 */
export function getConnectionHealth(ws: ServerWebSocket<WSData>): {
  connected: boolean;
  lastActivity: number;
  isStale: boolean;
} {
  const entry = connectionManager.getConnection(ws);
  if (!entry) {
    return { connected: false, lastActivity: 0, isStale: true };
  }

  const config = heartbeatManager.getConfig();
  const now = Date.now();
  
  return {
    connected: true,
    lastActivity: entry.lastActivity,
    isStale: now - entry.lastActivity > config.timeout,
  };
}
