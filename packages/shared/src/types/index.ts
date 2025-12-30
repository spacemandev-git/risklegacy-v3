/**
 * Type exports for @risklegacy/shared
 * 
 * This module contains all shared type definitions:
 * - Entity types (Territory, Continent, Faction, Player, etc.)
 * - Message types (WebSocket client/server messages)
 * - Game state types (GameState, TurnPhase, CombatState)
 * - API types (auth, lobby, game actions)
 */

// Core game entities
export * from './entities.js';

// Game state and actions
export * from './game-state.js';

// WebSocket messages
export * from './messages.js';

// API types (auth, lobby, campaign)
export * from './api.js';
