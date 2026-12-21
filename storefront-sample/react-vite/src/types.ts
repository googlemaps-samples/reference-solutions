export type TravelModeKey = 'DRIVING' | 'TRANSIT' | 'WALKING';

export type ViewportMode = 'map' | 'split' | 'streetview';

export interface ClinicPhoto {
  url: string;
  authorName: string | null;
  authorUri: string | null;
  googleMapsUri: string | null;
}

export interface ClinicReview {
  authorName: string;
  authorUri: string | null;
  authorPhotoUri: string | null;
  rating: number | null;
  relativeTime: string | null;
  text: string;
  googleMapsUri: string | null;
}

export interface ClinicDetails {
  id: string;
  name: string;
  address: string;
  location: google.maps.LatLngLiteral;
  rating: number | null;
  userRatingCount: number | null;
  weekdayDescriptions: string[];
  isOpenNow: boolean | null;
  openStatusLabel: string;
  todayHours: string | null;
  nationalPhoneNumber: string | null;
  websiteURI: string | null;
  googleMapsURI: string | null;
  businessStatus: string | null;
  photos: ClinicPhoto[];
  reviews: ClinicReview[];
}

export interface OriginPoint {
  label: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
}

export interface ComputedRouteState {
  travelMode: TravelModeKey;
  durationText: string;
  distanceText: string;
  durationMillis: number | null;
  distanceMeters: number | null;
  warnings: string[];
  route: google.maps.routes.Route | null;
}

export interface BookingConfirmation {
  patientName: string;
  contact: string;
  specialty: string;
  visitType: 'in-clinic' | 'home-visit';
  date: string;
  timeSlot: string;
  clinicName: string;
  clinicAddress: string;
  confirmationCode: string;
}
