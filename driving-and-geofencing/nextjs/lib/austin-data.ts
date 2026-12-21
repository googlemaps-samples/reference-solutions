export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface GeofenceZone {
  id: string;
  name: string;
  siteCode: string;
  district: string;
  source: 'pre-seeded' | 'supervisor-drawn';
  color: string;
  paths: LatLngPoint[];
}

export interface WorkerPreset {
  id: string;
  label: string;
  hint: string;
  expectedState: 'inside' | 'outside';
  position: LatLngPoint;
}

export interface AuditSite {
  id: string;
  name: string;
  address: string;
  category: string;
  location: LatLngPoint;
  selected: boolean;
}

export interface RouteLegSummary {
  distanceMeters: number;
  durationSeconds: number;
}

export interface OptimizedRouteResult {
  encodedPolyline: string;
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  optimizedOrderIndices: number[];
  orderedSites: AuditSite[];
  legs: RouteLegSummary[];
  source: 'bff-routes-v2' | 'js-sdk-routes';
}

export interface ClockInRecord {
  id: string;
  timestampIso: string;
  zoneName: string;
  address: string;
  position: LatLngPoint;
}

export type TerraDrawModeKey = 'static' | 'polygon' | 'select';

export const AUSTIN_CENTER: LatLngPoint = {
  lat: 30.2672,
  lng: -97.7431,
};

export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

export const PRE_SEEDED_GEOFENCES: GeofenceZone[] = [
  {
    id: 'zone-congress-hub',
    name: 'Congress Ave Flagship Zone',
    siteCode: 'ATX-DT-01',
    district: 'Downtown Austin',
    source: 'pre-seeded',
    color: '#0284c7',
    paths: [
      { lat: 30.2708, lng: -97.7475 },
      { lat: 30.2708, lng: -97.7388 },
      { lat: 30.2636, lng: -97.7388 },
      { lat: 30.2636, lng: -97.7475 },
    ],
  },
  {
    id: 'zone-soco-district',
    name: 'South Congress (SoCo) Audit Zone',
    siteCode: 'ATX-SC-02',
    district: 'South Congress',
    source: 'pre-seeded',
    color: '#7c3aed',
    paths: [
      { lat: 30.2535, lng: -97.7542 },
      { lat: 30.2535, lng: -97.7452 },
      { lat: 30.2452, lng: -97.7452 },
      { lat: 30.2452, lng: -97.7542 },
    ],
  },
  {
    id: 'zone-mueller-commons',
    name: 'Mueller Retail Commons',
    siteCode: 'ATX-ML-03',
    district: 'East Austin · Mueller',
    source: 'pre-seeded',
    color: '#0d9488',
    paths: [
      { lat: 30.3022, lng: -97.7108 },
      { lat: 30.3022, lng: -97.7005 },
      { lat: 30.2942, lng: -97.7005 },
      { lat: 30.2942, lng: -97.7108 },
    ],
  },
];

export const WORKER_PRESETS: WorkerPreset[] = [
  {
    id: 'inside-congress',
    label: 'Inside: Congress Ave Flagship (30.2672, -97.7431)',
    hint: 'Downtown Austin check-in perimeter',
    expectedState: 'inside',
    position: { lat: 30.2672, lng: -97.7431 },
  },
  {
    id: 'outside-zilker',
    label: 'Outside: Zilker / Barton Springs (30.2669, -97.7728)',
    hint: 'West of downtown geofences',
    expectedState: 'outside',
    position: { lat: 30.2669, lng: -97.7728 },
  },
  {
    id: 'inside-soco',
    label: 'Inside: South Congress SoCo (30.2492, -97.7498)',
    hint: 'SoCo flagship store perimeter',
    expectedState: 'inside',
    position: { lat: 30.2492, lng: -97.7498 },
  },
  {
    id: 'inside-mueller',
    label: 'Inside: Mueller Commons (30.2982, -97.7058)',
    hint: 'East Austin Mueller retail perimeter',
    expectedState: 'inside',
    position: { lat: 30.2982, lng: -97.7058 },
  },
  {
    id: 'outside-corridor',
    label: 'Outside: SE Logistics Corridor (30.2325, -97.7085)',
    hint: 'En route outside active geofence boundaries',
    expectedState: 'outside',
    position: { lat: 30.2325, lng: -97.7085 },
  },
];

export const DEFAULT_SITE_SEARCH_QUERY = 'retail stores in Austin, TX';

export function formatDistanceMeters(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0.0 mi';
  const miles = meters / 1609.344;
  const km = meters / 1000;
  return `${miles.toFixed(1)} mi (${km.toFixed(1)} km)`;
}

export function formatDurationSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 min';
  const totalMinutes = Math.round(seconds / 60);
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hours}h ${mins}m`;
}

export function parseDurationString(duration?: string): number {
  if (!duration) return 0;
  const match = duration.match(/^(\d+(?:\.\d+)?)s$/);
  return match ? Math.round(Number(match[1])) : 0;
}

export function getPolygonCentroid(paths: LatLngPoint[]): LatLngPoint {
  if (paths.length === 0) return AUSTIN_CENTER;
  const sum = paths.reduce(
    (acc, pt) => ({ lat: acc.lat + pt.lat, lng: acc.lng + pt.lng }),
    { lat: 0, lng: 0 }
  );
  return {
    lat: sum.lat / paths.length,
    lng: sum.lng / paths.length,
  };
}
