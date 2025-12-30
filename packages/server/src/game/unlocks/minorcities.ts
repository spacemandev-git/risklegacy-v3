/**
 * Minor Cities Pack Mechanics
 * 
 * Unlock condition: When all 9 minor cities have been founded.
 * 
 * Contents:
 * - Draft system (20 draft cards)
 * - 3 Biohazard scar cards
 * - 7 Event cards
 * - Rules stickers for the rulebook
 */

import type { DraftCard, DraftState, BiohazardEffect } from './types.js';

// =============================================================================
// Draft Card Definitions
// =============================================================================

/**
 * The 20 draft cards with their values
 * These determine starting conditions based on draft order
 */
export const DRAFT_CARDS: DraftCard[] = [
  // First tier - balanced
  { id: 'draft-1', startingTroops: 8, coinCards: 0, factionOrder: 1, locationOrder: 10 },
  { id: 'draft-2', startingTroops: 8, coinCards: 0, factionOrder: 2, locationOrder: 9 },
  { id: 'draft-3', startingTroops: 8, coinCards: 0, factionOrder: 3, locationOrder: 8 },
  { id: 'draft-4', startingTroops: 8, coinCards: 0, factionOrder: 4, locationOrder: 7 },
  
  // Second tier - more troops, worse position
  { id: 'draft-5', startingTroops: 10, coinCards: 0, factionOrder: 5, locationOrder: 6 },
  { id: 'draft-6', startingTroops: 10, coinCards: 0, factionOrder: 6, locationOrder: 5 },
  { id: 'draft-7', startingTroops: 10, coinCards: 0, factionOrder: 7, locationOrder: 4 },
  { id: 'draft-8', startingTroops: 10, coinCards: 0, factionOrder: 8, locationOrder: 3 },
  
  // Third tier - coin cards
  { id: 'draft-9', startingTroops: 8, coinCards: 1, factionOrder: 9, locationOrder: 2 },
  { id: 'draft-10', startingTroops: 8, coinCards: 1, factionOrder: 10, locationOrder: 1 },
  { id: 'draft-11', startingTroops: 10, coinCards: 1, factionOrder: 11, locationOrder: 20 },
  { id: 'draft-12', startingTroops: 10, coinCards: 1, factionOrder: 12, locationOrder: 19 },
  
  // Fourth tier - high troops
  { id: 'draft-13', startingTroops: 12, coinCards: 0, factionOrder: 13, locationOrder: 18 },
  { id: 'draft-14', startingTroops: 12, coinCards: 0, factionOrder: 14, locationOrder: 17 },
  { id: 'draft-15', startingTroops: 12, coinCards: 0, factionOrder: 15, locationOrder: 16 },
  { id: 'draft-16', startingTroops: 12, coinCards: 0, factionOrder: 16, locationOrder: 15 },
  
  // Fifth tier - mixed high
  { id: 'draft-17', startingTroops: 10, coinCards: 2, factionOrder: 17, locationOrder: 14 },
  { id: 'draft-18', startingTroops: 10, coinCards: 2, factionOrder: 18, locationOrder: 13 },
  { id: 'draft-19', startingTroops: 12, coinCards: 1, factionOrder: 19, locationOrder: 12 },
  { id: 'draft-20', startingTroops: 12, coinCards: 1, factionOrder: 20, locationOrder: 11 },
];

// =============================================================================
// Draft System
// =============================================================================

/**
 * Initialize draft state for a game
 */
export function initializeDraftState(_playerIds: string[]): DraftState {
  return {
    availableCards: [...DRAFT_CARDS],
    draftedCards: new Map(),
    phase: 'rolling',
    draftOrder: [],
    currentDrafterIndex: 0,
  };
}

/**
 * Set draft order based on dice rolls
 * Players roll and the order is highest to lowest
 */
export function setDraftOrder(
  state: DraftState,
  playerRolls: Map<string, number>
): DraftState {
  // Sort players by roll (highest first)
  const sortedPlayers = Array.from(playerRolls.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([playerId]) => playerId);
  
  return {
    ...state,
    draftOrder: sortedPlayers,
    phase: 'drafting',
    currentDrafterIndex: 0,
  };
}

/**
 * Draft a card for the current player
 */
export function draftCard(
  state: DraftState,
  cardId: string
): { success: boolean; state: DraftState; error?: string } {
  if (state.phase !== 'drafting') {
    return { success: false, state, error: 'Not in drafting phase' };
  }
  
  const currentPlayerId = state.draftOrder[state.currentDrafterIndex];
  if (!currentPlayerId) {
    return { success: false, state, error: 'No current drafter' };
  }
  
  const cardIndex = state.availableCards.findIndex(c => c.id === cardId);
  if (cardIndex === -1) {
    return { success: false, state, error: 'Card not available' };
  }
  
  const card = state.availableCards[cardIndex]!;
  
  // Remove card from available
  const newAvailable = [...state.availableCards];
  newAvailable.splice(cardIndex, 1);
  
  // Add to player's drafted cards
  const newDrafted = new Map(state.draftedCards);
  newDrafted.set(currentPlayerId, card);
  
  // Move to next drafter or next phase
  const nextIndex = state.currentDrafterIndex + 1;
  const allDrafted = nextIndex >= state.draftOrder.length;
  
  return {
    success: true,
    state: {
      ...state,
      availableCards: newAvailable,
      draftedCards: newDrafted,
      currentDrafterIndex: allDrafted ? 0 : nextIndex,
      phase: allDrafted ? 'faction_selection' : 'drafting',
    },
  };
}

/**
 * Get the current drafter's player ID
 */
export function getCurrentDrafter(state: DraftState): string | null {
  if (state.phase === 'rolling' || state.phase === 'complete') {
    return null;
  }
  return state.draftOrder[state.currentDrafterIndex] || null;
}

