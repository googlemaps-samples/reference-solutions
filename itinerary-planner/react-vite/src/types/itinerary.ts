export type DiscoveryCategory = 'attractions' | 'restaurants' | 'hotels';

export type ItineraryDayId = 'day1' | 'day2';

export type TravelModeChoice = 'DRIVE' | 'WALK' | 'TRANSIT';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface DestinationPreset {
  id: string;
  name: string;
  countryLabel: string;
  center: LatLngPoint;
  zoom: number;
}

export interface PhotoAttributionItem {
  displayName: string;
  uri: string | null;
}

export interface PlaceCardItem {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngPoint;
  rating: number | null;
  userRatingCount: number | null;
  weekdayDescriptions: string[];
  photoUri: string | null;
  photoAttributions: PhotoAttributionItem[];
  primaryTypeDisplayName: string | null;
  priceLevel: string | null;
  googleMapsURI: string | null;
  utcOffsetMinutes: number | null;
  categoryHint: DiscoveryCategory;
}

export interface RouteLegSummary {
  fromName: string;
  toName: string;
  distanceMeters: number;
  durationMillis: number;
}

export interface ComputedDayRoute {
  dayId: ItineraryDayId;
  travelMode: TravelModeChoice;
  distanceMeters: number;
  durationMillis: number;
  legs: RouteLegSummary[];
  path: LatLngPoint[];
  routes: google.maps.routes.Route[];
  isOptimized: boolean;
  error: string | null;
}

export interface TimeZoneInfo {
  timeZoneId: string | null;
  timeZoneName: string;
  rawOffset: number;
  dstOffset: number;
  totalOffsetMinutes: number;
  source: 'timezone-api' | 'place-utc-offset' | 'local-fallback';
}
