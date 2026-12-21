export type ProviderCategory = 'ev_charging' | 'auto_repair';

export type CategoryFilter = 'all' | ProviderCategory;

export type RadiusKm = 5 | 10 | 15;

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export interface ConnectorSummary {
  type: string;
  label: string;
  maxChargeRateKw: number;
  count: number;
  availableCount: number | null;
  outOfServiceCount: number | null;
}

export interface DispatchProvider {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngLiteral;
  category: ProviderCategory;
  rating: number | null;
  userRatingCount: number | null;
  primaryType: string | null;
  types: string[];
  weekdayDescriptions: string[];
  openStatusText: string;
  isOpenNow: boolean | null;
  connectorCount: number | null;
  maxChargeRateKw: number | null;
  availableConnectors: number | null;
  connectors: ConnectorSummary[];
  nationalPhoneNumber: string | null;
  googleMapsURI: string | null;
  straightLineMeters: number;
  distanceMeters: number | null;
  durationMillis: number | null;
  distanceText: string | null;
  durationText: string | null;
  etaSource: 'matrix' | 'routes' | 'estimated';
}

export interface RouteStepItem {
  instruction: string;
  maneuver: string | null;
  distanceText: string;
  durationText: string | null;
}

export interface ActiveDispatchRoute {
  providerId: string;
  providerName: string;
  category: ProviderCategory;
  distanceMeters: number;
  durationMillis: number;
  distanceText: string;
  durationText: string;
  steps: RouteStepItem[];
  route: google.maps.routes.Route;
}
