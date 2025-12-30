/**
 * AI Module
 *
 * Re-exports all AI-related functionality.
 */

export {
	GameAnalyzer,
	type TerritoryAnalysis,
	type PlayerAnalysis,
	type GameAnalysis
} from './analyzer.js';

export {
	Personality,
	createRandomPersonality,
	type PersonalityType,
	type PersonalityTraits,
	type PersonalityModifiers
} from './personality.js';

export {
	DecisionEngine,
	type DecisionContext,
	type Decision,
	type DecisionEngineConfig
} from './decision.js';
