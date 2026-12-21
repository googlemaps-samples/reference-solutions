import type { CivicIncident, FloodZone, LatLngPoint } from '../types/hazard';

export const MIAMI_CENTER: LatLngPoint = {
  lat: 25.7743,
  lng: -80.1937,
};

export const INITIAL_ZOOM = 13;

export const FLOOD_HAZARD_ZONES: FloodZone[] = [
  {
    id: 'zone-brickell-surge',
    name: 'Brickell & Bayfront Surge Zone',
    riskLevel: 'Severe Surge',
    advisory: 'Active coastal storm surge warning (1.2m–1.8m). Avoid Brickell Ave & Bayfront low-lying lanes.',
    fillColor: '#ef4444',
    strokeColor: '#b91c1c',
    paths: [
      { lat: 25.7765, lng: -80.1905 },
      { lat: 25.7765, lng: -80.1842 },
      { lat: 25.7642, lng: -80.1846 },
      { lat: 25.7568, lng: -80.1892 },
      { lat: 25.7574, lng: -80.1948 },
      { lat: 25.7675, lng: -80.1932 },
    ],
  },
  {
    id: 'zone-miami-river',
    name: 'Miami River Basin Flash-Flood Corridor',
    riskLevel: 'Flash Flood',
    advisory: 'High-tide river backflow and heavy runoff flooding along NW South River Dr & Flagler bridge approaches.',
    fillColor: '#f97316',
    strokeColor: '#c2410c',
    paths: [
      { lat: 25.7832, lng: -80.2145 },
      { lat: 25.7815, lng: -80.2008 },
      { lat: 25.7732, lng: -80.1972 },
      { lat: 25.7694, lng: -80.2015 },
      { lat: 25.7745, lng: -80.2122 },
      { lat: 25.7798, lng: -80.2174 },
    ],
  },
  {
    id: 'zone-edgewater-tidal',
    name: 'Edgewater & Omni Coastal Flood Zone',
    riskLevel: 'Coastal Tidal',
    advisory: 'Standing salt-water accumulation across Biscayne Blvd eastbound side streets.',
    fillColor: '#eab308',
    strokeColor: '#a16207',
    paths: [
      { lat: 25.8035, lng: -80.1904 },
      { lat: 25.8032, lng: -80.1844 },
      { lat: 25.7895, lng: -80.1848 },
      { lat: 25.7898, lng: -80.1902 },
    ],
  },
];

