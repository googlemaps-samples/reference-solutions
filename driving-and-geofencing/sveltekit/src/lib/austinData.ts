export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface GeofenceZone {
  id: string;
  name: string;
  siteCode: string;
  source: 'seeded' | 'drawn';
  color: string;
  coordinates: LatLngPoint[];
}

export interface WorkerPreset {
  id: string;
  label: string;
  workerName: string;
  expectedInside: boolean;
  position: LatLngPoint;
}

export interface AuditStop {
  id: string;
  displayName: string;
  formattedAddress: string;
  primaryType: string;
  location: LatLngPoint;
  legDistanceMeters?: number;
  legDurationMillis?: number;
}

export interface RouteSummaryData {
  totalDistanceText: string;
  totalDurationText: string;
  stopCount: number;
  optimizedOrderIndices: number[];
}

export interface ClockInLogEntry {
  id: string;
  timestamp: string;
  workerName: string;
  zoneName: string;
  address: string;
}

export const AUSTIN_CENTER: LatLngPoint = {
  lat: 30.2672,
  lng: -97.7431
};

export const INITIAL_ZOOM = 12;

export const SEED_SEARCH_QUERY = 'retail stores in Austin, TX';

export const SEEDED_GEOFENCES: GeofenceZone[] = [
  {
    id: 'zone-downtown-congress',
    name: 'Downtown Congress Hub',
    siteCode: 'ATX-01',
    source: 'seeded',
    color: '#4f46e5',
    coordinates: [
      { lat: 30.2735, lng: -97.7505 },
      { lat: 30.2735, lng: -97.7365 },
      { lat: 30.2615, lng: -97.7365 },
      { lat: 30.2615, lng: -97.7505 }
    ]
  },
  {
    id: 'zone-soco-retail',
    name: 'South Congress (SoCo) Retail Zone',
    siteCode: 'ATX-02',
    source: 'seeded',
    color: '#0284c7',
    coordinates: [
      { lat: 30.2545, lng: -97.7565 },
      { lat: 30.2545, lng: -97.7435 },
      { lat: 30.2435, lng: -97.7435 },
      { lat: 30.2435, lng: -97.7565 }
    ]
  },
  {
    id: 'zone-domain-northside',
    name: 'Domain Northside Campus',
    siteCode: 'ATX-03',
    source: 'seeded',
    color: '#7c3aed',
    coordinates: [
      { lat: 30.4085, lng: -97.7325 },
      { lat: 30.4085, lng: -97.7175 },
      { lat: 30.3955, lng: -97.7175 },
      { lat: 30.3955, lng: -97.7325 }
    ]
  }
];

export const WORKER_GPS_PRESETS: WorkerPreset[] = [
  {
    id: 'preset-downtown-inside',
    label: 'Downtown Congress Hub (Inside Geofence)',
    workerName: 'M. Rivera • Field Auditor #14',
    expectedInside: true,
    position: { lat: 30.2672, lng: -97.7431 }
  },
  {
    id: 'preset-soco-inside',
    label: 'South Congress Retail Zone (Inside Geofence)',
    workerName: 'M. Rivera • Field Auditor #14',
    expectedInside: true,
    position: { lat: 30.2495, lng: -97.7498 }
  },
  {
    id: 'preset-domain-inside',
    label: 'Domain Northside Campus (Inside Geofence)',
    workerName: 'M. Rivera • Field Auditor #14',
    expectedInside: true,
    position: { lat: 30.4021, lng: -97.7253 }
  },
  {
    id: 'preset-zilker-outside',
    label: 'Zilker Park Staging (Outside Geofence)',
    workerName: 'M. Rivera • Field Auditor #14',
    expectedInside: false,
    position: { lat: 30.2669, lng: -97.7729 }
  },
  {
    id: 'preset-east-austin-outside',
    label: 'Mueller Dispatch Yard (Outside Geofence)',
    workerName: 'M. Rivera • Field Auditor #14',
    expectedInside: false,
    position: { lat: 30.2981, lng: -97.7042 }
  }
];

export function formatDistance(meters?: number | null): string {
  if (meters === undefined || meters === null || Number.isNaN(meters)) {
    return '—';
  }
  const miles = meters / 1609.344;
  if (miles >= 0.2) {
    return `${miles.toFixed(1)} mi (${(meters / 1000).toFixed(1)} km)`;
  }
  return `${Math.round(meters)} m`;
}

export function formatDurationMs(durationMillis?: number | null): string {
  if (durationMillis === undefined || durationMillis === null || Number.isNaN(durationMillis)) {
    return '—';
  }
  const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function getPolygonCentroid(coords: LatLngPoint[]): LatLngPoint {
  if (coords.length === 0) return AUSTIN_CENTER;
  const sum = coords.reduce(
    (acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }),
    { lat: 0, lng: 0 }
  );
  return {
    lat: sum.lat / coords.length,
    lng: sum.lng / coords.length
  };
}
