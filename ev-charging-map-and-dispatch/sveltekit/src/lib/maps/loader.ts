import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import type { LatLngPoint } from '#lib/types.ts';

export const ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';
export const SEATTLE_CENTER: LatLngPoint = { lat: 47.6062, lng: -122.3321 };
export const INITIAL_ZOOM = 12;

export interface LoadedMapsLibraries {
	maps: google.maps.MapsLibrary;
	marker: google.maps.MarkerLibrary;
	places: google.maps.PlacesLibrary;
	routes: google.maps.RoutesLibrary;
	geocoding: google.maps.GeocodingLibrary;
	core: google.maps.CoreLibrary;
}

let configuredKey: string | null = null;

export function isValidConfiguredKey(apiKey: string | undefined | null): apiKey is string {
	if (!apiKey) return false;
	const trimmed = apiKey.trim();
	return (
		trimmed.length > 0 &&
		trimmed !== 'your_google_maps_api_key_here' &&
		!trimmed.startsWith('REPLACE_')
	);
}

export async function loadMapsLibraries(apiKey: string): Promise<LoadedMapsLibraries> {
	if (configuredKey !== apiKey) {
		setOptions({
			key: apiKey,
			v: 'weekly',
			language: 'en',
			region: 'US'
		});
		configuredKey = apiKey;
	}

	const [maps, marker, places, routes, geocoding, core] = await Promise.all([
		importLibrary('maps'),
		importLibrary('marker'),
		importLibrary('places'),
		importLibrary('routes'),
		importLibrary('geocoding'),
		importLibrary('core')
	]);

	return { maps, marker, places, routes, geocoding, core };
}
