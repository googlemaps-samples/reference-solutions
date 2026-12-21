export type DayId = 1 | 2;

export type DiscoveryCategory = 'attractions' | 'restaurants' | 'hotels';

export type TravelModeOption = 'DRIVE' | 'WALK' | 'TRANSIT';

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export interface DestinationPreset {
  id: string;
  name: string;
  country: string;
  center: LatLngLiteral;
  zoom: number;
  seedQuery: string;
  fallbackTimeZoneId: string;
  fallbackTimeZoneName: string;
  fallbackUtcOffsetMinutes: number;
}

export interface PhotoAttribution {
  displayName: string;
  uri: string | null;
}

export interface PlaceItem {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngLiteral;
  rating: number | null;
  userRatingCount: number | null;
  weekdayDescriptions: string[];
  primaryTypeDisplayName: string | null;
  priceLevel: string | null;
  photoUrl: string | null;
  photoAttribution: PhotoAttribution | null;
  googleMapsUri: string | null;
  utcOffsetMinutes: number | null;
  category?: DiscoveryCategory;
}

export interface ActiveDestination {
  name: string;
  subtitle: string;
  center: LatLngLiteral;
  zoom: number;
  viewport?: google.maps.LatLngBounds | google.maps.LatLngBoundsLiteral | null;
  utcOffsetMinutes: number | null;
  fallbackTimeZoneId?: string;
  fallbackTimeZoneName?: string;
}

export interface RouteLegSummary {
  fromName: string;
  toName: string;
  distanceMeters: number;
  durationMillis: number;
  distanceText: string;
  durationText: string;
}

export interface DayRouteResult {
  path: LatLngLiteral[];
  totalDistanceMeters: number;
  totalDurationMillis: number;
  distanceText: string;
  durationText: string;
  legs: RouteLegSummary[];
  optimizedIntermediateIndices?: number[];
  notice?: string | null;
  error?: string | null;
}

export interface TimeZoneInfo {
  timeZoneId: string;
  timeZoneName: string;
  rawOffsetSeconds: number;
  dstOffsetSeconds: number;
  totalOffsetMinutes: number;
  source: 'timezone-api' | 'place-utc-offset' | 'preset-fallback';
}
