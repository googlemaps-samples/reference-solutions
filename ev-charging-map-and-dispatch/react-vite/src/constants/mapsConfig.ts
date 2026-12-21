import type { LibraryName } from '@googlemaps/react';

export const ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';
export const ATTRIBUTION_IDS: string[] = [ATTRIBUTION_ID];

export const INITIAL_CENTER: google.maps.LatLngLiteral = {
  lat: 47.6062,
  lng: -122.3321,
};

export const INITIAL_ZOOM = 12;

export const LIBRARIES: LibraryName[] = [
  'maps',
  'marker',
  'places',
  'routes',
  'geocoding',
  'core',
];

export const AUTOCOMPLETE_REGION_CODES: string[] = ['us'];

export const SEATTLE_LOCATION_BIAS: google.maps.CircleLiteral = {
  center: INITIAL_CENTER,
  radius: 25000,
};

export const RADIUS_OPTIONS_KM = [5, 10, 15] as const;
export type RadiusKm = (typeof RADIUS_OPTIONS_KM)[number];
export const DEFAULT_RADIUS_KM: RadiusKm = 10;
