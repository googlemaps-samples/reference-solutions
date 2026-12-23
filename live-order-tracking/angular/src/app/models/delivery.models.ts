export const GMP_ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

export const KITCHEN_HUB = {
  name: 'Fulton Market Kitchen Hub',
  address: '910 W Fulton Market, Chicago, IL 60607',
  location: { lat: 41.8868, lng: -87.6486 } satisfies google.maps.LatLngLiteral,
} as const;

export const SEED_ADDRESS = '401 N Michigan Ave, Chicago, IL 60611';
export const PRESET_IN_ZONE_ADDRESS = '401 N Michigan Ave, Chicago, IL 60611';
export const PRESET_OUT_OF_ZONE_ADDRESS = '1411 E 53rd St, Chicago, IL 60615';
export const MAX_DELIVERY_DISTANCE_KM = 8.0;

/**
 * Chicago central delivery zone polygon anchored around the Fulton Market Kitchen Hub.
 * Covers Fulton Market, West Loop, Loop, River North, Streeterville, Old Town,
 * Wicker Park, Pilsen, and South Loop.
 */
export const CHICAGO_DELIVERY_ZONE_PATH: google.maps.LatLngLiteral[] = [
  { lat: 41.926, lng: -87.688 },
  { lat: 41.926, lng: -87.632 },
  { lat: 41.912, lng: -87.614 },
  { lat: 41.894, lng: -87.606 },
  { lat: 41.878, lng: -87.612 },
  { lat: 41.856, lng: -87.616 },
  { lat: 41.852, lng: -87.656 },
  { lat: 41.856, lng: -87.688 },
  { lat: 41.882, lng: -87.694 },
  { lat: 41.906, lng: -87.692 },
];

export interface CartItem {
  id: string;
  name: string;
  category: 'Bakery & Kitchen' | 'Fresh Grocery' | 'Pantry';
  quantity: number;
  unitPrice: number;
}

export const ORDER_CART_ITEMS: CartItem[] = [
  {
    id: 'item-1',
    name: 'Fulton Sourdough Loaf',
    category: 'Bakery & Kitchen',
    quantity: 1,
    unitPrice: 7.5,
  },
  {
    id: 'item-2',
    name: 'Wood-Fired Margherita Bowl',
    category: 'Bakery & Kitchen',
    quantity: 2,
    unitPrice: 14.5,
  },
  {
    id: 'item-3',
    name: 'Honeycrisp Apples (2 lb bag)',
    category: 'Fresh Grocery',
    quantity: 1,
    unitPrice: 6.25,
  },
  {
    id: 'item-4',
    name: 'Cold-Pressed Tonic & Espresso',
    category: 'Pantry',
    quantity: 2,
    unitPrice: 4.5,
  },
];

export interface AddressValidationSummary {
  inputAddress: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral | null;
  placeId: string | null;
  plusCode: string | null;
  validationGranularity: string;
  geocodeGranularity: string;
  addressComplete: boolean;
  hasUnconfirmedComponents: boolean;
  hasInferredComponents: boolean;
  hasReplacedComponents: boolean;
  propertyType: 'Residential' | 'Commercial / Business' | 'PO Box' | 'Standard';
  uspsDpvConfirmation: string | null;
  uspsCarrierRoute: string | null;
  isDeliverableGranularity: boolean;
}

export interface DeliveryFeeTier {
  label: string;
  fee: number | null;
  eligible: boolean;
  tierCode: 'tier-1' | 'tier-2' | 'tier-3' | 'out-of-range';
}

export interface RouteComputationResult {
  distanceMeters: number;
  distanceKm: number;
  durationMillis: number;
  etaMinutes: number;
  localizedDistance: string;
  localizedDuration: string;
  path: google.maps.LatLngLiteral[];
  encodedPath: string;
  stepsCount: number;
  firstStepInstruction: string | null;
}

export interface ZoneEligibilityResult {
  insidePolygon: boolean;
  withinDistanceLimit: boolean;
  addressDeliverable: boolean;
  eligible: boolean;
  reason: string;
}

export type CourierStage =
  | 'Preparing at Kitchen'
  | 'Courier Picked Up'
  | 'En Route to Drop-off'
  | 'Arriving Now'
  | 'Delivered';

export interface CourierTrackingState {
  active: boolean;
  paused: boolean;
  progress: number; // 0..1
  position: google.maps.LatLngLiteral;
  stage: CourierStage;
  remainingKm: number;
  remainingMinutes: number;
}

export interface OrderReceipt {
  orderId: string;
  placedAt: string;
  destinationAddress: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  distanceKm: number;
  etaMinutes: number;
  staticMapUrl: string;
}

export function calculateDeliveryFeeTier(distanceKm: number): DeliveryFeeTier {
  if (distanceKm <= 3.0) {
    return {
      label: 'Express Local (<= 3.0 km)',
      fee: 2.99,
      eligible: true,
      tierCode: 'tier-1',
    };
  }
  if (distanceKm <= 5.5) {
    return {
      label: 'Standard Metro (<= 5.5 km)',
      fee: 4.99,
      eligible: true,
      tierCode: 'tier-2',
    };
  }
  if (distanceKm <= MAX_DELIVERY_DISTANCE_KM) {
    return {
      label: 'Extended Zone (<= 8.0 km)',
      fee: 6.99,
      eligible: true,
      tierCode: 'tier-3',
    };
  }
  return {
    label: `Exceeds ${MAX_DELIVERY_DISTANCE_KM.toFixed(1)} km road limit`,
    fee: null,
    eligible: false,
    tierCode: 'out-of-range',
  };
}

export function toLatLngLiteral(
  loc: google.maps.LatLng | google.maps.LatLngAltitude | google.maps.LatLngLiteral,
): google.maps.LatLngLiteral {
  const rawLat = (loc as { lat: number | (() => number) }).lat;
  const rawLng = (loc as { lng: number | (() => number) }).lng;
  return {
    lat: typeof rawLat === 'function' ? rawLat.call(loc) : rawLat,
    lng: typeof rawLng === 'function' ? rawLng.call(loc) : rawLng,
  };
}
