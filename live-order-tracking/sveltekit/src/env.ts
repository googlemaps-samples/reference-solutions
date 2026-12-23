import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_GOOGLE_MAPS_API_KEY: {
		public: true,
		static: false,
		schema: (value) => value ?? '',
		description: 'Google Maps Platform API key used by the Maps JS SDK and BFF endpoints.'
	},
	GOOGLE_MAPS_API_KEY: {
		public: false,
		static: false,
		schema: (value) => value ?? '',
		description: 'Optional server-side Google Maps Platform API key override for BFF routes.'
	}
});
