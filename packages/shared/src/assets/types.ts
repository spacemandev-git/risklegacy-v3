/**
 * Asset type definitions for Risk Legacy game assets
 * 
 * These types represent the structure of game assets stored in YAML files
 * under the assets/ directory.
 */

// =============================================================================
// Deck and Card Types
// =============================================================================

/**
 * Deck metadata from deck.yaml files
 */
export interface YamlDeckMeta {
  readonly deck_name: string;
  readonly game: string;
  readonly sdf_version: string;
}

/**
 * Base card structure from cards.yaml files
 */
export interface YamlCard {
  readonly namespace: string;
  readonly imgPath?: string;
  readonly cardBack?: string;
  readonly data: Record<string, unknown>;
}

/**
 * Faction card definition
 */
export interface FactionCard extends YamlCard {
  readonly data: {
    readonly troop_img: string;
    readonly three_img: string;
    readonly hq_img: string;
    readonly name: string;
  };
}

/**
 * Power card definition
 */
export interface PowerCard extends YamlCard {
  readonly data: {
    readonly description: string;
    readonly type: 'starter' | 'unlocked';
    readonly color?: string;
  };
}

/**
 * Territory card definition
 */
export interface TerritoryCardDef extends YamlCard {
  readonly data: {
    readonly value: number;
    readonly continent: string;
    readonly symbol?: string;
  };
}

/**
 * Scar card definition
 */
export interface ScarCard extends YamlCard {
  readonly data: {
    readonly name: string;
    readonly description: string;
    readonly effect_type: string;
    readonly effect_value?: number;
  };
}

/**
 * Event card definition
 */
export interface EventCard extends YamlCard {
  readonly data: {
    readonly name: string;
    readonly description: string;
    readonly trigger?: string;
  };
}

/**
 * Mission card definition
 */
export interface MissionCardDef extends YamlCard {
  readonly data: {
    readonly name: string;
    readonly description: string;
    readonly reward_type: string;
    readonly reward_value: number;
  };
}

/**
 * Rule card definition
 */
export interface RuleCard extends YamlCard {
  readonly data: {
    readonly title: string;
    readonly text: string;
    readonly replaces?: string;
  };
}

// =============================================================================
// Pack Types
// =============================================================================

/**
 * Pack definition from unlocks.yaml
 */
export interface YamlPackDef {
  readonly id: string;
  readonly description: string;
}

/**
 * Loaded pack with all its contents
 * All deck properties are optional since packs may not contain all types
 */
export interface LoadedPack {
  readonly id: string;
  readonly description: string;
  readonly factions?: LoadedDeck<FactionCard> | undefined;
  readonly powers?: LoadedDeck<PowerCard> | undefined;
  readonly territories?: LoadedDeck<TerritoryCardDef> | undefined;
  readonly scars?: LoadedDeck<ScarCard> | undefined;
  readonly events?: LoadedDeck<EventCard> | undefined;
  readonly missions?: LoadedDeck<MissionCardDef> | undefined;
  readonly rules?: LoadedDeck<RuleCard> | undefined;
  readonly stickersheet?: LoadedDeck<YamlCard> | undefined;
}

/**
 * Loaded deck with metadata and cards
 */
export interface LoadedDeck<T extends YamlCard = YamlCard> {
  readonly deck: YamlDeckMeta;
  readonly cards: readonly T[];
}

// =============================================================================
// Registry Types
// =============================================================================

/**
 * Complete pack registry with all loaded packs
 */
export interface PackRegistry {
  readonly packs: ReadonlyMap<string, LoadedPack>;
  readonly allCards: ReadonlyMap<string, YamlCard>;
  readonly packOrder: readonly string[];
}

/**
 * Board topology file structure (for completeness)
 */
export interface BoardTopologyFile {
  readonly version: 'original' | 'advanced';
  readonly metadata: {
    readonly description: string;
    readonly totalTerritories: number;
    readonly lastUpdated: string;
  };
  readonly continents: readonly {
    readonly id: string;
    readonly name: string;
    readonly bonus: number;
    readonly color: string;
    readonly territories: readonly string[];
  }[];
  readonly territories: readonly {
    readonly id: string;
    readonly name: string;
    readonly continent: string;
    readonly adjacentTo: readonly string[];
  }[];
}
