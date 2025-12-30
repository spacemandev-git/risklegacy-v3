/**
 * Combat Service
 * 
 * Manages the complete combat flow:
 * 1. Attack declaration
 * 2. Defender dice selection
 * 3. Dice rolling and resolution
 * 4. Casualty application
 * 5. Territory capture
 * 6. Post-combat effects
 */

import type {
  CombatState,
  CombatRound,
  DiceComparison,
  StateChange,
} from '@risklegacy/shared';
import { rollDice, compareDice } from './dice.js';
import {
  getAttackModifiers,
  getDefenseModifiers,
  getScarCombatModifiers,
  getFactionCombatEffects,
  processTriggerEffects,
  applyModifiersToDice,
  canUseDefensiveMissile,
  type CombatModifier,
} from './powers.js';
import type { MutableGameState } from '../state-machine.js';

// =============================================================================
// Types
// =============================================================================

export interface CombatContext {
  state: MutableGameState;
  attackerId: string;
  defenderId: string;
  attackingFrom: string;
  defending: string;
}

export interface CombatRoundResult {
  round: CombatRound;
  attackerCasualties: number;
  defenderCasualties: number;
  combatEnded: boolean;
  territoryCaptured: boolean;
  defenderEliminated: boolean;
  triggeredEffects: Array<{
    source: string;
    effect: string;
    data: Record<string, unknown> | null;
  }>;
}

export interface AttackDeclarationResult {
  success: boolean;
  error?: string;
  combat?: CombatState;
  maxAttackerDice?: number;
  maxDefenderDice?: number;
}

// =============================================================================
// Attack Declaration
// =============================================================================

/**
 * Declare an attack and set up combat state
 */
export function declareAttack(
  state: MutableGameState,
  attackerId: string,
  attackingFrom: string,
  defending: string
): AttackDeclarationResult {
  const fromTerritory = state.territories.get(attackingFrom);
  const toTerritory = state.territories.get(defending);

  if (!fromTerritory || !toTerritory) {
    return { success: false, error: 'Territory not found' };
  }

  if (fromTerritory.owner !== attackerId) {
    return { success: false, error: 'You do not own the attacking territory' };
  }

  if (toTerritory.owner === attackerId) {
    return { success: false, error: 'Cannot attack your own territory' };
  }

  if (fromTerritory.troops < 2) {
    return { success: false, error: 'Need at least 2 troops to attack' };
  }

  const defenderId = toTerritory.owner;
  if (!defenderId) {
    return { success: false, error: 'Defending territory has no owner' };
  }

  // Calculate max dice
  const maxAttackerDice = Math.min(3, fromTerritory.troops - 1);
  const maxDefenderDice = Math.min(2, toTerritory.troops);

  // Create combat state
  const combat: CombatState = {
    attackingFrom,
    defending,
    attackerId,
    defenderId,
    attackerTroops: fromTerritory.troops - 1, // One must stay behind
    defenderTroops: toTerritory.troops,
    rounds: [],
    isActive: true,
  };

  state.combat = combat;

  return {
    success: true,
    combat,
    maxAttackerDice,
    maxDefenderDice,
  };
}

// =============================================================================
// Combat Resolution
// =============================================================================

/**
 * Resolve a single round of combat
 */
