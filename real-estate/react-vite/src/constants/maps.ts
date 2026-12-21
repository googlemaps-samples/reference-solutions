import type { APIOptions } from '@googlemaps/js-api-loader';
import type { LibraryName } from '@googlemaps/react';

export const GOOGLE_MAPS_API_KEY = (
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? ''
).trim();

export const HAS_VALID_API_KEY =
  GOOGLE_MAPS_API_KEY.length > 0 &&
  GOOGLE_MAPS_API_KEY !== 'your_google_maps_api_key_here';

export const ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';
export const ATTRIBUTION_IDS: string[] = [ATTRIBUTION_ID];

export const MAPS_OPTIONS: APIOptions = {
  key: GOOGLE_MAPS_API_KEY,
  v: 'weekly',
  language: 'en',
  region: 'US',
  solutionChannel: ATTRIBUTION_ID,
};

export const MAPS_LIBRARIES: LibraryName[] = [
  'core',
  'maps',
  'marker',
  'places',
  'routes',
  'streetView',
  'geometry',
  'geocoding',
];

export const INITIAL_CENTER: google.maps.LatLngLiteral = {
  lat: 37.7749,
  lng: -122.4194,
};

export const INITIAL_ZOOM = 13;

export const WORKPLACE_PRESETS = [
  {
    label: 'Salesforce Tower',
    query: 'Salesforce Tower, 415 Mission St, San Francisco, CA',
  },
  {
    label: 'UCSF Mission Bay',
    query: 'UCSF Medical Center at Mission Bay, San Francisco, CA',
  },
  {
    label: 'Ferry Building',
    query: 'Ferry Building, 1 Ferry Building, San Francisco, CA',
  },
] as const;
