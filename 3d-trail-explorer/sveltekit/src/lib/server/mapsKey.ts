import { GOOGLE_MAPS_API_KEY } from '$app/env/private';
import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
import { json } from '@sveltejs/kit';

export function getServerGoogleMapsApiKey(): string {
	return (GOOGLE_MAPS_API_KEY || PUBLIC_GOOGLE_MAPS_API_KEY || '').trim();
}

export function secureJson(data: unknown, status = 200) {
	return json(data, {
		status,
		headers: {
			'X-Content-Type-Options': 'nosniff',
			'X-Frame-Options': 'SAMEORIGIN',
			'Cache-Control': 'no-store'
		}
	});
}
