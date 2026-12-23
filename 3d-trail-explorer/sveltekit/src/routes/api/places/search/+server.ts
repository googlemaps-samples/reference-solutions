import type { RequestHandler } from './$types';
import { getServerGoogleMapsApiKey, secureJson } from '#lib/server/mapsKey.ts';

const PLACES_TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
const FIELD_MASK =
	'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.googleMapsUri';

interface SearchRequestBody {
	textQuery?: unknown;
	maxResultCount?: unknown;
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

	let body: SearchRequestBody;
	try {
		body = (await request.json()) as SearchRequestBody;
	} catch {
		return secureJson({ error: 'Invalid JSON request body' }, 400);
	}

	const textQuery = typeof body.textQuery === 'string' ? body.textQuery.trim() : '';
	if (!textQuery) {
		return secureJson({ error: 'textQuery is required' }, 400);
	}

	const maxResultCount =
		typeof body.maxResultCount === 'number' &&
		Number.isFinite(body.maxResultCount) &&
		body.maxResultCount >= 1 &&
		body.maxResultCount <= 10
			? Math.floor(body.maxResultCount)
			: 5;

	try {
		const upstreamResponse = await fetch(PLACES_TEXT_SEARCH_URL, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-Goog-Api-Key': apiKey,
				'X-Goog-FieldMask': FIELD_MASK
			},
			body: JSON.stringify({
				textQuery,
				maxResultCount,
				languageCode: 'en',
				locationBias: {
					circle: {
						center: {
							latitude: 38.9542,
							longitude: -120.1103
						},
						radius: 35000.0
					}
				}
			})
		});

		const payload = await upstreamResponse.json();
		if (!upstreamResponse.ok) {
			return secureJson(
				{
					error: payload?.error?.message || 'Places Text Search request failed',
					status: upstreamResponse.status
				},
				upstreamResponse.status
			);
		}

		return secureJson({ places: Array.isArray(payload.places) ? payload.places : [] });
	} catch (err) {
		return secureJson(
			{ error: err instanceof Error ? err.message : 'Upstream Places API request error' },
			502
		);
	}
};
