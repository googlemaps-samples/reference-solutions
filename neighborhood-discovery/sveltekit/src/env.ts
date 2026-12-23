import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_GOOGLE_MAPS_API_KEY: {
		public: true,
		static: false,
		description: 'Google Maps Platform API key used in the browser',
		schema: (value) => value ?? ''
	}
});
