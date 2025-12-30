/**
 * Unlock Pack Mechanics Tests
 * 
 * Tests for all pack-specific mechanics in Risk Legacy.
 */

import { describe, test, expect } from 'bun:test';

// Eliminated Pack
import {
  COMEBACK_POWERS,
  initializeComebackPowers,
  getAvailableComebackPowers,
  assignComebackPower,
  getFactionComebackPower,
  canDrawResourceCardWithResourceful,
  getWellArmedAttackBonus,
  getConvincingBonusTroops,
  isImmuneToAmmoShortageDefense,
  isMercenaryTerritory,
} from '../src/game/unlocks/eliminated.js';

// Minor Cities Pack
import {
  DRAFT_CARDS,
  initializeDraftState,
  setDraftOrder,
  draftCard,
  getCurrentDrafter,
  getFactionSelectionOrder,
  getStartingTroops,
  isBiohazardTerritory,
  canRecruitToTerritory,
  getManeuverPenalty,
} from '../src/game/unlocks/minorcities.js';

// Second Win Pack
import {
  initializeFactionHomeland,
  recordStartingLocation,
  calculateHomeland,
  hasFactionHomeland,
  canDrawFaceUpCard,
  SECOND_WIN_MISSIONS,
} from '../src/game/unlocks/secondwin.js';

// World Capital Pack
import {
  calculateLeadFaction,
  isLeadFaction,
  getLeadFactionPrivileges,
  initializeWorldCapital,
  getWorldCapitalBonuses,
  canStartInWorldCapital,
  WORLD_CAPITAL_MISSIONS,
} from '../src/game/unlocks/worldcapital.js';

// Three Missiles Pack
import {
  createFalloutTerritory,
  isFalloutTerritory,
  calculateFalloutTroopLoss,
  getTroopsAfterFalloutEntry,
  canPlaceTroopsInFallout,
  isMutantFaction,
  MISSILE_POWERS,
  canUseMissilePower,
  checkThreeMissilesTrigger,
  handleThreeMissilesTrigger,
} from '../src/game/unlocks/threemissiles.js';

// Thirty Troops Pack
import {
  createAlienIsland,
  isAlienIsland,
  createRuinsMarker,
  hasRuins,
  territoryCountsAsCity,
  canFortifyTerritory,
  isAlienFaction,
  FACTION_SCARS,
  applyFactionScar,
  factionHasScar,
  getFactionRecruitmentPenalty,
  factionCanUseMissiles,
  getFactionMaxAttackDice,
  checkThirtyTroopsTrigger,
} from '../src/game/unlocks/thirtytroops.js';

// =============================================================================
// Eliminated Pack Tests
// =============================================================================

describe('Eliminated Pack - Comeback Powers', () => {
  test('has 6 comeback powers defined', () => {
    expect(Object.keys(COMEBACK_POWERS)).toHaveLength(6);
  });

  test('initializes all powers as unassigned', () => {
    const powers = initializeComebackPowers();
    
    expect(powers).toHaveLength(6);
    for (const power of powers) {
      expect(power.assigned).toBe(false);
      expect(power.assignedTo).toBeUndefined();
    }
  });

  test('assigns comeback power to faction', () => {
    const powers = initializeComebackPowers();
    
    const result = assignComebackPower(powers, 'resourceful', 'faction-1');
    
    expect(result.success).toBe(true);
    
    const power = getFactionComebackPower(powers, 'faction-1');
    expect(power).not.toBeNull();
    expect(power?.id).toBe('resourceful');
  });

  test('prevents assigning same power twice', () => {
    const powers = initializeComebackPowers();
    
    assignComebackPower(powers, 'resourceful', 'faction-1');
    const result = assignComebackPower(powers, 'resourceful', 'faction-2');
    
    expect(result.success).toBe(false);
    expect(result.error).toContain('already assigned');
  });

  test('prevents faction from having two powers', () => {
    const powers = initializeComebackPowers();
    
    assignComebackPower(powers, 'resourceful', 'faction-1');
    const result = assignComebackPower(powers, 'stealthy', 'faction-1');
    
    expect(result.success).toBe(false);
    expect(result.error).toContain('already has');
  });

  test('getAvailableComebackPowers returns only unassigned', () => {
    const powers = initializeComebackPowers();
    
    assignComebackPower(powers, 'resourceful', 'faction-1');
    assignComebackPower(powers, 'stealthy', 'faction-2');
    
    const available = getAvailableComebackPowers(powers);
    expect(available).toHaveLength(4);
    expect(available.find(p => p.id === 'resourceful')).toBeUndefined();
    expect(available.find(p => p.id === 'stealthy')).toBeUndefined();
  });
});

