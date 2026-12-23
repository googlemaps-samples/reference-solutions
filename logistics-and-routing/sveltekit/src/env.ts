import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_GOOGLE_MAPS_API_KEY: {
		public: true,
		schema: (value) => value ?? ''
	},
	PUBLIC_GOOGLE_MAPS_MAP_ID: {
		public: true,
		schema: (value) => value ?? ''
	},
	GOOGLE_MAPS_API_KEY: {
		public: false,
		schema: (value) => value ?? ''
	}
});
