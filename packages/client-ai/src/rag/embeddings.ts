/**
 * Embeddings Module
 *
 * Converts game events and queries into embeddings for RAG.
 * Can use local models or API-based embeddings.
 */

import type { GameAction, TerritoryId, PlayerId } from '@risklegacy/shared';
import type { ObservedGameState } from '../observer.js';
import type { GameMemory } from './database.js';

/**
 * Game event types for memory creation
 */
export type GameEventType =
	| 'attack'
	| 'capture'
	| 'defend'
	| 'betray_alliance'
	| 'form_alliance'
	| 'help_ally'
	| 'eliminate_player'
	| 'use_missile'
	| 'steal_cards'
	| 'block_expansion'
	| 'ignore_threat'
	| 'strategic_retreat';

/**
 * Create a memory from a game event
 */
export function createMemoryFromEvent(
	gameId: string,
	turnNumber: number,
	event: {
		type: GameEventType;
		playerId: PlayerId;
		targetPlayerId?: PlayerId;
		territories?: TerritoryId[];
		context?: string;
		outcome?: string;
	}
): GameMemory {
	const id = `${gameId}-${turnNumber}-${event.playerId}-${Date.now()}`;

	const actionDescriptions: Record<GameEventType, string> = {
		attack: 'attacked',
		capture: 'captured territory from',
		defend: 'defended against',
		betray_alliance: 'betrayed alliance with',
		form_alliance: 'formed alliance with',
		help_ally: 'helped',
		eliminate_player: 'eliminated',
		use_missile: 'used missile against',
		steal_cards: 'stole cards from',
		block_expansion: 'blocked expansion of',
		ignore_threat: 'ignored threat from',
		strategic_retreat: 'retreated from'
	};

	const sentimentMap: Record<GameEventType, 'positive' | 'negative' | 'neutral'> = {
		attack: 'negative',
		capture: 'negative',
		defend: 'neutral',
		betray_alliance: 'negative',
		form_alliance: 'positive',
		help_ally: 'positive',
		eliminate_player: 'negative',
		use_missile: 'negative',
		steal_cards: 'negative',
		block_expansion: 'negative',
		ignore_threat: 'neutral',
		strategic_retreat: 'neutral'
	};

	const memory: GameMemory = {
		id,
		gameId,
		turnNumber,
		playerId: event.playerId,
		action: actionDescriptions[event.type],
		context: event.context || buildContext(event),
		outcome: event.outcome || 'Unknown outcome',
		sentiment: sentimentMap[event.type],
		timestamp: new Date()
	};

	if (event.targetPlayerId) {
		memory.targetPlayerId = event.targetPlayerId;
	}

	return memory;
}

/**
 * Build context string from event data
 */
function buildContext(event: {
	type: GameEventType;
	territories?: TerritoryId[];
}): string {
	const parts: string[] = [];

	if (event.territories && event.territories.length > 0) {
		parts.push(`Territories involved: ${event.territories.join(', ')}`);
	}

	switch (event.type) {
		case 'betray_alliance':
			parts.push('This was an unexpected attack after appearing cooperative');
			break;
		case 'form_alliance':
			parts.push('Players agreed to cooperate against a common threat');
			break;
		case 'eliminate_player':
			parts.push('Player was completely removed from the game');
			break;
		case 'use_missile':
			parts.push('A powerful one-time weapon was used');
			break;
	}

	return parts.join('. ') || 'No additional context';
}

/**
 * Create memories from a game action
 */
export function createMemoriesFromAction(
	gameId: string,
	turnNumber: number,
	playerId: PlayerId,
	action: GameAction,
	state: ObservedGameState,
	result?: { success: boolean; territoryCaptured?: boolean; playerEliminated?: PlayerId }
): GameMemory[] {
	const memories: GameMemory[] = [];

	switch (action.type) {
		case 'attack': {
			const defender = state.territories.get(action.to)?.owner;
			if (defender) {
				const eventType: GameEventType = result?.territoryCaptured ? 'capture' : 'attack';
				memories.push(createMemoryFromEvent(gameId, turnNumber, {
					type: eventType,
					playerId,
					targetPlayerId: defender,
					territories: [action.from, action.to],
					outcome: result?.territoryCaptured
						? `Captured ${action.to}`
						: `Attack on ${action.to} repelled`
				}));

				if (result?.playerEliminated) {
					memories.push(createMemoryFromEvent(gameId, turnNumber, {
						type: 'eliminate_player',
						playerId,
						targetPlayerId: result.playerEliminated,
						outcome: `${result.playerEliminated} was eliminated from the game`
					}));
				}
			}
			break;
		}

		case 'use_missile': {
			// Missiles are used in combat context
			memories.push(createMemoryFromEvent(gameId, turnNumber, {
				type: 'use_missile',
				playerId,
				context: `Missile used for ${action.target}`,
				outcome: 'Missile provided combat advantage'
			}));
			break;
		}
	}

	return memories;
}

/**
 * Analyze game state for implicit events (like blocking expansion)
 */
export function analyzeStateForEvents(
	_gameId: string,
	_turnNumber: number,
	playerId: PlayerId,
	previousState: ObservedGameState | null,
	currentState: ObservedGameState
): GameMemory[] {
	const memories: GameMemory[] = [];

	if (!previousState) return memories;

	// Detect blocking behavior
	// If player fortified borders against a specific player
	const myTerritories = [...currentState.territories.values()]
		.filter(t => t.owner === playerId);

	const previousTroopCounts = new Map<TerritoryId, number>();
	for (const [id, t] of previousState.territories) {
		if (t.owner === playerId) {
			previousTroopCounts.set(id, t.troops);
		}
	}

	// Check for significant troop buildups on borders
	for (const territory of myTerritories) {
		const prevTroops = previousTroopCounts.get(territory.territoryId) || 0;
		const troopIncrease = territory.troops - prevTroops;

		if (troopIncrease >= 5) {
			// Significant buildup - check who's adjacent
			// Note: Would need board topology for this
			// For now, just log as general fortification
		}
	}

	return memories;
}

/**
 * Generate a query string for finding relevant memories
 */
export function generateQuery(
	context: {
		situation: 'planning_attack' | 'defending' | 'recruiting' | 'maneuver' | 'general';
		targetPlayerId?: PlayerId;
		territoryId?: TerritoryId;
	}
): string {
	const parts: string[] = [];

	switch (context.situation) {
		case 'planning_attack':
			if (context.targetPlayerId) {
				parts.push(`History with ${context.targetPlayerId}`);
				parts.push(`Previous attacks against ${context.targetPlayerId}`);
				parts.push(`${context.targetPlayerId} betrayal alliance trust`);
			}
			break;

		case 'defending':
			if (context.targetPlayerId) {
				parts.push(`${context.targetPlayerId} attack patterns`);
				parts.push(`How ${context.targetPlayerId} behaves in combat`);
			}
			break;

		case 'recruiting':
			parts.push('Strategic territory importance');
			parts.push('Previous successful defenses');
			break;

		case 'maneuver':
			parts.push('Troop positioning strategies');
			parts.push('Border security');
			break;

		case 'general':
			parts.push('Recent game events');
			parts.push('Player relationships');
			break;
	}

	return parts.join(' ');
}