describe('Eliminated Pack - Power Effects', () => {
  test('Resourceful allows card draw when expanding into city', () => {
    // Without power, need to conquer
    expect(canDrawResourceCardWithResourceful(false, true, false)).toBe(false);
    
    // With power, expanding into city is enough
    expect(canDrawResourceCardWithResourceful(true, true, false)).toBe(true);
    
    // Conquering always works
    expect(canDrawResourceCardWithResourceful(false, false, true)).toBe(true);
  });

  test('Well-Armed gives +1 attack against HQ', () => {
    expect(getWellArmedAttackBonus(false, true)).toBe(0);
    expect(getWellArmedAttackBonus(true, false)).toBe(0);
    expect(getWellArmedAttackBonus(true, true)).toBe(1);
  });

  test('Convincing gives bonus troops per mercenary territory', () => {
    expect(getConvincingBonusTroops(false, 5)).toBe(0);
    expect(getConvincingBonusTroops(true, 0)).toBe(0);
    expect(getConvincingBonusTroops(true, 3)).toBe(3);
  });

  test('Well-Supplied grants ammo shortage immunity', () => {
    expect(isImmuneToAmmoShortageDefense(false)).toBe(false);
    expect(isImmuneToAmmoShortageDefense(true)).toBe(true);
  });
});

describe('Eliminated Pack - Mercenary Scars', () => {
  test('identifies mercenary territories', () => {
    const scars = new Map([
      ['territory-1', 'mercenary'],
      ['territory-2', 'bunker'],
    ]);
    
    expect(isMercenaryTerritory(scars, 'territory-1')).toBe(true);
    expect(isMercenaryTerritory(scars, 'territory-2')).toBe(false);
    expect(isMercenaryTerritory(scars, 'territory-3')).toBe(false);
  });
});

// =============================================================================
// Minor Cities Pack Tests
// =============================================================================

describe('Minor Cities Pack - Draft System', () => {
  test('has 20 draft cards', () => {
    expect(DRAFT_CARDS).toHaveLength(20);
  });

  test('initializes draft state', () => {
    const state = initializeDraftState(['p1', 'p2', 'p3']);
    
    expect(state.phase).toBe('rolling');
    expect(state.availableCards).toHaveLength(20);
    expect(state.draftedCards.size).toBe(0);
  });

  test('sets draft order from rolls', () => {
    const state = initializeDraftState(['p1', 'p2', 'p3']);
    const rolls = new Map([
      ['p1', 3],
      ['p2', 6],
      ['p3', 2],
    ]);
    
    const newState = setDraftOrder(state, rolls);
    
    expect(newState.phase).toBe('drafting');
    expect(newState.draftOrder).toEqual(['p2', 'p1', 'p3']); // Highest roll first
    expect(getCurrentDrafter(newState)).toBe('p2');
  });

  test('drafts cards in order', () => {
    let state = initializeDraftState(['p1', 'p2']);
    state = setDraftOrder(state, new Map([['p1', 5], ['p2', 3]]));
    
    // p1 drafts first
    const result1 = draftCard(state, 'draft-1');
    expect(result1.success).toBe(true);
    expect(result1.state.draftedCards.get('p1')?.id).toBe('draft-1');
    expect(getCurrentDrafter(result1.state)).toBe('p2');
    
    // p2 drafts second
    const result2 = draftCard(result1.state, 'draft-5');
    expect(result2.success).toBe(true);
    expect(result2.state.phase).toBe('faction_selection');
  });

  test('faction selection order based on draft cards', () => {
    let state = initializeDraftState(['p1', 'p2']);
    state = setDraftOrder(state, new Map([['p1', 5], ['p2', 3]]));
    
    // p1 gets draft-5 (factionOrder: 5), p2 gets draft-1 (factionOrder: 1)
    let result = draftCard(state, 'draft-5');
    result = draftCard(result.state, 'draft-1');
    
    const order = getFactionSelectionOrder(result.state);
    expect(order[0]).toBe('p2'); // Lower factionOrder picks first
    expect(order[1]).toBe('p1');
  });

  test('starting troops based on draft card', () => {
    let state = initializeDraftState(['p1', 'p2']);
    state = setDraftOrder(state, new Map([['p1', 5], ['p2', 3]]));
    
    let result = draftCard(state, 'draft-13'); // 12 troops
    result = draftCard(result.state, 'draft-1'); // 8 troops
    
    expect(getStartingTroops(result.state, 'p1')).toBe(12);
    expect(getStartingTroops(result.state, 'p2')).toBe(8);
  });
});

