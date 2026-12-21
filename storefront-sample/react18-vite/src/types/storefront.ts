export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface AuthorAttributionInfo {
  displayName: string;
  uri: string | null;
  photoURI: string | null;
}

export interface VenuePhoto {
  url: string;
  authorAttributions: AuthorAttributionInfo[];
  googleMapsURI: string | null;
}

export interface VenueReview {
  id: string;
  authorName: string;
  authorUri: string | null;
  authorPhotoUri: string | null;
  rating: number | null;
  relativePublishTimeDescription: string | null;
  text: string | null;
  googleMapsURI: string | null;
}

export interface VenueDetails {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngPoint;
  rating: number | null;
  userRatingCount: number | null;
  weekdayDescriptions: string[];
  openNow: boolean | null;
  openNowLabel: string;
  photos: VenuePhoto[];
  reviews: VenueReview[];
  nationalPhoneNumber: string | null;
  websiteURI: string | null;
  googleMapsURI: string | null;
  businessStatus: string | null;
}

export interface OriginLocation {
  label: string;
  formattedAddress: string;
  location: LatLngPoint;
  placeId?: string;
}

export type TravelModeKey = 'DRIVING' | 'TRANSIT' | 'WALKING';

export type ViewMode = 'map' | 'split' | 'street-view';

export interface RouteSummary {
  travelMode: TravelModeKey;
  durationText: string;
  distanceText: string;
  durationMillis: number | null;
  distanceMeters: number | null;
  route: google.maps.routes.Route;
  warnings: string[];
}

export interface BookingFormData {
  patientName: string;
  email: string;
  phone: string;
  specialty: string;
  visitType: 'in-clinic' | 'home-visit';
  preferredDate: string;
  preferredTime: string;
  notes: string;
}
