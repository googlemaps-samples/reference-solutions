import type { APIOptions } from '@googlemaps/js-api-loader';
import type { LibraryName } from '@googlemaps/react';
import type { DestinationPreset, DiscoveryCategory, ItineraryDayId } from '../types/itinerary';

export const RAW_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

export const HAS_VALID_API_KEY =
  RAW_API_KEY.length > 0 && RAW_API_KEY !== 'your_google_maps_api_key_here';

export const ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

// Module-scope constant arrays & objects so React 19 custom element props stay referentially stable.
export const ATTRIBUTION_IDS: string[] = [ATTRIBUTION_ID];

export const MAPS_OPTIONS: APIOptions = {
  key: RAW_API_KEY,
  v: 'weekly',
  language: 'en',
  region: 'JP',
  solutionChannel: ATTRIBUTION_ID,
};

export const MAPS_LIBRARIES: LibraryName[] = [
  'maps',
  'marker',
  'places',
  'routes',
  'streetView',
  'geometry',
  'core',
];

export const INITIAL_TOKYO_CENTER = {
  lat: 35.6812,
  lng: 139.7671,
};

export const INITIAL_ZOOM = 12;

export const DESTINATION_PRESETS: DestinationPreset[] = [
  {
    id: 'tokyo',
    name: 'Tokyo',
    countryLabel: 'Tokyo, Japan',
    center: { lat: 35.6812, lng: 139.7671 },
    zoom: 12,
  },
  {
    id: 'kyoto',
    name: 'Kyoto',
    countryLabel: 'Kyoto, Japan',
    center: { lat: 35.0116, lng: 135.7681 },
    zoom: 13,
  },
  {
    id: 'paris',
    name: 'Paris',
    countryLabel: 'Paris, France',
    center: { lat: 48.8566, lng: 2.3522 },
    zoom: 12,
  },
  {
    id: 'new-york',
    name: 'New York',
    countryLabel: 'New York, USA',
    center: { lat: 40.758, lng: -73.9855 },
    zoom: 12,
  },
  {
    id: 'london',
    name: 'London',
    countryLabel: 'London, UK',
    center: { lat: 51.5074, lng: -0.1278 },
    zoom: 12,
  },
];

export const DAY_META: Record<
  ItineraryDayId,
  {
    id: ItineraryDayId;
    label: string;
    subtitle: string;
    color: string;
    colorDark: string;
    softBg: string;
    borderColor: string;
  }
> = {
  day1: {
    id: 'day1',
    label: 'Day 1',
    subtitle: 'Landmarks & Heritage',
    color: '#0F766E',
    colorDark: '#115E59',
    softBg: '#CCFBF1',
    borderColor: '#14B8A6',
  },
  day2: {
    id: 'day2',
    label: 'Day 2',
    subtitle: 'Neighborhoods & Stay',
    color: '#D97706',
    colorDark: '#B45309',
    softBg: '#FEF3C7',
    borderColor: '#F59E0B',
  },
};

export const DISCOVERY_CATEGORIES: Array<{
  id: DiscoveryCategory;
  label: string;
}> = [
  { id: 'attractions', label: 'Attractions' },
  { id: 'restaurants', label: 'Restaurants' },
  { id: 'hotels', label: 'Hotels' },
];
