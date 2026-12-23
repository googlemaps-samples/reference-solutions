import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getGoogleMapsApiKey, isValidLatLng } from '#lib/server/gmp';
import { parseDurationSeconds } from '#lib/rideshare';
import type { LatLngLiteral } from '#lib/types';

const ROUTE_MATRIX_URL = 'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix';
const FIELD_MASK = 'originIndex,destinationIndex,duration,distanceMeters,status,condition';

interface MatrixElement {
	originIndex?: number;
	destinationIndex?: number;
	duration?: string;
	distanceMeters?: number;
	status?: Record<string, unknown>;
	condition?: string;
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

	const payload = body as Record<string, unknown>;
	const rawOrigins = Array.isArray(payload?.origins) ? payload.origins : [];
	if (
		rawOrigins.length === 0 ||
		rawOrigins.length > 25 ||
		!rawOrigins.every(isValidLatLng) ||
		!isValidLatLng(payload?.destination)
	) {
		return json(
			{ error: 'Valid origins array (1-25) and destination { lat, lng } are required.' },
			{ status: 400 }
		);
	}

	const origins = rawOrigins as LatLngLiteral[];
	const destination = payload.destination as LatLngLiteral;

	const upstreamBody = {
		origins: origins.map((o) => ({
			waypoint: {
				location: {
					latLng: {
						latitude: o.lat,
						longitude: o.lng
					}
				}
			}
		})),
		destinations: [
			{
				waypoint: {
					location: {
						latLng: {
							latitude: destination.lat,
							longitude: destination.lng
						}
					}
				}
			}
		],
		travelMode: 'DRIVE',
		routingPreference: 'TRAFFIC_AWARE'
	};

	try {
		const upstreamRes = await fetch(ROUTE_MATRIX_URL, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-Goog-Api-Key': apiKey,
				'X-Goog-FieldMask': FIELD_MASK
			},
			body: JSON.stringify(upstreamBody)
		});

		const data = (await upstreamRes.json()) as
			| MatrixElement[]
			| { error?: { message?: string; status?: string } };

		if (!upstreamRes.ok) {
			const errObj = !Array.isArray(data) ? data.error : undefined;
			return json(
				{
					error: errObj?.message || 'Routes API computeRouteMatrix request failed.',
					status: errObj?.status || 'UPSTREAM_ERROR'
				},
				{ status: upstreamRes.status }
			);
		}

		const elements = Array.isArray(data) ? data : [];
		const results = elements.map((el) => ({
			originIndex: el.originIndex ?? 0,
			destinationIndex: el.destinationIndex ?? 0,
			durationSeconds: parseDurationSeconds(el.duration),
			distanceMeters: el.distanceMeters ?? 0,
			condition: el.condition ?? 'ROUTE_EXISTS'
		}));

		return json({ elements: results });
	} catch {
		return json({ error: 'Network error reaching Google Routes Matrix API.' }, { status: 502 });
	}
};
