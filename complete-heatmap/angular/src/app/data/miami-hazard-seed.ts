import { FloodZone, HeatmapPoint } from '../models/hazard.models';

export const MIAMI_CENTER: google.maps.LatLngLiteral = {
  lat: 25.7743,
  lng: -80.1937,
};

export const INITIAL_ZOOM = 13;

export const DEFAULT_SHELTER_QUERY = 'hospital and community center in Miami, FL';

export const ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

/**
 * Active Miami coastal and river-basin flood-hazard zones for situational awareness
 * and perimeter bypass routing.
 */
export const FLOOD_HAZARD_ZONES: FloodZone[] = [
  {
    id: 'brickell-bayfront-surge',
    name: 'Brickell Bayfront Surge Zone',
    severity: 'critical',
    description: 'High king-tide & storm-surge inundation along Brickell Ave and Biscayne Bayfront.',
    fillColor: '#dc2626',
    strokeColor: '#991b1b',
    path: [
      { lat: 25.7695, lng: -80.1935 },
      { lat: 25.7695, lng: -80.1848 },
      { lat: 25.7582, lng: -80.1862 },
      { lat: 25.7582, lng: -80.1948 },
    ],
  },
  {
    id: 'miami-river-basin',
    name: 'Miami River & Flagler Low Basin',
    severity: 'critical',
    description: 'Flash flooding and storm-drain surcharge near the Miami River mouth and Flagler St.',
    fillColor: '#ef4444',
    strokeColor: '#b91c1c',
    path: [
      { lat: 25.7768, lng: -80.2008 },
      { lat: 25.7768, lng: -80.1885 },
      { lat: 25.7712, lng: -80.1885 },
      { lat: 25.7712, lng: -80.2008 },
    ],
  },
  {
    id: 'edgewater-lowlands',
    name: 'Edgewater & Venetian Causeway Lowlands',
    severity: 'elevated',
    description: 'Elevated tidal pooling and standing water advisory along Biscayne Bayfront.',
    fillColor: '#f59e0b',
    strokeColor: '#b45309',
    path: [
      { lat: 25.8025, lng: -80.1912 },
      { lat: 25.8025, lng: -80.1842 },
      { lat: 25.7885, lng: -80.1852 },
      { lat: 25.7885, lng: -80.1922 },
    ],
  },
];

/**
 * Simulated civic storm/flooding incident telemetry seeding the deck.gl HeatmapLayer.
 * Residents can append new geotagged reports by clicking anywhere on the map.
 */
