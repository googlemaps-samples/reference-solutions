export type CoreCategory = 'restaurant' | 'cafe' | 'museum' | 'park';
export type PlaceCategory = 'all' | CoreCategory;

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface PlacePhotoInfo {
  name: string;
  widthPx?: number;
  heightPx?: number;
  authorName?: string;
  authorUri?: string;
}

export interface PlaceReviewInfo {
  id: string;
  authorName: string;
  authorUri?: string;
  authorPhotoUri?: string;
  rating: number;
  relativeTime: string;
  text: string;
}

export interface NormalizedPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngPoint;
  primaryType: string;
  primaryTypeLabel: string;
  types: string[];
  category: CoreCategory;
  rating: number | null;
  userRatingCount: number | null;
  priceLevel: string | null;
  weekdayDescriptions: string[];
  openNow: boolean | null;
  photos: PlacePhotoInfo[];
  reviews: PlaceReviewInfo[];
  websiteUri?: string;
  internationalPhoneNumber?: string;
  googleMapsUri?: string;
  detailsLoaded?: boolean;
}

export interface GeocodeResult {
  formatted_address: string;
  place_id: string;
  location: LatLngPoint;
  plus_code?: {
    global_code?: string;
    compound_code?: string;
  };
  address_components?: Array<{
    long_name: string;
    short_name: string;
    types: string[];
  }>;
}

export interface CommunitySpot {
  id: string;
  name: string;
  note: string;
  category: CoreCategory;
  address: string;
  location: LatLngPoint;
  createdAt: string;
}

export interface NeighborhoodPreset {
  id: string;
  name: string;
  subtitle: string;
  center: LatLngPoint;
  zoom: number;
}

export interface CategoryMeta {
  id: CoreCategory;
  label: string;
  singular: string;
  color: string;
  borderColor: string;
  glyphColor: string;
  glyphText: string;
  badgeBg: string;
  badgeText: string;
}
