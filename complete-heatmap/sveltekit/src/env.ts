import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_GOOGLE_MAPS_API_KEY: {
		public: true,
		static: false,
		schema: (value) => (value ?? '').trim(),
		description: 'Google Maps Platform API key loaded at runtime without baking secrets into the build.'
	}
});