/**
 * Get faction selection order based on drafted cards
 */
export function getFactionSelectionOrder(state: DraftState): string[] {
  const entries = Array.from(state.draftedCards.entries());
  // Sort by factionOrder (lowest first = picks first)
  entries.sort((a, b) => a[1].factionOrder - b[1].factionOrder);
  return entries.map(([playerId]) => playerId);
}

/**
 * Get location selection order based on drafted cards
 */
export function getLocationSelectionOrder(state: DraftState): string[] {
  const entries = Array.from(state.draftedCards.entries());
  // Sort by locationOrder (lowest first = picks first)
  entries.sort((a, b) => a[1].locationOrder - b[1].locationOrder);
  return entries.map(([playerId]) => playerId);
}

/**
 * Get starting troops for a player based on their draft card
 */
export function getStartingTroops(state: DraftState, playerId: string): number {
  const card = state.draftedCards.get(playerId);
  return card?.startingTroops ?? 8; // Default to 8 if no card
}

/**
 * Get starting coin cards for a player based on their draft card
 */
export function getStartingCoinCards(state: DraftState, playerId: string): number {
  const card = state.draftedCards.get(playerId);
  return card?.coinCards ?? 0;
}

/**
 * Advance draft to faction selection phase
 */
export function advanceToFactionSelection(state: DraftState): DraftState {
  if (state.phase !== 'drafting') {
    return state;
  }
  
  return {
    ...state,
    phase: 'faction_selection',
    currentDrafterIndex: 0,
  };
}

/**
 * Advance draft to location selection phase
 */
export function advanceToLocationSelection(state: DraftState): DraftState {
  if (state.phase !== 'faction_selection') {
    return state;
  }
  
  return {
    ...state,
    phase: 'location_selection',
    currentDrafterIndex: 0,
  };
}

/**
 * Complete the draft
 */
export function completeDraft(state: DraftState): DraftState {
  return {
    ...state,
    phase: 'complete',
  };
}

// =============================================================================
// Biohazard Scar Effects
// =============================================================================

/**
 * Get biohazard effect for a territory
 */
export function getBiohazardEffect(territoryId: string): BiohazardEffect {
  return {
    territoryId,
    preventRecruit: true,
    maneuverPenalty: 1,
  };
}

/**
 * Check if a territory has a biohazard scar
 */
export function isBiohazardTerritory(
  territoryScars: Map<string, string>,
  territoryId: string
): boolean {
  return territoryScars.get(territoryId) === 'biohazard';
}

/**
 * Get all biohazard territories
 */
export function getBiohazardTerritories(
  territoryScars: Map<string, string>
): string[] {
  const biohazardTerritories: string[] = [];
  for (const [territoryId, scarType] of territoryScars) {
    if (scarType === 'biohazard') {
      biohazardTerritories.push(territoryId);
    }
  }
  return biohazardTerritories;
}

/**
 * Check if troops can be recruited to a territory
 */
export function canRecruitToTerritory(
  territoryScars: Map<string, string>,
  territoryId: string
): boolean {
  // Cannot recruit to biohazard territories
  return !isBiohazardTerritory(territoryScars, territoryId);
}

/**
 * Get maneuver cost penalty for a territory
 */
export function getManeuverPenalty(
  territoryScars: Map<string, string>,
  territoryId: string
): number {
  if (isBiohazardTerritory(territoryScars, territoryId)) {
    return 1; // +1 troop cost to maneuver through
  }
  return 0;
}

/**
 * Calculate total maneuver cost through a path
 */
export function calculateManeuverPathCost(
  territoryScars: Map<string, string>,
  path: string[]
): number {
  let cost = 0;
  for (const territoryId of path) {
    cost += getManeuverPenalty(territoryScars, territoryId);
  }
  return cost;
}

// =============================================================================
// Event Cards (Minor Cities Pack)
// =============================================================================

export interface MinorCitiesEvent {
  id: string;
  name: string;
  description: string;
  effect: MinorCitiesEventEffect;
}

export type MinorCitiesEventEffect =
  | { type: 'control_the_people'; bonus: 'troop' | 'card' }
  | { type: 'fortify'; territoryType: 'city' }
  | { type: 'resistance'; penalty: 'troop_loss' }
  | { type: 'riots'; effect: 'lose_control' };

export const MINOR_CITIES_EVENTS: MinorCitiesEvent[] = [
  {
    id: 'control_the_people_1',
    name: 'Control the People',
    description: 'Each player controlling a city gains 1 extra troop',
    effect: { type: 'control_the_people', bonus: 'troop' },
  },
  {
    id: 'control_the_people_2',
    name: 'Control the People',
    description: 'Each player controlling a city gains 1 extra troop',
    effect: { type: 'control_the_people', bonus: 'troop' },
  },
  {
    id: 'fortify_1',
    name: 'Fortify',
    description: 'All cities provide +1 defense this turn',
    effect: { type: 'fortify', territoryType: 'city' },
  },
  {
    id: 'fortify_2',
    name: 'Fortify',
    description: 'All cities provide +1 defense this turn',
    effect: { type: 'fortify', territoryType: 'city' },
  },
  {
    id: 'resistance_1',
    name: 'Resistance',
    description: 'Remove 1 troop from each biohazard territory you control',
    effect: { type: 'resistance', penalty: 'troop_loss' },
  },
  {
    id: 'resistance_2',
    name: 'Resistance',
    description: 'Remove 1 troop from each biohazard territory you control',
    effect: { type: 'resistance', penalty: 'troop_loss' },
  },
  {
    id: 'riots',
    name: 'Riots',
    description: 'Each player must choose one minor city they control to become unoccupied',
    effect: { type: 'riots', effect: 'lose_control' },
  },
];
