/**
 * AI Actor - Action Sender
 *
 * Executes game actions based on AI decisions.
 * Handles action validation and sequencing.
 */

import type { AIClient } from './client.js';
import type { ObservedGameState } from './observer.js';
import type {
	GameAction,
	TerritoryId,
	RecruitAction,
	AttackAction,
	ManeuverAction,
	EndTurnAction,
	TurnInCardsAction,
	UseMissileAction
} from '@risklegacy/shared';

export interface ActionResult {
	success: boolean;
	action: GameAction;
	error?: string | undefined;
}

export interface RecruitPlacement {
	territoryId: TerritoryId;
	troops: number;
}

export class AIActor {
	private client: AIClient;
	private pendingAction: GameAction | null = null;
	private actionPromise: {
		resolve: (result: ActionResult) => void;
		reject: (error: Error) => void;
	} | null = null;

	constructor(client: AIClient) {
		this.client = client;
	}

	/**
	 * Execute an action and wait for result
	 */
	async execute(action: GameAction): Promise<ActionResult> {
		return new Promise((resolve, reject) => {
			this.pendingAction = action;
			this.actionPromise = { resolve, reject };

			// Set timeout for action response
			const timeout = setTimeout(() => {
				if (this.actionPromise) {
					this.actionPromise.reject(new Error('Action timeout'));
					this.actionPromise = null;
					this.pendingAction = null;
				}
			}, 30000);

			// Send action
			this.client.sendAction(action);

			// Store timeout ref for cleanup
			this.actionPromise.resolve = (result) => {
				clearTimeout(timeout);
				resolve(result);
			};
		});
	}

	/**
	 * Handle action result from server
	 */
	handleActionResult(success: boolean, error?: string): void {
		if (this.actionPromise && this.pendingAction) {
			this.actionPromise.resolve({
				success,
				action: this.pendingAction,
				error
			});
			this.actionPromise = null;
			this.pendingAction = null;
		}
	}

	// =========================================================================
	// Recruit Phase Actions
	// =========================================================================

	/**
	 * Place troops on territories
	 */
	async recruit(placements: RecruitPlacement[]): Promise<ActionResult> {
		const action: RecruitAction = {
			type: 'recruit',
			placements
		};
		return this.execute(action);
	}

	/**
	 * Place all troops on a single territory
	 */
	async recruitAll(territoryId: TerritoryId, troops: number): Promise<ActionResult> {
		return this.recruit([{ territoryId, troops }]);
	}

	/**
	 * Distribute troops evenly across territories
	 */
	async recruitDistributed(
		territoryIds: TerritoryId[],
		totalTroops: number
	): Promise<ActionResult> {
		if (territoryIds.length === 0) {
			return { success: false, action: { type: 'recruit', placements: [] }, error: 'No territories' };
		}

		const troopsPerTerritory = Math.floor(totalTroops / territoryIds.length);
		const remainder = totalTroops % territoryIds.length;

		const placements: RecruitPlacement[] = territoryIds.map((id, i) => ({
			territoryId: id,
			troops: troopsPerTerritory + (i < remainder ? 1 : 0)
		}));

		return this.recruit(placements);
	}

	// =========================================================================
	// Attack Phase Actions
	// =========================================================================

	/**
	 * Attack a territory
	 */
	async attack(
		from: TerritoryId,
		to: TerritoryId,
		diceCount: 1 | 2 | 3 = 3
	): Promise<ActionResult> {
		const action: AttackAction = {
			type: 'attack',
			from,
			to,
			diceCount
		};
		return this.execute(action);
	}

	// Note: Continue attack, select dice, and move after capture
	// are handled through the standard attack/maneuver flow in this implementation.
	// The server handles these as part of the combat state machine.

	// =========================================================================
	// Maneuver Phase Actions
	// =========================================================================

	/**
	 * Move troops between territories
	 */
	async maneuver(
		from: TerritoryId,
		to: TerritoryId,
		troops: number
	): Promise<ActionResult> {
		const action: ManeuverAction = {
			type: 'maneuver',
			from,
			to,
			troops
		};
		return this.execute(action);
	}

	/**
	 * Skip maneuver phase
	 */
	async skipManeuver(): Promise<ActionResult> {
		return this.endTurn();
	}

	// =========================================================================
	// Turn Management
	// =========================================================================

	/**
	 * End the current turn
	 */
	async endTurn(): Promise<ActionResult> {
		const action: EndTurnAction = {
			type: 'end_turn'
		};
		return this.execute(action);
	}

	// =========================================================================
	// Card Actions
	// =========================================================================

	/**
	 * Turn in territory cards
	 */
	async turnInCards(cardIds: readonly string[]): Promise<ActionResult> {
		const action: TurnInCardsAction = {
			type: 'turn_in_cards',
			cardIds
		};
		return this.execute(action);
	}

	// =========================================================================
	// Special Actions
	// =========================================================================

	/**
	 * Use a missile
	 */
	async useMissile(target: 'attack' | 'defense'): Promise<ActionResult> {
		const action: UseMissileAction = {
			type: 'use_missile',
			target
		};
		return this.execute(action);
	}

	// =========================================================================
	// Helper Methods
	// =========================================================================

	/**
	 * Calculate optimal dice for attack
	 */
	calculateAttackDice(availableTroops: number): 1 | 2 | 3 {
		// Can use up to 3 dice, but must leave 1 troop behind
		const maxDice = Math.min(3, availableTroops - 1);
		return Math.max(1, maxDice) as 1 | 2 | 3;
	}

	/**
	 * Calculate optimal dice for defense
	 */
	calculateDefendDice(defenderTroops: number): 1 | 2 {
		return Math.min(2, defenderTroops) as 1 | 2;
	}

	/**
	 * Check if an action is valid based on current state
	 */
	isActionValid(action: GameAction, state: ObservedGameState): boolean {
		if (!state.isMyTurn) return false;

		switch (action.type) {
			case 'recruit':
				return state.turnPhase === 'recruit' && state.troopsToPlace > 0;

			case 'attack':
				return state.turnPhase === 'attack';

			case 'maneuver':
				return state.turnPhase === 'maneuver';

			case 'end_turn':
				return state.turnPhase !== 'recruit' || state.troopsToPlace === 0;

			default:
				return true;
		}
	}
}
