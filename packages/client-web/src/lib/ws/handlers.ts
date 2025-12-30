/**
 * WebSocket Message Handlers
 *
 * Pre-configured handler factories for common server message types.
 * These provide convenience wrappers around the low-level WebSocket client.
 */

import { ws } from './store.js';
import type { Unsubscribe } from './types.js';
import type {
	LobbyState,
	LobbySummary,
	ChatMessage,
	PlayerView,
	SpectatorView,
	CombatRound
} from '@risklegacy/shared';

// =============================================================================
// Lobby Handlers
// =============================================================================

/**
 * Subscribe to lobby state updates
 */
export function onLobbyUpdated(handler: (lobby: LobbyState) => void): Unsubscribe {
	return ws.on('LOBBY_UPDATED', (msg) => handler(msg.payload.lobby));
}

/**
 * Subscribe to lobby created events
 */
export function onLobbyCreated(handler: (lobby: LobbyState) => void): Unsubscribe {
	return ws.on('LOBBY_CREATED', (msg) => handler(msg.payload.lobby));
}

/**
 * Subscribe to lobby list updates
 */
export function onLobbyList(handler: (lobbies: readonly LobbySummary[]) => void): Unsubscribe {
	return ws.on('LOBBY_LIST', (msg) => handler(msg.payload.lobbies));
}

/**
 * Subscribe to player joined lobby events
 */
export function onPlayerJoinedLobby(
	handler: (data: { playerId: string; username: string; isSpectator: boolean }) => void
): Unsubscribe {
	return ws.on('PLAYER_JOINED_LOBBY', (msg) => handler(msg.payload));
}

/**
 * Subscribe to player left lobby events
 */
export function onPlayerLeftLobby(
	handler: (data: { playerId: string; username: string; reason: string }) => void
): Unsubscribe {
	return ws.on('PLAYER_LEFT_LOBBY', (msg) => handler(msg.payload));
}

/**
 * Subscribe to player ready state changes
 */
export function onPlayerReadyChanged(
	handler: (data: { playerId: string; ready: boolean }) => void
): Unsubscribe {
	return ws.on('PLAYER_READY_CHANGED', (msg) => handler(msg.payload));
}

/**
 * Subscribe to chat messages
 */
export function onChatReceived(handler: (message: ChatMessage) => void): Unsubscribe {
	return ws.on('CHAT_RECEIVED', (msg) => handler(msg.payload.message));
}

/**
 * Subscribe to game starting events
 */
export function onGameStarting(
	handler: (data: { gameId: string; countdown: number }) => void
): Unsubscribe {
	return ws.on('GAME_STARTING', (msg) => handler(msg.payload));
}

// =============================================================================
// Game State Handlers
// =============================================================================

/**
 * Subscribe to game state updates
 */
export function onGameState(
	handler: (data: { view: PlayerView | SpectatorView; isSpectator: boolean }) => void
): Unsubscribe {
	return ws.on('GAME_STATE', (msg) => handler(msg.payload));
}

/**
 * Subscribe to turn changed events
 */
export function onTurnChanged(
	handler: (data: {
		playerId: string;
		username: string;
		turnNumber: number;
		turnPhase: string;
	}) => void
): Unsubscribe {
	return ws.on('TURN_CHANGED', (msg) => handler(msg.payload));
}

/**
 * Subscribe to action result events
 */
export function onActionResult(
	handler: (data: { success: boolean; error?: string; action: unknown }) => void
): Unsubscribe {
	return ws.on('ACTION_RESULT', (msg) => handler(msg.payload));
}

// =============================================================================
// Combat Handlers
// =============================================================================

/**
 * Subscribe to combat started events
 */
export function onCombatStarted(
	handler: (data: {
		attackerId: string;
		defenderId: string;
		attackingFrom: string;
		defending: string;
		attackerTroops: number;
		defenderTroops: number;
	}) => void
): Unsubscribe {
	return ws.on('COMBAT_STARTED', (msg) => handler(msg.payload));
}

/**
 * Subscribe to dice rolled events
 */
export function onDiceRolled(handler: (round: CombatRound) => void): Unsubscribe {
	return ws.on('DICE_ROLLED', (msg) => handler(msg.payload.round));
}

/**
 * Subscribe to combat ended events
 */
export function onCombatEnded(
	handler: (result: {
		winner: 'attacker' | 'defender';
		territoryCaptured: boolean;
		attackerLosses: number;
		defenderLosses: number;
	}) => void
): Unsubscribe {
	return ws.on('COMBAT_ENDED', (msg) => handler(msg.payload.result));
}

/**
 * Subscribe to territory captured events
 */
export function onTerritoryCaptured(
	handler: (data: {
		territoryId: string;
		territoryName: string;
		fromPlayerId: string;
		toPlayerId: string;
	}) => void
): Unsubscribe {
	return ws.on('TERRITORY_CAPTURED', (msg) => handler(msg.payload));
}

