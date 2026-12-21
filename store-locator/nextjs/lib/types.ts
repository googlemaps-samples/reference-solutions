export type BranchType = 'flagship' | 'kiosk' | 'atm';

export type ServiceTag = 'pickup' | 'coffee' | 'cash' | 'open24';

export type TravelMode = 'DRIVE' | 'WALK' | 'TRANSIT';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface OriginLocation {
  name: string;
  address: string;
  location: LatLngPoint;
  placeId?: string;
}

export interface RawPlaceResult {
  id: string;
  displayName?: { text?: string; languageCode?: string } | string;
  formattedAddress?: string;
  location?: {
    latitude?: number;
    longitude?: number;
    lat?: number;
    lng?: number;
  };
  types?: string[];
  primaryType?: string;
  rating?: number;
  userRatingCount?: number;
  regularOpeningHours?: {
    weekdayDescriptions?: string[];
  };
  businessStatus?: string;
  nationalPhoneNumber?: string;
  seedCategory?: BranchType;
}

export interface BranchLocation {
  id: string;
  name: string;
  address: string;
  location: LatLngPoint;
  branchType: BranchType;
  services: ServiceTag[];
  primaryType?: string;
  types: string[];
  rating?: number;
  userRatingCount?: number;
  weekdayDescriptions?: string[];
  todayHoursText?: string;
  businessStatus?: string;
  phoneNumber?: string;
}

export interface RouteMetrics {
  destinationId: string;
  distanceMeters: number;
  durationSeconds: number;
  distanceText: string;
  durationText: string;
  condition: 'ROUTE_EXISTS' | 'ROUTE_NOT_FOUND';
}

export interface ActiveRoute {
  branchId: string;
  travelMode: TravelMode;
  distanceMeters: number;
  durationSeconds: number;
  distanceText: string;
  durationText: string;
  encodedPolyline?: string;
  path?: LatLngPoint[];
}

export interface AutocompletePredictionItem {
  placeId: string;
  text: string;
  mainText: string;
  secondaryText: string;
}
