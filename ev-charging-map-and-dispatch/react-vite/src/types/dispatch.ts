export type ProviderCategory = 'ev_charging' | 'auto_repair';
export type CategoryFilter = 'all' | ProviderCategory;

export interface EvConnectorSummary {
  typeLabel: string;
  count: number;
  availableCount: number | null;
  outOfServiceCount: number | null;
  maxChargeRateKw: number;
}

export interface EvSummary {
  totalConnectors: number;
  totalAvailable: number | null;
  maxKw: number;
  connectors: EvConnectorSummary[];
}

export interface OpenStatusSummary {
  isOpen: boolean | null;
  badgeText: string;
  todayHours: string | null;
}

export interface ProviderItem {
  id: string;
  name: string;
  address: string;
  location: google.maps.LatLngLiteral;
  category: ProviderCategory;
  primaryType: string | null;
  rating: number | null;
  userRatingCount: number | null;
  phoneNumber: string | null;
  googleMapsUri: string | null;
  openStatus: OpenStatusSummary;
  evSummary: EvSummary | null;
  distanceMeters: number | null;
  durationMillis: number | null;
  straightLineMeters: number;
  placeRef: google.maps.places.Place;
}

export interface RouteStepItem {
  index: number;
  instructions: string;
  maneuver: string | null;
  distanceMeters: number;
  durationText: string;
}

export interface ActiveRouteInfo {
  providerId: string;
  providerName: string;
  providerCategory: ProviderCategory;
  providerAddress: string;
  googleMapsUri: string | null;
  distanceMeters: number;
  durationMillis: number;
  distanceText: string;
  durationText: string;
  steps: RouteStepItem[];
  path: google.maps.LatLngLiteral[];
  viewport: google.maps.LatLngBounds | null;
  routeInstance: google.maps.routes.Route;
}
