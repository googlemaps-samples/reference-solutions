export const ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';
export const DEMO_MAP_ID = 'DEMO_MAP_ID';

export const CLINIC_SEARCH_QUERY = '450 Sutter Dental San Francisco';

export const CLINIC_DEFAULT_CENTER: google.maps.LatLngLiteral = {
	lat: 37.7896,
	lng: -122.4076
};

export const INITIAL_ZOOM = 13;
export const SERVICE_AREA_RADIUS_METERS = 3500;

export const DEFAULT_ORIGIN = {
	label: 'Ferry Building, San Francisco, CA',
	location: {
		lat: 37.7955,
		lng: -122.3937
	} satisfies google.maps.LatLngLiteral
};

export type TravelModeOption = 'DRIVING' | 'TRANSIT' | 'WALKING';
export type ViewMode = 'map' | 'split' | 'streetview';
export type VisitType = 'in-clinic' | 'home-visit';

export interface PhotoAttribution {
	displayName: string;
	uri: string | null;
}

export interface ClinicPhoto {
	uri: string;
	widthPx: number;
	heightPx: number;
	attributions: PhotoAttribution[];
}

export interface ClinicReview {
	authorName: string;
	authorUri: string | null;
	authorPhotoUri: string | null;
	rating: number;
	relativeTime: string;
	text: string;
}

export interface ClinicDetails {
	id: string;
	displayName: string;
	formattedAddress: string;
	location: google.maps.LatLngLiteral;
	rating: number | null;
	userRatingCount: number | null;
	isOpenNow: boolean | null;
	weekdayDescriptions: string[];
	nationalPhoneNumber: string | null;
	websiteUri: string | null;
	googleMapsURI: string | null;
	businessStatus: string | null;
	photos: ClinicPhoto[];
	reviews: ClinicReview[];
}

export interface OriginSelection {
	label: string;
	location: google.maps.LatLngLiteral;
	place?: google.maps.places.Place;
}

export interface RouteSummary {
	mode: TravelModeOption;
	durationText: string;
	distanceText: string;
	durationMillis: number | null;
	distanceMeters: number | null;
}

export interface BookingConfirmationData {
	referenceCode: string;
	patientName: string;
	contact: string;
	specialty: string;
	visitType: VisitType;
	preferredDate: string;
	timeSlot: string;
	originLabel: string;
}
