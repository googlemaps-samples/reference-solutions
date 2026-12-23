import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_GOOGLE_MAPS_API_KEY: {
		public: true,
		static: false,
		schema: (value) => (value ?? '').trim()
	},
	GOOGLE_MAPS_API_KEY: {
		public: false,
		static: false,
		schema: (value) => (value ?? '').trim()
	}
});
