/**
 * Combat Module
 * 
 * Exports combat dice, powers, service, and handlers.
 */

// Dice rolling
export {
  rollDie,
  rollDice,
  rollAttackerDice,
  rollDefenderDice,
  applyMissileBonus,
  compareDice,
  checkSpecialRolls,
  getDiceStats,
} from './dice.js';

// Faction powers
export {
  getFactionCombatEffects,
  getAttackModifiers,
  getDefenseModifiers,
  canUseDefensiveMissile,
  getScarCombatModifiers,
  checkTriggerCondition,
  processTriggerEffects,
  applyModifiersToDice,
  calculateTotalModifier,
  type CombatModifier,
  type CombatPowerEffect,
  type CombatTrigger,
} from './powers.js';

// Combat service
export {
  declareAttack,
  resolveCombatRound,
  endCombat,
  retreatFromCombat,
  getCombatState,
  canPlayerAttack,
  getValidAttackTargets,
  type CombatContext,
  type CombatRoundResult,
  type AttackDeclarationResult,
} from './service.js';

// Combat handlers
export {
  registerCombatHandlers,
  registerGameState,
  getGameStateForCombat,
} from './handlers.js';
