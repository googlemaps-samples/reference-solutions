import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
import { GOOGLE_MAPS_API_KEY } from '$app/env/private';

export const GMP_ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

export function getGmpApiKey(): string {
	const privateKey = GOOGLE_MAPS_API_KEY?.trim();
	const publicKey = PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
	const key = privateKey || publicKey || '';
	if (!key || key === 'your_google_maps_api_key_here') {
		return '';
	}
	return key;
}

export function isValidLatLng(point: unknown): point is { lat: number; lng: number } {
	if (!point || typeof point !== 'object') return false;
	const p = point as Record<string, unknown>;
	return (
		typeof p.lat === 'number' &&
		typeof p.lng === 'number' &&
		Number.isFinite(p.lat) &&
		Number.isFinite(p.lng) &&
		p.lat >= -90 &&
		p.lat <= 90 &&
		p.lng >= -180 &&
		p.lng <= 180
	);
}
