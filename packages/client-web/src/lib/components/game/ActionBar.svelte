<script lang="ts">
	import type { TurnPhase, GameAction } from '@risklegacy/shared';

	interface Props {
		turnPhase: TurnPhase;
		isMyTurn: boolean;
		validActions: GameAction['type'][];
		troopsToPlace?: number;
		selectedTerritory?: string | null;
		onAction: (action: GameAction) => void;
	}

	let {
		turnPhase,
		isMyTurn,
		validActions,
		troopsToPlace = 0,
		selectedTerritory,
		onAction
	}: Props = $props();

	// Check if an action is valid
	function canDo(actionType: GameAction['type']): boolean {
		return isMyTurn && validActions.includes(actionType);
	}

	// Action handlers
	function handleEndTurn() {
		if (canDo('end_turn')) {
			onAction({ type: 'end_turn' });
		}
	}

	// Get phase-specific instructions
	let instructions = $derived(() => {
		if (!isMyTurn) return 'Waiting for other player...';

		switch (turnPhase) {
			case 'recruit':
				if (troopsToPlace > 0) {
					return `Place ${troopsToPlace} troops on your territories`;
				}
				return 'All troops placed! Click End Recruitment to continue.';

			case 'attack':
				if (selectedTerritory) {
					return 'Select an adjacent enemy territory to attack';
				}
				return 'Select one of your territories to attack from, or skip to maneuver';

			case 'maneuver':
				if (selectedTerritory) {
					return 'Select a connected territory to move troops to';
				}
				return 'Select a territory to move troops from, or end your turn';

			default:
				return '';
		}
	});
</script>

<div class="card p-4">
	<!-- Instructions -->
	{#if instructions()}
		<div class="text-sm text-gray-400 mb-4 text-center">{instructions()}</div>
	{/if}

	<!-- Action buttons based on phase -->
	<div class="flex flex-wrap gap-3 justify-center">
		{#if turnPhase === 'recruit'}
			<!-- Recruit phase actions -->
			{#if troopsToPlace === 0}
				<button
					class="btn-primary"
					disabled={!canDo('end_turn')}
					onclick={handleEndTurn}
				>
					End Recruitment →
				</button>
			{/if}

			{#if canDo('turn_in_cards')}
				<button class="btn-secondary" onclick={() => onAction({ type: 'turn_in_cards', cardIds: [] })}>
					Turn In Cards
				</button>
			{/if}
		{:else if turnPhase === 'attack'}
			<!-- Attack phase actions -->
			<button
				class="btn-primary"
				disabled={!canDo('end_turn')}
				onclick={handleEndTurn}
			>
				Skip to Maneuver →
			</button>

			{#if canDo('use_missile')}
				<button
					class="btn-secondary text-risk-red-400"
					onclick={() => onAction({ type: 'use_missile', target: 'attack' })}
				>
					🚀 Use Missile
				</button>
			{/if}
		{:else if turnPhase === 'maneuver'}
			<!-- Maneuver phase actions -->
			<button
				class="btn-gold"
				disabled={!canDo('end_turn')}
				onclick={handleEndTurn}
			>
				End Turn ✓
			</button>
		{/if}
	</div>

	<!-- Troops to place indicator -->
	{#if turnPhase === 'recruit' && troopsToPlace > 0}
		<div class="mt-4 text-center">
			<span class="text-3xl font-bold text-risk-blue-400">{troopsToPlace}</span>
			<span class="text-gray-400 ml-2">troops remaining</span>
		</div>
	{/if}
</div>
