import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_GOOGLE_MAPS_API_KEY: {
		public: true,
		static: false,
		schema: (value) => value ?? '',
		description:
			'Google Maps Platform API key for Maps JavaScript API, Places API (New), Routes API, Street View, and Time Zone API.'
	}
});
