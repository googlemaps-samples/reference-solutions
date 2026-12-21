export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export type DiscoveryCategory = 'attractions' | 'restaurants' | 'hotels';

export type TravelMode = 'DRIVE' | 'WALK' | 'TRANSIT';

export type TripDay = 1 | 2;

export interface PlaceItem {
  id: string;
  name: string;
  address: string;
  location: LatLngLiteral;
  rating: number | null;
  userRatingCount: number | null;
  primaryType: string;
  priceLevel: string | null;
  weekdayDescriptions: string[];
  photoUrl: string | null;
  googleMapsUri: string | null;
  utcOffsetMinutes: number | null;
  category: DiscoveryCategory | 'destination';
}

export interface DestinationPreset {
  id: string;
  label: string;
  searchLabel: string;
  center: LatLngLiteral;
}

export interface TimeZoneData {
  timeZoneId: string;
  timeZoneName: string;
  rawOffset: number;
  dstOffset: number;
  source: 'timezone-api' | 'place-offset';
}

export interface RouteLegSummary {
  distanceMeters: number;
  durationSeconds: number;
}

export interface ComputedRouteSummary {
  distanceMeters: number;
  durationSeconds: number;
  encodedPolyline: string | null;
  path: LatLngLiteral[];
  legs: RouteLegSummary[];
  optimizedIntermediateWaypointIndex?: number[];
  bounds?: {
    south: number;
    west: number;
    north: number;
    east: number;
  };
}
