import type { GeofenceZone, WorkerPreset } from '../types';

export const AUSTIN_CENTER: google.maps.LatLngLiteral = {
  lat: 30.2672,
  lng: -97.7431,
};

export const INITIAL_ZOOM = 12;

export const DEFAULT_AUDIT_SEARCH_QUERY = 'retail stores in Austin, TX';

export const SEEDED_GEOFENCES: GeofenceZone[] = [
  {
    id: 'zone-congress-downtown',
    name: 'Downtown Congress Ave District',
    district: 'Central Austin · Zone A',
    source: 'seeded',
    strokeColor: '#0f766e',
    fillColor: '#14b8a6',
    paths: [
      { lat: 30.2742, lng: -97.7475 },
      { lat: 30.2742, lng: -97.7378 },
      { lat: 30.2636, lng: -97.7378 },
      { lat: 30.2636, lng: -97.7475 },
    ],
  },
  {
    id: 'zone-soco-retail',
    name: 'South Congress (SoCo) Retail Hub',
    district: 'South Austin · Zone B',
    source: 'seeded',
    strokeColor: '#0284c7',
    fillColor: '#38bdf8',
    paths: [
      { lat: 30.2546, lng: -97.7546 },
      { lat: 30.2546, lng: -97.7448 },
      { lat: 30.2442, lng: -97.7448 },
      { lat: 30.2442, lng: -97.7546 },
    ],
  },
  {
    id: 'zone-domain-north',
    name: 'The Domain Northside Zone',
    district: 'North Austin · Zone C',
    source: 'seeded',
    strokeColor: '#7c3aed',
    fillColor: '#a78bfa',
    paths: [
      { lat: 30.4068, lng: -97.7302 },
      { lat: 30.4068, lng: -97.7196 },
      { lat: 30.3974, lng: -97.7196 },
      { lat: 30.3974, lng: -97.7302 },
    ],
  },
];

export const WORKER_PRESETS: WorkerPreset[] = [
  {
    id: 'preset-inside-congress',
    label: 'Inside Downtown Congress Zone (30.2682, -97.7429)',
    expectation: 'inside',
    position: { lat: 30.2682, lng: -97.7429 },
    note: 'Simulated GPS inside Downtown Congress Ave District',
  },
  {
    id: 'preset-inside-soco',
    label: 'Inside SoCo Retail Hub (30.2495, -97.7497)',
    expectation: 'inside',
    position: { lat: 30.2495, lng: -97.7497 },
    note: 'Simulated GPS inside South Congress Retail Hub',
  },
  {
    id: 'preset-inside-domain',
    label: 'Inside Domain Northside Zone (30.4021, -97.7250)',
    expectation: 'inside',
    position: { lat: 30.4021, lng: -97.725 },
    note: 'Simulated GPS inside The Domain Northside Zone',
  },
  {
    id: 'preset-outside-zilker',
    label: 'Outside All Zones — Zilker Perimeter (30.2669, -97.7729)',
    expectation: 'outside',
    position: { lat: 30.2669, lng: -97.7729 },
    note: 'Simulated GPS outside active geofences (west of Congress Ave)',
  },
  {
    id: 'preset-outside-east',
    label: 'Outside All Zones — East Austin (30.2625, -97.7165)',
    expectation: 'outside',
    position: { lat: 30.2625, lng: -97.7165 },
    note: 'Simulated GPS outside active geofences (east corridor)',
  },
];
