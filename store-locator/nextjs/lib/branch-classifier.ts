import type {
  BranchLocation,
  BranchType,
  OriginLocation,
  RawPlaceResult,
  ServiceTag,
} from './types';

export const NYC_CENTER = { lat: 40.7549, lng: -73.984 };
export const INITIAL_ZOOM = 12;

export const NYC_ORIGIN_PRESETS: OriginLocation[] = [
  {
    name: 'Penn Station (Midtown)',
    address: '234 W 31st St, New York, NY 10001',
    location: { lat: 40.7506, lng: -73.9935 },
  },
  {
    name: 'Grand Central Terminal',
    address: '89 E 42nd St, New York, NY 10017',
    location: { lat: 40.7527, lng: -73.9772 },
  },
  {
    name: 'Union Square',
    address: 'E 14th St & Broadway, New York, NY 10003',
    location: { lat: 40.7359, lng: -73.9911 },
  },
  {
    name: 'SoHo / Broadway',
    address: '520 Broadway, New York, NY 10012',
    location: { lat: 40.7233, lng: -73.9985 },
  },
];

export const DEFAULT_ORIGIN: OriginLocation = NYC_ORIGIN_PRESETS[0];

export const SEED_SEARCH_QUERIES: Array<{
  query: string;
  seedCategory: BranchType;
}> = [
  {
    query: 'flagship retail store in Midtown Manhattan, New York',
    seedCategory: 'flagship',
  },
  {
    query: 'espresso coffee kiosk in Manhattan, New York',
    seedCategory: 'kiosk',
  },
  {
    query: '24/7 ATM in Manhattan, New York',
    seedCategory: 'atm',
  },
];

export const BRANCH_TYPE_META: Record<
  BranchType,
  {
    label: string;
    shortLabel: string;
    color: string;
    bgSoft: string;
    borderColor: string;
  }
> = {
  flagship: {
    label: 'Flagship Store',
    shortLabel: 'Flagship',
    color: '#1d4ed8',
    bgSoft: '#eff6ff',
    borderColor: '#93c5fd',
  },
  kiosk: {
    label: 'Express Kiosk',
    shortLabel: 'Kiosk',
    color: '#c2410c',
    bgSoft: '#fff7ed',
    borderColor: '#fdba74',
  },
  atm: {
    label: '24/7 ATM',
    shortLabel: '24/7 ATM',
    color: '#047857',
    bgSoft: '#ecfdf5',
    borderColor: '#6ee7b7',
  },
};

export const SERVICE_TAG_META: Record<
  ServiceTag,
  {
    label: string;
    shortLabel: string;
  }
> = {
  pickup: {
    label: 'Click & Collect',
    shortLabel: 'Click & Collect',
  },
  coffee: {
    label: 'Express Espresso',
    shortLabel: 'Express Espresso',
  },
  cash: {
    label: 'Cash Deposit',
    shortLabel: 'Cash Deposit',
  },
  open24: {
    label: 'Open 24h',
    shortLabel: 'Open 24h',
  },
};

export function extractTodayHoursText(
  weekdayDescriptions?: string[],
): string | undefined {
  if (!weekdayDescriptions || weekdayDescriptions.length === 0) {
    return undefined;
  }
  const nyWeekday = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    timeZone: 'America/New_York',
  }).format(new Date());

  const match = weekdayDescriptions.find((line) =>
    line.toLowerCase().startsWith(nyWeekday.toLowerCase()),
  );
  return match ?? weekdayDescriptions[0];
}

