export type BranchType = 'flagship' | 'kiosk' | 'atm';

export type ServiceTag = 'pickup' | 'coffee' | 'cash' | 'open24';

export type TravelModeOption = 'DRIVE' | 'WALK' | 'TRANSIT';

export interface OriginLocation {
  name: string;
  address: string;
  location: google.maps.LatLngLiteral;
}

export interface RouteMetrics {
  distanceMeters: number;
  durationMillis: number;
  distanceText: string;
  durationText: string;
  isEstimated?: boolean;
}

export interface BranchLocation {
  id: string;
  name: string;
  address: string;
  location: google.maps.LatLngLiteral;
  branchType: BranchType;
  services: ServiceTag[];
  rating: number | null;
  userRatingCount: number | null;
  weekdayDescriptions: string[];
  primaryType: string | null;
  businessStatus: string | null;
}

export interface ActiveRouteInfo {
  branchId: string;
  branchName: string;
  branchType: BranchType;
  travelMode: TravelModeOption;
  distanceText: string;
  durationText: string;
  distanceMeters: number;
  durationMillis: number;
  path: Array<google.maps.LatLng | google.maps.LatLngAltitude>;
  polylines: google.maps.Polyline[];
}

export const INITIAL_MAP_CENTER: google.maps.LatLngLiteral = {
  lat: 40.7549,
  lng: -73.984,
};

export const INITIAL_MAP_ZOOM = 12;

export const DEFAULT_ORIGIN: OriginLocation = {
  name: 'Penn Station (Midtown)',
  address: '234 W 31st St, New York, NY 10001',
  location: { lat: 40.7506, lng: -73.9935 },
};

export const NYC_ORIGIN_PRESETS: OriginLocation[] = [
  DEFAULT_ORIGIN,
  {
    name: 'Grand Central Terminal',
    address: '89 E 42nd St, New York, NY 10017',
    location: { lat: 40.7527, lng: -73.9772 },
  },
  {
    name: 'Union Square',
    address: '14th St & Broadway, New York, NY 10003',
    location: { lat: 40.7359, lng: -73.9911 },
  },
  {
    name: 'SoHo — Broadway',
    address: '529 Broadway, New York, NY 10012',
    location: { lat: 40.7233, lng: -73.9985 },
  },
];

export const NYC_LOCATION_BIAS = {
  west: -74.03,
  north: 40.82,
  east: -73.92,
  south: 40.7,
};

export const BRANCH_TYPE_META: Record<
  BranchType,
  {
    label: string;
    shortLabel: string;
    color: string;
    bgTint: string;
    borderTint: string;
  }
> = {
  flagship: {
    label: 'Flagship Store',
    shortLabel: 'Flagship',
    color: '#1d4ed8',
    bgTint: '#eff6ff',
    borderTint: '#bfdbfe',
  },
  kiosk: {
    label: 'Express Kiosk',
    shortLabel: 'Kiosk',
    color: '#d97706',
    bgTint: '#fffbeb',
    borderTint: '#fde68a',
  },
  atm: {
    label: '24/7 ATM',
    shortLabel: 'ATM',
    color: '#059669',
    bgTint: '#ecfdf5',
    borderTint: '#a7f3d0',
  },
};

export const SERVICE_TAG_META: Record<
  ServiceTag,
  {
    label: string;
    testId: string;
  }
> = {
  pickup: {
    label: 'Click & Collect',
    testId: 'filter-service-pickup',
  },
  coffee: {
    label: 'Express Espresso',
    testId: 'filter-service-coffee',
  },
  cash: {
    label: 'Cash Deposit',
    testId: 'filter-service-cash',
  },
  open24: {
    label: 'Open 24h',
    testId: 'filter-service-open24',
  },
};

export function toMapsTravelMode(
  mode: TravelModeOption,
): google.maps.TravelModeString {
  switch (mode) {
    case 'DRIVE':
      return 'DRIVING';
    case 'WALK':
      return 'WALKING';
    case 'TRANSIT':
      return 'TRANSIT';
  }
}

export function formatTravelModeLabel(mode: TravelModeOption): string {
  switch (mode) {
    case 'DRIVE':
      return 'Drive';
    case 'WALK':
      return 'Walk';
    case 'TRANSIT':
      return 'Transit';
  }
}
