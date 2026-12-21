import type { LibraryName } from '@googlemaps/react';
import type { CartItem, DeliveryFeeTier } from '../types/delivery';

export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

export const MAPS_LIBRARIES: LibraryName[] = [
  'maps',
  'marker',
  'places',
  'addressValidation',
  'routes',
  'geometry',
  'core',
];

export const KITCHEN_HUB = {
  name: 'Fulton Market Kitchen Hub',
  address: '845 W Fulton Market, Chicago, IL 60607',
  location: { lat: 41.8868, lng: -87.6486 } as google.maps.LatLngLiteral,
};

export const INITIAL_CENTER: google.maps.LatLngLiteral = {
  lat: 41.8868,
  lng: -87.6486,
};

export const INITIAL_ZOOM = 13;

export const SEED_ADDRESS = '401 N Michigan Ave, Chicago, IL 60611';
export const PRESET_IN_ZONE_ADDRESS = '401 N Michigan Ave, Chicago, IL 60611';
export const PRESET_OUT_OF_ZONE_ADDRESS = '5700 S Lake Shore Dr, Chicago, IL 60637';

export const US_REGION_CODES: string[] = ['us'];

export const CHICAGO_LOCATION_BIAS: google.maps.CircleLiteral = {
  center: { lat: 41.8868, lng: -87.6486 },
  radius: 15000,
};

// Central Chicago polygon encompassing Fulton Market, Loop, River North,
// Streeterville, Lincoln Park, Wicker Park, and Pilsen (~5-6 km around hub).
export const DELIVERY_ZONE_POLYGON: google.maps.LatLngLiteral[] = [
  { lat: 41.9285, lng: -87.688 },
  { lat: 41.932, lng: -87.635 },
  { lat: 41.918, lng: -87.621 },
  { lat: 41.8925, lng: -87.606 },
  { lat: 41.868, lng: -87.614 },
  { lat: 41.8525, lng: -87.628 },
  { lat: 41.8525, lng: -87.676 },
  { lat: 41.872, lng: -87.695 },
  { lat: 41.903, lng: -87.696 },
];

export const MAX_ROAD_DISTANCE_METERS = 8000;
export const MAX_ROAD_DISTANCE_KM = 8;

export const DELIVERY_TIERS: DeliveryFeeTier[] = [
  { label: 'Tier 1 · Express (≤ 3.0 km)', maxKm: 3.0, feeUsd: 2.99 },
  { label: 'Tier 2 · Standard (≤ 5.5 km)', maxKm: 5.5, feeUsd: 4.99 },
  { label: 'Tier 3 · Extended (≤ 8.0 km)', maxKm: 8.0, feeUsd: 6.99 },
];

export const SAMPLE_CART_ITEMS: CartItem[] = [
  {
    id: 'item-1',
    name: 'West Loop Wood-Fired Margherita',
    category: 'Kitchen',
    quantity: 1,
    unitPriceUsd: 18.5,
  },
  {
    id: 'item-2',
    name: 'Fulton Artisan Sourdough Loaf',
    category: 'Grocery',
    quantity: 1,
    unitPriceUsd: 7.25,
  },
  {
    id: 'item-3',
    name: 'Michigan Honeycrisp Apples (2 lb)',
    category: 'Grocery',
    quantity: 1,
    unitPriceUsd: 5.95,
  },
  {
    id: 'item-4',
    name: 'Local Barista Oat Milk (64 oz)',
    category: 'Grocery',
    quantity: 1,
    unitPriceUsd: 4.8,
  },
];

export const TAX_RATE = 0.1025; // Chicago combined sales tax rate

export function calculateTieredFee(
  distanceMeters: number,
  inPolygon: boolean,
): { feeUsd: number | null; tierLabel: string } {
  if (!inPolygon) {
    return {
      feeUsd: null,
      tierLabel: 'Outside Chicago Delivery Polygon',
    };
  }
  const distanceKm = distanceMeters / 1000;
  if (distanceKm > MAX_ROAD_DISTANCE_KM) {
    return {
      feeUsd: null,
      tierLabel: `Exceeds ${MAX_ROAD_DISTANCE_KM}.0 km road limit`,
    };
  }
  for (const tier of DELIVERY_TIERS) {
    if (distanceKm <= tier.maxKm) {
      return { feeUsd: tier.feeUsd, tierLabel: tier.label };
    }
  }
  return {
    feeUsd: null,
    tierLabel: `Exceeds ${MAX_ROAD_DISTANCE_KM}.0 km road limit`,
  };
}
