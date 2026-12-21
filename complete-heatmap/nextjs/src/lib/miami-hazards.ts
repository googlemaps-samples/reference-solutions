import type { FloodZonePolygon, HazardIncident, LatLngPoint } from '@/types/hazard';

export const MIAMI_CENTER: LatLngPoint = {
  lat: 25.7743,
  lng: -80.1937,
};

export const INITIAL_MAP_ZOOM = 13;

export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

export const MAPS_LIBRARIES: Array<
  'core' | 'maps' | 'marker' | 'places' | 'routes' | 'geocoding' | 'elevation' | 'geometry'
> = ['core', 'maps', 'marker', 'places', 'routes', 'geocoding', 'elevation', 'geometry'];

export const SEED_SHELTER_QUERY = 'hospital and community center in Miami, FL';

/**
 * Active Miami flood-hazard zone polygons for coastal surge & canal overflow monitoring.
 * Positioned along Brickell/Miami River, Edgewater Bayfront, and Little River basins
 * so evacuation corridors cleanly demonstrate polygon intersection checks and bypass detours.
 */
export const FLOOD_HAZARD_ZONES: FloodZonePolygon[] = [
  {
    id: 'zone-brickell-river',
    name: 'Brickell & Miami River Surge Basin',
    riskLevel: 'CRITICAL',
    advisory: 'Active coastal surge & tidal backflow warning (1.2m–1.8m). Avoid Brickell Ave & SE 2nd Ave bridges.',
    fillColor: '#ef4444',
    strokeColor: '#b91c1c',
    paths: [
      { lat: 25.7702, lng: -80.2008 },
      { lat: 25.7712, lng: -80.1852 },
      { lat: 25.7586, lng: -80.1862 },
      { lat: 25.7582, lng: -80.2004 },
    ],
  },
  {
    id: 'zone-edgewater-bay',
    name: 'Edgewater & Biscayne Bayfront Zone',
    riskLevel: 'HIGH',
    advisory: 'King-tide and storm-drain surcharge along Biscayne Bayshore & NE 2nd Ave corridor.',
    fillColor: '#f59e0b',
    strokeColor: '#d97706',
    paths: [
      { lat: 25.8085, lng: -80.1924 },
      { lat: 25.8092, lng: -80.1838 },
      { lat: 25.7888, lng: -80.1846 },
      { lat: 25.7892, lng: -80.1928 },
    ],
  },
  {
    id: 'zone-little-havana-canal',
    name: 'South Fork Miami River Lowland',
    riskLevel: 'HIGH',
    advisory: 'Low-lying canal spillover along NW/SW 7th St to NW 17th Ave.',
    fillColor: '#f97316',
    strokeColor: '#c2410c',
    paths: [
      { lat: 25.7815, lng: -80.2235 },
      { lat: 25.7824, lng: -80.2102 },
      { lat: 25.7722, lng: -80.2105 },
      { lat: 25.7718, lng: -80.2238 },
    ],
  },
];

/**
 * Initial civic storm/flooding incident density dataset for the deck.gl HeatmapLayer.
 * Represents baseline municipal hazard report clusters across Miami flood-prone corridors.
 */