describe('Minor Cities Pack - Biohazard', () => {
  test('identifies biohazard territories', () => {
    const scars = new Map([
      ['territory-1', 'biohazard'],
      ['territory-2', 'bunker'],
    ]);
    
    expect(isBiohazardTerritory(scars, 'territory-1')).toBe(true);
    expect(isBiohazardTerritory(scars, 'territory-2')).toBe(false);
  });

  test('prevents recruitment to biohazard territory', () => {
    const scars = new Map([
      ['territory-1', 'biohazard'],
      ['territory-2', 'bunker'],
    ]);
    
    expect(canRecruitToTerritory(scars, 'territory-1')).toBe(false);
    expect(canRecruitToTerritory(scars, 'territory-2')).toBe(true);
  });

  test('applies maneuver penalty', () => {
    const scars = new Map([
      ['territory-1', 'biohazard'],
    ]);
    
    expect(getManeuverPenalty(scars, 'territory-1')).toBe(1);
    expect(getManeuverPenalty(scars, 'territory-2')).toBe(0);
  });
});

// =============================================================================
// Second Win Pack Tests
// =============================================================================

describe('Second Win Pack - Homeland', () => {
  test('initializes faction homeland', () => {
    const homeland = initializeFactionHomeland('faction-1');
    
    expect(homeland.factionId).toBe('faction-1');
    expect(homeland.homeland).toBeNull();
    expect(hasFactionHomeland(homeland)).toBe(false);
  });

  test('records starting locations and calculates homeland', () => {
    let homeland = initializeFactionHomeland('faction-1');
    
    // First game in Europe
    homeland = recordStartingLocation(homeland, 'europe');
    expect(homeland.homeland).toBe('europe');
    
    // Second game in Asia
    homeland = recordStartingLocation(homeland, 'asia');
    expect(homeland.homeland).toBeNull(); // Tied
    
    // Third game in Europe - now Europe is homeland
    homeland = recordStartingLocation(homeland, 'europe');
    expect(homeland.homeland).toBe('europe');
    expect(hasFactionHomeland(homeland)).toBe(true);
  });

  test('calculateHomeland returns null for ties', () => {
    const locations = new Map([
      ['europe', 2],
      ['asia', 2],
    ]);
    
    expect(calculateHomeland(locations)).toBeNull();
  });
});

describe('Second Win Pack - Resource Card Bonus', () => {
  test('can draw face-up card from homeland even without control', () => {
    // Without homeland bonus
    expect(canDrawFaceUpCard('t1', 'europe', ['t2', 't3'], false, null)).toBe(false);
    
    // With homeland bonus but different continent
    expect(canDrawFaceUpCard('t1', 'asia', ['t2', 't3'], true, 'europe')).toBe(false);
    
    // With homeland bonus and matching continent
    expect(canDrawFaceUpCard('t1', 'europe', ['t2', 't3'], true, 'europe')).toBe(true);
    
    // Controlling territory always works
    expect(canDrawFaceUpCard('t1', 'asia', ['t1'], false, null)).toBe(true);
  });
});

