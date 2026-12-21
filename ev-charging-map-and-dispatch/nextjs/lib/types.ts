export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export type CategoryFilter = 'all' | 'ev' | 'repair';
export type ProviderCategory = 'ev' | 'repair';
export type RadiusKm = 5 | 10 | 15;

export interface ConnectorSummary {
  type: string;
  label: string;
  maxChargeRateKw: number | null;
  count: number;
  availableCount: number | null;
  outOfServiceCount: number | null;
  availabilityLastUpdateTime?: string | null;
}

export interface EvSummary {
  totalConnectors: number;
  availableConnectors: number | null;
  maxKw: number | null;
  connectors: ConnectorSummary[];
}

export interface ServiceProvider {
  id: string;
  name: string;
  address: string;
  location: LatLngLiteral;
  category: ProviderCategory;
  primaryType: string | null;
  rating: number | null;
  userRatingCount: number | null;
  phoneNumber: string | null;
  googleMapsUri: string | null;
  isOpenNow: boolean | null;
  openStatusLabel: string;
  weekdayDescriptions: string[];
  evSummary: EvSummary | null;
  distanceMeters: number | null;
  durationSeconds: number | null;
  distanceText: string | null;
  etaText: string | null;
}

export interface RouteStep {
  instruction: string;
  maneuver: string | null;
  distanceMeters: number;
  durationSeconds: number;
}

export interface ComputedRouteResult {
  distanceMeters: number;
  durationSeconds: number;
  distanceText: string;
  durationText: string;
  encodedPolyline: string | null;
  path: LatLngLiteral[];
  viewport: {
    low: LatLngLiteral;
    high: LatLngLiteral;
  } | null;
  steps: RouteStep[];
}

export interface RawPlacesApiPlace {
  id?: string;
  displayName?: {
    text?: string;
    languageCode?: string;
  };
  formattedAddress?: string;
  location?: {
    latitude?: number;
    longitude?: number;
  };
  rating?: number;
  userRatingCount?: number;
  primaryType?: string;
  types?: string[];
  regularOpeningHours?: {
    openNow?: boolean;
    weekdayDescriptions?: string[];
    periods?: Array<{
      open?: { day?: number; hour?: number; minute?: number };
      close?: { day?: number; hour?: number; minute?: number };
    }>;
  };
  evChargeOptions?: {
    connectorCount?: number;
    connectorAggregation?: Array<{
      type?: string;
      maxChargeRateKw?: number;
      count?: number;
      availableCount?: number;
      outOfServiceCount?: number;
      availabilityLastUpdateTime?: string;
    }>;
  };
  nationalPhoneNumber?: string;
  googleMapsUri?: string;
}
