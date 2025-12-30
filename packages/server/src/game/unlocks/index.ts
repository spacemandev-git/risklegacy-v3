/**
 * Unlock Packs Module
 * 
 * Implements all pack-specific mechanics for Risk Legacy:
 * - Eliminated Pack: Comeback powers, mercenary scars
 * - Minor Cities Pack: Draft system, biohazard territories
 * - Second Win Pack: Homeland mechanic, resource card bonus
 * - World Capital Pack: Lead faction, private missions, world capital rules
 * - Three Missiles Pack: Fallout territory, mutant faction, missile powers
 * - Thirty Troops Pack: Alien island, ruins markers
 */

// Types
export * from './types.js';

// Eliminated Pack
export {
  COMEBACK_POWERS,
  initializeComebackPowers,
  getAvailableComebackPowers,
  assignComebackPower,
  getFactionComebackPower,
  canDrawResourceCardWithResourceful,
  getStealthyPlacementOptions,
  getWellArmedAttackBonus,
  getMobileHQMoveOptions,
  getConvincingBonusTroops,
  isImmuneToAmmoShortageDefense,
  getMercenaryScarEffect,
  isMercenaryTerritory,
  getMercenaryTerritories,
} from './eliminated.js';

// Minor Cities Pack
export {
  DRAFT_CARDS,
  initializeDraftState,
  setDraftOrder,
  draftCard,
  getCurrentDrafter,
  getFactionSelectionOrder,
  getLocationSelectionOrder,
  getStartingTroops,
  getStartingCoinCards,
  advanceToFactionSelection,
  advanceToLocationSelection,
  completeDraft,
  getBiohazardEffect,
  isBiohazardTerritory,
  getBiohazardTerritories,
  canRecruitToTerritory,
  getManeuverPenalty,
  calculateManeuverPathCost,
  MINOR_CITIES_EVENTS,
  type MinorCitiesEvent,
  type MinorCitiesEventEffect,
} from './minorcities.js';

// Second Win Pack
export {
  initializeFactionHomeland,
  recordStartingLocation,
  calculateHomeland,
  getFactionHomeland,
  hasFactionHomeland,
  getStartingLocationCounts,
  getResourceCardDrawOptions,
  canDrawFaceUpCard,
  SECOND_WIN_MISSIONS,
  checkMissionCondition,
  SECOND_WIN_EVENTS,
  type SecondWinMission,
  type SecondWinMissionCondition,
  type SecondWinEvent,
} from './secondwin.js';

// World Capital Pack
export {
  calculateLeadFaction,
  isLeadFaction,
  getLeadFactionPrivileges,
  createPrivateMission,
  WORLD_CAPITAL_MISSIONS,
  canCompletePrivateMission,
  completePrivateMission,
  initializeWorldCapital,
  getWorldCapitalBonuses,
  canStartInWorldCapital,
  getWorldCapitalStartingRules,
  WORLD_CAPITAL_POWERS,
  type LeadFactionPrivileges,
  type PrivateMissionResult,
  type WorldCapitalBonuses,
  type WorldCapitalStartingRules,
  type WorldCapitalPower,
} from './worldcapital.js';

// Three Missiles Pack
export {
  createFalloutTerritory,
  getFalloutEffects,
  isFalloutTerritory,
  calculateFalloutTroopLoss,
  getTroopsAfterFalloutEntry,
  canPlaceTroopsInFallout,
  canManeuverThroughFallout,
  getFalloutEndOfTurnLoss,
  canModifyFalloutTerritory,
  initializeMutantFaction,
  isMutantFaction,
  getMutantFalloutTreatment,
  MISSILE_POWERS,
  getAvailableMissilePowers,
  canGainMissilePower,
  canUseMissilePower,
  useMissilePower,
  createBringerOfNuclearFire,
  getBringerStartingMissiles,
  THREE_MISSILES_EVENTS,
  checkThreeMissilesTrigger,
  handleThreeMissilesTrigger,
  type ThreeMissilesEvent,
  type ThreeMissilesEventEffect,
  type MissilePowerResult,
  type ThreeMissilesTriggerResult,
} from './threemissiles.js';

// Thirty Troops Pack
export {
  ALIEN_ISLAND_CONFIG,
  createAlienIsland,
  isAlienIsland,
  getAlienIslandConnections,
  alienIslandProvidesContinentBonus,
  getAlienIslandValue,
  createRuinsMarker,
  hasRuins,
  getRuinsMarker,
  territoryCountsAsCity,
  canFortifyTerritory,
  canRebuildCityOnRuins,
  rebuildCityOnRuins,
  isAlienFaction,
  alienDestroyCity,
  FACTION_SCARS,
  applyFactionScar,
  getFactionScars,
  factionHasScar,
  getFactionRecruitmentPenalty,
  factionCanUseMissiles,
  getFactionMaxAttackDice,
  factionCanRecruitToScarredTerritory,
  factionCanSeeFaceUpCards,
  THIRTY_TROOPS_EVENTS,
  checkThirtyTroopsTrigger,
  handleThirtyTroopsTrigger,
  type ThirtyTroopsEvent,
  type ThirtyTroopsEventEffect,
  type AlienDestroyResult,
  type ThirtyTroopsTriggerResult,
} from './thirtytroops.js';
