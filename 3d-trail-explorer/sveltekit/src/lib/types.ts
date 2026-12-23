export interface LatLngPoint {
	lat: number;
	lng: number;
}

export interface LatLngAltitudePoint extends LatLngPoint {
	altitude: number;
}

export interface CameraPreset {
	center: LatLngAltitudePoint;
	heading: number;
	tilt: number;
	range: number;
}

export type ChapterId = 'overview' | 'trailhead' | 'ridge' | 'overlook' | 'summit';

export interface TrailChapter {
	id: ChapterId;
	testId: string;
	stepNumber: number;
	title: string;
	shortLabel: string;
	subtitle: string;
	description: string;
	markerPosition: LatLngAltitudePoint;
	camera: CameraPreset;
	trailProgressRatio: number;
}

export interface ElevationSample {
	index: number;
	lat: number;
	lng: number;
	elevationMeters: number;
	resolutionMeters: number;
	distanceKm: number;
}

export interface TrailMetrics {
	totalDistanceKm: number;
	minElevationMeters: number;
	maxElevationMeters: number;
	totalAscentMeters: number;
	totalDescentMeters: number;
}

export interface LandmarkPlace {
	id: string;
	displayName: string;
	formattedAddress: string;
	location: LatLngPoint;
	rating?: number;
	userRatingCount?: number;
	googleMapsUri?: string;
	elevationMeters?: number;
	source: 'places-search' | 'places-autocomplete' | 'chapter-viewpoint';
}

export interface AutocompletePrediction {
	placeId: string;
	text: string;
	mainText: string;
	secondaryText: string;
}

export interface CameraTelemetry {
	heading: number;
	tilt: number;
	range: number;
	lat: number;
	lng: number;
}
