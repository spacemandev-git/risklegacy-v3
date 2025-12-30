/**
 * Game Module
 * 
 * Exports game state machine, validators, executors, and service.
 */

// State machine
export {
  PHASE_TRANSITIONS,
  TURN_TRANSITIONS,
  canTransitionPhase,
  canTransitionTurnPhase,
  transitionPhase,
  transitionTurnPhase,
  getNextPlayer,
  advanceTurn,
  isPlayerTurn,
  getValidActionTypes,
  toReadonlyState,
  getPlayerView,
  getSpectatorView,
  shouldGameEnd,
  endGame,
  allPlayersCompleted,
  isFactionSelectComplete,
  isStartingPositionComplete,
  type MutableGameState,
  type PhaseTransition,
  type TurnTransition,
} from './state-machine.js';

// Validators
export {
  validateAction,
  validateRecruit,
  validateAttack,
  validateManeuver,
  validateEndTurn,
  validateUseMissile,
  validateTurnInCards,
  validateSelectFaction,
  validatePlaceStartingHq,
  validatePlayerInGame,
  validatePlayerActive,
  type ValidationResult,
  type ValidationErrorCode,
} from './validators.js';

// Executors
export {
  executeAction,
  applyCasualties,
  captureTerritory,
  endCombatWithoutCapture,
  type ExecutionResult,
} from './executors.js';

// Service
export {
  getBoard,
  initializeGame,
  getGameState,
  getGamePlayerView,
  getGameSpectatorView,
  processAction,
  getValidActions,
  unloadGame,
  getActiveGameIds,
  reloadGame,
  type GameResult,
  type GameErrorCode,
} from './service.js';

// Handler registration
export { registerGameHandlers } from './handlers.js';

// Combat module
export {
  // Dice
  rollDie,
  rollDice,
  rollAttackerDice,
  rollDefenderDice,
  applyMissileBonus,
  compareDice,
  checkSpecialRolls,
  getDiceStats,
  // Powers
  getFactionCombatEffects,
  getAttackModifiers,
  getDefenseModifiers,
  canUseDefensiveMissile,
  getScarCombatModifiers,
  // Service
  declareAttack,
  resolveCombatRound,
  endCombat,
  retreatFromCombat,
  getCombatState,
  canPlayerAttack,
  getValidAttackTargets,
  // Handlers
  registerCombatHandlers,
  registerGameState,
  getGameStateForCombat,
} from './combat/index.js';
