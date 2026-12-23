import type { FloodZoneDefinition, HazardIncident, IncidentTypeMeta, LatLngPoint } from './types';

export const MIAMI_CENTER: LatLngPoint = { lat: 25.7743, lng: -80.1937 };
export const INITIAL_ZOOM = 13;
export const DEFAULT_SHELTER_QUERY = 'hospital and community center in Miami, FL';
export const GMP_ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

export const INCIDENT_TYPE_OPTIONS: IncidentTypeMeta[] = [
	{
		value: 'street_flooding',
		label: 'Street Flooding (> 6 in)',
		defaultWeight: 7,
		badgeColor: '#dc2626'
	},
	{
		value: 'storm_surge',
		label: 'Coastal Storm Surge',
		defaultWeight: 10,
		badgeColor: '#991b1b'
	},
	{
		value: 'downed_powerline',
		label: 'Downed Power Line',
		defaultWeight: 9,
		badgeColor: '#d97706'
	},
	{
		value: 'blocked_road',
		label: 'Blocked Evacuation Corridor',
		defaultWeight: 8,
		badgeColor: '#ea580c'
	},
	{
		value: 'wind_damage',
		label: 'Structural / Tree Wind Damage',
		defaultWeight: 6,
		badgeColor: '#b45309'
	}
];

export const FLOOD_ZONES: FloodZoneDefinition[] = [
	{
		id: 'biscayne-surge-zone',
		name: 'Zone A — Biscayne Bayfront & Brickell Surge Zone',
		severity: 'severe',
		advisory: 'Active coastal storm surge warning (1.5–2.8 m inundation risk). Avoid Brickell Ave & Biscayne Blvd shoreline.',
		fillColor: '#dc2626',
		strokeColor: '#991b1b',
		paths: [
			{ lat: 25.7812, lng: -80.1912 },
			{ lat: 25.7812, lng: -80.1838 },
			{ lat: 25.7582, lng: -80.1862 },
			{ lat: 25.7582, lng: -80.1958 },
			{ lat: 25.7712, lng: -80.1924 }
		]
	},
	{
		id: 'edgewater-little-river-basin',
		name: 'Zone B — Edgewater & Little River Tidal Basin',
		severity: 'high',
		advisory: 'High-tide drainage overflow along NE 2nd Ave and Biscayne Corridor. Standing water reported.',
		fillColor: '#ea580c',
		strokeColor: '#c2410c',
		paths: [
			{ lat: 25.8112, lng: -80.1922 },
			{ lat: 25.8112, lng: -80.1842 },
			{ lat: 25.7928, lng: -80.1852 },
			{ lat: 25.7928, lng: -80.1938 }
		]
	},
	{
		id: 'miami-river-drain-corridor',
		name: 'Zone C — Miami River & Flagler Drain Corridor',
		severity: 'moderate',
		advisory: 'Riverbank surcharge and storm drain backflow along SW 1st St / Flagler St.',
		fillColor: '#f59e0b',
		strokeColor: '#b45309',
		paths: [
			{ lat: 25.7748, lng: -80.2088 },
			{ lat: 25.7748, lng: -80.1966 },
			{ lat: 25.7686, lng: -80.1966 },
			{ lat: 25.7686, lng: -80.2088 }
		]
	}
];

