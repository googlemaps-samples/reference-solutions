import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getGmpApiKey, GMP_ATTRIBUTION_ID, isValidLatLng } from '#lib/server/gmpProxy';

interface MatrixBody {
	origins?: unknown[];
	destinations?: unknown[];
}

const MATRIX_FIELD_MASK = 'originIndex,destinationIndex,duration,distanceMeters,status,condition';

export const POST: RequestHandler = async ({ request }) => {
	let body: MatrixBody;
	try {
		body = (await request.json()) as MatrixBody;
	} catch {
		return json({ ok: false, error: 'Invalid JSON request body.' }, { status: 400 });
	}

	const origins = Array.isArray(body.origins) ? body.origins.filter(isValidLatLng) : [];
	const destinations = Array.isArray(body.destinations)
		? body.destinations.filter(isValidLatLng)
		: [];

	if (origins.length === 0 || destinations.length === 0) {
		return json(
			{ ok: false, error: 'At least one valid origin and destination are required.' },
			{ status: 400 }
		);
	}

	const apiKey = getGmpApiKey();
	if (!apiKey) {
		return json({
			ok: false,
			fallbackToClientSdk: false,
			error: 'PUBLIC_GOOGLE_MAPS_API_KEY is not configured.'
		});
	}

	try {
		const upstream = await fetch(
			'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix',
			{
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'X-Goog-Api-Key': apiKey,
					'X-Goog-FieldMask': MATRIX_FIELD_MASK,
					'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID
				},
				body: JSON.stringify({
					origins: origins.map((o) => ({
						waypoint: {
							location: {
								latLng: { latitude: o.lat, longitude: o.lng }
							}
						}
					})),
					destinations: destinations.map((d) => ({
						waypoint: {
							location: {
								latLng: { latitude: d.lat, longitude: d.lng }
							}
						}
					})),
					travelMode: 'DRIVE',
					routingPreference: 'TRAFFIC_AWARE'
				})
			}
		);

		const payload = (await upstream.json()) as
			| Array<{
					originIndex?: number;
					destinationIndex?: number;
					duration?: string;
					distanceMeters?: number;
					condition?: string;
			  }>
			| { error?: { message?: string } };

		if (!upstream.ok || !Array.isArray(payload)) {
			const errorMsg =
				!Array.isArray(payload) && payload?.error?.message
					? payload.error.message
					: `Route Matrix API error (${upstream.status})`;
			return json({
				ok: false,
				fallbackToClientSdk: true,
				status: upstream.status,
				error: errorMsg
			});
		}

		return json({
			ok: true,
			elements: payload.map((el) => ({
				originIndex: el.originIndex ?? 0,
				destinationIndex: el.destinationIndex ?? 0,
				duration: el.duration ?? '0s',
				distanceMeters: el.distanceMeters ?? 0,
				condition: el.condition ?? 'ROUTE_EXISTS'
			}))
		});
	} catch (err) {
		return json({
			ok: false,
			fallbackToClientSdk: true,
			error: err instanceof Error ? err.message : 'Failed to reach Route Matrix API'
		});
	}
};
