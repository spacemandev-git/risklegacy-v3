/**
 * Game UI Components
 *
 * Svelte components for the game interface overlaying the PixiJS board.
 */

// Re-export all game components
export { default as TurnIndicator } from './TurnIndicator.svelte';
export { default as GamePlayerList } from './GamePlayerList.svelte';
export { default as ActionBar } from './ActionBar.svelte';
export { default as TroopPlacer } from './TroopPlacer.svelte';
export { default as AttackUI } from './AttackUI.svelte';
export { default as ManeuverUI } from './ManeuverUI.svelte';
export { default as PixiCanvas } from './PixiCanvas.svelte';

// Combat components
export { CombatModal, DiceRoller, CasualtyDisplay } from './combat/index.js';
