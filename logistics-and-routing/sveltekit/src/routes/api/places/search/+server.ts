import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getGmpApiKey, GMP_ATTRIBUTION_ID } from '#lib/server/gmpProxy';

interface PlacesSearchBody {
	textQuery?: string;
	maxResultCount?: number;
}

interface GooglePlaceItem {
	id?: string;
	displayName?: { text?: string };
	formattedAddress?: string;
	location?: { latitude?: number; longitude?: number };
}

export const POST: RequestHandler = async ({ request }) => {
	let body: PlacesSearchBody;
	try {
		body = (await request.json()) as PlacesSearchBody;
	} catch {
		return json({ ok: false, error: 'Invalid JSON request body.' }, { status: 400 });
	}

	const textQuery =
		typeof body.textQuery === 'string' && body.textQuery.trim()
			? body.textQuery.trim()
			: 'distribution center logistics hub Dallas TX';
	const maxResultCount =
		typeof body.maxResultCount === 'number' && body.maxResultCount >= 1 && body.maxResultCount <= 10
			? Math.floor(body.maxResultCount)
			: 6;

	const apiKey = getGmpApiKey();
	if (!apiKey) {
		return json({
			ok: false,
			fallbackToClientSdk: false,
			error: 'PUBLIC_GOOGLE_MAPS_API_KEY is not configured.'
		});
	}

	try {
		const upstream = await fetch('https://places.googleapis.com/v1/places:searchText', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-Goog-Api-Key': apiKey,
				'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location',
				'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID
			},
			body: JSON.stringify({
				textQuery,
				maxResultCount,
				languageCode: 'en',
				regionCode: 'US',
				locationBias: {
					circle: {
						center: { latitude: 32.7767, longitude: -96.797 },
						radius: 30000.0
					}
				}
			})
		});

		const payload = (await upstream.json()) as {
			places?: GooglePlaceItem[];
			error?: { message?: string; status?: string };
		};

		if (!upstream.ok) {
			return json({
				ok: false,
				fallbackToClientSdk: true,
				status: upstream.status,
				error: payload.error?.message || `Places API error (${upstream.status})`
			});
		}

		const places = (payload.places ?? [])
			.filter(
				(p) =>
					p.id &&
					typeof p.location?.latitude === 'number' &&
					typeof p.location?.longitude === 'number'
			)
			.map((p) => ({
				id: p.id!,
				name: p.displayName?.text || 'Dallas Logistics Hub',
				address: p.formattedAddress || 'Dallas, TX',
				location: {
					lat: p.location!.latitude!,
					lng: p.location!.longitude!
				}
			}));

		return json({ ok: true, places });
	} catch (err) {
		return json({
			ok: false,
			fallbackToClientSdk: true,
			error: err instanceof Error ? err.message : 'Failed to reach Places API'
		});
	}
};
