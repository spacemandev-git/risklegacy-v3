/**
 * YAML parser utilities for Risk Legacy asset files
 * 
 * Handles parsing of deck.yaml and cards.yaml files which use
 * `---` as a document separator for multiple cards.
 */

import YAML from 'yaml';
import type { YamlDeckMeta, YamlCard } from './types.js';

/**
 * Parse a YAML string into a JavaScript object
 */
export function parseYaml<T = unknown>(content: string): T {
  return YAML.parse(content) as T;
}

/**
 * Parse a deck.yaml file
 */
export function parseDeckFile(content: string): YamlDeckMeta {
  const parsed = parseYaml<Record<string, string>>(content);
  
  return {
    deck_name: parsed.deck_name ?? '',
    game: parsed.game ?? '',
    sdf_version: parsed.sdf_version ?? '',
  };
}

/**
 * Parse a cards.yaml file with multiple documents
 * Cards are separated by `---` in the YAML file
 */
export function parseCardsFile<T extends YamlCard = YamlCard>(
  content: string
): T[] {
  const cards: T[] = [];
  
  try {
    // Use YAML.parseAllDocuments for multi-document files
    const docs = YAML.parseAllDocuments(content);
    
    for (const doc of docs) {
      if (doc.errors.length > 0) {
        console.warn('YAML document has errors:', doc.errors);
        continue;
      }
      
      const parsed = doc.toJS() as T;
      if (parsed && typeof parsed === 'object' && 'namespace' in parsed) {
        cards.push(parsed);
      }
    }
  } catch (error) {
    console.warn('Failed to parse YAML documents:', error);
  }
  
  return cards;
}

/**
 * Parse the unlocks.yaml file
 */
export function parseUnlocksFile(
  content: string
): { packs: Record<string, { description: string }> } {
  const parsed = parseYaml<{ packs: Record<string, { description: string }> }>(content);
  return parsed;
}

/**
 * Extract pack ID from a namespace
 * e.g., "khan_1.powers.base.risklegacy.spacemandev" -> "base"
 */
export function extractPackIdFromNamespace(namespace: string): string {
  const parts = namespace.split('.');
  // Format: cardname.category.packid.game.author
  if (parts.length >= 3) {
    return parts[2]!;
  }
  return 'unknown';
}

/**
 * Extract category from a namespace
 * e.g., "khan_1.powers.base.risklegacy.spacemandev" -> "powers"
 */
export function extractCategoryFromNamespace(namespace: string): string {
  const parts = namespace.split('.');
  // Format: cardname.category.packid.game.author
  if (parts.length >= 2) {
    return parts[1]!;
  }
  return 'unknown';
}

/**
 * Extract card name from a namespace
 * e.g., "khan_1.powers.base.risklegacy.spacemandev" -> "khan_1"
 */
export function extractCardNameFromNamespace(namespace: string): string {
  const parts = namespace.split('.');
  if (parts.length >= 1) {
    return parts[0]!;
  }
  return namespace;
}

/**
 * Validate a deck definition
 */
export function validateDeckDefinition(deck: YamlDeckMeta): string[] {
  const errors: string[] = [];
  
  if (!deck.deck_name) {
    errors.push('Missing deck_name');
  }
  if (!deck.game) {
    errors.push('Missing game');
  }
  if (!deck.sdf_version) {
    errors.push('Missing sdf_version');
  }
  
  return errors;
}

/**
 * Validate a card definition
 */
export function validateCardDefinition(card: YamlCard): string[] {
  const errors: string[] = [];
  
  if (!card.namespace) {
    errors.push('Missing namespace');
  }
  if (!card.data || typeof card.data !== 'object') {
    errors.push('Missing or invalid data');
  }
  
  return errors;
}
