import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getGmpApiKey, GMP_ATTRIBUTION_ID, isValidLatLng } from '#lib/server/gmpProxy';

interface ComputeRouteBody {
	origin?: unknown;
	destination?: unknown;
	intermediates?: unknown[];
	optimizeWaypointOrder?: boolean;
}

const COMPUTE_ROUTES_FIELD_MASK = [
	'routes.duration',
	'routes.distanceMeters',
	'routes.polyline.encodedPolyline',
	'routes.legs.duration',
	'routes.legs.distanceMeters',
	'routes.legs.startLocation',
	'routes.legs.endLocation',
	'routes.optimizedIntermediateWaypointIndex'
].join(',');

export const POST: RequestHandler = async ({ request }) => {
	let body: ComputeRouteBody;
	try {
		body = (await request.json()) as ComputeRouteBody;
	} catch {
		return json({ ok: false, error: 'Invalid JSON request body.' }, { status: 400 });
	}

	if (!isValidLatLng(body.origin) || !isValidLatLng(body.destination)) {
		return json(
			{ ok: false, error: 'Valid origin and destination lat/lng coordinates are required.' },
			{ status: 400 }
		);
	}

	const intermediates = Array.isArray(body.intermediates)
		? body.intermediates.filter(isValidLatLng)
		: [];

	const apiKey = getGmpApiKey();
	if (!apiKey) {
		return json({
			ok: false,
			fallbackToClientSdk: false,
			error: 'PUBLIC_GOOGLE_MAPS_API_KEY is not configured.'
		});
	}

	const optimizeWaypointOrder = Boolean(body.optimizeWaypointOrder) && intermediates.length > 1;

	const upstreamBody: Record<string, unknown> = {
		origin: {
			location: {
				latLng: { latitude: body.origin.lat, longitude: body.origin.lng }
			}
		},
		destination: {
			location: {
				latLng: { latitude: body.destination.lat, longitude: body.destination.lng }
			}
		},
		travelMode: 'DRIVE',
		routingPreference: 'TRAFFIC_AWARE',
		computeAlternativeRoutes: false,
		languageCode: 'en-US',
		units: 'IMPERIAL'
	};

	if (intermediates.length > 0) {
		upstreamBody.intermediates = intermediates.map((pt) => ({
			location: {
				latLng: { latitude: pt.lat, longitude: pt.lng }
			}
		}));
		upstreamBody.optimizeWaypointOrder = optimizeWaypointOrder;
	}

	try {
		const upstream = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-Goog-Api-Key': apiKey,
				'X-Goog-FieldMask': COMPUTE_ROUTES_FIELD_MASK,
				'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID
			},
			body: JSON.stringify(upstreamBody)
		});

		const payload = (await upstream.json()) as {
			routes?: Array<{
				duration?: string;
				distanceMeters?: number;
				polyline?: { encodedPolyline?: string };
				legs?: Array<{
					duration?: string;
					distanceMeters?: number;
				}>;
				optimizedIntermediateWaypointIndex?: number[];
			}>;
			error?: { message?: string; status?: string };
		};

		if (!upstream.ok || !payload.routes?.length) {
			return json({
				ok: false,
				fallbackToClientSdk: true,
				status: upstream.status,
				error: payload.error?.message || `Routes API error (${upstream.status})`
			});
		}

		const route = payload.routes[0];
		return json({
			ok: true,
			route: {
				duration: route.duration ?? '0s',
				distanceMeters: route.distanceMeters ?? 0,
				encodedPolyline: route.polyline?.encodedPolyline ?? '',
				legs: (route.legs ?? []).map((leg) => ({
					duration: leg.duration ?? '0s',
					distanceMeters: leg.distanceMeters ?? 0
				})),
				optimizedIntermediateWaypointIndex: route.optimizedIntermediateWaypointIndex ?? null
			}
		});
	} catch (err) {
		return json({
			ok: false,
			fallbackToClientSdk: true,
			error: err instanceof Error ? err.message : 'Failed to reach Routes API'
		});
	}
};
