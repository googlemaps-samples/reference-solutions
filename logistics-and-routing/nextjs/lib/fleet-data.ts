import type { FleetVehicle, LatLngPoint, VehicleStatus } from './types';

export const DALLAS_CENTER: LatLngPoint = { lat: 32.7767, lng: -96.797 };

export const DALLAS_INITIAL_ZOOM = 12;

export const SEED_SEARCH_QUERY = 'distribution center logistics hub Dallas TX';

/**
 * Simulated live vehicle telemetry along real Dallas freight & shuttle corridors.
 * Each vehicle includes noisy raw GPS breadcrumb coordinates intentionally jittered
 * slightly off-roadway so Roads API `snapToRoads` can demonstrate corridor alignment.
 */
export const FLEET_VEHICLES: FleetVehicle[] = [
  {
    id: 'veh-dal-104',
    callSign: 'DAL-104',
    driver: 'M. Alvarez',
    vehicleType: '26ft Box Freight',
    status: 'en-route',
    speedMph: 58,
    headingDeg: 332,
    position: { lat: 32.8114, lng: -96.8351 },
    nextStop: 'Northwest Dallas Hub',
    etaLabel: '11 min',
    corridor: 'I-35E Stemmons Fwy NB',
    rawTrace: [
      { lat: 32.7852, lng: -96.8091 },
      { lat: 32.7886, lng: -96.8112 },
      { lat: 32.7918, lng: -96.8159 },
      { lat: 32.7955, lng: -96.8184 },
      { lat: 32.7989, lng: -96.8235 },
      { lat: 32.8024, lng: -96.8261 },
      { lat: 32.8058, lng: -96.8309 },
      { lat: 32.8087, lng: -96.8322 },
      { lat: 32.8119, lng: -96.8364 },
      { lat: 32.8156, lng: -96.8398 },
      { lat: 32.8191, lng: -96.8442 },
      { lat: 32.8232, lng: -96.8489 },
    ],
  },
  {
    id: 'veh-dal-208',
    callSign: 'DAL-208',
    driver: 'R. Chen',
    vehicleType: '53ft Linehaul Semi',
    status: 'delayed',
    speedMph: 14,
    headingDeg: 88,
    position: { lat: 32.7714, lng: -96.7845 },
    nextStop: 'East Dallas Cross-Dock',
    etaLabel: '29 min',
    corridor: 'I-30 EB @ Mixmaster',
    delayReason: 'Heavy congestion on I-30 Eastbound',
    rawTrace: [
      { lat: 32.7732, lng: -96.8142 },
      { lat: 32.7719, lng: -96.8094 },
      { lat: 32.7726, lng: -96.8038 },
      { lat: 32.7713, lng: -96.7987 },
      { lat: 32.7722, lng: -96.7931 },
      { lat: 32.7709, lng: -96.7889 },
      { lat: 32.7718, lng: -96.7842 },
      { lat: 32.7729, lng: -96.7791 },
      { lat: 32.7745, lng: -96.7742 },
      { lat: 32.7761, lng: -96.7688 },
    ],
  },
  {
    id: 'veh-dal-315',
    callSign: 'DAL-315',
    driver: 'T. Washington',
    vehicleType: 'Sprinter Shuttle',
    status: 'en-route',
    speedMph: 62,
    headingDeg: 185,
    position: { lat: 32.8286, lng: -96.7722 },
    nextStop: 'Downtown Freight Terminal',
    etaLabel: '8 min',
    corridor: 'US-75 Central Expy SB',
    rawTrace: [
      { lat: 32.8598, lng: -96.7708 },
      { lat: 32.8543, lng: -96.7724 },
      { lat: 32.8491, lng: -96.7711 },
      { lat: 32.8439, lng: -96.7732 },
      { lat: 32.8384, lng: -96.7716 },
      { lat: 32.8332, lng: -96.7739 },
      { lat: 32.8281, lng: -96.7719 },
      { lat: 32.8229, lng: -96.7744 },
      { lat: 32.8174, lng: -96.7751 },
      { lat: 32.8122, lng: -96.7779 },
    ],
  },
  {
    id: 'veh-dal-422',
    callSign: 'DAL-422',
    driver: 'K. Patel',
    vehicleType: '26ft Box Freight',
    status: 'idle',
    speedMph: 0,
    headingDeg: 180,
    position: { lat: 32.7248, lng: -96.7878 },
    nextStop: 'Awaiting Bay Assignment',
    etaLabel: 'Standby',
    corridor: 'I-45 South Dallas Yard',
    rawTrace: [
      { lat: 32.7392, lng: -96.7864 },
      { lat: 32.7364, lng: -96.7881 },
      { lat: 32.7335, lng: -96.7869 },
      { lat: 32.7308, lng: -96.7892 },
      { lat: 32.7279, lng: -96.7875 },
      { lat: 32.7251, lng: -96.7884 },
      { lat: 32.7246, lng: -96.7874 },
      { lat: 32.7249, lng: -96.7881 },
    ],
  },
  {
    id: 'veh-dal-509',
    callSign: 'DAL-509',
    driver: 'J. Brooks',
    vehicleType: '53ft Refrigerated',
    status: 'en-route',
    speedMph: 51,
    headingDeg: 270,
    position: { lat: 32.8856, lng: -96.8548 },
    nextStop: 'DFW Airport Cargo Gate',
    etaLabel: '16 min',
    corridor: 'I-635 LBJ Fwy WB',
    rawTrace: [
      { lat: 32.8981, lng: -96.8284 },
      { lat: 32.8958, lng: -96.8339 },
      { lat: 32.8939, lng: -96.8391 },
      { lat: 32.8914, lng: -96.8448 },
      { lat: 32.8891, lng: -96.8492 },
      { lat: 32.8861, lng: -96.8543 },
      { lat: 32.8834, lng: -96.8599 },
      { lat: 32.8809, lng: -96.8651 },
      { lat: 32.8781, lng: -96.8706 },
      { lat: 32.8756, lng: -96.8759 },
    ],
  },
  {
    id: 'veh-dal-617',
    callSign: 'DAL-617',
    driver: 'D. Morales',
    vehicleType: 'Sprinter Shuttle',
    status: 'delayed',
    speedMph: 19,
    headingDeg: 175,
    position: { lat: 32.8168, lng: -96.8214 },
    nextStop: 'Oak Lawn Parcel Hub',
    etaLabel: '24 min',
    corridor: 'Dallas North Tollway SB',
    delayReason: 'Ramp metering slowdown near Mockingbird',
    rawTrace: [
      { lat: 32.8421, lng: -96.8235 },
      { lat: 32.8384, lng: -96.8219 },
      { lat: 32.8342, lng: -96.8231 },
      { lat: 32.8301, lng: -96.8212 },
      { lat: 32.8262, lng: -96.8229 },
      { lat: 32.8218, lng: -96.8206 },
      { lat: 32.8172, lng: -96.8222 },
      { lat: 32.8129, lng: -96.8199 },
      { lat: 32.8087, lng: -96.8211 },
      { lat: 32.8044, lng: -96.8194 },
    ],
  },
];

