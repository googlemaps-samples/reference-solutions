import type { LatLngPoint, OrderBasketItem } from '../types/delivery';

export const USAGE_ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';
export const MAP_ID = 'DEMO_MAP_ID';

export const KITCHEN_HUB = {
  name: 'Fulton Market Kitchen & Grocer',
  address: '845 W Fulton Market, Chicago, IL 60607',
  location: { lat: 41.8868, lng: -87.6486 } as LatLngPoint,
};

export const SEED_CUSTOMER_ADDRESS = '401 N Michigan Ave, Chicago, IL 60611';

export const PRESET_ADDRESSES = {
  inZone: {
    label: 'In-Zone (401 N Michigan Ave)',
    address: '401 N Michigan Ave, Chicago, IL 60611',
  },
  outOfZone: {
    label: 'Out-of-Zone (5801 S Ellis Ave)',
    address: '5801 S Ellis Ave, Chicago, IL 60637',
  },
};

export const CHICAGO_AUTOCOMPLETE_BOUNDS: google.maps.LatLngBoundsLiteral = {
  north: 42.023,
  south: 41.644,
  east: -87.524,
  west: -87.94,
};

/**
 * Chicago central delivery coverage polygon anchored around the Fulton Market Kitchen Hub.
 * Encompasses Fulton Market, West Loop, Loop, River North, Streeterville, Gold Coast,
 * Lincoln Park, Wicker Park, and Pilsen.
 */
export const CHICAGO_DELIVERY_ZONE_POLYGON: LatLngPoint[] = [
  { lat: 41.926, lng: -87.686 },
  { lat: 41.928, lng: -87.632 },
  { lat: 41.912, lng: -87.614 },
  { lat: 41.892, lng: -87.61 },
  { lat: 41.868, lng: -87.614 },
  { lat: 41.852, lng: -87.632 },
  { lat: 41.852, lng: -87.676 },
  { lat: 41.874, lng: -87.688 },
  { lat: 41.904, lng: -87.688 },
];

export const MAX_ROAD_DISTANCE_KM = 8.0;
export const KITCHEN_PREP_MINUTES = 12;
export const CHICAGO_SALES_TAX_RATE = 0.1025;

export const DELIVERABLE_GRANULARITIES = new Set([
  'SUB_PREMISE',
  'PREMISE',
  'PREMISE_PROXIMITY',
]);

export const INITIAL_BASKET_ITEMS: OrderBasketItem[] = [
  {
    id: 'item-pizza',
    name: 'Wood-Fired Margherita Pie',
    category: 'Kitchen',
    quantity: 1,
    unitPriceUsd: 18.5,
  },
  {
    id: 'item-salad',
    name: 'West Loop Harvest Kale Salad',
    category: 'Kitchen',
    quantity: 1,
    unitPriceUsd: 13.0,
  },
  {
    id: 'item-sourdough',
    name: 'Artisan Country Sourdough Loaf',
    category: 'Grocery',
    quantity: 1,
    unitPriceUsd: 7.5,
  },
  {
    id: 'item-apples',
    name: 'Organic Honeycrisp Apples (2 lb)',
    category: 'Grocery',
    quantity: 1,
    unitPriceUsd: 6.25,
  },
];
