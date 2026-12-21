import type { FloodHazardZone, HazardIncident, HazardIncidentType } from '../types/hazard';

export const MIAMI_CENTER: google.maps.LatLngLiteral = {
  lat: 25.7743,
  lng: -80.1937,
};

export const MIAMI_DEFAULT_ZOOM = 13;

export const INCIDENT_TYPE_META: Record<
  HazardIncidentType,
  { label: string; defaultWeight: number; badgeColor: string }
> = {
  STREET_FLOODING: {
    label: 'Street Flooding (> 6 in)',
    defaultWeight: 4.5,
    badgeColor: '#dc2626',
  },
  STORM_SURGE: {
    label: 'Coastal Storm Surge',
    defaultWeight: 5.5,
    badgeColor: '#991b1b',
  },
  DOWNED_POWER_LINE: {
    label: 'Downed Power Line / Debris',
    defaultWeight: 4.0,
    badgeColor: '#ea580c',
  },
  BLOCKED_DRAIN: {
    label: 'Blocked Storm Drain / Ponding',
    defaultWeight: 3.0,
    badgeColor: '#d97706',
  },
  ROAD_WASHOUT: {
    label: 'Impassable Road Washout',
    defaultWeight: 5.0,
    badgeColor: '#b91c1c',
  },
};

export const MIAMI_FLOOD_ZONES: FloodHazardZone[] = [
  {
    id: 'zone-brickell-river',
    name: 'Brickell Bayfront & Miami River Surge Zone',
    severity: 'CRITICAL',
    advisory: 'Active coastal storm surge & king-tide inundation along Brickell Ave and Miami River mouth.',
    surgeDepthEstimate: '2.5 - 4.0 ft expected',
    fillColor: '#dc2626',
    strokeColor: '#991b1b',
    fillOpacity: 0.28,
    paths: [
      { lat: 25.7732, lng: -80.1972 },
      { lat: 25.7748, lng: -80.1862 },
      { lat: 25.7642, lng: -80.1868 },
      { lat: 25.7568, lng: -80.1905 },
      { lat: 25.7582, lng: -80.1975 },
      { lat: 25.7668, lng: -80.1965 },
    ],
  },
  {
    id: 'zone-edgewater-bay',
    name: 'Edgewater & Biscayne Corridor Flood Zone',
    severity: 'HIGH',
    advisory: 'High-water ponding and seawall overtopping risk along Biscayne Blvd & NE 2nd Ave.',
    surgeDepthEstimate: '1.5 - 2.5 ft expected',
    fillColor: '#ea580c',
    strokeColor: '#c2410c',
    fillOpacity: 0.23,
    paths: [
      { lat: 25.7995, lng: -80.1922 },
      { lat: 25.8012, lng: -80.1842 },
      { lat: 25.7865, lng: -80.1846 },
      { lat: 25.7824, lng: -80.1882 },
      { lat: 25.7848, lng: -80.1932 },
    ],
  },
  {
    id: 'zone-little-havana-basin',
    name: 'Little Havana / Flagler Low-Lying Basin',
    severity: 'MODERATE',
    advisory: 'Stormwater drainage saturation along SW 1st St & W Flagler St corridor.',
    surgeDepthEstimate: '0.8 - 1.5 ft expected',
    fillColor: '#d97706',
    strokeColor: '#b45309',
    fillOpacity: 0.2,
    paths: [
      { lat: 25.7746, lng: -80.2215 },
      { lat: 25.7748, lng: -80.2092 },
      { lat: 25.7665, lng: -80.2088 },
      { lat: 25.7662, lng: -80.2218 },
    ],
  },
];

