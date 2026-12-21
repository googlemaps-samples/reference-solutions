export type BranchType = 'flagship' | 'kiosk' | 'atm';

export type ServiceTag = 'pickup' | 'coffee' | 'cash' | 'open24';

export type TravelModeKey = 'DRIVE' | 'WALK' | 'TRANSIT';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface OriginPoint {
  name: string;
  address: string;
  location: LatLngPoint;
  placeId?: string;
}

export interface BranchLocation {
  id: string;
  name: string;
  address: string;
  location: LatLngPoint;
  branchType: BranchType;
  services: ServiceTag[];
  rating: number | null;
  userRatingCount: number | null;
  weekdayDescriptions: string[];
  primaryType: string | null;
  types: string[];
  businessStatus: string | null;
}

export interface RouteMetrics {
  branchId: string;
  distanceMeters: number;
  durationMillis: number;
  distanceText: string;
  durationText: string;
  source: 'matrix' | 'routes' | 'estimate';
}

export interface ActiveRouteInfo {
  branchId: string;
  travelMode: TravelModeKey;
  distanceMeters: number;
  durationMillis: number;
  distanceText: string;
  durationText: string;
  warnings: string[];
}

export interface AutocompletePredictionItem {
  placeId: string;
  mainText: string;
  secondaryText: string;
  fullText: string;
  prediction: google.maps.places.PlacePrediction;
}
