import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getGoogleMapsApiKey } from '#lib/server/gmp';
import { LA_CENTER } from '#lib/rideshare';
import type { ResolvedPlace } from '#lib/types';

const PLACES_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
const FIELD_MASK = 'places.id,places.displayName,places.formattedAddress,places.location';

interface PlacesApiPlace {
	id?: string;
	displayName?: { text?: string; languageCode?: string };
	formattedAddress?: string;
	location?: { latitude?: number; longitude?: number };
}

export const POST: RequestHandler = async ({ request }) => {
	const apiKey = getGoogleMapsApiKey();
	if (!apiKey) {
		return json(
			{ error: 'PUBLIC_GOOGLE_MAPS_API_KEY is not configured on the server.' },
			{ status: 500 }
		);
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid JSON request body.' }, { status: 400 });
	}

	const textQuery =
		typeof (body as Record<string, unknown>)?.textQuery === 'string'
			? ((body as Record<string, unknown>).textQuery as string).trim()
			: '';

	if (!textQuery || textQuery.length > 200) {
		return json({ error: 'textQuery must be a non-empty string up to 200 chars.' }, { status: 400 });
	}

	const upstreamPayload = {
		textQuery,
		pageSize: 5,
		languageCode: 'en',
		regionCode: 'US',
		locationBias: {
			circle: {
				center: {
					latitude: LA_CENTER.lat,
					longitude: LA_CENTER.lng
				},
				radius: 45000
			}
		}
	};

	try {
		const upstreamRes = await fetch(PLACES_SEARCH_URL, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-Goog-Api-Key': apiKey,
				'X-Goog-FieldMask': FIELD_MASK
			},
			body: JSON.stringify(upstreamPayload)
		});

		const data = (await upstreamRes.json()) as {
			places?: PlacesApiPlace[];
			error?: { message?: string; status?: string };
		};

		if (!upstreamRes.ok) {
			return json(
				{
					error: data.error?.message || 'Places Text Search request failed.',
					status: data.error?.status || 'UPSTREAM_ERROR'
				},
				{ status: upstreamRes.status }
			);
		}

		const places: ResolvedPlace[] = (data.places ?? [])
			.filter(
				(p) =>
					p.id &&
					typeof p.location?.latitude === 'number' &&
					typeof p.location?.longitude === 'number'
			)
			.map((p) => ({
				id: p.id!,
				displayName: p.displayName?.text || p.formattedAddress || textQuery,
				formattedAddress: p.formattedAddress || p.displayName?.text || '',
				location: {
					lat: p.location!.latitude!,
					lng: p.location!.longitude!
				}
			}));

		return json({ places });
	} catch {
		return json({ error: 'Network error reaching Google Places API.' }, { status: 502 });
	}
};
