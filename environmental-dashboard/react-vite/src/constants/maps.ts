import type { LibraryName } from '@googlemaps/react';

export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

export const MAPS_LIBRARIES: LibraryName[] = ['maps', 'marker', 'places', 'geocoding', 'core'];

export const INITIAL_CENTER: google.maps.LatLngLiteral = {
  lat: 33.4484,
  lng: -112.074,
};

export const INITIAL_ZOOM = 16;

export const PHOENIX_SEED_QUERY = 'Phoenix City Hall, Phoenix, AZ';

export const MAPS_OPTIONS = {
  key: import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '',
  v: 'weekly' as const,
  language: 'en',
  region: 'US',
  solutionChannel: 'gmp_git_agentsamples_v1.0.0',
};
