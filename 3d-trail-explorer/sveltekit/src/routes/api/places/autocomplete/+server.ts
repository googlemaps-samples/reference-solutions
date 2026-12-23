import type { RequestHandler } from './$types';
import { getServerGoogleMapsApiKey, secureJson } from '#lib/server/mapsKey.ts';

const PLACES_AUTOCOMPLETE_URL = 'https://places.googleapis.com/v1/places:autocomplete';
const FIELD_MASK =
	'suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat';

interface AutocompleteRequestBody {
	input?: unknown;
	sessionToken?: unknown;
}

export const POST: RequestHandler = async ({ request }) => {
	const apiKey = getServerGoogleMapsApiKey();
	if (!apiKey) {
		return secureJson(
			{
				error: 'Missing Google Maps API key on server. Configure PUBLIC_GOOGLE_MAPS_API_KEY in .env.'
			},
			503
		);
	}

	let body: AutocompleteRequestBody;
	try {
		body = (await request.json()) as AutocompleteRequestBody;
	} catch {
		return secureJson({ error: 'Invalid JSON request body' }, 400);
	}

	const input = typeof body.input === 'string' ? body.input.trim() : '';
	if (!input) {
		return secureJson({ suggestions: [] });
	}

	const requestPayload: Record<string, unknown> = {
		input,
		languageCode: 'en',
		locationBias: {
			circle: {
				center: {
					latitude: 38.9542,
					longitude: -120.1103
				},
				radius: 40000.0
			}
		}
	};

	if (typeof body.sessionToken === 'string' && body.sessionToken.trim()) {
		requestPayload.sessionToken = body.sessionToken.trim();
	}

	try {
		const upstreamResponse = await fetch(PLACES_AUTOCOMPLETE_URL, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-Goog-Api-Key': apiKey,
				'X-Goog-FieldMask': FIELD_MASK
			},
			body: JSON.stringify(requestPayload)
		});

		const payload = await upstreamResponse.json();
		if (!upstreamResponse.ok) {
			return secureJson(
				{
					error: payload?.error?.message || 'Places Autocomplete request failed',
					status: upstreamResponse.status
				},
				upstreamResponse.status
			);
		}

		return secureJson({
			suggestions: Array.isArray(payload.suggestions) ? payload.suggestions : []
		});
	} catch (err) {
		return secureJson(
			{ error: err instanceof Error ? err.message : 'Upstream Autocomplete API error' },
			502
		);
	}
};
