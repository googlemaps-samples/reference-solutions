export type PropertyType = 'Single Family' | 'Condo' | 'Townhouse' | 'Multi-Family';

export type AmenityCategory = 'all' | 'schools' | 'groceries' | 'transit';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface PropertyListing {
  id: string;
  title: string;
  address: string;
  neighborhood: string;
  cityStateZip: string;
  price: number;
  beds: number;
  baths: number;
  sqft: number;
  propertyType: PropertyType;
  lat: number;
  lng: number;
  parcelId: string;
  lotSizeSqFt: number;
  zoning: string;
  yearBuilt: number;
  daysOnMarket: number;
  hoaMonthly?: number;
  description: string;
  highlights: string[];
  parcelPolygon: LatLngPoint[];
  streetViewHeading: number;
  streetViewPitch: number;
  accentColor: string;
}

export interface FilterState {
  maxPrice: number | null;
  minBeds: number;
  propertyType: PropertyType | 'All';
}

export interface NearbyAmenity {
  id: string;
  name: string;
  address: string;
  category: Exclude<AmenityCategory, 'all'>;
  primaryType: string;
  lat: number;
  lng: number;
  distanceMeters: number;
  rating?: number;
  userRatingCount?: number;
}

export interface ModeCommuteResult {
  durationText: string;
  durationSeconds: number;
  distanceText: string;
  distanceMeters: number;
}

export interface CommuteResult {
  workplaceName: string;
  workplaceAddress: string;
  workplaceLocation: LatLngPoint;
  drive: ModeCommuteResult | null;
  transit: ModeCommuteResult | null;
  drivePath: LatLngPoint[];
}