export const INITIAL_HAZARD_INCIDENTS: HazardIncident[] = [
  // Brickell & Miami River Surge Cluster
  { id: 'inc-01', lat: 25.7662, lng: -80.1912, category: 'Coastal Storm Surge', severity: 5, address: 'Brickell Ave & SE 8th St, Miami, FL', elevationMeters: 1.1, windSummary: '48 km/h ESE', precipitationSummary: '14 mm/hr', reportedAt: '2026-12-21T18:10:00Z' },
  { id: 'inc-02', lat: 25.7681, lng: -80.1935, category: 'Street Flooding', severity: 5, address: 'S Miami Ave & SE 5th St, Miami, FL', elevationMeters: 1.3, windSummary: '46 km/h ESE', precipitationSummary: '13 mm/hr', reportedAt: '2026-12-21T18:14:00Z' },
  { id: 'inc-03', lat: 25.7645, lng: -80.1891, category: 'Coastal Storm Surge', severity: 5, address: 'Brickell Bay Dr & SE 10th St, Miami, FL', elevationMeters: 0.9, windSummary: '50 km/h ESE', precipitationSummary: '15 mm/hr', reportedAt: '2026-12-21T18:18:00Z' },
  { id: 'inc-04', lat: 25.7623, lng: -80.1942, category: 'Street Flooding', severity: 4, address: 'SW 1st Ave & SW 12th St, Miami, FL', elevationMeters: 1.4, windSummary: '44 km/h ESE', precipitationSummary: '12 mm/hr', reportedAt: '2026-12-21T18:22:00Z' },
  { id: 'inc-05', lat: 25.7695, lng: -80.1886, category: 'Blocked Storm Drain', severity: 4, address: 'Brickell Key Dr, Miami, FL', elevationMeters: 1.0, windSummary: '49 km/h ESE', precipitationSummary: '14 mm/hr', reportedAt: '2026-12-21T18:25:00Z' },
  { id: 'inc-06', lat: 25.7604, lng: -80.1920, category: 'Street Flooding', severity: 5, address: 'Brickell Ave & SE 14th St, Miami, FL', elevationMeters: 1.2, windSummary: '47 km/h ESE', precipitationSummary: '13 mm/hr', reportedAt: '2026-12-21T18:30:00Z' },
  { id: 'inc-07', lat: 25.7670, lng: -80.1981, category: 'Downed Power Line', severity: 4, address: 'SW 3rd Ave & SW 7th St, Miami, FL', elevationMeters: 1.7, windSummary: '45 km/h ESE', precipitationSummary: '11 mm/hr', reportedAt: '2026-12-21T18:34:00Z' },
  { id: 'inc-08', lat: 25.7636, lng: -80.1972, category: 'Blocked Storm Drain', severity: 4, address: 'SW 2nd Ave & SW 11th St, Miami, FL', elevationMeters: 1.6, windSummary: '43 km/h ESE', precipitationSummary: '12 mm/hr', reportedAt: '2026-12-21T18:39:00Z' },
  { id: 'inc-09', lat: 25.7654, lng: -80.1874, category: 'Coastal Storm Surge', severity: 5, address: 'Brickell Bay Dr & SE 8th St, Miami, FL', elevationMeters: 0.8, windSummary: '51 km/h ESE', precipitationSummary: '15 mm/hr', reportedAt: '2026-12-21T18:41:00Z' },
  { id: 'inc-10', lat: 25.7698, lng: -80.1955, category: 'Street Flooding', severity: 4, address: 'SW 1st St & SW 1st Ave, Miami, FL', elevationMeters: 1.5, windSummary: '44 km/h ESE', precipitationSummary: '12 mm/hr', reportedAt: '2026-12-21T18:45:00Z' },

  // Edgewater & Biscayne Bayfront Cluster
  { id: 'inc-11', lat: 25.7924, lng: -80.1871, category: 'Coastal Storm Surge', severity: 5, address: 'N Bayshore Dr & NE 17th St, Miami, FL', elevationMeters: 1.0, windSummary: '47 km/h E', precipitationSummary: '13 mm/hr', reportedAt: '2026-12-21T18:47:00Z' },
  { id: 'inc-12', lat: 25.7962, lng: -80.1885, category: 'Street Flooding', severity: 4, address: 'Biscayne Blvd & NE 21st St, Miami, FL', elevationMeters: 1.4, windSummary: '45 km/h E', precipitationSummary: '12 mm/hr', reportedAt: '2026-12-21T18:50:00Z' },
  { id: 'inc-13', lat: 25.7995, lng: -80.1864, category: 'Coastal Storm Surge', severity: 5, address: 'N Bayshore Dr & NE 24th St, Miami, FL', elevationMeters: 0.9, windSummary: '48 km/h E', precipitationSummary: '14 mm/hr', reportedAt: '2026-12-21T18:52:00Z' },
  { id: 'inc-14', lat: 25.8031, lng: -80.1878, category: 'Blocked Storm Drain', severity: 4, address: 'NE 2nd Ave & NE 28th St, Miami, FL', elevationMeters: 1.5, windSummary: '44 km/h E', precipitationSummary: '11 mm/hr', reportedAt: '2026-12-21T18:55:00Z' },
  { id: 'inc-15', lat: 25.8065, lng: -80.1859, category: 'Street Flooding', severity: 5, address: 'NE 31st St & Bayshore Dr, Miami, FL', elevationMeters: 1.1, windSummary: '46 km/h E', precipitationSummary: '13 mm/hr', reportedAt: '2026-12-21T18:58:00Z' },
  { id: 'inc-16', lat: 25.7942, lng: -80.1904, category: 'Wind Debris / Tree Down', severity: 3, address: 'NE 19th St & NE 2nd Ave, Miami, FL', elevationMeters: 1.8, windSummary: '45 km/h E', precipitationSummary: '10 mm/hr', reportedAt: '2026-12-21T19:01:00Z' },
  { id: 'inc-17', lat: 25.8012, lng: -80.1909, category: 'Street Flooding', severity: 4, address: 'NE 26th St & Biscayne Blvd, Miami, FL', elevationMeters: 1.6, windSummary: '43 km/h E', precipitationSummary: '11 mm/hr', reportedAt: '2026-12-21T19:04:00Z' },
  { id: 'inc-18', lat: 25.7903, lng: -80.1889, category: 'Blocked Storm Drain', severity: 4, address: 'NE 15th St & Biscayne Blvd, Miami, FL', elevationMeters: 1.3, windSummary: '46 km/h E', precipitationSummary: '12 mm/hr', reportedAt: '2026-12-21T19:07:00Z' },

  // South Fork Miami River / Little Havana Lowland Cluster
  { id: 'inc-19', lat: 25.7768, lng: -80.2145, category: 'Street Flooding', severity: 4, address: 'NW 7th St & NW 12th Ave, Miami, FL', elevationMeters: 1.7, windSummary: '40 km/h ESE', precipitationSummary: '11 mm/hr', reportedAt: '2026-12-21T19:10:00Z' },
  { id: 'inc-20', lat: 25.7791, lng: -80.2178, category: 'Blocked Storm Drain', severity: 4, address: 'NW 5th St & NW 14th Ave, Miami, FL', elevationMeters: 1.6, windSummary: '39 km/h ESE', precipitationSummary: '11 mm/hr', reportedAt: '2026-12-21T19:12:00Z' },
  { id: 'inc-21', lat: 25.7746, lng: -80.2194, category: 'Street Flooding', severity: 5, address: 'W Flagler St & 15th Ave, Miami, FL', elevationMeters: 1.4, windSummary: '41 km/h ESE', precipitationSummary: '12 mm/hr', reportedAt: '2026-12-21T19:15:00Z' },
  { id: 'inc-22', lat: 25.7779, lng: -80.2121, category: 'Downed Power Line', severity: 4, address: 'NW 4th St & NW 10th Ave, Miami, FL', elevationMeters: 1.8, windSummary: '42 km/h ESE', precipitationSummary: '10 mm/hr', reportedAt: '2026-12-21T19:18:00Z' },
  { id: 'inc-23', lat: 25.7755, lng: -80.2218, category: 'Street Flooding', severity: 4, address: 'SW 1st St & SW 17th Ave, Miami, FL', elevationMeters: 1.6, windSummary: '40 km/h ESE', precipitationSummary: '11 mm/hr', reportedAt: '2026-12-21T19:20:00Z' },
  { id: 'inc-24', lat: 25.7804, lng: -80.2152, category: 'Blocked Storm Drain', severity: 3, address: 'NW 7th St & NW 13th Ave, Miami, FL', elevationMeters: 1.9, windSummary: '38 km/h ESE', precipitationSummary: '9 mm/hr', reportedAt: '2026-12-21T19:22:00Z' },

  // Downtown Bayfront / Wynwood / Overtown / Midtown / Coral Way Dispersed Incidents
  { id: 'inc-25', lat: 25.7782, lng: -80.1872, category: 'Coastal Storm Surge', severity: 4, address: 'Biscayne Blvd & NE 3rd St, Miami, FL', elevationMeters: 1.3, windSummary: '46 km/h ESE', precipitationSummary: '12 mm/hr', reportedAt: '2026-12-21T19:24:00Z' },
  { id: 'inc-26', lat: 25.7824, lng: -80.1885, category: 'Street Flooding', severity: 3, address: 'NE 8th St & Biscayne Blvd, Miami, FL', elevationMeters: 1.7, windSummary: '44 km/h ESE', precipitationSummary: '10 mm/hr', reportedAt: '2026-12-21T19:26:00Z' },
  { id: 'inc-27', lat: 25.7851, lng: -80.1942, category: 'Wind Debris / Tree Down', severity: 3, address: 'NE 11th St & N Miami Ave, Miami, FL', elevationMeters: 2.1, windSummary: '42 km/h ESE', precipitationSummary: '9 mm/hr', reportedAt: '2026-12-21T19:28:00Z' },
  { id: 'inc-28', lat: 25.7811, lng: -80.2018, category: 'Blocked Storm Drain', severity: 3, address: 'NW 7th St & NW 3rd Ave, Miami, FL', elevationMeters: 2.0, windSummary: '40 km/h ESE', precipitationSummary: '10 mm/hr', reportedAt: '2026-12-21T19:30:00Z' },
  { id: 'inc-29', lat: 25.7885, lng: -80.2054, category: 'Street Flooding', severity: 3, address: 'NW 14th St & NW 7th Ave, Miami, FL', elevationMeters: 2.2, windSummary: '39 km/h ESE', precipitationSummary: '9 mm/hr', reportedAt: '2026-12-21T19:32:00Z' },
  { id: 'inc-30', lat: 25.7998, lng: -80.1995, category: 'Street Flooding', severity: 4, address: 'NW 24th St & N Miami Ave, Miami, FL', elevationMeters: 2.0, windSummary: '41 km/h E', precipitationSummary: '11 mm/hr', reportedAt: '2026-12-21T19:34:00Z' },
  { id: 'inc-31', lat: 25.8025, lng: -80.1965, category: 'Blocked Storm Drain', severity: 3, address: 'NW 27th St & NE 1st Ave, Miami, FL', elevationMeters: 2.1, windSummary: '42 km/h E', precipitationSummary: '10 mm/hr', reportedAt: '2026-12-21T19:36:00Z' },
  { id: 'inc-32', lat: 25.7524, lng: -80.2028, category: 'Street Flooding', severity: 4, address: 'SW 22nd St & S Miami Ave, Miami, FL', elevationMeters: 1.5, windSummary: '43 km/h ESE', precipitationSummary: '11 mm/hr', reportedAt: '2026-12-21T19:38:00Z' },
  { id: 'inc-33', lat: 25.7485, lng: -80.2095, category: 'Coastal Storm Surge', severity: 4, address: 'S Bayshore Dr & Mercy Way, Miami, FL', elevationMeters: 1.1, windSummary: '47 km/h ESE', precipitationSummary: '13 mm/hr', reportedAt: '2026-12-21T19:40:00Z' },
  { id: 'inc-34', lat: 25.7642, lng: -80.2065, category: 'Wind Debris / Tree Down', severity: 3, address: 'SW 9th St & SW 8th Ave, Miami, FL', elevationMeters: 2.3, windSummary: '39 km/h ESE', precipitationSummary: '9 mm/hr', reportedAt: '2026-12-21T19:42:00Z' },
  { id: 'inc-35', lat: 25.7568, lng: -80.2141, category: 'Downed Power Line', severity: 4, address: 'SW 17th St & SW 12th Ave, Miami, FL', elevationMeters: 2.4, windSummary: '41 km/h ESE', precipitationSummary: '10 mm/hr', reportedAt: '2026-12-21T19:44:00Z' },
  { id: 'inc-36', lat: 25.7729, lng: -80.1864, category: 'Coastal Storm Surge', severity: 4, address: 'Bayfront Park Dr, Miami, FL', elevationMeters: 1.2, windSummary: '48 km/h ESE', precipitationSummary: '13 mm/hr', reportedAt: '2026-12-21T19:46:00Z' },
  { id: 'inc-37', lat: 25.7867, lng: -80.1848, category: 'Coastal Storm Surge', severity: 5, address: 'MacArthur Causeway Westbound, Miami, FL', elevationMeters: 1.0, windSummary: '50 km/h E', precipitationSummary: '14 mm/hr', reportedAt: '2026-12-21T19:48:00Z' },
  { id: 'inc-38', lat: 25.7921, lng: -80.1945, category: 'Blocked Storm Drain', severity: 3, address: 'NE 17th St & NE 1st Ave, Miami, FL', elevationMeters: 1.9, windSummary: '43 km/h E', precipitationSummary: '10 mm/hr', reportedAt: '2026-12-21T19:50:00Z' },
  { id: 'inc-39', lat: 25.7708, lng: -80.2062, category: 'Street Flooding', severity: 3, address: 'SW 2nd St & SW 7th Ave, Miami, FL', elevationMeters: 2.0, windSummary: '40 km/h ESE', precipitationSummary: '9 mm/hr', reportedAt: '2026-12-21T19:52:00Z' },
  { id: 'inc-40', lat: 25.7968, lng: -80.2078, category: 'Wind Debris / Tree Down', severity: 2, address: 'NW 22nd St & NW 7th Ave, Miami, FL', elevationMeters: 2.5, windSummary: '38 km/h E', precipitationSummary: '8 mm/hr', reportedAt: '2026-12-21T19:54:00Z' },
];
