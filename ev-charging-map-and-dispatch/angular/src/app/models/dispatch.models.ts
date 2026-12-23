export type ProviderCategory = 'ev_charging' | 'auto_repair';
export type CategoryFilter = 'all' | ProviderCategory;
export type RadiusKm = 5 | 10 | 15;

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface EvConnectorBadge {
  totalConnectors: number;
  availableConnectors: number | null;
  maxChargeRateKw: number | null;
  connectorTypes: string[];
  summaryLabel: string;
}

export interface HoursStatus {
  isOpenNow: boolean | null;
  statusLabel: string;
  todayHoursText: string | null;
}

export interface ServiceProvider {
  id: string;
  name: string;
  category: ProviderCategory;
  address: string;
  location: LatLngPoint;
  rating: number | null;
  userRatingCount: number | null;
  phoneNumber: string | null;
  googleMapsUri: string | null;
  evInfo: EvConnectorBadge | null;
  hoursStatus: HoursStatus;
  distanceMeters: number | null;
  durationMillis: number | null;
  distanceLabel: string;
  etaLabel: string;
  pinContent: google.maps.marker.PinElement;
}

export interface RouteStepInfo {
  index: number;
  instructions: string;
  maneuver: string | null;
  distanceLabel: string;
  durationLabel: string;
}

export interface ActiveRouteInfo {
  providerId: string;
  providerName: string;
  category: ProviderCategory;
  distanceLabel: string;
  etaLabel: string;
  path: google.maps.LatLngLiteral[];
  viewport: google.maps.LatLngBounds | null;
  steps: RouteStepInfo[];
}

declare global {
  interface Window {
    __ENV__?: {
      GOOGLE_MAPS_API_KEY?: string;
    };
  }
}
