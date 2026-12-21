import type { GeofenceZone, WorkerPreset } from '../types/geofencing';

export const AUSTIN_CENTER: google.maps.LatLngLiteral = {
  lat: 30.2672,
  lng: -97.7431,
};

export const INITIAL_ZOOM = 12;

export const SEED_SEARCH_QUERY = 'retail stores in Austin, TX';

export const PRESEEDED_GEOFENCES: GeofenceZone[] = [
  {
    id: 'zone-downtown-congress',
    name: 'Downtown Congress Hub',
    siteCode: 'ATX-SITE-01',
    source: 'pre-seeded',
    color: '#0f766e',
    paths: [
      { lat: 30.2712, lng: -97.7475 },
      { lat: 30.2712, lng: -97.7392 },
      { lat: 30.2634, lng: -97.7392 },
      { lat: 30.2634, lng: -97.7475 },
    ],
  },
  {
    id: 'zone-soco-district',
    name: 'South Congress (SoCo) Retail Zone',
    siteCode: 'ATX-SITE-02',
    source: 'pre-seeded',
    color: '#2563eb',
    paths: [
      { lat: 30.2542, lng: -97.7538 },
      { lat: 30.2542, lng: -97.7452 },
      { lat: 30.2462, lng: -97.7452 },
      { lat: 30.2462, lng: -97.7538 },
    ],
  },
  {
    id: 'zone-east-6th',
    name: 'East 6th & Cesar Chavez Corridor',
    siteCode: 'ATX-SITE-03',
    source: 'pre-seeded',
    color: '#7c3aed',
    paths: [
      { lat: 30.2666, lng: -97.7312 },
      { lat: 30.2666, lng: -97.7212 },
      { lat: 30.2588, lng: -97.7212 },
      { lat: 30.2588, lng: -97.7312 },
    ],
  },
];

export const WORKER_PRESETS: WorkerPreset[] = [
  {
    id: 'preset-inside-congress',
    label: 'Inside: Downtown Congress Hub (30.2672, -97.7431)',
    expectedInside: true,
    zoneHint: 'Downtown Congress Hub',
    position: { lat: 30.2672, lng: -97.7431 },
  },
  {
    id: 'preset-inside-soco',
    label: 'Inside: South Congress SoCo (30.2502, -97.7495)',
    expectedInside: true,
    zoneHint: 'South Congress (SoCo) Retail Zone',
    position: { lat: 30.2502, lng: -97.7495 },
  },
  {
    id: 'preset-inside-east6',
    label: 'Inside: East 6th Corridor (30.2627, -97.7262)',
    expectedInside: true,
    zoneHint: 'East 6th & Cesar Chavez Corridor',
    position: { lat: 30.2627, lng: -97.7262 },
  },
  {
    id: 'preset-outside-zilker',
    label: 'Outside: Zilker Park / Barton Springs (30.2669, -97.7729)',
    expectedInside: false,
    zoneHint: 'Outside all geofences',
    position: { lat: 30.2669, lng: -97.7729 },
  },
  {
    id: 'preset-outside-hydepark',
    label: 'Outside: North Loop / Hyde Park (30.3055, -97.7265)',
    expectedInside: false,
    zoneHint: 'Outside all geofences',
    position: { lat: 30.3055, lng: -97.7265 },
  },
];
