/**
 * Territory positions on the game board
 *
 * These coordinates are approximate center positions for each territory
 * on the standard Risk Legacy board (2048x1536 resolution).
 * Positions are in world coordinates.
 */

import type { TerritoryConfig } from './types.js';

/**
 * Default hit radius for territory click detection
 */
export const DEFAULT_HIT_RADIUS = 45;

/**
 * Territory position configurations
 * Manually positioned to align with the standard Risk Legacy board layout
 */
export const TERRITORY_POSITIONS: TerritoryConfig[] = [
	// ==========================================================================
	// North America (9 territories)
	// ==========================================================================
	{
		id: 'north-america-alaska',
		name: 'Alaska',
		continent: 'north-america',
		position: { x: 115, y: 200 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: ['north-america-northwest-territory', 'north-america-alberta', 'asia-kamchatka']
	},
	{
		id: 'north-america-northwest-territory',
		name: 'Northwest Territory',
		continent: 'north-america',
		position: { x: 230, y: 170 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'north-america-alaska',
			'north-america-alberta',
			'north-america-ontario',
			'north-america-greenland'
		]
	},
	{
		id: 'north-america-alberta',
		name: 'Alberta',
		continent: 'north-america',
		position: { x: 195, y: 270 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'north-america-alaska',
			'north-america-northwest-territory',
			'north-america-ontario',
			'north-america-western-united-states'
		]
	},
	{
		id: 'north-america-ontario',
		name: 'Ontario',
		continent: 'north-america',
		position: { x: 305, y: 280 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'north-america-northwest-territory',
			'north-america-alberta',
			'north-america-eastern-canada',
			'north-america-greenland',
			'north-america-western-united-states',
			'north-america-eastern-united-states'
		]
	},
	{
		id: 'north-america-eastern-canada',
		name: 'Eastern Canada',
		continent: 'north-america',
		position: { x: 420, y: 240 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'north-america-ontario',
			'north-america-greenland',
			'north-america-eastern-united-states'
		]
	},
	{
		id: 'north-america-greenland',
		name: 'Greenland',
		continent: 'north-america',
		position: { x: 535, y: 115 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'north-america-northwest-territory',
			'north-america-ontario',
			'north-america-eastern-canada',
			'europe-iceland'
		]
	},
	{
		id: 'north-america-western-united-states',
		name: 'Western United States',
		continent: 'north-america',
		position: { x: 195, y: 380 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'north-america-alberta',
			'north-america-ontario',
			'north-america-eastern-united-states',
			'north-america-central-america'
		]
	},
	{
		id: 'north-america-eastern-united-states',
		name: 'Eastern United States',
		continent: 'north-america',
		position: { x: 305, y: 410 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'north-america-ontario',
			'north-america-eastern-canada',
			'north-america-western-united-states',
			'north-america-central-america'
		]
	},
	{
		id: 'north-america-central-america',
		name: 'Central America',
		continent: 'north-america',
		position: { x: 225, y: 510 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'north-america-western-united-states',
			'north-america-eastern-united-states',
			'south-america-venezuela'
		]
	},

	// ==========================================================================
	// South America (4 territories)
	// ==========================================================================
	{
		id: 'south-america-venezuela',
		name: 'Venezuela',
		continent: 'south-america',
		position: { x: 305, y: 595 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'north-america-central-america',
			'south-america-peru',
			'south-america-brazil'
		]
	},
	{
		id: 'south-america-peru',
		name: 'Peru',
		continent: 'south-america',
		position: { x: 290, y: 720 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: ['south-america-venezuela', 'south-america-brazil', 'south-america-argentina']
	},
	{
		id: 'south-america-brazil',
		name: 'Brazil',
		continent: 'south-america',
		position: { x: 400, y: 700 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'south-america-venezuela',
			'south-america-peru',
			'south-america-argentina',
			'africa-north-africa'
		]
	},
	{
		id: 'south-america-argentina',
		name: 'Argentina',
		continent: 'south-america',
		position: { x: 330, y: 850 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: ['south-america-peru', 'south-america-brazil']
	},

	// ==========================================================================
	// Europe (7 territories)
	// ==========================================================================
	{
		id: 'europe-iceland',
		name: 'Iceland',
		continent: 'europe',
		position: { x: 635, y: 170 },
		hitRadius: 35,
		adjacentTo: ['north-america-greenland', 'europe-great-britain', 'europe-scandinavia']
	},
	{
		id: 'europe-great-britain',
		name: 'Great Britain',
		continent: 'europe',
		position: { x: 640, y: 290 },
		hitRadius: 35,
		adjacentTo: [
			'europe-iceland',
			'europe-scandinavia',
			'europe-northern-europe',
			'europe-western-europe'
		]
	},
	{
		id: 'europe-scandinavia',
		name: 'Scandinavia',
		continent: 'europe',
		position: { x: 745, y: 195 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'europe-iceland',
			'europe-great-britain',
			'europe-northern-europe',
			'europe-russia'
		]
	},
	{
		id: 'europe-northern-europe',
		name: 'Northern Europe',
		continent: 'europe',
		position: { x: 745, y: 310 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'europe-great-britain',
			'europe-scandinavia',
			'europe-western-europe',
			'europe-southern-europe',
			'europe-russia'
		]
	},
	{
		id: 'europe-western-europe',
		name: 'Western Europe',
		continent: 'europe',
		position: { x: 645, y: 410 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'europe-great-britain',
			'europe-northern-europe',
			'europe-southern-europe',
			'africa-north-africa'
		]
	},
	{
		id: 'europe-southern-europe',
		name: 'Southern Europe',
		continent: 'europe',
		position: { x: 770, y: 410 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'europe-northern-europe',
			'europe-western-europe',
			'europe-russia',
			'africa-north-africa',
			'africa-egypt',
			'asia-middle-east'
		]
	},
	{
		id: 'europe-russia',
		name: 'Russia',
		continent: 'europe',
		position: { x: 890, y: 260 },
		hitRadius: 55,
		adjacentTo: [
			'europe-scandinavia',
			'europe-northern-europe',
			'europe-southern-europe',
			'asia-ural',
			'asia-afghanistan',
			'asia-middle-east'
		]
	},

	// ==========================================================================
	// Africa (6 territories)
	// ==========================================================================
	{
		id: 'africa-north-africa',
		name: 'North Africa',
		continent: 'africa',
		position: { x: 680, y: 560 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'south-america-brazil',
			'europe-western-europe',
			'europe-southern-europe',
			'africa-egypt',
			'africa-east-africa',
			'africa-central-africa'
		]
	},
	{
		id: 'africa-egypt',
		name: 'Egypt',
		continent: 'africa',
		position: { x: 800, y: 515 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'europe-southern-europe',
			'africa-north-africa',
			'africa-east-africa',
			'asia-middle-east'
		]
	},
	{
		id: 'africa-east-africa',
		name: 'East Africa',
		continent: 'africa',
		position: { x: 830, y: 640 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'africa-north-africa',
			'africa-egypt',
			'africa-central-africa',
			'africa-south-africa',
			'africa-madagascar',
			'asia-middle-east'
		]
	},
	{
		id: 'africa-central-africa',
		name: 'Central Africa',
		continent: 'africa',
		position: { x: 750, y: 700 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: ['africa-north-africa', 'africa-east-africa', 'africa-south-africa']
	},
	{
		id: 'africa-south-africa',
		name: 'South Africa',
		continent: 'africa',
		position: { x: 790, y: 820 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: ['africa-central-africa', 'africa-east-africa', 'africa-madagascar']
	},
	{
		id: 'africa-madagascar',
		name: 'Madagascar',
		continent: 'africa',
		position: { x: 890, y: 800 },
		hitRadius: 35,
		adjacentTo: ['africa-east-africa', 'africa-south-africa']
	},

	// ==========================================================================
	// Asia (12 territories)
	// ==========================================================================
	{
		id: 'asia-ural',
		name: 'Ural',
		continent: 'asia',
		position: { x: 1020, y: 260 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: ['europe-russia', 'asia-siberia', 'asia-afghanistan', 'asia-china']
	},
	{
		id: 'asia-siberia',
		name: 'Siberia',
		continent: 'asia',
		position: { x: 1130, y: 195 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: ['asia-ural', 'asia-yakutsk', 'asia-irkutsk', 'asia-mongolia', 'asia-china']
	},
	{
		id: 'asia-yakutsk',
		name: 'Yakutsk',
		continent: 'asia',
		position: { x: 1250, y: 150 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: ['asia-siberia', 'asia-irkutsk', 'asia-kamchatka']
	},
	{
		id: 'asia-kamchatka',
		name: 'Kamchatka',
		continent: 'asia',
		position: { x: 1380, y: 170 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'north-america-alaska',
			'asia-yakutsk',
			'asia-irkutsk',
			'asia-mongolia',
			'asia-japan'
		]
	},
	{
		id: 'asia-irkutsk',
		name: 'Irkutsk',
		continent: 'asia',
		position: { x: 1250, y: 270 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: ['asia-siberia', 'asia-yakutsk', 'asia-kamchatka', 'asia-mongolia']
	},
	{
		id: 'asia-mongolia',
		name: 'Mongolia',
		continent: 'asia',
		position: { x: 1280, y: 360 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: ['asia-siberia', 'asia-irkutsk', 'asia-kamchatka', 'asia-china', 'asia-japan']
	},
	{
		id: 'asia-china',
		name: 'China',
		continent: 'asia',
		position: { x: 1180, y: 420 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'asia-ural',
			'asia-siberia',
			'asia-mongolia',
			'asia-afghanistan',
			'asia-india',
			'asia-southeast-asia'
		]
	},
	{
		id: 'asia-afghanistan',
		name: 'Afghanistan',
		continent: 'asia',
		position: { x: 1000, y: 380 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: ['europe-russia', 'asia-ural', 'asia-china', 'asia-middle-east', 'asia-india']
	},
	{
		id: 'asia-middle-east',
		name: 'Middle East',
		continent: 'asia',
		position: { x: 900, y: 480 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'europe-southern-europe',
			'europe-russia',
			'africa-egypt',
			'africa-east-africa',
			'asia-afghanistan',
			'asia-india'
		]
	},
	{
		id: 'asia-india',
		name: 'India',
		continent: 'asia',
		position: { x: 1060, y: 520 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: ['asia-afghanistan', 'asia-china', 'asia-middle-east', 'asia-southeast-asia']
	},
	{
		id: 'asia-southeast-asia',
		name: 'Southeast Asia',
		continent: 'asia',
		position: { x: 1180, y: 560 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: ['asia-china', 'asia-india', 'australia-indonesia']
	},
	{
		id: 'asia-japan',
		name: 'Japan',
		continent: 'asia',
		position: { x: 1410, y: 350 },
		hitRadius: 35,
		adjacentTo: ['asia-kamchatka', 'asia-mongolia']
	},

	// ==========================================================================
	// Australia (4 territories)
	// ==========================================================================
	{
		id: 'australia-indonesia',
		name: 'Indonesia',
		continent: 'australia',
		position: { x: 1240, y: 670 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'asia-southeast-asia',
			'australia-new-guinea',
			'australia-western-australia'
		]
	},
	{
		id: 'australia-new-guinea',
		name: 'New Guinea',
		continent: 'australia',
		position: { x: 1390, y: 640 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'australia-indonesia',
			'australia-western-australia',
			'australia-eastern-australia'
		]
	},
	{
		id: 'australia-western-australia',
		name: 'Western Australia',
		continent: 'australia',
		position: { x: 1280, y: 810 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: [
			'australia-indonesia',
			'australia-new-guinea',
			'australia-eastern-australia'
		]
	},
	{
		id: 'australia-eastern-australia',
		name: 'Eastern Australia',
		continent: 'australia',
		position: { x: 1410, y: 810 },
		hitRadius: DEFAULT_HIT_RADIUS,
		adjacentTo: ['australia-new-guinea', 'australia-western-australia']
	}
];

/**
 * Map of territory ID to config for quick lookup
 */
export const TERRITORY_CONFIG_MAP = new Map<string, TerritoryConfig>(
	TERRITORY_POSITIONS.map((t) => [t.id, t])
);

/**
 * Get territory config by ID
 */
export function getTerritoryConfig(territoryId: string): TerritoryConfig | undefined {
	return TERRITORY_CONFIG_MAP.get(territoryId);
}
