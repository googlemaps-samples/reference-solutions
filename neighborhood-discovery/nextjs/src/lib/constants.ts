import type { LibraryName } from '@googlemaps/react';
import type { CategoryMeta, CoreCategory, LatLngPoint, NeighborhoodPreset } from '@/types/neighborhood';

export const INITIAL_CENTER: LatLngPoint = {
  lat: 51.5118,
  lng: -0.128,
};

export const INITIAL_ZOOM = 13;
export const SEARCH_RADIUS_METERS = 5000;

export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

export const MAPS_LIBRARIES: LibraryName[] = [
  'maps',
  'marker',
  'places',
  'geocoding',
  'core',
];

export const LONDON_PRESETS: NeighborhoodPreset[] = [
  {
    id: 'covent-garden',
    name: 'Covent Garden & West End',
    subtitle: 'Central London · WC2',
    center: { lat: 51.5118, lng: -0.128 },
    zoom: 13,
  },
  {
    id: 'soho',
    name: 'Soho & Chinatown',
    subtitle: 'West End · W1D',
    center: { lat: 51.5136, lng: -0.1365 },
    zoom: 14,
  },
  {
    id: 'south-bank',
    name: 'South Bank & Borough',
    subtitle: 'Riverside · SE1',
    center: { lat: 51.5055, lng: -0.114 },
    zoom: 13,
  },
  {
    id: 'bloomsbury',
    name: 'Bloomsbury & Fitzrovia',
    subtitle: 'Museum Quarter · WC1',
    center: { lat: 51.5229, lng: -0.1292 },
    zoom: 14,
  },
];

export const CORE_CATEGORIES: CoreCategory[] = [
  'restaurant',
  'cafe',
  'museum',
  'park',
];

export const CATEGORY_META: Record<CoreCategory, CategoryMeta> = {
  restaurant: {
    id: 'restaurant',
    label: 'Restaurants',
    singular: 'Restaurant',
    color: '#D97706',
    borderColor: '#92400E',
    glyphColor: '#FFFFFF',
    glyphText: 'R',
    badgeBg: 'bg-amber-50 border-amber-200',
    badgeText: 'text-amber-800',
  },
  cafe: {
    id: 'cafe',
    label: 'Cafes',
    singular: 'Cafe',
    color: '#0F766E',
    borderColor: '#115E59',
    glyphColor: '#FFFFFF',
    glyphText: 'C',
    badgeBg: 'bg-teal-50 border-teal-200',
    badgeText: 'text-teal-800',
  },
  museum: {
    id: 'museum',
    label: 'Museums',
    singular: 'Museum',
    color: '#4338CA',
    borderColor: '#312E81',
    glyphColor: '#FFFFFF',
    glyphText: 'M',
    badgeBg: 'bg-indigo-50 border-indigo-200',
    badgeText: 'text-indigo-800',
  },
  park: {
    id: 'park',
    label: 'Parks',
    singular: 'Park',
    color: '#15803D',
    borderColor: '#14532D',
    glyphColor: '#FFFFFF',
    glyphText: 'P',
    badgeBg: 'bg-emerald-50 border-emerald-200',
    badgeText: 'text-emerald-800',
  },
};

export const COMMUNITY_SPOT_PIN = {
  color: '#BE123C',
  borderColor: '#881337',
  glyphColor: '#FFFFFF',
  glyphText: '★',
};

export const INSPECTOR_PIN = {
  color: '#0284C7',
  borderColor: '#0369A1',
  glyphColor: '#FFFFFF',
  glyphText: '+',
};
