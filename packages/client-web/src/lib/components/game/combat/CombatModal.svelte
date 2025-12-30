<script lang="ts">
	import type { CombatState, CombatRound } from '@risklegacy/shared';
	import DiceRoller from './DiceRoller.svelte';
	import CasualtyDisplay from './CasualtyDisplay.svelte';
	import { DICE_ROLL_DURATION_MS, COMBAT_CASUALTY_DURATION_MS } from '$lib/constants.js';

	interface TerritoryInfo {
		id: string;
		name: string;
	}

	interface PlayerInfo {
		id: string;
		name: string;
		color: string;
		faction?: string;
		missiles?: number;
	}

	interface Props {
		/** Combat state from server */
		combat: CombatState;
		/** Attacker territory info */
		attackerTerritory: TerritoryInfo;
		/** Defender territory info */
		defenderTerritory: TerritoryInfo;
		/** Attacker player info */
		attackerPlayer: PlayerInfo;
		/** Defender player info */
		defenderPlayer: PlayerInfo;
		/** Whether the current user is the attacker */
		isAttacker: boolean;
		/** Whether the current user is the defender */
		isDefender: boolean;
		/** Max dice the attacker can roll (1-3) */
		maxAttackerDice: 1 | 2 | 3;
		/** Max dice the defender can roll (1-2) */
		maxDefenderDice: 1 | 2;
		/** Callback when attacker selects dice and attacks */
		onAttack: (diceCount: 1 | 2 | 3) => void;
		/** Callback when defender selects dice */
		onDefend: (diceCount: 1 | 2) => void;
		/** Callback when attacker retreats */
		onRetreat: () => void;
		/** Callback when using a missile */
		onUseMissile?: (target: 'attack' | 'defense') => void;
		/** Callback when combat ends */
		onClose: () => void;
	}

	let {
		combat,
		attackerTerritory,
		defenderTerritory,
		attackerPlayer,
		defenderPlayer,
		isAttacker,
		isDefender,
		maxAttackerDice,
		maxDefenderDice,
		onAttack,
		onDefend,
		onRetreat,
		onUseMissile,
		onClose
	}: Props = $props();

	// UI State
	let selectedAttackerDice = $state<1 | 2 | 3>(maxAttackerDice);
	let selectedDefenderDice = $state<1 | 2>(maxDefenderDice);
	let autoDefend = $state(false);
	let animatingRound = $state(false);
	let showCaptureAnimation = $state(false);
	let phase = $state<'waiting' | 'attacking' | 'defending' | 'rolling' | 'results' | 'captured' | 'complete'>('waiting');

	// Get the latest combat round
	let latestRound = $derived<CombatRound | null>(
		combat.rounds.length > 0 ? combat.rounds[combat.rounds.length - 1] : null
	);

	// Track previous round for animation triggers
	let prevRoundNumber = $state(0);

	// Watch for new combat rounds
	$effect(() => {
		if (latestRound && latestRound.roundNumber > prevRoundNumber) {
			prevRoundNumber = latestRound.roundNumber;
			triggerRoundAnimation();
		}
	});

	// Watch for combat result
	$effect(() => {
		if (combat.result) {
			handleCombatEnd();
		}
	});

	// Watch for territory capture
	$effect(() => {
		if (combat.result?.territoryCaptured) {
			showCaptureAnimation = true;
			setTimeout(() => {
				showCaptureAnimation = false;
			}, 2000);
		}
	});

	function triggerRoundAnimation() {
		phase = 'rolling';
		animatingRound = true;

		// After dice animation
		setTimeout(() => {
			phase = 'results';
		}, DICE_ROLL_DURATION_MS);

		// After casualty animation
		setTimeout(() => {
			animatingRound = false;
			if (!combat.result) {
				phase = 'waiting';
			}
		}, DICE_ROLL_DURATION_MS + COMBAT_CASUALTY_DURATION_MS + 500);
	}

	function handleCombatEnd() {
		if (combat.result?.territoryCaptured) {
			phase = 'captured';
			setTimeout(() => {
				phase = 'complete';
			}, 2500);
		} else {
			phase = 'complete';
		}
	}

	function handleAttack() {
		if (isAttacker && !animatingRound) {
			phase = 'attacking';
			onAttack(selectedAttackerDice);
		}
	}

	function handleDefend() {
		if (isDefender && !animatingRound) {
			phase = 'defending';
			onDefend(selectedDefenderDice);
		}
	}

	function handleRetreat() {
		if (isAttacker && !animatingRound) {
			onRetreat();
		}
	}

	function handleUseMissile(target: 'attack' | 'defense') {
		onUseMissile?.(target);
	}

	// Combat is still active
	let isActive = $derived(combat.isActive && !combat.result);

	// Waiting for attacker to choose dice
	let waitingForAttacker = $derived(isActive && phase === 'waiting' && isAttacker);

	// Waiting for defender to respond
	let waitingForDefender = $derived(isActive && phase === 'waiting' && isDefender);

	// Determine if attacker can use missile
	let attackerCanUseMissile = $derived(
		isAttacker && (attackerPlayer.missiles ?? 0) > 0 && isActive && !animatingRound
	);

	// Determine if defender can use missile
	let defenderCanUseMissile = $derived(
		isDefender && (defenderPlayer.missiles ?? 0) > 0 && isActive && !animatingRound
	);
