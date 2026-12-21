export type PropertyType = 'Single Family' | 'Condo' | 'Townhouse' | 'Multi-Family';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface PropertyListing {
  id: string;
  title: string;
  address: string;
  neighborhood: string;
  city: string;
  zip: string;
  price: number;
  beds: number;
  baths: number;
  sqft: number;
  lotSqft: number;
  yearBuilt: number;
  propertyType: PropertyType;
  apn: string;
  zoning: string;
  lat: number;
  lng: number;
  parcelPolygon: LatLngPoint[];
  highlights: string[];
  description: string;
  accentColor: string;
}

export interface FilterState {
  maxPrice: number | null;
  minBeds: number;
  propertyType: PropertyType | 'All';
}

export type AmenityCategory = 'all' | 'schools' | 'groceries' | 'transit';

export interface NearbyAmenity {
  id: string;
  name: string;
  address: string;
  category: Exclude<AmenityCategory, 'all'>;
  primaryType: string;
  location: LatLngPoint;
  distanceMeters: number;
  rating: number | null;
  userRatingCount: number | null;
  googleMapsUri: string | null;
}

export interface CommuteLegResult {
  durationText: string;
  durationSeconds: number | null;
  distanceText: string;
  distanceMeters: number | null;
  status: 'ok' | 'not_found' | 'error';
  note?: string;
}

export interface CommuteSummary {
  workplaceName: string;
  workplaceAddress: string;
  workplaceLocation: LatLngPoint;
  driving: CommuteLegResult;
  transit: CommuteLegResult;
  routePath: LatLngPoint[];
}
