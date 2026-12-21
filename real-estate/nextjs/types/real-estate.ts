export type PropertyType = 'Single Family' | 'Condo' | 'Townhouse' | 'Victorian';

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export interface PropertyListing {
  id: string;
  title: string;
  address: string;
  neighborhood: string;
  city: string;
  state: string;
  zip: string;
  price: number;
  beds: number;
  baths: number;
  sqft: number;
  lotSqFt: number;
  yearBuilt: number;
  apn: string;
  zoning: string;
  propertyType: PropertyType;
  lat: number;
  lng: number;
  parcelPolygon: LatLngLiteral[];
  description: string;
  highlights: string[];
  hoaMonthly?: number;
  accentColor: string;
}

export type AmenityCategory = 'all' | 'schools' | 'groceries' | 'transit';

export interface NearbyAmenity {
  id: string;
  name: string;
  formattedAddress: string;
  primaryType: string;
  category: Exclude<AmenityCategory, 'all'>;
  lat: number;
  lng: number;
  rating?: number;
  userRatingCount?: number;
  distanceMeters: number;
}

export interface ModeCommuteStats {
  durationText: string;
  durationSeconds: number;
  distanceText: string;
  distanceMeters: number;
  condition?: string;
}

export interface CommuteResult {
  originId: string;
  destinationAddress: string;
  destinationLocation: LatLngLiteral;
  drive: ModeCommuteStats | null;
  transit: ModeCommuteStats | null;
  encodedPolyline: string | null;
  error?: string;
}

export interface PlaceSearchResult {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngLiteral;
  viewport?: {
    low: LatLngLiteral;
    high: LatLngLiteral;
  };
}
