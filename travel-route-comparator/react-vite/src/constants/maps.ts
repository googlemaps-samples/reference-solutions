import type { APIOptions } from '@googlemaps/js-api-loader';
import type { LibraryName } from '@googlemaps/react';
import type { TravelModeKey } from '../types/routing';

export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

export const GOOGLE_MAPS_API_KEY = (
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? ''
).trim();

export const HAS_API_KEY = GOOGLE_MAPS_API_KEY.length > 0;

export const MAPS_OPTIONS: APIOptions = {
  key: GOOGLE_MAPS_API_KEY,
  v: 'weekly',
  language: 'en',
  region: 'US',
  solutionChannel: 'gmp_git_agentsamples_v1.0.0',
};

export const LIBRARIES: LibraryName[] = [
  'core',
  'maps',
  'marker',
  'places',
  'routes',
  'elevation',
];

export const INITIAL_CENTER: google.maps.LatLngLiteral = {
  lat: 39.884,
  lng: -105.135,
};

export const INITIAL_ZOOM = 11;

export const DENVER_BOULDER_BOUNDS: google.maps.LatLngBoundsLiteral = {
  south: 39.55,
  west: -105.45,
  north: 40.25,
  east: -104.75,
};

export const INCLUDED_REGION_CODES: string[] = ['us'];

export const SEED_ORIGIN_QUERY = 'Denver Union Station, Denver, CO';
export const SEED_DESTINATION_QUERY = 'Chautauqua Park, Boulder, CO';

export const ELEVATION_SAMPLE_COUNT = 64;

export const ROUTE_PALETTE: string[] = [
  '#0f766e', // Primary route (deep emerald/teal)
  '#2563eb', // Alternative 1 (cobalt)
  '#d97706', // Alternative 2 (amber)
  '#7c3aed', // Alternative 3 (violet)
];

export const ECO_ROUTE_COLOR = '#15803d';

export const MODE_META: Record<
  TravelModeKey,
  {
    label: string;
    shortLabel: string;
    btnId: string;
    supportsElevation: boolean;
    supportsModifiers: boolean;
    isBetaPath: boolean;
  }
> = {
  DRIVING: {
    label: 'Driving',
    shortLabel: 'Drive',
    btnId: 'mode-drive-btn',
    supportsElevation: false,
    supportsModifiers: true,
    isBetaPath: false,
  },
  BICYCLING: {
    label: 'Cycling',
    shortLabel: 'Cycle',
    btnId: 'mode-bicycle-btn',
    supportsElevation: true,
    supportsModifiers: false,
    isBetaPath: true,
  },
  WALKING: {
    label: 'Walking',
    shortLabel: 'Walk',
    btnId: 'mode-walk-btn',
    supportsElevation: true,
    supportsModifiers: false,
    isBetaPath: true,
  },
  TRANSIT: {
    label: 'Transit',
    shortLabel: 'Transit',
    btnId: 'mode-transit-btn',
    supportsElevation: false,
    supportsModifiers: false,
    isBetaPath: false,
  },
};

export const TRAVEL_MODES_ORDER: TravelModeKey[] = [
  'DRIVING',
  'BICYCLING',
  'WALKING',
  'TRANSIT',
];