export const INITIAL_MIAMI_INCIDENTS: HazardIncident[] = [
  // Brickell & Downtown Bayfront cluster
  { id: 'inc-01', lat: 25.7688, lng: -80.1901, weight: 5.2, type: 'STORM_SURGE', label: 'Brickell Key Bridge Approach', reportedAt: '10m ago' },
  { id: 'inc-02', lat: 25.7654, lng: -80.1916, weight: 4.8, type: 'STREET_FLOODING', label: 'SE 8th St & Brickell Ave', reportedAt: '14m ago' },
  { id: 'inc-03', lat: 25.7621, lng: -80.1912, weight: 5.0, type: 'STREET_FLOODING', label: 'SE 12th St & Brickell Bay Dr', reportedAt: '18m ago' },
  { id: 'inc-04', lat: 25.7712, lng: -80.1892, weight: 4.6, type: 'STORM_SURGE', label: 'Miami Riverwalk East', reportedAt: '22m ago' },
  { id: 'inc-05', lat: 25.7726, lng: -80.1924, weight: 4.2, type: 'BLOCKED_DRAIN', label: 'Flagler St & Biscayne Blvd', reportedAt: '25m ago' },
  { id: 'inc-06', lat: 25.7675, lng: -80.1942, weight: 4.4, type: 'ROAD_WASHOUT', label: 'SW 7th St & S Miami Ave', reportedAt: '29m ago' },
  { id: 'inc-07', lat: 25.7602, lng: -80.1938, weight: 4.9, type: 'STREET_FLOODING', label: 'SE 15th Rd & Brickell Ave', reportedAt: '31m ago' },
  { id: 'inc-08', lat: 25.7695, lng: -80.1874, weight: 5.4, type: 'STORM_SURGE', label: 'Bayfront Park Seawall', reportedAt: '34m ago' },

  // Edgewater & Wynwood East cluster
  { id: 'inc-09', lat: 25.7924, lng: -80.1879, weight: 4.7, type: 'STORM_SURGE', label: 'NE 17th St & N Bayshore Dr', reportedAt: '12m ago' },
  { id: 'inc-10', lat: 25.7958, lng: -80.1885, weight: 4.5, type: 'STREET_FLOODING', label: 'NE 20th St & Biscayne Blvd', reportedAt: '19m ago' },
  { id: 'inc-11', lat: 25.7892, lng: -80.1888, weight: 4.3, type: 'STREET_FLOODING', label: 'NE 14th St & Biscayne Blvd', reportedAt: '26m ago' },
  { id: 'inc-12', lat: 25.7982, lng: -80.1869, weight: 4.9, type: 'STORM_SURGE', label: 'Margaret Pace Park Perimeter', reportedAt: '37m ago' },
  { id: 'inc-13', lat: 25.7865, lng: -80.1904, weight: 3.8, type: 'BLOCKED_DRAIN', label: 'NE 11th St & NE 2nd Ave', reportedAt: '41m ago' },
  { id: 'inc-14', lat: 25.7941, lng: -80.1912, weight: 3.9, type: 'DOWNED_POWER_LINE', label: 'NE 18th St & NE 2nd Ave', reportedAt: '45m ago' },

  // Little Havana / Miami River West cluster
  { id: 'inc-15', lat: 25.7718, lng: -80.2156, weight: 4.1, type: 'STREET_FLOODING', label: 'W Flagler St & SW 12th Ave', reportedAt: '16m ago' },
  { id: 'inc-16', lat: 25.7694, lng: -80.2128, weight: 3.7, type: 'BLOCKED_DRAIN', label: 'SW 3rd St & SW 10th Ave', reportedAt: '28m ago' },
  { id: 'inc-17', lat: 25.7731, lng: -80.2189, weight: 4.3, type: 'STREET_FLOODING', label: 'W Flagler St & SW 15th Ave', reportedAt: '33m ago' },
  { id: 'inc-18', lat: 25.7681, lng: -80.2175, weight: 3.5, type: 'BLOCKED_DRAIN', label: 'SW 5th St & SW 14th Ave', reportedAt: '50m ago' },
  { id: 'inc-19', lat: 25.7705, lng: -80.2098, weight: 4.0, type: 'DOWNED_POWER_LINE', label: 'SW 1st St & SW 8th Ave', reportedAt: '54m ago' },

  // Midtown / Wynwood / Overtown / Coral Way scattered telemetry
  { id: 'inc-20', lat: 25.8045, lng: -80.1902, weight: 3.6, type: 'STREET_FLOODING', label: 'NE 29th St & Biscayne Blvd', reportedAt: '39m ago' },
  { id: 'inc-21', lat: 25.8018, lng: -80.1984, weight: 3.2, type: 'BLOCKED_DRAIN', label: 'NW 26th St & NW 2nd Ave', reportedAt: '44m ago' },
  { id: 'inc-22', lat: 25.7811, lng: -80.2022, weight: 3.4, type: 'DOWNED_POWER_LINE', label: 'NW 7th St & NW 3rd Ave', reportedAt: '48m ago' },
  { id: 'inc-23', lat: 25.7778, lng: -80.1965, weight: 3.8, type: 'STREET_FLOODING', label: 'NW 3rd St & N Miami Ave', reportedAt: '52m ago' },
  { id: 'inc-24', lat: 25.7544, lng: -80.2041, weight: 3.3, type: 'BLOCKED_DRAIN', label: 'SW 19th Rd & Coral Way', reportedAt: '58m ago' },
  { id: 'inc-25', lat: 25.7512, lng: -80.2151, weight: 3.9, type: 'STREET_FLOODING', label: 'SW 22nd St & SW 12th Ave', reportedAt: '1h ago' },
  { id: 'inc-26', lat: 25.7834, lng: -80.2145, weight: 3.1, type: 'BLOCKED_DRAIN', label: 'NW 10th St & NW 12th Ave', reportedAt: '1h ago' },
  { id: 'inc-27', lat: 25.7911, lng: -80.2062, weight: 3.5, type: 'DOWNED_POWER_LINE', label: 'NW 17th St & NW 7th Ave', reportedAt: '1h ago' },
  { id: 'inc-28', lat: 25.7649, lng: -80.2022, weight: 3.9, type: 'ROAD_WASHOUT', label: 'SW 8th St & SW 3rd Ave', reportedAt: '1h ago' },
];
