import type { LibraryName } from '@googlemaps/react';
import type { NeighborhoodPreset, PlaceCategory } from '../types/neighborhood';

export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

export const REQUIRED_LIBRARIES: LibraryName[] = [
  'maps',
  'marker',
  'places',
  'geocoding',
  'core',
];

export const INITIAL_CENTER: google.maps.LatLngLiteral = {
  lat: 51.5118,
  lng: -0.128,
};

export const INITIAL_ZOOM = 13;

export const SEARCH_RADIUS_METERS = 5000;

export const UK_REGION_CODES: string[] = ['gb'];

export const LONDON_LOCATION_BIAS: google.maps.CircleLiteral = {
  center: INITIAL_CENTER,
  radius: 15000,
};

export const NEIGHBORHOOD_PRESETS: NeighborhoodPreset[] = [
  {
    id: 'covent-garden',
    label: 'Covent Garden',
    subtitle: 'West End & Piazza',
    center: { lat: 51.5118, lng: -0.128 },
  },
  {
    id: 'soho',
    label: 'Soho',
    subtitle: 'Dining & Nightlife',
    center: { lat: 51.5136, lng: -0.1365 },
  },
  {
    id: 'south-bank',
    label: 'South Bank',
    subtitle: 'Thames Cultural Mile',
    center: { lat: 51.5055, lng: -0.114 },
  },
  {
    id: 'bloomsbury',
    label: 'Bloomsbury',
    subtitle: 'Museums & Garden Squares',
    center: { lat: 51.521, lng: -0.128 },
  },
  {
    id: 'marylebone',
    label: 'Marylebone',
    subtitle: 'High Street & Baker St',
    center: { lat: 51.5205, lng: -0.1545 },
  },
];

export interface CategoryMeta {
  id: PlaceCategory;
  label: string;
  singularLabel: string;
  color: string;
  bgTint: string;
  borderColor: string;
  shortCode: string;
}

export const CATEGORY_META: Record<PlaceCategory, CategoryMeta> = {
  restaurant: {
    id: 'restaurant',
    label: 'Restaurants',
    singularLabel: 'Restaurant',
    color: '#C2410C',
    bgTint: '#FFF7ED',
    borderColor: '#FB923C',
    shortCode: 'R',
  },
  cafe: {
    id: 'cafe',
    label: 'Cafes',
    singularLabel: 'Cafe',
    color: '#B45309',
    bgTint: '#FEF3C7',
    borderColor: '#F59E0B',
    shortCode: 'C',
  },
  museum: {
    id: 'museum',
    label: 'Museums',
    singularLabel: 'Museum',
    color: '#4338CA',
    bgTint: '#EEF2FF',
    borderColor: '#818CF8',
    shortCode: 'M',
  },
  park: {
    id: 'park',
    label: 'Parks',
    singularLabel: 'Park',
    color: '#047857',
    bgTint: '#ECFDF5',
    borderColor: '#34D399',
    shortCode: 'P',
  },
};

export const ORDERED_CATEGORIES: PlaceCategory[] = [
  'restaurant',
  'cafe',
  'museum',
  'park',
];

export const DISCOVERY_FIELDS: string[] = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'primaryType',
  'primaryTypeDisplayName',
  'types',
  'rating',
  'userRatingCount',
  'priceLevel',
  'regularOpeningHours',
  'photos',
  'googleMapsURI',
];

export const DETAIL_FIELDS: string[] = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'primaryType',
  'primaryTypeDisplayName',
  'types',
  'rating',
  'userRatingCount',
  'priceLevel',
  'regularOpeningHours',
  'reviews',
  'photos',
  'websiteURI',
  'internationalPhoneNumber',
  'editorialSummary',
  'googleMapsURI',
];