export function resolveCombatRound(
  state: MutableGameState,
  attackerDiceCount: number,
  defenderDiceCount: number,
  attackerMissiles: number = 0,
  defenderMissiles: number = 0
): CombatRoundResult | { success: false; error: string } {
  if (!state.combat || !state.combat.isActive) {
    return { success: false, error: 'No active combat' };
  }

  const combat = state.combat;
  const roundNumber = combat.rounds.length + 1;

  // Validate dice counts
  const maxAttackerDice = Math.min(3, combat.attackerTroops);
  const maxDefenderDice = Math.min(2, combat.defenderTroops);

  if (attackerDiceCount < 1 || attackerDiceCount > maxAttackerDice) {
    return { success: false, error: `Attacker can roll 1-${maxAttackerDice} dice` };
  }

  if (defenderDiceCount < 1 || defenderDiceCount > maxDefenderDice) {
    return { success: false, error: `Defender can roll 1-${maxDefenderDice} dice` };
  }

  // Check if defender can use missiles
  const defender = state.players.get(combat.defenderId);
  if (defenderMissiles > 0 && defender) {
    if (!canUseDefensiveMissile(defender.faction)) {
      return { success: false, error: 'This faction cannot use missiles on defense' };
    }
    if (defender.missiles < defenderMissiles) {
      return { success: false, error: 'Not enough missiles' };
    }
  }

  // Get territories for modifiers
  const attackingTerritory = state.territories.get(combat.attackingFrom);
  const defendingTerritory = state.territories.get(combat.defending);

  // Get faction power modifiers
  const attacker = state.players.get(combat.attackerId);
  const attackModifiers: CombatModifier[] = [];
  const defenseModifiers: CombatModifier[] = [];

  if (attacker) {
    attackModifiers.push(...getAttackModifiers(attacker.faction));
  }

  if (defender) {
    defenseModifiers.push(...getDefenseModifiers(defender.faction));
  }

  // Get scar modifiers
  if (attackingTerritory?.scar) {
    const scarMods = getScarCombatModifiers(attackingTerritory.scar);
    attackModifiers.push(...scarMods.filter(m => m.type === 'attack'));
  }

  if (defendingTerritory?.scar) {
    const scarMods = getScarCombatModifiers(defendingTerritory.scar);
    defenseModifiers.push(...scarMods.filter(m => m.type === 'defense'));
  }

  // Roll dice
  const attackerRawDice = rollDice(attackerDiceCount);
  const defenderRawDice = rollDice(defenderDiceCount);

  // Apply modifiers
  const attackerDice = applyModifiersToDice(attackerRawDice, attackModifiers);
  const defenderDice = applyModifiersToDice(defenderRawDice, defenseModifiers);

  // Compare dice
  const comparison = compareDice(
    attackerDice,
    defenderDice,
    attackerMissiles,
    defenderMissiles
  );

  // Build comparisons for round record
  const diceComparisons: DiceComparison[] = comparison.comparisons.map(c => {
    const comp: DiceComparison = {
      attackerDie: c.attackerDie,
      defenderDie: c.defenderDie,
      winner: c.winner,
    };
    if (c.attackerBonus > 0) {
      (comp as any).attackerModifier = c.attackerBonus;
    }
    if (c.defenderBonus > 0) {
      (comp as any).defenderModifier = c.defenderBonus;
    }
    return comp;
  });

  // Create round record
  const round: CombatRound = {
    roundNumber,
    attackerDice: attackerRawDice,
    defenderDice: defenderRawDice,
    comparisons: diceComparisons,
    attackerCasualties: comparison.attackerCasualties,
    defenderCasualties: comparison.defenderCasualties,
  };

  // Add missile usage if any
  if (attackerMissiles > 0 || defenderMissiles > 0) {
    (round as any).missilesUsed = {
      attacker: attackerMissiles,
      defender: defenderMissiles,
    };
  }

  // Apply casualties to combat state
  const newAttackerTroops = combat.attackerTroops - comparison.attackerCasualties;
  const newDefenderTroops = combat.defenderTroops - comparison.defenderCasualties;

  // Check for triggered effects
  const triggeredEffects: Array<{
    source: string;
    effect: string;
    data: Record<string, unknown> | null;
  }> = [];

  // Check faction power triggers
  if (attacker) {
    const attackerEffects = getFactionCombatEffects(attacker.faction);
    const attackerTriggers = processTriggerEffects(attackerEffects.triggers, {
      attackerDice: attackerRawDice,
      defenderDice: defenderRawDice,
      territoryCaptured: newDefenderTroops <= 0,
      playerEliminated: false, // Checked later
    });
    for (const t of attackerTriggers) {
      triggeredEffects.push({
        source: attacker.faction.name,
        effect: t.effect,
        data: t.data,
      });
    }
  }

  if (defender) {
    const defenderEffects = getFactionCombatEffects(defender.faction);
    const defenderTriggers = processTriggerEffects(defenderEffects.triggers, {
      attackerDice: attackerRawDice,
      defenderDice: defenderRawDice,
      territoryCaptured: false,
      playerEliminated: false,
    });
    for (const t of defenderTriggers) {
      triggeredEffects.push({
        source: defender.faction.name,
        effect: t.effect,
        data: t.data,
      });
    }
  }

  // Determine if combat ends
  const combatEnded = newDefenderTroops <= 0 || newAttackerTroops <= 0;
  const territoryCaptured = newDefenderTroops <= 0;

  // Update combat state
  state.combat = {
    ...combat,
    attackerTroops: newAttackerTroops,
    defenderTroops: newDefenderTroops,
    rounds: [...combat.rounds, round],
    isActive: !combatEnded,
  };

  // Deduct missiles if used
  if (attackerMissiles > 0 && attacker) {
    state.players.set(combat.attackerId, {
      ...attacker,
      missiles: attacker.missiles - attackerMissiles,
    });
  }

  if (defenderMissiles > 0 && defender) {
    state.players.set(combat.defenderId, {
      ...defender,
      missiles: defender.missiles - defenderMissiles,
    });
  }

  return {
    round,
    attackerCasualties: comparison.attackerCasualties,
    defenderCasualties: comparison.defenderCasualties,
    combatEnded,
    territoryCaptured,
    defenderEliminated: false, // Checked during capture
    triggeredEffects,
  };
}

