import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { formatDistanceKm, formatDurationEta, type LatLngPoint } from '#lib/delivery';
import { getServerGoogleMapsApiKey } from '#lib/server/apiKey';

interface RestComputeRoutesResponse {
	routes?: Array<{
		distanceMeters?: number;
		duration?: string;
		staticDuration?: string;
		polyline?: { encodedPolyline?: string };
		legs?: Array<{
			steps?: Array<{
				distanceMeters?: number;
				staticDuration?: string;
				navigationInstruction?: { instructions?: string };
			}>;
		}>;
	}>;
	error?: { message?: string };
}

function parseProtoDurationMs(durationStr?: string): number {
	if (!durationStr) return 0;
	const seconds = Number.parseFloat(durationStr.replace('s', ''));
	return Number.isFinite(seconds) ? Math.round(seconds * 1000) : 0;
}

export const POST: RequestHandler = async ({ request }) => {
	const apiKey = getServerGoogleMapsApiKey();
	if (!apiKey) {
		return json({ error: 'Google Maps API key is not configured on the server.' }, { status: 503 });
	}

	let body: { origin?: LatLngPoint; destination?: LatLngPoint };
	try {
		body = (await request.json()) as { origin?: LatLngPoint; destination?: LatLngPoint };
	} catch {
		return json({ error: 'Invalid JSON request body.' }, { status: 400 });
	}

	const { origin, destination } = body;
	if (
		!origin ||
		!destination ||
		!Number.isFinite(origin.lat) ||
		!Number.isFinite(origin.lng) ||
		!Number.isFinite(destination.lat) ||
		!Number.isFinite(destination.lng)
	) {
		return json({ error: 'Valid origin and destination coordinates are required.' }, { status: 400 });
	}

	const upstream = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			'X-Goog-Api-Key': apiKey,
			'X-Goog-FieldMask':
				'routes.duration,routes.staticDuration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.legs.steps.navigationInstruction,routes.legs.steps.distanceMeters,routes.legs.steps.staticDuration'
		},
		body: JSON.stringify({
			origin: {
				location: { latLng: { latitude: origin.lat, longitude: origin.lng } }
			},
			destination: {
				location: { latLng: { latitude: destination.lat, longitude: destination.lng } }
			},
			travelMode: 'DRIVE',
			routingPreference: 'TRAFFIC_AWARE',
			polylineQuality: 'HIGH_QUALITY',
			polylineEncoding: 'ENCODED_POLYLINE',
			computeAlternativeRoutes: false
		})
	});

	const payload = (await upstream.json()) as RestComputeRoutesResponse;
	const route = payload.routes?.[0];
	if (!upstream.ok || !route?.polyline?.encodedPolyline) {
		return json(
			{ error: payload.error?.message ?? 'Routes API computeRoutes request failed.' },
			{ status: upstream.status || 502 }
		);
	}

	const distanceMeters = route.distanceMeters ?? 0;
	const durationMillis = parseProtoDurationMs(route.duration);
	const staticDurationMillis = parseProtoDurationMs(route.staticDuration) || durationMillis;

	const steps =
		route.legs?.[0]?.steps?.map((s) => ({
			instruction: s.navigationInstruction?.instructions ?? 'Continue along route',
			distanceMeters: s.distanceMeters ?? 0,
			durationSeconds: Math.round(parseProtoDurationMs(s.staticDuration) / 1000)
		})) ?? [];

	return json({
		distanceMeters,
		durationMillis,
		staticDurationMillis,
		formattedDistance: formatDistanceKm(distanceMeters),
		formattedEta: formatDurationEta(durationMillis),
		encodedPolyline: route.polyline.encodedPolyline,
		steps
	});
};
