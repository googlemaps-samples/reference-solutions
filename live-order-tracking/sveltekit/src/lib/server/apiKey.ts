import { GOOGLE_MAPS_API_KEY } from '$app/env/private';
import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';

export function getServerGoogleMapsApiKey(): string {
	const key =
		GOOGLE_MAPS_API_KEY?.trim() ||
		PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
		'';
	if (!key || key === 'your_google_maps_api_key_here') {
		return '';
	}
	return key;
}
