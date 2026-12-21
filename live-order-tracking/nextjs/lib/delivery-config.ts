export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface CartItem {
  id: string;
  name: string;
  category: 'Kitchen' | 'Grocery';
  quantity: number;
  unitPrice: number;
}

export interface AddressValidationVerdict {
  inputGranularity?: string;
  validationGranularity?: string;
  geocodeGranularity?: string;
  addressComplete?: boolean;
  hasUnconfirmedComponents?: boolean;
  hasInferredComponents?: boolean;
  hasReplacedComponents?: boolean;
}

export interface AddressValidationResponseData {
  verdict: AddressValidationVerdict;
  address: {
    formattedAddress?: string;
    postalAddress?: {
      regionCode?: string;
      postalCode?: string;
      administrativeArea?: string;
      locality?: string;
      addressLines?: string[];
    };
  };
  geocode: {
    location?: {
      latitude: number;
      longitude: number;
    };
    placeId?: string;
    plusCode?: {
      globalCode?: string;
      compoundCode?: string;
    };
  };
  metadata?: {
    business?: boolean;
    residential?: boolean;
    poBox?: boolean;
  };
  uspsData?: {
    standardizedAddress?: {
      firstAddressLine?: string;
      cityStateZipAddressLine?: string;
      city?: string;
      state?: string;
      zipCode?: string;
      zipCodeExtension?: string;
    };
    dpvConfirmation?: string;
    dpvFootnote?: string;
    carrierRoute?: string;
    county?: string;
  };
  responseId?: string;
}

export interface RouteStepSummary {
  instruction: string;
  maneuver?: string;
  distanceMeters: number;
  staticDuration: string;
}

export interface ComputedRouteData {
  distanceMeters: number;
  duration: string;
  durationSeconds: number;
  encodedPolyline: string;
  steps: RouteStepSummary[];
}

export interface DeliveryTierResult {
  eligibleByDistance: boolean;
  fee: number | null;
  tierLabel: string;
}

export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

export const US_REGION_CODES: string[] = ['US'];

export const KITCHEN_HUB = {
  name: 'Fulton Market Kitchen & Pantry',
  shortName: 'Fulton Market Hub',
  address: '832 W Fulton Market, Chicago, IL 60607',
  coords: { lat: 41.8868, lng: -87.6486 } as LatLngPoint,
};

export const SEED_CUSTOMER_ADDRESS = '401 N Michigan Ave, Chicago, IL 60611';

export const PRESET_ADDRESSES = {
  inZone: {
    label: 'In-Zone: 401 N Michigan Ave',
    address: '401 N Michigan Ave, Chicago, IL 60611',
  },
  outOfZone: {
    label: 'Out-of-Zone: 5801 S Ellis Ave',
    address: '5801 S Ellis Ave, Chicago, IL 60637',
  },
};

export const INITIAL_MAP_CENTER: LatLngPoint = {
  lat: 41.8868,
  lng: -87.6486,
};

export const INITIAL_MAP_ZOOM = 13;

export const MAX_ROAD_DISTANCE_METERS = 8000;

/**
 * Chicago delivery zone polygon anchored around Fulton Market, West Loop,
 * River North, Streeterville, the Loop, South Loop, Pilsen, and West Town.
 */
export const DELIVERY_ZONE_POLYGON: LatLngPoint[] = [
  { lat: 41.9255, lng: -87.6765 },
  { lat: 41.9255, lng: -87.6305 },
  { lat: 41.9035, lng: -87.6165 },
  { lat: 41.8915, lng: -87.6115 },
  { lat: 41.8675, lng: -87.6165 },
  { lat: 41.8525, lng: -87.6425 },
  { lat: 41.8555, lng: -87.6845 },
  { lat: 41.8965, lng: -87.6865 },
];

export const CHICAGO_LOCATION_BIAS = {
  south: 41.64,
  west: -87.94,
  north: 42.03,
  east: -87.52,
};

export const SAMPLE_CART_ITEMS: CartItem[] = [
  {
    id: 'item-1',
    name: 'Fulton Tavern Smash Burger',
    category: 'Kitchen',
    quantity: 1,
    unitPrice: 16.5,
  },
  {
    id: 'item-2',
    name: 'West Loop Truffle Fries',
    category: 'Kitchen',
    quantity: 1,
    unitPrice: 7.5,
  },
  {
    id: 'item-3',
    name: 'Artisanal Sourdough Country Loaf',
    category: 'Grocery',
    quantity: 1,
    unitPrice: 6.25,
  },
  {
    id: 'item-4',
    name: 'Michigan Honeycrisp Apples (2 lb)',
    category: 'Grocery',
    quantity: 1,
    unitPrice: 4.25,
  },
];

export const CART_SUBTOTAL = SAMPLE_CART_ITEMS.reduce(
  (sum, item) => sum + item.unitPrice * item.quantity,
  0
);

export const TAX_RATE = 0.1025;
export const CART_TAX = Number((CART_SUBTOTAL * TAX_RATE).toFixed(2));

export function calculateDeliveryTier(distanceMeters: number): DeliveryTierResult {
  if (distanceMeters <= 3000) {
    return {
      eligibleByDistance: true,
      fee: 2.99,
      tierLabel: 'Tier 1 • Express Local (≤ 3.0 km)',
    };
  }
  if (distanceMeters <= 5500) {
    return {
      eligibleByDistance: true,
      fee: 4.99,
      tierLabel: 'Tier 2 • Standard Metro (≤ 5.5 km)',
    };
  }
  if (distanceMeters <= MAX_ROAD_DISTANCE_METERS) {
    return {
      eligibleByDistance: true,
      fee: 6.99,
      tierLabel: 'Tier 3 • Extended Zone (≤ 8.0 km)',
    };
  }
  return {
    eligibleByDistance: false,
    fee: null,
    tierLabel: 'Ineligible • Exceeds 8.0 km road-distance cap',
  };
}

export function parseDurationSeconds(duration: string | undefined): number {
  if (!duration) return 0;
  const match = duration.match(/^(\d+(?:\.\d+)?)s$/);
  return match ? Math.round(Number(match[1])) : 0;
}

export function formatDistanceKm(distanceMeters: number): string {
  return `${(distanceMeters / 1000).toFixed(2)} km`;
}

export function formatDurationMinutes(durationSeconds: number): string {
  const mins = Math.max(1, Math.round(durationSeconds / 60));
  return `${mins} min`;
}

export function formatEtaClock(durationSeconds: number): string {
  const arrival = new Date(Date.now() + durationSeconds * 1000);
  return arrival.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}