</script>

<!-- Modal Backdrop -->
<div class="combat-modal-backdrop" class:captured={showCaptureAnimation}>
	<div class="combat-modal glass">
		<!-- Header -->
		<div class="modal-header">
			<h2 class="heading-display text-2xl text-risk-red-400">⚔️ Combat</h2>
			{#if combat.rounds.length > 0}
				<span class="round-indicator">Round {combat.rounds.length}</span>
			{/if}
		</div>

		<!-- Combat Arena -->
		<div class="combat-arena">
			<!-- Attacker Side -->
			<div class="combatant attacker">
				<div class="territory-name" style="color: {attackerPlayer.color}">
					{attackerTerritory.name}
				</div>
				<div class="player-info">
					<span class="player-name">{attackerPlayer.name}</span>
					{#if attackerPlayer.faction}
						<span class="faction-name">{attackerPlayer.faction}</span>
					{/if}
				</div>

				<CasualtyDisplay
					troops={combat.attackerTroops}
					casualties={latestRound?.attackerCasualties ?? 0}
					side="attacker"
					showAnimation={animatingRound}
					label="Troops"
				/>

				{#if (attackerPlayer.missiles ?? 0) > 0}
					<div class="missile-count">
						🚀 {attackerPlayer.missiles} missiles
					</div>
				{/if}
			</div>

			<!-- VS / Dice Area -->
			<div class="vs-area">
				{#if latestRound}
					<DiceRoller
						attackerDice={latestRound.attackerDice}
						defenderDice={latestRound.defenderDice}
						comparisons={latestRound.comparisons}
						animate={animatingRound}
					/>
				{:else}
					<div class="vs-text">VS</div>
				{/if}
			</div>

			<!-- Defender Side -->
			<div class="combatant defender">
				<div class="territory-name" style="color: {defenderPlayer.color}">
					{defenderTerritory.name}
				</div>
				<div class="player-info">
					<span class="player-name">{defenderPlayer.name}</span>
					{#if defenderPlayer.faction}
						<span class="faction-name">{defenderPlayer.faction}</span>
					{/if}
				</div>

				<CasualtyDisplay
					troops={combat.defenderTroops}
					casualties={latestRound?.defenderCasualties ?? 0}
					side="defender"
					showAnimation={animatingRound}
					label="Troops"
				/>

				{#if (defenderPlayer.missiles ?? 0) > 0}
					<div class="missile-count">
						🚀 {defenderPlayer.missiles} missiles
					</div>
				{/if}
			</div>
		</div>

		<!-- Actions Section -->
		<div class="actions-section">
			{#if isActive}
				<!-- Attacker Controls -->
				{#if waitingForAttacker}
					<div class="action-panel attacker-actions">
						<div class="dice-selection">
							<span class="selection-label">Attack with:</span>
							<div class="dice-buttons">
								{#each [1, 2, 3] as dice (dice)}
									<button
										class="dice-btn"
										class:selected={selectedAttackerDice === dice}
										class:disabled={dice > maxAttackerDice}
										disabled={dice > maxAttackerDice}
										onclick={() => (selectedAttackerDice = dice as 1 | 2 | 3)}
									>
										🎲 {dice}
									</button>
								{/each}
							</div>
						</div>

						<div class="action-buttons">
							<button class="btn-secondary" onclick={handleRetreat}>
								🏳️ Retreat
							</button>
							{#if attackerCanUseMissile}
								<button class="btn-missile" onclick={() => handleUseMissile('attack')}>
									🚀 Use Missile
								</button>
							{/if}
							<button class="btn-primary bg-risk-red-600 hover:bg-risk-red-700" onclick={handleAttack}>
								⚔️ Attack!
							</button>
						</div>
					</div>
				{/if}

				<!-- Defender Controls -->
				{#if waitingForDefender}
					<div class="action-panel defender-actions">
						<div class="dice-selection">
							<span class="selection-label">Defend with:</span>
							<div class="dice-buttons">
								{#each [1, 2] as dice (dice)}
									<button
										class="dice-btn"
										class:selected={selectedDefenderDice === dice}
										class:disabled={dice > maxDefenderDice}
										disabled={dice > maxDefenderDice}
										onclick={() => (selectedDefenderDice = dice as 1 | 2)}
									>
										🎲 {dice}
									</button>
								{/each}
							</div>
						</div>

						<div class="auto-defend">
							<label class="flex items-center gap-2 cursor-pointer">
								<input type="checkbox" bind:checked={autoDefend} class="form-checkbox" />
								<span class="text-sm text-gray-400">Auto-defend with max dice</span>
							</label>
						</div>

						<div class="action-buttons">
							{#if defenderCanUseMissile}
								<button class="btn-missile" onclick={() => handleUseMissile('defense')}>
									🚀 Use Missile
								</button>
							{/if}
							<button class="btn-primary bg-blue-600 hover:bg-blue-700" onclick={handleDefend}>
								🛡️ Defend!
							</button>
						</div>
					</div>
				{/if}

				<!-- Waiting indicator for non-active player -->
				{#if !waitingForAttacker && !waitingForDefender && !animatingRound}
					<div class="waiting-indicator">
						<div class="spinner"></div>
						<span>Waiting for {isAttacker ? 'defender' : 'attacker'}...</span>
					</div>
				{/if}
			{/if}

			<!-- Combat Result -->
			{#if combat.result}
				<div class="combat-result" class:attacker-win={combat.result.winner === 'attacker'}>
					{#if showCaptureAnimation}
						<div class="capture-animation">
							<span class="capture-icon">🏴</span>
							<span class="capture-text">Territory Captured!</span>
						</div>
					{:else}
						<div class="result-summary">
							<span class="winner-text">
								{combat.result.winner === 'attacker' ? attackerPlayer.name : defenderPlayer.name} wins!
							</span>
							<div class="loss-summary">
								<span class="loss-item attacker">
									Attacker: -{combat.result.attackerLosses}
								</span>
								<span class="loss-item defender">
									Defender: -{combat.result.defenderLosses}
								</span>
							</div>
							{#if combat.result.defenderEliminated}
								<span class="eliminated-badge">💀 Defender Eliminated!</span>
							{/if}
						</div>
						<button class="btn-primary mt-4" onclick={onClose}>
							Continue
						</button>
					{/if}
				</div>
			{/if}
		</div>
	</div>
</div>

<style>
	.combat-modal-backdrop {
		@apply fixed inset-0 z-50 flex items-center justify-center p-4;
		background: rgba(0, 0, 0, 0.8);
		backdrop-filter: blur(8px);
	}

	.combat-modal-backdrop.captured {
		animation: backdrop-flash 0.5s ease-out;
	}

	.combat-modal {
		@apply w-full max-w-4xl rounded-2xl border border-gray-700 p-6;
		max-height: 90vh;
		overflow-y: auto;
	}

	.modal-header {
		@apply flex items-center justify-between mb-6;
	}

	.round-indicator {
		@apply bg-gray-700 px-3 py-1 rounded-full text-sm text-gray-300;
	}

	.combat-arena {
		@apply grid grid-cols-1 md:grid-cols-3 gap-6 mb-6;
	}

	.combatant {
		@apply flex flex-col items-center gap-3 p-4 rounded-xl;
	}

	.combatant.attacker {
		@apply bg-red-500/10 border border-red-500/30;
	}

	.combatant.defender {
		@apply bg-blue-500/10 border border-blue-500/30;
	}

	.territory-name {
		@apply text-xl font-bold;
	}

	.player-info {
		@apply flex flex-col items-center text-sm;
	}

	.player-name {
		@apply font-semibold text-gray-200;
	}

	.faction-name {
		@apply text-gray-500 text-xs;
	}

	.missile-count {
		@apply text-sm text-amber-400 mt-2;
	}

	.vs-area {
		@apply flex flex-col items-center justify-center;
	}

	.vs-text {
		@apply text-4xl font-bold text-gray-500;
	}

	.actions-section {
		@apply mt-6;
	}

	.action-panel {
		@apply flex flex-col items-center gap-4 p-4 rounded-xl;
	}

	.attacker-actions {
		@apply bg-red-500/10 border border-red-500/30;
	}

	.defender-actions {
		@apply bg-blue-500/10 border border-blue-500/30;
	}

	.dice-selection {
		@apply flex items-center gap-4;
	}

	.selection-label {
		@apply text-sm font-semibold text-gray-400;
	}

	.dice-buttons {
		@apply flex gap-2;
	}

	.dice-btn {
		@apply px-4 py-2 rounded-lg border-2 border-gray-600 bg-gray-800 transition-all;
	}

	.dice-btn.selected {
		@apply border-risk-gold-500 bg-risk-gold-900/30;
	}

	.dice-btn.disabled {
		@apply opacity-40 cursor-not-allowed;
	}

	.action-buttons {
		@apply flex gap-3 flex-wrap justify-center;
	}

	.btn-missile {
		@apply bg-amber-600 hover:bg-amber-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors;
	}

	.auto-defend {
		@apply text-gray-400;
	}

	.form-checkbox {
		@apply rounded border-gray-600 bg-gray-800 text-blue-500 focus:ring-blue-500;
	}

	.waiting-indicator {
		@apply flex items-center justify-center gap-3 py-4 text-gray-400;
	}

	.spinner {
		@apply w-5 h-5 border-2 border-gray-600 border-t-gray-300 rounded-full;
		animation: spin 1s linear infinite;
	}

	.combat-result {
		@apply flex flex-col items-center gap-4 p-6 rounded-xl;
	}

	.combat-result.attacker-win {
		@apply bg-red-500/20 border border-red-500/50;
	}

	.combat-result:not(.attacker-win) {
		@apply bg-blue-500/20 border border-blue-500/50;
	}

	.capture-animation {
		@apply flex flex-col items-center gap-4;
		animation: capture-bounce 0.5s ease-out;
	}

	.capture-icon {
		@apply text-6xl;
		animation: flag-wave 0.5s ease-in-out infinite alternate;
	}

	.capture-text {
		@apply text-2xl font-bold text-risk-gold-400;
	}

	.result-summary {
		@apply flex flex-col items-center gap-2;
	}

	.winner-text {
		@apply text-xl font-bold;
	}

	.combat-result.attacker-win .winner-text {
		@apply text-red-400;
	}

	.combat-result:not(.attacker-win) .winner-text {
		@apply text-blue-400;
	}

	.loss-summary {
		@apply flex gap-4 text-sm;
	}

	.loss-item.attacker {
		@apply text-red-400;
	}

	.loss-item.defender {
		@apply text-blue-400;
	}

	.eliminated-badge {
		@apply text-lg text-red-500 font-bold mt-2;
		animation: pulse 0.5s ease-in-out infinite alternate;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes backdrop-flash {
		0%, 100% {
			background: rgba(0, 0, 0, 0.8);
		}
		50% {
			background: rgba(59, 130, 246, 0.3);
		}
	}

	@keyframes capture-bounce {
		0% {
			transform: scale(0);
			opacity: 0;
		}
		50% {
			transform: scale(1.2);
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes flag-wave {
		from {
			transform: rotate(-5deg);
		}
		to {
			transform: rotate(5deg);
		}
	}

	@keyframes pulse {
		from {
			opacity: 0.7;
		}
		to {
			opacity: 1;
		}
	}

	/* Responsive adjustments */
	@media (max-width: 768px) {
		.combat-arena {
			@apply grid-cols-1;
		}

		.combatant {
			@apply flex-row justify-between;
		}

		.vs-area {
			@apply py-4;
		}
	}
</style>
