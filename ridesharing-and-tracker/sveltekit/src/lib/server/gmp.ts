import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
import type { LatLngLiteral } from '#lib/types';

export function getGoogleMapsApiKey(): string | null {
	const key = (PUBLIC_GOOGLE_MAPS_API_KEY || process.env.PUBLIC_GOOGLE_MAPS_API_KEY || '').trim();
	if (!key || key === 'your_google_maps_api_key_here') {
		return null;
	}
	return key;
}

export function isValidLatLng(val: unknown): val is LatLngLiteral {
	if (!val || typeof val !== 'object') return false;
	const candidate = val as Record<string, unknown>;
	return (
		typeof candidate.lat === 'number' &&
		typeof candidate.lng === 'number' &&
		Number.isFinite(candidate.lat) &&
		Number.isFinite(candidate.lng) &&
		candidate.lat >= -90 &&
		candidate.lat <= 90 &&
		candidate.lng >= -180 &&
		candidate.lng <= 180
	);
}
