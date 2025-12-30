/**
 * Game logic exports for @risklegacy/shared
 * 
 * This module contains core game mechanics:
 * - Board topology loading and adjacency validation
 * - Troop recruitment calculation
 * - Combat resolution
 * - Victory condition checking
 */

export const LOGIC_VERSION = '0.1.0';

// Board topology and adjacency
export * from './board.js';

// Troop recruitment
export * from './recruitment.js';

// Combat resolution
export * from './combat.js';

// Victory conditions
export * from './victory.js';
