export type PlaceCategory = 'restaurant' | 'cafe' | 'museum' | 'park';

export type CategoryFilter = 'all' | PlaceCategory;

export interface NeighborhoodPreset {
  id: string;
  label: string;
  subtitle: string;
  center: google.maps.LatLngLiteral;
}

export interface PlaceReviewData {
  id: string;
  authorName: string;
  authorUri: string | null;
  rating: number | null;
  relativeTime: string | null;
  text: string | null;
}

export interface NormalizedPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  position: google.maps.LatLngLiteral;
  category: PlaceCategory;
  primaryType: string | null;
  primaryTypeLabel: string;
  rating: number | null;
  userRatingCount: number | null;
  priceLevel: google.maps.places.PriceLevelString | null;
  weekdayDescriptions: string[];
  todayHours: string | null;
  photoUrl: string | null;
  photoAttribution: string | null;
  googleMapsURI: string | null;
  websiteURI: string | null;
  internationalPhoneNumber: string | null;
  editorialSummary: string | null;
  reviews: PlaceReviewData[];
  detailsLoaded: boolean;
  placeInstance: google.maps.places.Place;
}

export interface ReverseGeocodeResult {
  position: google.maps.LatLngLiteral;
  formattedAddress: string;
  placeId: string | null;
  neighborhood: string | null;
  postalCode: string | null;
  plusCode: string | null;
}

export interface CommunitySpot {
  id: string;
  name: string;
  note: string;
  category: string;
  position: google.maps.LatLngLiteral;
  formattedAddress: string;
  createdAt: string;
}

export type InspectorState =
  | { mode: 'closed' }
  | { mode: 'place'; placeId: string }
  | { mode: 'reverse-geocode'; loading: boolean; error: string | null; result: ReverseGeocodeResult | null; pendingPosition: google.maps.LatLngLiteral };