describe('Second Win Pack - Missions', () => {
  test('has 8 missions defined', () => {
    expect(SECOND_WIN_MISSIONS).toHaveLength(8);
  });
});

// =============================================================================
// World Capital Pack Tests
// =============================================================================

describe('World Capital Pack - Lead Faction', () => {
  test('calculates lead faction from wins', () => {
    const factionWins = new Map([
      ['faction-1', 3],
      ['faction-2', 1],
      ['faction-3', 2],
    ]);
    
    const result = calculateLeadFaction(factionWins, ['faction-1', 'faction-2', 'faction-3']);
    
    expect(result.leadFactionId).toBe('faction-1');
    expect(result.isTied).toBe(false);
    expect(isLeadFaction(result, 'faction-1')).toBe(true);
    expect(isLeadFaction(result, 'faction-2')).toBe(false);
  });

  test('returns no lead faction on tie', () => {
    const factionWins = new Map([
      ['faction-1', 2],
      ['faction-2', 2],
    ]);
    
    const result = calculateLeadFaction(factionWins, ['faction-1', 'faction-2']);
    
    expect(result.leadFactionId).toBeNull();
    expect(result.isTied).toBe(true);
  });

  test('only considers playing factions', () => {
    const factionWins = new Map([
      ['faction-1', 5], // Not playing
      ['faction-2', 1],
      ['faction-3', 2],
    ]);
    
    // faction-1 has most wins but isn't playing
    const result = calculateLeadFaction(factionWins, ['faction-2', 'faction-3']);
    
    expect(result.leadFactionId).toBe('faction-3');
  });

  test('lead faction gets privileges', () => {
    const factionWins = new Map([['faction-1', 3], ['faction-2', 1]]);
    const state = calculateLeadFaction(factionWins, ['faction-1', 'faction-2']);
    
    const privileges = getLeadFactionPrivileges(state, 'faction-1', true);
    
    expect(privileges.choosesMission).toBe(true);
    expect(privileges.startsInWorldCapital).toBe(true);
    expect(privileges.worldCapitalBonusTroops).toBe(3);
    
    // Non-lead gets no privileges
    const nonLeadPrivileges = getLeadFactionPrivileges(state, 'faction-2', true);
    expect(nonLeadPrivileges.choosesMission).toBe(false);
    expect(nonLeadPrivileges.startsInWorldCapital).toBe(false);
  });
});

describe('World Capital Pack - World Capital Territory', () => {
  test('initializes world capital', () => {
    const state = initializeWorldCapital('territory-1', 'player-1');
    
    expect(state.territoryId).toBe('territory-1');
    expect(state.population).toBe(5);
    expect(state.originalPlacerId).toBe('player-1');
  });

  test('original placer cannot start in world capital', () => {
    const state = initializeWorldCapital('territory-1', 'player-1');
    
    expect(canStartInWorldCapital(state, 'player-1')).toBe(false);
    expect(canStartInWorldCapital(state, 'player-2')).toBe(true);
  });

  test('world capital provides bonuses to lead faction', () => {
    const state = initializeWorldCapital('territory-1', 'player-1');
    
    const leadBonuses = getWorldCapitalBonuses(state, true);
    expect(leadBonuses.population).toBe(5);
    expect(leadBonuses.leadFactionStart).toBe(true);
    expect(leadBonuses.leadFactionBonusTroops).toBe(3);
    
    const nonLeadBonuses = getWorldCapitalBonuses(state, false);
    expect(nonLeadBonuses.leadFactionStart).toBe(false);
    expect(nonLeadBonuses.leadFactionBonusTroops).toBe(0);
  });
});

describe('World Capital Pack - Missions', () => {
  test('has 6 missions defined', () => {
    expect(WORLD_CAPITAL_MISSIONS).toHaveLength(6);
  });
});

// =============================================================================
// Three Missiles Pack Tests
// =============================================================================