// =============================================================================
// Victory & Legacy Handlers
// =============================================================================

/**
 * Subscribe to player eliminated events
 */
export function onPlayerEliminated(
	handler: (data: {
		playerId: string;
		username: string;
		eliminatedBy: string;
		canRejoin: boolean;
	}) => void
): Unsubscribe {
	return ws.on('PLAYER_ELIMINATED', (msg) => handler(msg.payload));
}

/**
 * Subscribe to victory events
 */
export function onVictory(
	handler: (data: {
		winnerId: string;
		winnerUsername: string;
		stars: number;
		gameNumber: number;
	}) => void
): Unsubscribe {
	return ws.on('VICTORY', (msg) => handler(msg.payload));
}

/**
 * Subscribe to pack unlocked events
 */
export function onPackUnlocked(
	handler: (data: { packId: string; packName: string; condition: string }) => void
): Unsubscribe {
	return ws.on('PACK_UNLOCKED', (msg) => handler(msg.payload));
}

/**
 * Subscribe to legacy phase events
 */
export function onLegacyPhase(
	handler: (data: {
		winnerId: string;
		winnerOptions: readonly { type: string; description: string; available: boolean }[];
		otherPlayerOptions: readonly { type: string; description: string; available: boolean }[];
	}) => void
): Unsubscribe {
	return ws.on('LEGACY_PHASE', (msg) => handler(msg.payload));
}

/**
 * Subscribe to board modified events
 */
export function onBoardModified(
	handler: (modification: { type: string; description: string; byPlayerId: string }) => void
): Unsubscribe {
	return ws.on('BOARD_MODIFIED', (msg) => handler(msg.payload.modification));
}

// =============================================================================
// Error Handler
// =============================================================================

/**
 * Subscribe to error messages
 */
export function onError(
	handler: (data: { code: string; message: string; details?: unknown }) => void
): Unsubscribe {
	return ws.on('ERROR', (msg) => handler(msg.payload));
}

// =============================================================================
// Composite Handlers
// =============================================================================

/**
 * Register multiple handlers at once for lobby-related events
 */
export function onLobbyEvents(handlers: {
	onUpdated?: (lobby: LobbyState) => void;
	onPlayerJoined?: (data: { playerId: string; username: string; isSpectator: boolean }) => void;
	onPlayerLeft?: (data: { playerId: string; username: string; reason: string }) => void;
	onPlayerReady?: (data: { playerId: string; ready: boolean }) => void;
	onChat?: (message: ChatMessage) => void;
	onGameStarting?: (data: { gameId: string; countdown: number }) => void;
}): Unsubscribe {
	const unsubs: Unsubscribe[] = [];

	if (handlers.onUpdated) unsubs.push(onLobbyUpdated(handlers.onUpdated));
	if (handlers.onPlayerJoined) unsubs.push(onPlayerJoinedLobby(handlers.onPlayerJoined));
	if (handlers.onPlayerLeft) unsubs.push(onPlayerLeftLobby(handlers.onPlayerLeft));
	if (handlers.onPlayerReady) unsubs.push(onPlayerReadyChanged(handlers.onPlayerReady));
	if (handlers.onChat) unsubs.push(onChatReceived(handlers.onChat));
	if (handlers.onGameStarting) unsubs.push(onGameStarting(handlers.onGameStarting));

	return () => unsubs.forEach((unsub) => unsub());
}

/**
 * Register multiple handlers at once for combat-related events
 */
export function onCombatEvents(handlers: {
	onStarted?: (data: {
		attackerId: string;
		defenderId: string;
		attackingFrom: string;
		defending: string;
		attackerTroops: number;
		defenderTroops: number;
	}) => void;
	onDiceRolled?: (round: CombatRound) => void;
	onEnded?: (result: {
		winner: 'attacker' | 'defender';
		territoryCaptured: boolean;
		attackerLosses: number;
		defenderLosses: number;
	}) => void;
	onTerritoryCaptured?: (data: {
		territoryId: string;
		territoryName: string;
		fromPlayerId: string;
		toPlayerId: string;
	}) => void;
}): Unsubscribe {
	const unsubs: Unsubscribe[] = [];

	if (handlers.onStarted) unsubs.push(onCombatStarted(handlers.onStarted));
	if (handlers.onDiceRolled) unsubs.push(onDiceRolled(handlers.onDiceRolled));
	if (handlers.onEnded) unsubs.push(onCombatEnded(handlers.onEnded));
	if (handlers.onTerritoryCaptured) unsubs.push(onTerritoryCaptured(handlers.onTerritoryCaptured));

	return () => unsubs.forEach((unsub) => unsub());
}