// Initial simulated storm/flooding incident cluster points across Miami-Dade
// used solely to seed the deck.gl HeatmapLayer visualization.
export const INITIAL_INCIDENTS: CivicIncident[] = [
  { id: 'seed-01', lat: 25.7662, lng: -80.1908, weight: 9.5, type: 'Storm Surge', severity: 'Critical', address: 'Brickell Ave & SE 10th St, Miami, FL', elevationMeters: 0.9, windSummary: '48 km/h NE', precipSummary: '14 mm/h', reportedAt: '12 mins ago' },
  { id: 'seed-02', lat: 25.7695, lng: -80.1889, weight: 8.8, type: 'Street Flooding', severity: 'Critical', address: 'Brickell Key Dr Approach, Miami, FL', elevationMeters: 0.7, windSummary: '51 km/h NE', precipSummary: '16 mm/h', reportedAt: '18 mins ago' },
  { id: 'seed-03', lat: 25.7621, lng: -80.1916, weight: 8.2, type: 'Street Flooding', severity: 'High', address: 'SE 13th St & Brickell Bay Dr, Miami, FL', elevationMeters: 1.0, windSummary: '46 km/h ENE', precipSummary: '13 mm/h', reportedAt: '24 mins ago' },
  { id: 'seed-04', lat: 25.7748, lng: -80.1872, weight: 9.1, type: 'Storm Surge', severity: 'Critical', address: 'Biscayne Blvd & Chopin Plaza, Miami, FL', elevationMeters: 0.8, windSummary: '52 km/h NE', precipSummary: '15 mm/h', reportedAt: '9 mins ago' },
  { id: 'seed-05', lat: 25.7718, lng: -80.1902, weight: 7.5, type: 'Blocked Evacuation Route', severity: 'High', address: 'SE 2nd Ave & SE 3rd St, Miami, FL', elevationMeters: 1.1, windSummary: '44 km/h NE', precipSummary: '12 mm/h', reportedAt: '31 mins ago' },
  { id: 'seed-06', lat: 25.7755, lng: -80.2035, weight: 8.6, type: 'Street Flooding', severity: 'Critical', address: 'NW South River Dr & NW 4th St, Miami, FL', elevationMeters: 1.2, windSummary: '42 km/h ENE', precipSummary: '14 mm/h', reportedAt: '15 mins ago' },
  { id: 'seed-07', lat: 25.7782, lng: -80.2078, weight: 7.9, type: 'Street Flooding', severity: 'High', address: 'NW 7th St & NW 7th Ave, Miami, FL', elevationMeters: 1.4, windSummary: '40 km/h NE', precipSummary: '11 mm/h', reportedAt: '27 mins ago' },
  { id: 'seed-08', lat: 25.7804, lng: -80.2112, weight: 8.4, type: 'Blocked Evacuation Route', severity: 'High', address: 'NW 12th Ave Bridge & Miami River, Miami, FL', elevationMeters: 1.3, windSummary: '41 km/h NE', precipSummary: '13 mm/h', reportedAt: '21 mins ago' },
  { id: 'seed-09', lat: 25.7731, lng: -80.1991, weight: 6.8, type: 'Street Flooding', severity: 'High', address: 'W Flagler St & SW 2nd Ave, Miami, FL', elevationMeters: 1.5, windSummary: '39 km/h ENE', precipSummary: '10 mm/h', reportedAt: '36 mins ago' },
  { id: 'seed-10', lat: 25.7955, lng: -80.1874, weight: 8.9, type: 'Storm Surge', severity: 'Critical', address: 'NE 21st St & N Bayshore Dr, Miami, FL', elevationMeters: 0.9, windSummary: '49 km/h NE', precipSummary: '14 mm/h', reportedAt: '11 mins ago' },
  { id: 'seed-11', lat: 25.7988, lng: -80.1869, weight: 8.1, type: 'Street Flooding', severity: 'High', address: 'NE 24th St & Biscayne Blvd, Miami, FL', elevationMeters: 1.1, windSummary: '47 km/h NE', precipSummary: '12 mm/h', reportedAt: '19 mins ago' },
  { id: 'seed-12', lat: 25.7921, lng: -80.1886, weight: 7.3, type: 'Street Flooding', severity: 'High', address: 'NE 17th Terrace & N Bayshore Dr, Miami, FL', elevationMeters: 1.2, windSummary: '45 km/h ENE', precipSummary: '11 mm/h', reportedAt: '40 mins ago' },
  { id: 'seed-13', lat: 25.7852, lng: -80.1892, weight: 6.4, type: 'Downed Power Line', severity: 'High', address: 'NE 11th St & Biscayne Blvd, Miami, FL', elevationMeters: 1.6, windSummary: '46 km/h NE', precipSummary: '9 mm/h', reportedAt: '44 mins ago' },
  { id: 'seed-14', lat: 25.7785, lng: -80.1914, weight: 6.9, type: 'Street Flooding', severity: 'Moderate', address: 'NE 5th St & NE 1st Ave, Miami, FL', elevationMeters: 1.7, windSummary: '41 km/h NE', precipSummary: '10 mm/h', reportedAt: '49 mins ago' },
  { id: 'seed-15', lat: 25.7602, lng: -80.1932, weight: 7.2, type: 'Street Flooding', severity: 'High', address: 'SW 15th Rd & Brickell Ave, Miami, FL', elevationMeters: 1.3, windSummary: '44 km/h ENE', precipSummary: '11 mm/h', reportedAt: '33 mins ago' },
  { id: 'seed-16', lat: 25.7648, lng: -80.1965, weight: 5.5, type: 'Downed Power Line', severity: 'Moderate', address: 'SW 10th St & SW 2nd Ave, Miami, FL', elevationMeters: 2.1, windSummary: '38 km/h NE', precipSummary: '8 mm/h', reportedAt: '52 mins ago' },
  { id: 'seed-17', lat: 25.7681, lng: -80.1869, weight: 8.7, type: 'Storm Surge', severity: 'Critical', address: 'Brickell Point & SE 5th St, Miami, FL', elevationMeters: 0.6, windSummary: '53 km/h NE', precipSummary: '16 mm/h', reportedAt: '7 mins ago' },
  { id: 'seed-18', lat: 25.7712, lng: -80.2054, weight: 6.6, type: 'Street Flooding', severity: 'Moderate', address: 'SW 1st St & SW 6th Ave, Miami, FL', elevationMeters: 1.8, windSummary: '37 km/h ENE', precipSummary: '9 mm/h', reportedAt: '58 mins ago' },
  { id: 'seed-19', lat: 25.7864, lng: -80.2022, weight: 5.8, type: 'Structural Wind Damage', severity: 'Moderate', address: 'NW 14th St & NW 2nd Ave, Miami, FL', elevationMeters: 2.4, windSummary: '43 km/h NE', precipSummary: '8 mm/h', reportedAt: '1 hr ago' },
  { id: 'seed-20', lat: 25.7998, lng: -80.1995, weight: 6.2, type: 'Street Flooding', severity: 'Moderate', address: 'NW 25th St & N Miami Ave, Miami, FL', elevationMeters: 2.2, windSummary: '40 km/h NE', precipSummary: '9 mm/h', reportedAt: '1 hr ago' },
  { id: 'seed-21', lat: 25.7824, lng: -80.1868, weight: 7.4, type: 'Storm Surge', severity: 'High', address: 'Museum Park Baywalk, Miami, FL', elevationMeters: 0.9, windSummary: '50 km/h NE', precipSummary: '13 mm/h', reportedAt: '22 mins ago' },
  { id: 'seed-22', lat: 25.7678, lng: -80.1912, weight: 8.0, type: 'Street Flooding', severity: 'High', address: 'SE 8th St & S Miami Ave, Miami, FL', elevationMeters: 1.1, windSummary: '45 km/h NE', precipSummary: '12 mm/h', reportedAt: '26 mins ago' },
  { id: 'seed-23', lat: 25.7769, lng: -80.2094, weight: 7.8, type: 'Street Flooding', severity: 'High', address: 'NW 5th St & NW 9th Ave, Miami, FL', elevationMeters: 1.4, windSummary: '41 km/h ENE', precipSummary: '11 mm/h', reportedAt: '29 mins ago' },
  { id: 'seed-24', lat: 25.7942, lng: -80.1861, weight: 8.5, type: 'Storm Surge', severity: 'Critical', address: 'Margaret Pace Park Seawall, Miami, FL', elevationMeters: 0.8, windSummary: '51 km/h NE', precipSummary: '15 mm/h', reportedAt: '14 mins ago' },
  { id: 'seed-25', lat: 25.7582, lng: -80.1911, weight: 7.6, type: 'Street Flooding', severity: 'High', address: 'SE 15th Rd & Brickell Bay Dr, Miami, FL', elevationMeters: 1.0, windSummary: '46 km/h NE', precipSummary: '12 mm/h', reportedAt: '35 mins ago' },
  { id: 'seed-26', lat: 25.7742, lng: -80.1939, weight: 6.5, type: 'Blocked Evacuation Route', severity: 'Moderate', address: 'W Flagler St & S Miami Ave, Miami, FL', elevationMeters: 1.6, windSummary: '40 km/h NE', precipSummary: '10 mm/h', reportedAt: '41 mins ago' },
  { id: 'seed-27', lat: 25.7888, lng: -80.1915, weight: 5.9, type: 'Downed Power Line', severity: 'Moderate', address: 'NE 14th St & NE 2nd Ave, Miami, FL', elevationMeters: 1.9, windSummary: '42 km/h ENE', precipSummary: '9 mm/h', reportedAt: '54 mins ago' },
  { id: 'seed-28', lat: 25.7811, lng: -80.2144, weight: 7.7, type: 'Street Flooding', severity: 'High', address: 'NW 14th Ave & NW North River Dr, Miami, FL', elevationMeters: 1.3, windSummary: '39 km/h NE', precipSummary: '12 mm/h', reportedAt: '30 mins ago' },
  { id: 'seed-29', lat: 25.7725, lng: -80.1864, weight: 8.3, type: 'Storm Surge', severity: 'Critical', address: 'Bayfront Park Marina Walk, Miami, FL', elevationMeters: 0.7, windSummary: '52 km/h NE', precipSummary: '15 mm/h', reportedAt: '16 mins ago' },
  { id: 'seed-30', lat: 25.8018, lng: -80.1881, weight: 7.1, type: 'Street Flooding', severity: 'High', address: 'NE 27th St & NE 2nd Ave, Miami, FL', elevationMeters: 1.2, windSummary: '44 km/h NE', precipSummary: '11 mm/h', reportedAt: '38 mins ago' },
];