export function getStatusLabel(status: VehicleStatus): string {
  switch (status) {
    case 'en-route':
      return 'En Route';
    case 'delayed':
      return 'Delayed';
    case 'idle':
      return 'Idle';
  }
}

export function getStatusColors(status: VehicleStatus): {
  bg: string;
  border: string;
  text: string;
  pinBg: string;
  pinBorder: string;
} {
  switch (status) {
    case 'en-route':
      return {
        bg: '#ecfdf5',
        border: '#a7f3d0',
        text: '#047857',
        pinBg: '#059669',
        pinBorder: '#064e3b',
      };
    case 'delayed':
      return {
        bg: '#fffbeb',
        border: '#fde68a',
        text: '#b45309',
        pinBg: '#d97706',
        pinBorder: '#78350f',
      };
    case 'idle':
      return {
        bg: '#f1f5f9',
        border: '#cbd5e1',
        text: '#475569',
        pinBg: '#475569',
        pinBorder: '#1e293b',
      };
  }
}

export function parseDurationSeconds(duration?: string): number {
  if (!duration) return 0;
  const trimmed = duration.trim();
  if (trimmed.endsWith('s')) {
    const val = Number.parseFloat(trimmed.slice(0, -1));
    return Number.isFinite(val) ? Math.round(val) : 0;
  }
  const val = Number.parseFloat(trimmed);
  return Number.isFinite(val) ? Math.round(val) : 0;
}

export function formatDurationSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 min';
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${Math.max(1, mins)} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} hr ${rem} min` : `${hrs} hr`;
}

export function formatMiles(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0.0 mi';
  return `${(meters / 1609.344).toFixed(1)} mi`;
}

export function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
