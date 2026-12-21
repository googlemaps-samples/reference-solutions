export type CorePlaceCategory = 'restaurant' | 'cafe' | 'museum' | 'park';
export type PlaceCategory = 'all' | CorePlaceCategory;

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface NeighborhoodPreset {
  id: string;
  name: string;
  subtitle: string;
  center: LatLngPoint;
  zoom: number;
}

export interface CategoryMeta {
  id: CorePlaceCategory;
  label: string;
  pluralLabel: string;
  color: string;
  borderColor: string;
  glyphText: string;
}

export interface PlaceReviewItem {
  authorName: string;
  authorUri?: string;
  authorPhotoUri?: string;
  rating: number;
  text: string;
  relativePublishTimeDescription: string;
}

export interface PlacePhotoItem {
  uri: string;
  authorName?: string;
  authorUri?: string;
}

export interface DiscoveredPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngPoint;
  category: CorePlaceCategory;
  primaryType: string;
  primaryTypeDisplayName: string;
  types: string[];
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  weekdayDescriptions?: string[];
  todayHours?: string;
  reviews?: PlaceReviewItem[];
  photos?: PlacePhotoItem[];
  websiteURI?: string;
  internationalPhoneNumber?: string;
  googleMapsURI?: string;
  detailsLoaded: boolean;
}

export interface ReverseGeocodeInfo {
  location: LatLngPoint;
  formattedAddress: string;
  placeId?: string;
  neighborhood?: string;
}

export interface CommunitySpot {
  id: string;
  name: string;
  note: string;
  category: CorePlaceCategory;
  address: string;
  placeId?: string;
  location: LatLngPoint;
  createdAt: string;
}
