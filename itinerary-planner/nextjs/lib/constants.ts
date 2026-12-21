import type { LibraryName } from '@googlemaps/react';
import type { DestinationPreset, LatLngLiteral, TripDay } from './types';

export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

export const MAPS_LIBRARIES: LibraryName[] = [
  'maps',
  'marker',
  'places',
  'routes',
  'streetView',
  'geometry',
  'core',
];

export const INITIAL_CENTER: LatLngLiteral = {
  lat: 35.6812,
  lng: 139.7671,
};

export const INITIAL_ZOOM = 12;

export const DAY_CONFIG: Record<
  TripDay,
  {
    label: string;
    color: string;
    borderColor: string;
    softBg: string;
    textColor: string;
  }
> = {
  1: {
    label: 'Day 1',
    color: '#0F766E',
    borderColor: '#0D9488',
    softBg: '#CCFBF1',
    textColor: '#115E59',
  },
  2: {
    label: 'Day 2',
    color: '#D97706',
    borderColor: '#F59E0B',
    softBg: '#FEF3C7',
    textColor: '#92400E',
  },
};

export const DESTINATION_PRESETS: DestinationPreset[] = [
  {
    id: 'tokyo',
    label: 'Tokyo, Japan',
    searchLabel: 'Tokyo',
    center: { lat: 35.6812, lng: 139.7671 },
  },
  {
    id: 'kyoto',
    label: 'Kyoto, Japan',
    searchLabel: 'Kyoto',
    center: { lat: 35.0116, lng: 135.7681 },
  },
  {
    id: 'osaka',
    label: 'Osaka, Japan',
    searchLabel: 'Osaka',
    center: { lat: 34.6937, lng: 135.5023 },
  },
  {
    id: 'paris',
    label: 'Paris, France',
    searchLabel: 'Paris',
    center: { lat: 48.8566, lng: 2.3522 },
  },
  {
    id: 'new-york',
    label: 'New York, USA',
    searchLabel: 'New York',
    center: { lat: 40.7128, lng: -74.006 },
  },
  {
    id: 'london',
    label: 'London, UK',
    searchLabel: 'London',
    center: { lat: 51.5074, lng: -0.1278 },
  },
  {
    id: 'sydney',
    label: 'Sydney, Australia',
    searchLabel: 'Sydney',
    center: { lat: -33.8688, lng: 151.2093 },
  },
];

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0 min';
  const totalMinutes = Math.round(totalSeconds / 60);
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes > 0 ? `${hours} hr ${minutes} min` : `${hours} hr`;
}

export function formatUtcOffset(totalOffsetSeconds: number): string {
  const sign = totalOffsetSeconds >= 0 ? '+' : '-';
  const absSeconds = Math.abs(totalOffsetSeconds);
  const hours = Math.floor(absSeconds / 3600);
  const minutes = Math.floor((absSeconds % 3600) / 60);
  if (minutes === 0) return `UTC${sign}${hours}`;
  return `UTC${sign}${hours}:${String(minutes).padStart(2, '0')}`;
}

export function formatPriceLevel(priceLevel: string | null): string | null {
  switch (priceLevel) {
    case 'PRICE_LEVEL_FREE':
      return 'Free';
    case 'PRICE_LEVEL_INEXPENSIVE':
      return '$';
    case 'PRICE_LEVEL_MODERATE':
      return '$$';
    case 'PRICE_LEVEL_EXPENSIVE':
      return '$$$';
    case 'PRICE_LEVEL_VERY_EXPENSIVE':
      return '$$$$';
    default:
      return null;
  }
}

export function getTodayHoursLabel(
  weekdayDescriptions: string[],
  timeZoneId?: string,
): string | null {
  if (!weekdayDescriptions || weekdayDescriptions.length === 0) return null;
  try {
    const now = new Date();
    const dayName = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      ...(timeZoneId ? { timeZone: timeZoneId } : {}),
    }).format(now);

    const match = weekdayDescriptions.find((line) =>
      line.toLowerCase().startsWith(dayName.toLowerCase()),
    );
    return match || weekdayDescriptions[0] || null;
  } catch {
    return weekdayDescriptions[0] || null;
  }
}