describe('Three Missiles Pack - Fallout Territory', () => {
  test('creates fallout territory', () => {
    const fallout = createFalloutTerritory('territory-1', 5);
    
    expect(fallout.territoryId).toBe('territory-1');
    expect(fallout.createdInGame).toBe(5);
  });

  test('identifies fallout territory', () => {
    const falloutList = [createFalloutTerritory('territory-1', 5)];
    
    expect(isFalloutTerritory(falloutList, 'territory-1')).toBe(true);
    expect(isFalloutTerritory(falloutList, 'territory-2')).toBe(false);
  });

  test('calculates troop loss on entry', () => {
    expect(calculateFalloutTroopLoss(10)).toBe(5);
    expect(calculateFalloutTroopLoss(5)).toBe(3); // Round up
    expect(calculateFalloutTroopLoss(1)).toBe(1);
  });

  test('calculates troops after fallout entry', () => {
    expect(getTroopsAfterFalloutEntry(10)).toBe(5);
    expect(getTroopsAfterFalloutEntry(3)).toBe(1); // At least 1 survives
    expect(getTroopsAfterFalloutEntry(1)).toBe(1); // Minimum 1
  });

  test('mutant is immune to fallout placement restrictions', () => {
    const falloutList = [createFalloutTerritory('territory-1', 5)];
    
    expect(canPlaceTroopsInFallout(falloutList, 'territory-1', false)).toBe(false);
    expect(canPlaceTroopsInFallout(falloutList, 'territory-1', true)).toBe(true);
  });
});

describe('Three Missiles Pack - Mutant Faction', () => {
  test('identifies mutant faction', () => {
    expect(isMutantFaction('mutant')).toBe(true);
    expect(isMutantFaction('mutants')).toBe(true);
    expect(isMutantFaction('khan')).toBe(false);
  });
});

describe('Three Missiles Pack - Missile Powers', () => {
  test('has 4 missile powers defined', () => {
    expect(Object.keys(MISSILE_POWERS)).toHaveLength(4);
  });

  test('checks missile power usage conditions', () => {
    const power = MISSILE_POWERS.missile_power_1;
    
    // Has missiles, hasn't used power
    expect(canUseMissilePower(power, 2, false)).toBe(true);
    
    // Already used power this turn
    expect(canUseMissilePower(power, 2, true)).toBe(false);
    
    // Not enough missiles
    expect(canUseMissilePower(power, 0, false)).toBe(false);
  });
});

describe('Three Missiles Pack - Trigger Detection', () => {
  test('detects 3 missiles trigger', () => {
    expect(checkThreeMissilesTrigger(2)).toBe(false);
    expect(checkThreeMissilesTrigger(3)).toBe(true);
    expect(checkThreeMissilesTrigger(5)).toBe(true);
  });

  test('handles trigger result', () => {
    const result = handleThreeMissilesTrigger(3, 'territory-1', 'faction-1', false);
    
    expect(result.triggered).toBe(true);
    expect(result.falloutCreated).toBe(true);
    expect(result.bringerOfNuclearFireFaction).toBe('faction-1');
    expect(result.packShouldUnlock).toBe(true);
  });

  test('does not unlock already unlocked pack', () => {
    const result = handleThreeMissilesTrigger(3, 'territory-1', 'faction-1', true);
    
    expect(result.triggered).toBe(true);
    expect(result.packShouldUnlock).toBe(false);
  });
});

// =============================================================================
// Thirty Troops Pack Tests
// =============================================================================

describe('Thirty Troops Pack - Alien Island', () => {
  test('creates alien island', () => {
    const island = createAlienIsland('alien-island', ['asia-india', 'australia-western-australia']);
    
    expect(island.territoryId).toBe('alien-island');
    expect(island.continentId).toBeNull();
    expect(island.connections).toHaveLength(2);
  });

  test('identifies alien island', () => {
    const island = createAlienIsland('alien-island', ['t1', 't2']);
    
    expect(isAlienIsland(island, 'alien-island')).toBe(true);
    expect(isAlienIsland(island, 'other-territory')).toBe(false);
    expect(isAlienIsland(null, 'alien-island')).toBe(false);
  });
});

