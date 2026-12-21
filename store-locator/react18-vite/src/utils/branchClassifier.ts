import type {
  BranchLocation,
  BranchType,
  OriginPoint,
  ServiceTag,
  TravelModeKey
} from '../types/locator';

export const NYC_CENTER = { lat: 40.7549, lng: -73.984 };
export const NYC_DEFAULT_ZOOM = 12;

export const DEFAULT_ORIGIN: OriginPoint = {
  name: 'Midtown / Penn Station',
  address: 'Pennsylvania Station, New York, NY 10119',
  location: { lat: 40.7506, lng: -73.9935 }
};

export const NYC_ORIGIN_PRESETS: OriginPoint[] = [
  DEFAULT_ORIGIN,
  {
    name: 'Grand Central Terminal',
    address: '89 E 42nd St, New York, NY 10017',
    location: { lat: 40.7527, lng: -73.9772 }
  },
  {
    name: 'Union Square',
    address: 'E 14th St & Broadway, New York, NY 10003',
    location: { lat: 40.7359, lng: -73.9911 }
  },
  {
    name: 'Wall Street / FiDi',
    address: 'Wall St & Broad St, New York, NY 10005',
    location: { lat: 40.7074, lng: -74.0113 }
  }
];

export const NYC_BIAS_BOUNDS: google.maps.LatLngBoundsLiteral = {
  north: 40.882,
  south: 40.675,
  east: -73.875,
  west: -74.055
};

export const BRANCH_TYPE_META: Record<
  BranchType,
  { label: string; shortLabel: string; color: string; bgTint: string }
> = {
  flagship: {
    label: 'Flagship Store',
    shortLabel: 'Flagship',
    color: '#0f766e',
    bgTint: '#ccfbf1'
  },
  kiosk: {
    label: 'Express Kiosk',
    shortLabel: 'Kiosk',
    color: '#d97706',
    bgTint: '#fef3c7'
  },
  atm: {
    label: '24/7 ATM',
    shortLabel: 'ATM',
    color: '#2563eb',
    bgTint: '#dbeafe'
  }
};

export const SERVICE_TAG_META: Record<ServiceTag, { label: string }> = {
  pickup: { label: 'Click & Collect' },
  coffee: { label: 'Express Espresso' },
  cash: { label: 'Cash Deposit' },
  open24: { label: 'Open 24h' }
};

export function toSdkTravelMode(
  mode: TravelModeKey
): google.maps.TravelModeString {
  switch (mode) {
    case 'WALK':
      return 'WALKING';
    case 'TRANSIT':
      return 'TRANSIT';
    case 'DRIVE':
    default:
      return 'DRIVING';
  }
}

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function classifyBranchType(
  place: google.maps.places.Place,
  queryHint: BranchType
): BranchType {
  const primary = (place.primaryType ?? '').toLowerCase();
  const types = (place.types ?? []).map((t) => t.toLowerCase());
  const name = (place.displayName ?? '').toLowerCase();

  if (
    primary === 'atm' ||
    primary === 'bank' ||
    types.includes('atm') ||
    types.includes('bank') ||
    name.includes('atm')
  ) {
    return 'atm';
  }

  if (
    primary === 'cafe' ||
    primary === 'coffee_shop' ||
    primary === 'bakery' ||
    types.includes('cafe') ||
    types.includes('coffee_shop') ||
    name.includes('coffee') ||
    name.includes('espresso') ||
    name.includes('kiosk')
  ) {
    return 'kiosk';
  }

  if (
    primary === 'department_store' ||
    primary === 'clothing_store' ||
    primary === 'shopping_mall' ||
    primary === 'store' ||
    types.includes('department_store') ||
    types.includes('clothing_store')
  ) {
    return 'flagship';
  }

  return queryHint;
}

export function deriveServiceTags(
  placeId: string,
  branchType: BranchType,
  weekdayDescriptions: string[]
): ServiceTag[] {
  const tags: ServiceTag[] = [];
  const hash = stableHash(placeId);
  const hoursIndicate24h = weekdayDescriptions.some((line) =>
    /open 24 hours/i.test(line)
  );

  if (branchType === 'flagship') {
    tags.push('pickup');
    if (hash % 3 !== 0) {
      tags.push('coffee');
    }
    if (hash % 2 === 0) {
      tags.push('cash');
    }
    if (hoursIndicate24h) {
      tags.push('open24');
    }
  } else if (branchType === 'kiosk') {
    tags.push('coffee');
    if (hash % 2 === 0) {
      tags.push('pickup');
    }
    if (hoursIndicate24h) {
      tags.push('open24');
    }
  } else {
    tags.push('cash');
    // 24/7 ATMs support 24h access by network role or live hours
    if (hoursIndicate24h || hash % 4 !== 3) {
      tags.push('open24');
    }
  }

  return tags;
}

export function mapPlaceToBranch(
  place: google.maps.places.Place,
  queryHint: BranchType
): BranchLocation | null {
  if (!place.id || !place.location) {
    return null;
  }

  const branchType = classifyBranchType(place, queryHint);
  const weekdayDescriptions =
    place.regularOpeningHours?.weekdayDescriptions ?? [];

  return {
    id: place.id,
    name: place.displayName ?? 'NYC Branch Location',
    address: place.formattedAddress ?? 'New York, NY',
    location: {
      lat: place.location.lat(),
      lng: place.location.lng()
    },
    branchType,
    services: deriveServiceTags(place.id, branchType, weekdayDescriptions),
    rating: typeof place.rating === 'number' ? place.rating : null,
    userRatingCount:
      typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
    weekdayDescriptions,
    primaryType: place.primaryType ?? null,
    types: place.types ?? [],
    businessStatus: place.businessStatus ?? null
  };
}

export function formatDurationMillis(durationMillis: number): string {
  if (!Number.isFinite(durationMillis) || durationMillis <= 0) {
    return '1 min';
  }
  const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function formatDistanceMeters(distanceMeters: number): string {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) {
    return '0.1 mi';
  }
  const miles = distanceMeters / 1609.344;
  if (miles < 0.1) {
    const feet = Math.max(50, Math.round((distanceMeters * 3.28084) / 10) * 10);
    return `${feet} ft`;
  }
  return `${miles.toFixed(1)} mi`;
}

export function getTodayHoursLabel(weekdayDescriptions: string[]): string | null {
  if (!weekdayDescriptions.length) {
    return null;
  }
  // Google Places weekdayDescriptions typically start with Monday (index 0) .. Sunday (index 6)
  const jsDay = new Date().getDay();
  const mondayFirstIndex = jsDay === 0 ? 6 : jsDay - 1;
  return weekdayDescriptions[mondayFirstIndex] ?? weekdayDescriptions[0] ?? null;
}
