import type { LibraryName } from '@googlemaps/react';

export const PHOENIX_SEED_CENTER: google.maps.LatLngLiteral = {
  lat: 33.4484,
  lng: -112.074,
};

export const PHOENIX_SEED_QUERY = 'Phoenix City Hall, Phoenix, AZ';

export const INITIAL_MAP_ZOOM = 16;

export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

export const MAPS_LIBRARIES: LibraryName[] = [
  'core',
  'maps',
  'marker',
  'places',
  'geocoding',
];