export function classifyBranchType(raw: RawPlaceResult): BranchType {
  const name =
    typeof raw.displayName === 'string'
      ? raw.displayName
      : raw.displayName?.text ?? '';
  const primary = (raw.primaryType ?? '').toLowerCase();
  const types = (raw.types ?? []).map((t) => t.toLowerCase());

  if (
    primary === 'atm' ||
    primary === 'bank' ||
    types.includes('atm') ||
    /\batm\b/i.test(name) ||
    raw.seedCategory === 'atm'
  ) {
    if (
      primary === 'coffee_shop' ||
      primary === 'cafe' ||
      /\bespresso|coffee|cafe\b/i.test(name)
    ) {
      return 'kiosk';
    }
    return 'atm';
  }

  if (
    primary === 'coffee_shop' ||
    primary === 'cafe' ||
    primary === 'bakery' ||
    types.includes('coffee_shop') ||
    types.includes('cafe') ||
    types.includes('bakery') ||
    /\bespresso|coffee|kiosk|cafe|bake/i.test(name) ||
    raw.seedCategory === 'kiosk'
  ) {
    return 'kiosk';
  }

  return 'flagship';
}

function deterministicHash(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function deriveServiceTags(
  raw: RawPlaceResult,
  branchType: BranchType,
): ServiceTag[] {
  const tags = new Set<ServiceTag>();
  const h = deterministicHash(raw.id);
  const hoursJoined = (raw.regularOpeningHours?.weekdayDescriptions ?? [])
    .join(' ')
    .toLowerCase();
  const types = (raw.types ?? []).map((t) => t.toLowerCase());

  if (hoursJoined.includes('open 24 hours') || branchType === 'atm') {
    tags.add('open24');
  }

  if (branchType === 'flagship') {
    tags.add('pickup');
    if (types.includes('cafe') || types.includes('coffee_shop') || h % 3 === 0) {
      tags.add('coffee');
    }
    if (h % 4 === 0) {
      tags.add('cash');
    }
  } else if (branchType === 'kiosk') {
    tags.add('coffee');
    if (h % 2 === 0) {
      tags.add('pickup');
    }
  } else {
    tags.add('cash');
    tags.add('open24');
  }

  return Array.from(tags);
}

export function normalizePlaceToBranch(
  raw: RawPlaceResult,
): BranchLocation | null {
  const lat = raw.location?.latitude ?? raw.location?.lat;
  const lng = raw.location?.longitude ?? raw.location?.lng;

  if (typeof lat !== 'number' || typeof lng !== 'number' || !raw.id) {
    return null;
  }

  const name =
    (typeof raw.displayName === 'string'
      ? raw.displayName
      : raw.displayName?.text) ?? 'NYC Branch';

  const branchType = classifyBranchType(raw);
  const weekdayDescriptions = raw.regularOpeningHours?.weekdayDescriptions;

  return {
    id: raw.id,
    name,
    address: raw.formattedAddress ?? 'New York, NY',
    location: { lat, lng },
    branchType,
    services: deriveServiceTags(raw, branchType),
    primaryType: raw.primaryType,
    types: raw.types ?? [],
    rating: typeof raw.rating === 'number' ? raw.rating : undefined,
    userRatingCount:
      typeof raw.userRatingCount === 'number' ? raw.userRatingCount : undefined,
    weekdayDescriptions,
    todayHoursText: extractTodayHoursText(weekdayDescriptions),
    businessStatus: raw.businessStatus,
    phoneNumber: raw.nationalPhoneNumber,
  };
}

export function parseDurationSeconds(duration?: string | number | null): number {
  if (typeof duration === 'number' && Number.isFinite(duration)) {
    return duration;
  }
  if (typeof duration === 'string') {
    const match = duration.match(/^([\d.]+)s$/);
    if (match) {
      return Math.round(Number.parseFloat(match[1]));
    }
    const parsed = Number.parseFloat(duration);
    if (Number.isFinite(parsed)) {
      return Math.round(parsed);
    }
  }
  return Number.POSITIVE_INFINITY;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  const totalMins = Math.max(1, Math.round(seconds / 60));
  if (totalMins < 60) {
    return `${totalMins} min`;
  }
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins === 0 ? `${hrs} hr` : `${hrs} hr ${mins} min`;
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '—';
  const miles = meters / 1609.344;
  if (miles < 0.1) {
    const feet = Math.round(meters * 3.28084);
    return `${feet} ft`;
  }
  return `${miles.toFixed(1)} mi`;
}
