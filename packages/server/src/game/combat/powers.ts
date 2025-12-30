/**
 * Faction Powers in Combat
 * 
 * Handles faction-specific abilities that affect combat.
 * Powers are defined in the campaign state and can modify dice,
 * provide bonuses, or trigger special effects.
 */

import type { CampaignFaction, Scar } from '@risklegacy/shared';

// =============================================================================
// Types
// =============================================================================

export interface CombatModifier {
  source: string;
  type: 'attack' | 'defense' | 'both';
  value: number;
  appliesTo: 'all' | 'highest' | 'lowest';
  description: string;
}

export interface CombatPowerEffect {
  modifiers: CombatModifier[];
  specialEffects: string[];
  triggers: CombatTrigger[];
}

export interface CombatTrigger {
  type: 'on_natural_triple' | 'on_double_sixes' | 'on_territory_capture' | 'on_elimination';
  effect: string;
  data?: Record<string, unknown>;
}

// =============================================================================
// Faction Power Definitions
// =============================================================================

/**
 * Known faction power IDs and their combat effects
 */
const FACTION_POWER_EFFECTS: Record<string, (isChosen: boolean) => CombatPowerEffect> = {
  // Khan Industries - Known for offensive capabilities
  'khan-power-1': () => ({
    modifiers: [],
    specialEffects: ['Maneuver troops before combat'],
    triggers: [],
  }),
  'khan-power-2': () => ({
    modifiers: [{
      source: 'Khan Industries',
      type: 'attack',
      value: 1,
      appliesTo: 'highest',
      description: '+1 to highest attack die',
    }],
    specialEffects: [],
    triggers: [],
  }),

  // Enclave of the Bear - Defensive specialists
  'enclave-power-1': () => ({
    modifiers: [{
      source: 'Enclave of the Bear',
      type: 'defense',
      value: 1,
      appliesTo: 'all',
      description: '+1 to all defense dice when defending HQ continent',
    }],
    specialEffects: [],
    triggers: [],
  }),
  'enclave-power-2': () => ({
    modifiers: [],
    specialEffects: [],
    triggers: [{
      type: 'on_natural_triple',
      effect: 'Gain 1 troop in attacking territory',
      data: { troopGain: 1 },
    }],
  }),

  // Imperial Balkania - Economic/recruitment power
  'balkania-power-1': () => ({
    modifiers: [],
    specialEffects: ['Round up when calculating recruitment'],
    triggers: [],
  }),
  'balkania-power-2': () => ({
    modifiers: [],
    specialEffects: [],
    triggers: [{
      type: 'on_territory_capture',
      effect: 'Place 1 troop in captured territory',
      data: { troopGain: 1 },
    }],
  }),

  // Die Mechaniker - Technology focused
  'mechaniker-power-1': () => ({
    modifiers: [],
    specialEffects: ['May use missiles on defense'],
    triggers: [],
  }),
  'mechaniker-power-2': () => ({
    modifiers: [],
    specialEffects: [],
    triggers: [{
      type: 'on_double_sixes',
      effect: 'Destroy 1 attacking troop (in addition to normal casualties)',
      data: { extraCasualty: 1 },
    }],
  }),

  // Saharan Republic - Mobility focused
  'saharan-power-1': () => ({
    modifiers: [],
    specialEffects: ['May attack across one additional territory'],
    triggers: [],
  }),
  'saharan-power-2': () => ({
    modifiers: [{
      source: 'Saharan Republic',
      type: 'attack',
      value: 1,
      appliesTo: 'lowest',
      description: '+1 to lowest attack die',
    }],
    specialEffects: [],
    triggers: [],
  }),
};

// =============================================================================
// Power Lookup Functions
// =============================================================================

/**
 * Get combat effects for a faction
 */
export function getFactionCombatEffects(faction: CampaignFaction): CombatPowerEffect {
  const effects: CombatPowerEffect = {
    modifiers: [],
    specialEffects: [],
    triggers: [],
  };

  // Check chosen power
  if (faction.chosenPower) {
    const powerEffect = FACTION_POWER_EFFECTS[faction.chosenPower.id];
    if (powerEffect) {
      const effect = powerEffect(true);
      effects.modifiers.push(...effect.modifiers);
      effects.specialEffects.push(...effect.specialEffects);
      effects.triggers.push(...effect.triggers);
    }
  }

  // Check earned powers
  for (const power of faction.earnedPowers) {
    const powerEffect = FACTION_POWER_EFFECTS[power.id];
    if (powerEffect) {
      const effect = powerEffect(false);
      effects.modifiers.push(...effect.modifiers);
      effects.specialEffects.push(...effect.specialEffects);
      effects.triggers.push(...effect.triggers);
    }
  }

  return effects;
}

/**
 * Get attack modifiers for a faction
 */
export function getAttackModifiers(faction: CampaignFaction): CombatModifier[] {
  const effects = getFactionCombatEffects(faction);
  return effects.modifiers.filter(m => m.type === 'attack' || m.type === 'both');
}

