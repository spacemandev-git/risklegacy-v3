<script lang="ts">
	import type { TurnPhase, GamePhase } from '@risklegacy/shared';
	import { FACTION_COLORS } from '$lib/constants.js';

	interface Props {
		currentPlayerName: string;
		currentPlayerFaction?: string;
		turnNumber: number;
		turnPhase: TurnPhase;
		gamePhase: GamePhase;
		isMyTurn: boolean;
		timeRemaining?: number; // seconds, if turn timer is enabled
	}

	let {
		currentPlayerName,
		currentPlayerFaction,
		turnNumber,
		turnPhase,
		gamePhase,
		isMyTurn,
		timeRemaining
	}: Props = $props();

	// Get display text for turn phase
	let phaseText = $derived(() => {
		if (gamePhase !== 'playing') {
			switch (gamePhase) {
				case 'setup':
					return 'Setting Up';
				case 'faction_select':
					return 'Selecting Factions';
				case 'starting_position':
					return 'Placing HQs';
				case 'game_over':
					return 'Game Over';
				case 'post_game':
					return 'Legacy Phase';
				default:
					return 'Unknown';
			}
		}

		switch (turnPhase) {
			case 'recruit':
				return 'Recruitment';
			case 'attack':
				return 'Attack';
			case 'maneuver':
				return 'Maneuver';
			case 'end_turn':
				return 'Ending Turn';
			default:
				return 'Unknown';
		}
	});

	// Get faction color
	let factionColor = $derived(
		currentPlayerFaction
			? FACTION_COLORS[currentPlayerFaction as keyof typeof FACTION_COLORS] || '#6b7280'
			: '#6b7280'
	);

	// Format time remaining
	let timeDisplay = $derived(() => {
		if (!timeRemaining) return null;
		const mins = Math.floor(timeRemaining / 60);
		const secs = timeRemaining % 60;
		return `${mins}:${secs.toString().padStart(2, '0')}`;
	});

	let isLowTime = $derived(timeRemaining !== undefined && timeRemaining <= 30);
</script>

<div
	class="card p-4 border-l-4"
	style="border-left-color: {factionColor}"
	class:ring-2={isMyTurn}
	class:ring-risk-gold-500={isMyTurn}
	class:animate-pulse-slow={isMyTurn}
>
	<!-- Turn number -->
	<div class="text-xs text-gray-500 mb-1">Turn {turnNumber}</div>

	<!-- Current player -->
	<div class="flex items-center justify-between">
		<div>
			<div class="text-lg font-semibold" style="color: {factionColor}">
				{currentPlayerName}
				{#if isMyTurn}
					<span class="text-risk-gold-400 text-sm">(Your Turn)</span>
				{/if}
			</div>
			<div class="text-sm text-gray-400">{phaseText()}</div>
		</div>

		<!-- Timer (if enabled) -->
		{#if timeDisplay()}
			<div
				class="text-2xl font-mono font-bold"
				class:text-risk-red-500={isLowTime}
				class:text-gray-300={!isLowTime}
				class:animate-pulse={isLowTime}
			>
				{timeDisplay()}
			</div>
		{/if}
	</div>

	<!-- Phase indicator dots -->
	{#if gamePhase === 'playing'}
		<div class="flex gap-2 mt-3">
			{#each ['recruit', 'attack', 'maneuver'] as phase}
				<div
					class="flex items-center gap-1 px-2 py-1 rounded text-xs"
					class:bg-risk-blue-900={turnPhase === phase}
					class:text-risk-blue-300={turnPhase === phase}
					class:bg-gray-800={turnPhase !== phase}
					class:text-gray-500={turnPhase !== phase}
				>
					<span
						class="w-2 h-2 rounded-full"
						class:bg-risk-blue-400={turnPhase === phase}
						class:bg-gray-600={turnPhase !== phase}
					></span>
					{phase.charAt(0).toUpperCase() + phase.slice(1)}
				</div>
			{/each}
		</div>
	{/if}
</div>
