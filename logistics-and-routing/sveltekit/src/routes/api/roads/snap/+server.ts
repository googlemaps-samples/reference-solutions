import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getGmpApiKey, GMP_ATTRIBUTION_ID, isValidLatLng } from '#lib/server/gmpProxy';

interface SnapBody {
	points?: unknown[];
	interpolate?: boolean;
}

interface UpstreamSnappedPoint {
	location?: { latitude?: number; longitude?: number };
	originalIndex?: number;
	placeId?: string;
}

export const POST: RequestHandler = async ({ request }) => {
	let body: SnapBody;
	try {
		body = (await request.json()) as SnapBody;
	} catch {
		return json({ ok: false, error: 'Invalid JSON request body.' }, { status: 400 });
	}

	if (!Array.isArray(body.points) || body.points.length < 2 || body.points.length > 100) {
		return json(
			{ ok: false, error: 'Provide between 2 and 100 GPS coordinate points.' },
			{ status: 400 }
		);
	}

	const validPoints = body.points.filter(isValidLatLng);
	if (validPoints.length !== body.points.length) {
		return json({ ok: false, error: 'All GPS points must have valid lat/lng numbers.' }, { status: 400 });
	}

	const apiKey = getGmpApiKey();
	if (!apiKey) {
		return json({
			ok: false,
			error: 'PUBLIC_GOOGLE_MAPS_API_KEY is not configured.'
		});
	}

	const pathParam = validPoints.map((pt) => `${pt.lat},${pt.lng}`).join('|');
	const interpolate = body.interpolate !== false;
	const url = new URL('https://roads.googleapis.com/v1/snapToRoads');
	url.searchParams.set('path', pathParam);
	url.searchParams.set('interpolate', String(interpolate));
	url.searchParams.set('key', apiKey);

	try {
		const upstream = await fetch(url.toString(), {
			method: 'GET',
			headers: {
				'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID
			}
		});

		const payload = (await upstream.json()) as {
			snappedPoints?: UpstreamSnappedPoint[];
			warningMessage?: string;
			error?: { message?: string; status?: string };
		};

		if (!upstream.ok) {
			return json({
				ok: false,
				status: upstream.status,
				error: payload.error?.message || `Roads API error (${upstream.status})`
			});
		}

		const snappedPoints = (payload.snappedPoints ?? [])
			.filter(
				(sp) =>
					typeof sp.location?.latitude === 'number' &&
					typeof sp.location?.longitude === 'number' &&
					typeof sp.placeId === 'string'
			)
			.map((sp) => ({
				location: {
					lat: sp.location!.latitude!,
					lng: sp.location!.longitude!
				},
				originalIndex: sp.originalIndex,
				placeId: sp.placeId!
			}));

		return json({
			ok: true,
			snappedPoints,
			warningMessage: payload.warningMessage
		});
	} catch (err) {
		return json({
			ok: false,
			error: err instanceof Error ? err.message : 'Failed to reach Roads API'
		});
	}
};
