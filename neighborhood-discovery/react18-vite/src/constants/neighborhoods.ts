import type { CategoryMeta, CorePlaceCategory, NeighborhoodPreset } from '../types/places';

export const SEARCH_RADIUS_METERS = 5000;
export const MAX_COMPARISON_PLACES = 3;
export const ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

export const LONDON_NEIGHBORHOOD_PRESETS: NeighborhoodPreset[] = [
  {
    id: 'covent-garden',
    name: 'Covent Garden / West End',
    subtitle: 'Central London Piazza & Theatres',
    center: { lat: 51.5118, lng: -0.128 },
    zoom: 13,
  },
  {
    id: 'soho',
    name: 'Soho',
    subtitle: 'Dining, Coffee & Independent Culture',
    center: { lat: 51.5136, lng: -0.1365 },
    zoom: 13,
  },
  {
    id: 'south-bank',
    name: 'South Bank',
    subtitle: 'Riverside Museums & Promenades',
    center: { lat: 51.5055, lng: -0.116 },
    zoom: 13,
  },
  {
    id: 'bloomsbury',
    name: 'Bloomsbury',
    subtitle: 'Garden Squares & Literary Heritage',
    center: { lat: 51.5229, lng: -0.126 },
    zoom: 13,
  },
];

export const INITIAL_PRESET = LONDON_NEIGHBORHOOD_PRESETS[0];

export const CORE_CATEGORIES: CorePlaceCategory[] = ['restaurant', 'cafe', 'museum', 'park'];

export const CATEGORY_META: Record<CorePlaceCategory, CategoryMeta> = {
  restaurant: {
    id: 'restaurant',
    label: 'Restaurant',
    pluralLabel: 'Restaurants',
    color: '#d93025',
    borderColor: '#991b1b',
    glyphText: 'R',
  },
  cafe: {
    id: 'cafe',
    label: 'Cafe',
    pluralLabel: 'Cafes',
    color: '#b45309',
    borderColor: '#78350f',
    glyphText: 'C',
  },
  museum: {
    id: 'museum',
    label: 'Museum',
    pluralLabel: 'Museums',
    color: '#6d28d9',
    borderColor: '#4c1d95',
    glyphText: 'M',
  },
  park: {
    id: 'park',
    label: 'Park',
    pluralLabel: 'Parks',
    color: '#15803d',
    borderColor: '#14532d',
    glyphText: 'P',
  },
};

export const PRICE_LEVEL_LABELS: Record<string, string> = {
  FREE: 'Free',
  INEXPENSIVE: '£ · Budget',
  MODERATE: '££ · Moderate',
  EXPENSIVE: '£££ · Upscale',
  VERY_EXPENSIVE: '££££ · Fine',
  Free: 'Free',
  Inexpensive: '£ · Budget',
  Moderate: '££ · Moderate',
  Expensive: '£££ · Upscale',
  'Very Expensive': '££££ · Fine',
};

export function formatPriceLevel(priceLevel?: string | null): string {
  if (!priceLevel) return 'Price N/A';
  return PRICE_LEVEL_LABELS[priceLevel] ?? priceLevel;
}

export function getTodayHoursFromWeekdayDescriptions(
  weekdayDescriptions?: string[] | null,
): string | undefined {
  if (!weekdayDescriptions || weekdayDescriptions.length === 0) return undefined;
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayName = dayNames[new Date().getDay()];
  const match = weekdayDescriptions.find((entry) =>
    entry.toLowerCase().startsWith(todayName.toLowerCase()),
  );
  if (match) return match;
  return weekdayDescriptions[0];
}