// =============================================================================
// Combat End / Territory Capture
// =============================================================================

/**
 * End combat and optionally capture territory
 */
export function endCombat(
  state: MutableGameState,
  troopsToMove: number = 0
): {
  success: boolean;
  error?: string;
  changes: StateChange[];
  territoryCaptured: boolean;
  defenderEliminated: boolean;
} {
  if (!state.combat) {
    return { success: false, error: 'No active combat', changes: [], territoryCaptured: false, defenderEliminated: false };
  }

  const combat = state.combat;
  const changes: StateChange[] = [];

  // Get territories
  const attackingTerritory = state.territories.get(combat.attackingFrom)!;
  const defendingTerritory = state.territories.get(combat.defending)!;

  // Apply casualties to actual territories
  const totalAttackerLosses = combat.rounds.reduce((sum, r) => sum + r.attackerCasualties, 0);
  const totalDefenderLosses = combat.rounds.reduce((sum, r) => sum + r.defenderCasualties, 0);

  // Update attacking territory troops
  const newAttackingTroops = attackingTerritory.troops - totalAttackerLosses;
  state.territories.set(combat.attackingFrom, {
    ...attackingTerritory,
    troops: newAttackingTroops,
  });

  if (totalAttackerLosses > 0) {
    changes.push({
      type: 'troops_removed',
      territoryId: combat.attackingFrom,
      count: totalAttackerLosses,
    });
  }

  // Check if territory captured
  const territoryCaptured = combat.defenderTroops <= 0;
  let defenderEliminated = false;

  if (territoryCaptured) {
    const previousOwner = defendingTerritory.owner;
    
    // Validate troops to move
    const minTroopsToMove = Math.min(3, combat.rounds[combat.rounds.length - 1]?.attackerDice.length || 1);
    const maxTroopsToMove = newAttackingTroops - 1;

    if (troopsToMove < minTroopsToMove) {
      troopsToMove = minTroopsToMove;
    }
    if (troopsToMove > maxTroopsToMove) {
      troopsToMove = maxTroopsToMove;
    }

    // Capture territory
    state.territories.set(combat.defending, {
      ...defendingTerritory,
      owner: combat.attackerId,
      troops: troopsToMove,
    });

    // Update attacking territory
    state.territories.set(combat.attackingFrom, {
      ...attackingTerritory,
      troops: newAttackingTroops - troopsToMove,
    });

    changes.push({
      type: 'territory_captured',
      territoryId: combat.defending,
      from: previousOwner!,
      to: combat.attackerId,
    });

    // Check if defender is eliminated (owns no more territories)
    if (previousOwner) {
      let ownsTerritory = false;
      for (const territory of state.territories.values()) {
        if (territory.owner === previousOwner) {
          ownsTerritory = true;
          break;
        }
      }

      if (!ownsTerritory) {
        defenderEliminated = true;
        state.eliminatedPlayers.push(previousOwner);

        const defender = state.players.get(previousOwner);
        if (defender) {
          state.players.set(previousOwner, {
            ...defender,
            isEliminated: true,
          });
        }

        changes.push({
          type: 'player_eliminated',
          playerId: previousOwner,
        });

        // Check for HQ demolition
        if (defendingTerritory.hq?.owner === previousOwner) {
          changes.push({
            type: 'hq_demolished',
            playerId: previousOwner,
            territoryId: combat.defending,
          });
        }
      }
    }
  } else {
    // Combat ended without capture - update defender territory
    const newDefenderTroops = defendingTerritory.troops - totalDefenderLosses;
    state.territories.set(combat.defending, {
      ...defendingTerritory,
      troops: newDefenderTroops,
    });

    if (totalDefenderLosses > 0) {
      changes.push({
        type: 'troops_removed',
        territoryId: combat.defending,
        count: totalDefenderLosses,
      });
    }
  }

  // Set combat result
  state.combat = {
    ...combat,
    isActive: false,
    result: {
      winner: territoryCaptured ? 'attacker' : 'defender',
      territoryCaptured,
      attackerLosses: totalAttackerLosses,
      defenderLosses: totalDefenderLosses,
      defenderEliminated,
    },
  };

  return {
    success: true,
    changes,
    territoryCaptured,
    defenderEliminated,
  };
}