describe('Thirty Troops Pack - Ruins', () => {
  test('creates ruins marker', () => {
    const ruins = createRuinsMarker('territory-1', 'Big City', 'major', 5);
    
    expect(ruins.territoryId).toBe('territory-1');
    expect(ruins.originalCityName).toBe('Big City');
    expect(ruins.originalCityType).toBe('major');
    expect(ruins.canRebuild).toBe(true);
    expect(ruins.cannotFortify).toBe(true);
  });

  test('identifies ruins', () => {
    const ruinsList = [createRuinsMarker('territory-1', 'City', 'minor', 1)];
    
    expect(hasRuins(ruinsList, 'territory-1')).toBe(true);
    expect(hasRuins(ruinsList, 'territory-2')).toBe(false);
  });

  test('ruins do not count as city', () => {
    const cities = new Set(['territory-1', 'territory-2']);
    const ruins = [createRuinsMarker('territory-1', 'City', 'minor', 1)];
    
    expect(territoryCountsAsCity(cities, ruins, 'territory-1')).toBe(false);
    expect(territoryCountsAsCity(cities, ruins, 'territory-2')).toBe(true);
  });

  test('cannot fortify ruins', () => {
    const ruins = [createRuinsMarker('territory-1', 'City', 'minor', 1)];
    
    expect(canFortifyTerritory(ruins, 'territory-1')).toBe(false);
    expect(canFortifyTerritory(ruins, 'territory-2')).toBe(true);
  });
});

describe('Thirty Troops Pack - Alien Faction', () => {
  test('identifies alien faction', () => {
    expect(isAlienFaction('alien')).toBe(true);
    expect(isAlienFaction('aliens')).toBe(true);
    expect(isAlienFaction('khan')).toBe(false);
  });
});

describe('Thirty Troops Pack - Faction Scars', () => {
  test('has 5 faction scars defined', () => {
    expect(Object.keys(FACTION_SCARS)).toHaveLength(5);
  });

  test('applies faction scar', () => {
    const scar = applyFactionScar('unpopular', 'faction-1');
    
    expect(scar.id).toBe('unpopular');
    expect(scar.appliedTo).toBe('faction-1');
  });

  test('checks faction has scar', () => {
    const scars = [applyFactionScar('unpopular', 'faction-1')];
    
    expect(factionHasScar(scars, 'faction-1', 'unpopular')).toBe(true);
    expect(factionHasScar(scars, 'faction-1', 'primitive')).toBe(false);
    expect(factionHasScar(scars, 'faction-2', 'unpopular')).toBe(false);
  });

  test('unpopular scar gives recruitment penalty', () => {
    const scars = [applyFactionScar('unpopular', 'faction-1')];
    
    expect(getFactionRecruitmentPenalty(scars, 'faction-1')).toBe(2);
    expect(getFactionRecruitmentPenalty(scars, 'faction-2')).toBe(0);
  });

  test('primitive scar prevents missile use', () => {
    const scars = [applyFactionScar('primitive', 'faction-1')];
    
    expect(factionCanUseMissiles(scars, 'faction-1')).toBe(false);
    expect(factionCanUseMissiles(scars, 'faction-2')).toBe(true);
  });

  test('cautious scar limits attack dice', () => {
    const scars = [applyFactionScar('cautious', 'faction-1')];
    
    expect(getFactionMaxAttackDice(scars, 'faction-1')).toBe(2);
    expect(getFactionMaxAttackDice(scars, 'faction-2')).toBe(3);
  });
});

describe('Thirty Troops Pack - Trigger Detection', () => {
  test('detects 30 troops trigger', () => {
    expect(checkThirtyTroopsTrigger(29, true)).toBe(false);
    expect(checkThirtyTroopsTrigger(30, false)).toBe(false);
    expect(checkThirtyTroopsTrigger(30, true)).toBe(true);
    expect(checkThirtyTroopsTrigger(35, true)).toBe(true);
  });
});
