/**
 * Asset loading exports for @risklegacy/shared
 * 
 * This module contains utilities for loading game assets:
 * - YAML parser for deck/card files
 * - Pack loader for all unlocks
 * - Asset type definitions
 */

export const ASSETS_VERSION = '0.1.0';

// Types
export * from './types.js';

// YAML parsing utilities
export * from './yaml-parser.js';

// Pack loader
export * from './pack-loader.js';

// Board loader (convenience re-export)
import type { BoardTopology } from '../types/entities.js';

/**
 * Load board topology from a JSON file path
 */
export async function loadBoardTopologyFile(path: string): Promise<BoardTopology> {
  if (typeof Bun !== 'undefined') {
    const file = Bun.file(path);
    return file.json() as Promise<BoardTopology>;
  }
  
  // Fallback for Node.js
  const fs = await import('fs/promises');
  const content = await fs.readFile(path, 'utf-8');
  return JSON.parse(content) as BoardTopology;
}
