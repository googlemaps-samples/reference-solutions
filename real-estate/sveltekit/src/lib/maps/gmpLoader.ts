import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

export interface LoadedGmpLibraries {
	maps: google.maps.MapsLibrary;
	core: google.maps.CoreLibrary;
	marker: google.maps.MarkerLibrary;
	places: google.maps.PlacesLibrary;
	routes: google.maps.RoutesLibrary;
	streetView: google.maps.StreetViewLibrary;
	geometry: google.maps.GeometryLibrary;
	geocoding: google.maps.GeocodingLibrary;
}

export const GMP_ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

let configuredKey: string | null = null;
let loadPromise: Promise<LoadedGmpLibraries> | null = null;

export function isApiKeyConfigured(apiKey: string | undefined | null): apiKey is string {
	if (!apiKey) return false;
	const trimmed = apiKey.trim();
	return (
		trimmed.length > 0 &&
		trimmed !== 'your_google_maps_api_key_here' &&
		trimmed !== 'GOOGLE_MAPS_API_KEY'
	);
}

export async function loadGmpLibraries(apiKey: string): Promise<LoadedGmpLibraries> {
	if (!isApiKeyConfigured(apiKey)) {
		throw new Error(
			'PUBLIC_GOOGLE_MAPS_API_KEY is not configured. Copy .env.example to .env and add your Google Maps API key or Maps Demo Key.'
		);
	}

	if (loadPromise && configuredKey === apiKey) {
		return loadPromise;
	}

	configuredKey = apiKey;
	setOptions({
		key: apiKey,
		v: 'weekly',
		language: 'en',
		region: 'US'
	});

	loadPromise = Promise.all([
		importLibrary('maps'),
		importLibrary('core'),
		importLibrary('marker'),
		importLibrary('places'),
		importLibrary('routes'),
		importLibrary('streetView'),
		importLibrary('geometry'),
		importLibrary('geocoding')
	]).then(([maps, core, marker, places, routes, streetView, geometry, geocoding]) => ({
		maps,
		core,
		marker,
		places,
		routes,
		streetView,
		geometry,
		geocoding
	}));

	return loadPromise;
}