export const SEED_HEATMAP_INCIDENTS: HeatmapPoint[] = [
  { id: 'seed-1', lat: 25.7655, lng: -80.1895, weight: 1.0, type: 'Storm Surge', timestamp: '2026-12-22T15:10:00Z' },
  { id: 'seed-2', lat: 25.7642, lng: -80.1908, weight: 0.95, type: 'Flash Flooding', timestamp: '2026-12-22T15:14:00Z' },
  { id: 'seed-3', lat: 25.7668, lng: -80.1882, weight: 0.9, type: 'Storm Surge', timestamp: '2026-12-22T15:16:00Z' },
  { id: 'seed-4', lat: 25.7621, lng: -80.1915, weight: 0.85, type: 'Drainage Overflow', timestamp: '2026-12-22T15:18:00Z' },
  { id: 'seed-5', lat: 25.7604, lng: -80.1891, weight: 0.8, type: 'Flash Flooding', timestamp: '2026-12-22T15:20:00Z' },
  { id: 'seed-6', lat: 25.7681, lng: -80.1918, weight: 0.85, type: 'Road Obstruction', timestamp: '2026-12-22T15:22:00Z' },
  { id: 'seed-7', lat: 25.7745, lng: -80.1932, weight: 0.95, type: 'Flash Flooding', timestamp: '2026-12-22T15:24:00Z' },
  { id: 'seed-8', lat: 25.7736, lng: -80.1955, weight: 0.9, type: 'Drainage Overflow', timestamp: '2026-12-22T15:26:00Z' },
  { id: 'seed-9', lat: 25.7752, lng: -80.1911, weight: 0.88, type: 'Flash Flooding', timestamp: '2026-12-22T15:27:00Z' },
  { id: 'seed-10', lat: 25.7724, lng: -80.1976, weight: 0.82, type: 'Storm Surge', timestamp: '2026-12-22T15:28:00Z' },
  { id: 'seed-11', lat: 25.7758, lng: -80.1984, weight: 0.78, type: 'Road Obstruction', timestamp: '2026-12-22T15:29:00Z' },
  { id: 'seed-12', lat: 25.7731, lng: -80.1902, weight: 0.84, type: 'Flash Flooding', timestamp: '2026-12-22T15:30:00Z' },
  { id: 'seed-13', lat: 25.7942, lng: -80.1876, weight: 0.85, type: 'Storm Surge', timestamp: '2026-12-22T15:31:00Z' },
  { id: 'seed-14', lat: 25.7968, lng: -80.1864, weight: 0.8, type: 'Drainage Overflow', timestamp: '2026-12-22T15:32:00Z' },
  { id: 'seed-15', lat: 25.7915, lng: -80.1892, weight: 0.76, type: 'Flash Flooding', timestamp: '2026-12-22T15:33:00Z' },
  { id: 'seed-16', lat: 25.7991, lng: -80.1881, weight: 0.72, type: 'Road Obstruction', timestamp: '2026-12-22T15:34:00Z' },
  { id: 'seed-17', lat: 25.7896, lng: -80.1872, weight: 0.7, type: 'Drainage Overflow', timestamp: '2026-12-22T15:35:00Z' },
  { id: 'seed-18', lat: 25.7785, lng: -80.1879, weight: 0.68, type: 'Flash Flooding', timestamp: '2026-12-22T15:36:00Z' },
  { id: 'seed-19', lat: 25.7812, lng: -80.1914, weight: 0.62, type: 'Downed Power Line', timestamp: '2026-12-22T15:37:00Z' },
  { id: 'seed-20', lat: 25.7834, lng: -80.1952, weight: 0.58, type: 'Drainage Overflow', timestamp: '2026-12-22T15:38:00Z' },
  { id: 'seed-21', lat: 25.7702, lng: -80.2054, weight: 0.74, type: 'Flash Flooding', timestamp: '2026-12-22T15:39:00Z' },
  { id: 'seed-22', lat: 25.7685, lng: -80.2089, weight: 0.65, type: 'Drainage Overflow', timestamp: '2026-12-22T15:40:00Z' },
  { id: 'seed-23', lat: 25.7652, lng: -80.2015, weight: 0.7, type: 'Road Obstruction', timestamp: '2026-12-22T15:41:00Z' },
  { id: 'seed-24', lat: 25.7544, lng: -80.1998, weight: 0.68, type: 'Flash Flooding', timestamp: '2026-12-22T15:42:00Z' },
  { id: 'seed-25', lat: 25.7501, lng: -80.2042, weight: 0.64, type: 'Storm Surge', timestamp: '2026-12-22T15:43:00Z' },
  { id: 'seed-26', lat: 25.7438, lng: -80.2145, weight: 0.72, type: 'Storm Surge', timestamp: '2026-12-22T15:44:00Z' },
  { id: 'seed-27', lat: 25.7805, lng: -80.1385, weight: 0.92, type: 'Storm Surge', timestamp: '2026-12-22T15:45:00Z' },
  { id: 'seed-28', lat: 25.7842, lng: -80.1398, weight: 0.88, type: 'Flash Flooding', timestamp: '2026-12-22T15:46:00Z' },
  { id: 'seed-29', lat: 25.7875, lng: -80.1412, weight: 0.84, type: 'Drainage Overflow', timestamp: '2026-12-22T15:47:00Z' },
  { id: 'seed-30', lat: 25.7749, lng: -80.1369, weight: 0.79, type: 'Flash Flooding', timestamp: '2026-12-22T15:48:00Z' },
  { id: 'seed-31', lat: 25.7924, lng: -80.1404, weight: 0.75, type: 'Road Obstruction', timestamp: '2026-12-22T15:49:00Z' },
  { id: 'seed-32', lat: 25.8038, lng: -80.1955, weight: 0.66, type: 'Downed Power Line', timestamp: '2026-12-22T15:50:00Z' },
  { id: 'seed-33', lat: 25.8065, lng: -80.1892, weight: 0.71, type: 'Drainage Overflow', timestamp: '2026-12-22T15:51:00Z' },
  { id: 'seed-34', lat: 25.7862, lng: -80.2084, weight: 0.6, type: 'Drainage Overflow', timestamp: '2026-12-22T15:52:00Z' },
  { id: 'seed-35', lat: 25.7918, lng: -80.2115, weight: 0.56, type: 'Road Obstruction', timestamp: '2026-12-22T15:53:00Z' },
  { id: 'seed-36', lat: 25.7662, lng: -80.1924, weight: 0.94, type: 'Flash Flooding', timestamp: '2026-12-22T15:54:00Z' },
  { id: 'seed-37', lat: 25.7634, lng: -80.1879, weight: 0.9, type: 'Storm Surge', timestamp: '2026-12-22T15:55:00Z' },
  { id: 'seed-38', lat: 25.7759, lng: -80.1941, weight: 0.92, type: 'Flash Flooding', timestamp: '2026-12-22T15:56:00Z' },
  { id: 'seed-39', lat: 25.7728, lng: -80.1921, weight: 0.87, type: 'Drainage Overflow', timestamp: '2026-12-22T15:57:00Z' },
  { id: 'seed-40', lat: 25.7955, lng: -80.1889, weight: 0.82, type: 'Flash Flooding', timestamp: '2026-12-22T15:58:00Z' },
];