export const SEED_INCIDENTS: HazardIncident[] = [
	{
		id: 'seed-01',
		lat: 25.7749,
		lng: -80.1872,
		weight: 9,
		type: 'storm_surge',
		address: 'Bayfront Park / Biscayne Blvd, Miami, FL',
		elevationMeters: 0.9,
		reportedAt: '2026-12-22T15:10:00Z',
		notes: 'Seawall overtopping along Biscayne Bayfront.'
	},
	{
		id: 'seed-02',
		lat: 25.7722,
		lng: -80.1886,
		weight: 8,
		type: 'street_flooding',
		address: 'SE 2nd St & Biscayne Blvd Way, Miami, FL',
		elevationMeters: 1.1,
		reportedAt: '2026-12-22T15:14:00Z',
		notes: 'Knee-deep standing water across eastbound lanes.'
	},
	{
		id: 'seed-03',
		lat: 25.7654,
		lng: -80.1912,
		weight: 10,
		type: 'storm_surge',
		address: 'Brickell Ave & SE 8th St, Miami, FL',
		elevationMeters: 0.8,
		reportedAt: '2026-12-22T15:18:00Z',
		notes: 'Tidal surge pushing into Brickell financial district.'
	},
	{
		id: 'seed-04',
		lat: 25.7621,
		lng: -80.1928,
		weight: 9,
		type: 'street_flooding',
		address: 'Brickell Ave & SE 12th St, Miami, FL',
		elevationMeters: 1.0,
		reportedAt: '2026-12-22T15:20:00Z',
		notes: 'Storm drains overwhelmed near Brickell Bay Dr.'
	},
	{
		id: 'seed-05',
		lat: 25.7688,
		lng: -80.1895,
		weight: 7,
		type: 'blocked_road',
		address: 'Brickell Key Dr Bridge Approach, Miami, FL',
		elevationMeters: 1.3,
		reportedAt: '2026-12-22T15:22:00Z',
		notes: 'Access restricted due to high-water pooling.'
	},
	{
		id: 'seed-06',
		lat: 25.7782,
		lng: -80.1889,
		weight: 8,
		type: 'street_flooding',
		address: 'NE 5th St & Biscayne Blvd, Miami, FL',
		elevationMeters: 1.2,
		reportedAt: '2026-12-22T15:24:00Z',
		notes: 'Curb-to-curb flooding blocking right lanes.'
	},
	{
		id: 'seed-07',
		lat: 25.7848,
		lng: -80.1879,
		weight: 6,
		type: 'wind_damage',
		address: 'Venetian Causeway & N Bayshore Dr, Miami, FL',
		elevationMeters: 1.5,
		reportedAt: '2026-12-22T15:26:00Z',
		notes: 'Palm fronds and debris obstructing causeway ramp.'
	},
	{
		id: 'seed-08',
		lat: 25.7962,
		lng: -80.1884,
		weight: 9,
		type: 'street_flooding',
		address: 'NE 22nd St & N Bayshore Dr, Edgewater, Miami, FL',
		elevationMeters: 0.9,
		reportedAt: '2026-12-22T15:28:00Z',
		notes: 'Bayfront drainage backup submerging intersection.'
	},
	{
		id: 'seed-09',
		lat: 25.8015,
		lng: -80.1892,
		weight: 8,
		type: 'storm_surge',
		address: 'NE 26th St & Biscayne Blvd, Edgewater, Miami, FL',
		elevationMeters: 1.0,
		reportedAt: '2026-12-22T15:30:00Z',
		notes: 'Tidal push flooding east side avenues.'
	},
	{
		id: 'seed-10',
		lat: 25.8065,
		lng: -80.1878,
		weight: 7,
		type: 'street_flooding',
		address: 'NE 31st St & NE 5th Ave, Edgewater, Miami, FL',
		elevationMeters: 1.1,
		reportedAt: '2026-12-22T15:32:00Z',
		notes: 'Standing stormwater > 10 inches.'
	},
	{
		id: 'seed-11',
		lat: 25.7719,
		lng: -80.2014,
		weight: 8,
		type: 'street_flooding',
		address: 'W Flagler St & SW 4th Ave, Miami, FL',
		elevationMeters: 1.4,
		reportedAt: '2026-12-22T15:34:00Z',
		notes: 'Miami River backflow flooding Flagler intersection.'
	},
	{
		id: 'seed-12',
		lat: 25.7704,
		lng: -80.2055,
		weight: 7,
		type: 'blocked_road',
		address: 'SW 1st St & SW 7th Ave, Little Havana, Miami, FL',
		elevationMeters: 1.5,
		reportedAt: '2026-12-22T15:35:00Z',
		notes: 'Downed tree limb and flooded storm basin.'
	},
	{
		id: 'seed-13',
		lat: 25.7731,
		lng: -80.1986,
		weight: 6,
		type: 'downed_powerline',
		address: 'NW 2nd Ave & NW 1st St, Downtown Miami, FL',
		elevationMeters: 1.8,
		reportedAt: '2026-12-22T15:38:00Z',
		notes: 'Utility crew dispatched for arcing transformer.'
	},
	{
		id: 'seed-14',
		lat: 25.7764,
		lng: -80.1951,
		weight: 5,
		type: 'street_flooding',
		address: 'NE 2nd St & NE 1st Ave, Downtown Miami, FL',
		elevationMeters: 2.0,
		reportedAt: '2026-12-22T15:40:00Z',
		notes: 'Slow drainage around transit corridor.'
	},
	{
		id: 'seed-15',
		lat: 25.7888,
		lng: -80.1995,
		weight: 6,
		type: 'wind_damage',
		address: 'NW 20th St & NW 2nd Ave, Wynwood, Miami, FL',
		elevationMeters: 2.3,
		reportedAt: '2026-12-22T15:42:00Z',
		notes: 'Signage debris and localized street pooling.'
	},
	{
		id: 'seed-16',
		lat: 25.7985,
		lng: -80.1989,
		weight: 5,
		type: 'street_flooding',
		address: 'NW 24th St & N Miami Ave, Wynwood, Miami, FL',
		elevationMeters: 2.1,
		reportedAt: '2026-12-22T15:44:00Z',
		notes: 'Moderate pooling in low-crown roadway.'
	},
	{
		id: 'seed-17',
		lat: 25.7595,
		lng: -80.1952,
		weight: 8,
		type: 'street_flooding',
		address: 'S Miami Ave & SW 15th Rd, Miami, FL',
		elevationMeters: 1.2,
		reportedAt: '2026-12-22T15:46:00Z',
		notes: 'Deep curb flooding near Rickenbacker approach.'
	},
	{
		id: 'seed-18',
		lat: 25.7512,
		lng: -80.2035,
		weight: 7,
		type: 'storm_surge',
		address: 'Vizcaya Station / US-1 & SW 32nd Rd, Miami, FL',
		elevationMeters: 1.3,
		reportedAt: '2026-12-22T15:48:00Z',
		notes: 'Bayfront runoff crossing S Bayshore Dr.'
	},
	{
		id: 'seed-19',
		lat: 25.7418,
		lng: -80.2192,
		weight: 6,
		type: 'street_flooding',
		address: 'S Bayshore Dr & Aviation Ave, Coconut Grove, Miami, FL',
		elevationMeters: 1.1,
		reportedAt: '2026-12-22T15:50:00Z',
		notes: 'Coastal road pooling along Coconut Grove.'
	},
	{
		id: 'seed-20',
		lat: 25.7864,
		lng: -80.2122,
		weight: 5,
		type: 'downed_powerline',
		address: 'NW 14th St & NW 10th Ave, Health District, Miami, FL',
		elevationMeters: 2.8,
		reportedAt: '2026-12-22T15:52:00Z',
		notes: 'Branch on secondary power line; passable via NW 12th Ave.'
	},
	{
		id: 'seed-21',
		lat: 25.7642,
		lng: -80.2155,
		weight: 6,
		type: 'street_flooding',
		address: 'SW 8th St & SW 13th Ave, Little Havana, Miami, FL',
		elevationMeters: 2.2,
		reportedAt: '2026-12-22T15:54:00Z',
		notes: 'Localized flooding in westbound Calle Ocho lane.'
	},
	{
		id: 'seed-22',
		lat: 25.7812,
		lng: -80.1755,
		weight: 8,
		type: 'blocked_road',
		address: 'MacArthur Causeway (I-395 E), Miami, FL',
		elevationMeters: 1.4,
		reportedAt: '2026-12-22T15:56:00Z',
		notes: 'High wind gusts and water spray across causeway.'
	},
	{
		id: 'seed-23',
		lat: 25.7668,
		lng: -80.1932,
		weight: 9,
		type: 'street_flooding',
		address: 'SW 7th St & S Miami Ave, Brickell, Miami, FL',
		elevationMeters: 1.1,
		reportedAt: '2026-12-22T15:58:00Z',
		notes: 'Brickell City Centre underpass drainage saturated.'
	},
	{
		id: 'seed-24',
		lat: 25.7758,
		lng: -80.1864,
		weight: 9,
		type: 'storm_surge',
		address: 'Port Blvd & Biscayne Blvd, Downtown Miami, FL',
		elevationMeters: 0.9,
		reportedAt: '2026-12-22T16:00:00Z',
		notes: 'PortMiami bridge entrance experiencing high surge.'
	},
	{
		id: 'seed-25',
		lat: 25.7918,
		lng: -80.1904,
		weight: 7,
		type: 'street_flooding',
		address: 'NE 17th St & NE 2nd Ave, Omni, Miami, FL',
		elevationMeters: 1.3,
		reportedAt: '2026-12-22T16:02:00Z',
		notes: 'Stormwater pooling outside Omni transit hub.'
	},
	{
		id: 'seed-26',
		lat: 25.7988,
		lng: -80.1869,
		weight: 8,
		type: 'street_flooding',
		address: 'NE 24th St & N Bayshore Dr, Miami, FL',
		elevationMeters: 0.8,
		reportedAt: '2026-12-22T16:04:00Z',
		notes: 'Water over seawall into Margaret Pace Park edge.'
	},
	{
		id: 'seed-27',
		lat: 25.7712,
		lng: -80.1945,
		weight: 7,
		type: 'street_flooding',
		address: 'SW 2nd Ave & Miami Riverwalk, Miami, FL',
		elevationMeters: 1.3,
		reportedAt: '2026-12-22T16:06:00Z',
		notes: 'Riverwalk submerged along south bank.'
	},
	{
		id: 'seed-28',
		lat: 25.7736,
		lng: -80.2038,
		weight: 7,
		type: 'street_flooding',
		address: 'NW North River Dr & W Flagler St, Miami, FL',
		elevationMeters: 1.4,
		reportedAt: '2026-12-22T16:08:00Z',
		notes: 'High river stage cresting over roadway.'
	}
];
