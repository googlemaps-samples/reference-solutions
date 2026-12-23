import { GeofenceZone, LatLngPoint, WorkerPreset } from '../models/workforce.models';

export const GMP_ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

export const AUSTIN_CENTER: LatLngPoint = {
  lat: 30.2672,
  lng: -97.7431,
};

export const AUSTIN_DEFAULT_ZOOM = 12;

export const DEFAULT_AUDIT_SEARCH_QUERY = 'retail stores in Austin, TX';

export const SEEDED_GEOFENCES: GeofenceZone[] = [
  {
    id: 'zone-downtown-2nd',
    name: 'Downtown 2nd St Hub',
    district: 'Central Austin District',
    source: 'seeded',
    color: '#1A73E8',
    paths: [
      { lat: 30.2668, lng: -97.7482 },
      { lat: 30.2668, lng: -97.7412 },
      { lat: 30.2626, lng: -97.7412 },
      { lat: 30.2626, lng: -97.7482 },
    ],
  },
  {
    id: 'zone-south-congress',
    name: 'South Congress Corridor',
    district: 'SoCo Retail Zone',
    source: 'seeded',
    color: '#0F9D58',
    paths: [
      { lat: 30.2528, lng: -97.7528 },
      { lat: 30.2528, lng: -97.7468 },
      { lat: 30.2462, lng: -97.7468 },
      { lat: 30.2462, lng: -97.7528 },
    ],
  },
  {
    id: 'zone-mueller-hub',
    name: 'Mueller District Hub',
    district: 'East Austin Retail Zone',
    source: 'seeded',
    color: '#8E24AA',
    paths: [
      { lat: 30.3012, lng: -97.7094 },
      { lat: 30.3012, lng: -97.7018 },
      { lat: 30.2948, lng: -97.7018 },
      { lat: 30.2948, lng: -97.7094 },
    ],
  },
];

export const WORKER_PRESETS: WorkerPreset[] = [
  {
    id: 'inside-downtown',
    label: 'Inside Geofence — Downtown 2nd St Hub (30.2648, -97.7445)',
    shortLabel: 'Downtown 2nd St Hub',
    zoneHint: 'Inside Zone 1',
    position: { lat: 30.2648, lng: -97.7445 },
  },
  {
    id: 'outside-zilker',
    label: 'Outside Geofence — Zilker Transit Staging (30.2669, -97.7729)',
    shortLabel: 'Zilker Transit Staging',
    zoneHint: 'Outside Active Zones',
    position: { lat: 30.2669, lng: -97.7729 },
  },
  {
    id: 'inside-soco',
    label: 'Inside Geofence — South Congress Corridor (30.2495, -97.7498)',
    shortLabel: 'South Congress Corridor',
    zoneHint: 'Inside Zone 2',
    position: { lat: 30.2495, lng: -97.7498 },
  },
  {
    id: 'inside-mueller',
    label: 'Inside Geofence — Mueller District Hub (30.2980, -97.7055)',
    shortLabel: 'Mueller District Hub',
    zoneHint: 'Inside Zone 3',
    position: { lat: 30.2980, lng: -97.7055 },
  },
  {
    id: 'outside-riverside',
    label: 'Outside Geofence — East Riverside Off-Site (30.2375, -97.7215)',
    shortLabel: 'East Riverside Off-Site',
    zoneHint: 'Outside Active Zones',
    position: { lat: 30.2375, lng: -97.7215 },
  },
];
