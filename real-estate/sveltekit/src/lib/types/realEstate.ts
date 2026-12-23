export type PropertyType = 'Single Family' | 'Condo' | 'Townhouse' | 'Multi-Family';

export type LatLngPoint = {
	lat: number;
	lng: number;
};

export interface PropertyListing {
	id: string;
	address: string;
	neighborhood: string;
	city: string;
	state: string;
	zip: string;
	price: number;
	beds: number;
	baths: number;
	sqft: number;
	propertyType: PropertyType;
	lat: number;
	lng: number;
	apn: string;
	lotSqFt: number;
	zoning: string;
	yearBuilt: number;
	daysOnMarket: number;
	propertyTaxAnnual: number;
	hoaMonthly: number | null;
	description: string;
	highlights: string[];
	parcelBoundary: LatLngPoint[];
}

export type AmenityCategory = 'all' | 'schools' | 'groceries' | 'transit';

export interface NearbyAmenity {
	id: string;
	name: string;
	address: string;
	category: Exclude<AmenityCategory, 'all'>;
	primaryType: string;
	distanceMeters: number;
	lat: number;
	lng: number;
	rating: number | null;
	userRatingCount: number | null;
	googleMapsUri: string | null;
}

export interface CommuteLegResult {
	mode: 'DRIVING' | 'TRANSIT';
	durationText: string;
	distanceText: string;
	durationMillis: number | null;
	distanceMeters: number | null;
	available: boolean;
	note?: string;
}

export interface CommuteSummary {
	originLabel: string;
	destinationLabel: string;
	destinationPoint: LatLngPoint;
	driving: CommuteLegResult;
	transit: CommuteLegResult;
	routePath: LatLngPoint[];
	computedVia: 'RouteMatrix' | 'RouteFallback';
}

export interface PropertyFilters {
	maxPrice: number | null;
	minBeds: number;
	propertyType: PropertyType | 'ALL';
}
