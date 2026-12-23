import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_GOOGLE_MAPS_API_KEY: {
		public: true,
		description: 'Google Maps Platform API key used for Maps JS, Places (New), Routes, and Geocoding.',
		schema: (value) => value ?? ''
	}
});