/**
 * Get defense modifiers for a faction
 */
export function getDefenseModifiers(faction: CampaignFaction): CombatModifier[] {
  const effects = getFactionCombatEffects(faction);
  return effects.modifiers.filter(m => m.type === 'defense' || m.type === 'both');
}

/**
 * Check if faction can use missiles on defense
 */
export function canUseDefensiveMissile(faction: CampaignFaction): boolean {
  const effects = getFactionCombatEffects(faction);
  return effects.specialEffects.includes('May use missiles on defense');
}

// =============================================================================
// Scar Effects
// =============================================================================

/**
 * Get combat modifiers from territory scars
 */
export function getScarCombatModifiers(scar: Scar | undefined): CombatModifier[] {
  if (!scar) return [];

  const modifiers: CombatModifier[] = [];

  switch (scar.effect.type) {
    case 'bunker':
      modifiers.push({
        source: 'Bunker',
        type: 'defense',
        value: 1,
        appliesTo: 'highest',
        description: '+1 to highest defense die (Bunker)',
      });
      break;

    case 'ammo_shortage':
      modifiers.push({
        source: 'Ammo Shortage',
        type: 'attack',
        value: -1,
        appliesTo: 'all',
        description: '-1 to all attack dice (Ammo Shortage)',
      });
      break;

    case 'defense_modifier':
      if (scar.effect.value !== 0) {
        modifiers.push({
          source: scar.name,
          type: 'defense',
          value: scar.effect.value,
          appliesTo: 'all',
          description: `${scar.effect.value > 0 ? '+' : ''}${scar.effect.value} to defense (${scar.name})`,
        });
      }
      break;

    case 'attack_modifier':
      if (scar.effect.value !== 0) {
        modifiers.push({
          source: scar.name,
          type: 'attack',
          value: scar.effect.value,
          appliesTo: 'all',
          description: `${scar.effect.value > 0 ? '+' : ''}${scar.effect.value} to attack (${scar.name})`,
        });
      }
      break;
  }

  return modifiers;
}

// =============================================================================
// Trigger Handling
// =============================================================================

/**
 * Check if a trigger condition is met
 */
export function checkTriggerCondition(
  trigger: CombatTrigger,
  context: {
    attackerDice?: number[];
    defenderDice?: number[];
    territoryCaptured?: boolean;
    playerEliminated?: boolean;
  }
): boolean {
  switch (trigger.type) {
    case 'on_natural_triple':
      if (!context.attackerDice || context.attackerDice.length !== 3) return false;
      const [a, b, c] = context.attackerDice;
      return a === b && b === c;

    case 'on_double_sixes':
      if (!context.defenderDice || context.defenderDice.length !== 2) return false;
      return context.defenderDice[0] === 6 && context.defenderDice[1] === 6;

    case 'on_territory_capture':
      return context.territoryCaptured === true;

    case 'on_elimination':
      return context.playerEliminated === true;

    default:
      return false;
  }
}

/**
 * Process trigger effects after combat
 */
export function processTriggerEffects(
  triggers: CombatTrigger[],
  context: {
    attackerDice?: number[];
    defenderDice?: number[];
    territoryCaptured?: boolean;
    playerEliminated?: boolean;
  }
): Array<{
  trigger: CombatTrigger;
  effect: string;
  data: Record<string, unknown> | null;
}> {
  const activatedTriggers: Array<{
    trigger: CombatTrigger;
    effect: string;
    data: Record<string, unknown> | null;
  }> = [];

  for (const trigger of triggers) {
    if (checkTriggerCondition(trigger, context)) {
      activatedTriggers.push({
        trigger,
        effect: trigger.effect,
        data: trigger.data || null,
      });
    }
  }

  return activatedTriggers;
}

// =============================================================================
// Combat Modifier Application
// =============================================================================

/**
 * Apply all modifiers to dice
 */
export function applyModifiersToDice(
  dice: number[],
  modifiers: CombatModifier[]
): number[] {
  const modified = [...dice];

  for (const modifier of modifiers) {
    if (modifier.appliesTo === 'all') {
      for (let i = 0; i < modified.length; i++) {
        modified[i] = Math.max(1, Math.min(6, modified[i]! + modifier.value));
      }
    } else if (modifier.appliesTo === 'highest' && modified.length > 0) {
      modified[0] = Math.max(1, Math.min(6, modified[0]! + modifier.value));
    } else if (modifier.appliesTo === 'lowest' && modified.length > 0) {
      const lastIndex = modified.length - 1;
      modified[lastIndex] = Math.max(1, Math.min(6, modified[lastIndex]! + modifier.value));
    }
  }

  return modified;
}

/**
 * Calculate total modifier value for display
 */
export function calculateTotalModifier(modifiers: CombatModifier[]): number {
  // This is a simplified calculation - actual modifiers may apply differently
  return modifiers.reduce((sum, m) => sum + m.value, 0);
}