/**
 * Retreat from combat (attacker choice)
 */
export function retreatFromCombat(
  state: MutableGameState
): {
  success: boolean;
  error?: string;
  changes: StateChange[];
} {
  if (!state.combat || !state.combat.isActive) {
    return { success: false, error: 'No active combat', changes: [] };
  }

  const combat = state.combat;
  const changes: StateChange[] = [];

  // Apply casualties that have accumulated
  const attackingTerritory = state.territories.get(combat.attackingFrom)!;
  const defendingTerritory = state.territories.get(combat.defending)!;

  const totalAttackerLosses = combat.rounds.reduce((sum, r) => sum + r.attackerCasualties, 0);
  const totalDefenderLosses = combat.rounds.reduce((sum, r) => sum + r.defenderCasualties, 0);

  // Update territories
  state.territories.set(combat.attackingFrom, {
    ...attackingTerritory,
    troops: attackingTerritory.troops - totalAttackerLosses,
  });

  state.territories.set(combat.defending, {
    ...defendingTerritory,
    troops: defendingTerritory.troops - totalDefenderLosses,
  });

  if (totalAttackerLosses > 0) {
    changes.push({
      type: 'troops_removed',
      territoryId: combat.attackingFrom,
      count: totalAttackerLosses,
    });
  }

  if (totalDefenderLosses > 0) {
    changes.push({
      type: 'troops_removed',
      territoryId: combat.defending,
      count: totalDefenderLosses,
    });
  }

  // End combat with defender winning
  state.combat = {
    ...combat,
    isActive: false,
    result: {
      winner: 'defender',
      territoryCaptured: false,
      attackerLosses: totalAttackerLosses,
      defenderLosses: totalDefenderLosses,
      defenderEliminated: false,
    },
  };

  return { success: true, changes };
}

// =============================================================================
// Combat Queries
// =============================================================================

/**
 * Get current combat state for display
 */
export function getCombatState(state: MutableGameState): CombatState | null {
  return state.combat;
}

/**
 * Check if a player can attack
 */
export function canPlayerAttack(state: MutableGameState, playerId: string): boolean {
  // Must be in attack phase
  if (state.phase !== 'playing' || state.turnPhase !== 'attack') {
    return false;
  }

  // Must be their turn
  if (state.currentPlayerId !== playerId) {
    return false;
  }

  // Must not be in active combat
  if (state.combat && state.combat.isActive) {
    return false;
  }

  // Must have at least one territory with 2+ troops
  for (const territory of state.territories.values()) {
    if (territory.owner === playerId && territory.troops >= 2) {
      return true;
    }
  }

  return false;
}

/**
 * Get valid attack targets from a territory
 */
export function getValidAttackTargets(
  state: MutableGameState,
  fromTerritoryId: string,
  playerId: string,
  adjacencyMap: ReadonlyMap<string, ReadonlySet<string>>
): string[] {
  const territory = state.territories.get(fromTerritoryId);
  if (!territory || territory.owner !== playerId || territory.troops < 2) {
    return [];
  }

  const adjacent = adjacencyMap.get(fromTerritoryId);
  if (!adjacent) return [];

  const targets: string[] = [];
  for (const neighborId of adjacent) {
    const neighbor = state.territories.get(neighborId);
    if (neighbor && neighbor.owner !== playerId) {
      targets.push(neighborId);
    }
  }

  return targets;
}
