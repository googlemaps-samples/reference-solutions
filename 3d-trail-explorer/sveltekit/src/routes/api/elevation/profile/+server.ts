import type { RequestHandler } from './$types';
import { getServerGoogleMapsApiKey, secureJson } from '#lib/server/mapsKey.ts';

const ELEVATION_API_URL = 'https://maps.googleapis.com/maps/api/elevation/json';

interface LatLngInput {
	lat?: unknown;
	lng?: unknown;
}

interface ElevationRequestBody {
	path?: unknown;
	samples?: unknown;
	locations?: unknown;
}

function parseCoords(list: unknown): Array<{ lat: number; lng: number }> | null {
	if (!Array.isArray(list) || list.length === 0 || list.length > 512) {
		return null;
	}
	const parsed: Array<{ lat: number; lng: number }> = [];
	for (const item of list) {
		const candidate = item as LatLngInput;
		if (
			typeof candidate?.lat !== 'number' ||
			typeof candidate?.lng !== 'number' ||
			!Number.isFinite(candidate.lat) ||
			!Number.isFinite(candidate.lng)
		) {
			return null;
		}
		parsed.push({ lat: candidate.lat, lng: candidate.lng });
	}
	return parsed;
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

	let body: ElevationRequestBody;
	try {
		body = (await request.json()) as ElevationRequestBody;
	} catch {
		return secureJson({ error: 'Invalid JSON request body' }, 400);
	}

	const params = new URLSearchParams({ key: apiKey });

	if (body.path !== undefined) {
		const pathCoords = parseCoords(body.path);
		if (!pathCoords || pathCoords.length < 2) {
			return secureJson({ error: 'path must be an array of at least 2 lat/lng points' }, 400);
		}
		const samples =
			typeof body.samples === 'number' &&
			Number.isFinite(body.samples) &&
			body.samples >= 2 &&
			body.samples <= 256
				? Math.floor(body.samples)
				: 48;

		params.set('path', pathCoords.map((p) => `${p.lat},${p.lng}`).join('|'));
		params.set('samples', String(samples));
	} else if (body.locations !== undefined) {
		const locCoords = parseCoords(body.locations);
		if (!locCoords) {
			return secureJson({ error: 'locations must be a non-empty array of lat/lng points' }, 400);
		}
		params.set('locations', locCoords.map((p) => `${p.lat},${p.lng}`).join('|'));
	} else {
		return secureJson({ error: 'Either path or locations must be provided' }, 400);
	}

	try {
		const upstreamResponse = await fetch(`${ELEVATION_API_URL}?${params.toString()}`);
		const payload = await upstreamResponse.json();

		if (!upstreamResponse.ok || (payload.status && payload.status !== 'OK')) {
			return secureJson(
				{
					error: payload?.error_message || `Elevation API status: ${payload?.status ?? upstreamResponse.status}`,
					status: payload?.status ?? 'ERROR'
				},
				upstreamResponse.ok ? 502 : upstreamResponse.status
			);
		}

		const results = Array.isArray(payload.results)
			? payload.results.map(
					(item: {
						elevation: number;
						location: { lat: number; lng: number };
						resolution: number;
					}) => ({
						elevation: item.elevation,
						location: item.location,
						resolution: item.resolution
					})
				)
			: [];

		return secureJson({ results, status: 'OK' });
	} catch (err) {
		return secureJson(
			{ error: err instanceof Error ? err.message : 'Upstream Elevation API error' },
			502
		);
	}
};
