import { json } from '@sveltejs/kit';
import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
import type { RequestHandler } from './$types';

interface GoogleTimeZoneResponse {
	status: string;
	timeZoneId?: string;
	timeZoneName?: string;
	rawOffset?: number;
	dstOffset?: number;
	errorMessage?: string;
}

export const GET: RequestHandler = async ({ url }) => {
	const latParam = url.searchParams.get('lat');
	const lngParam = url.searchParams.get('lng');
	const timestampParam = url.searchParams.get('timestamp');

	const lat = Number(latParam);
	const lng = Number(lngParam);

	if (
		latParam === null ||
		lngParam === null ||
		Number.isNaN(lat) ||
		Number.isNaN(lng) ||
		lat < -90 ||
		lat > 90 ||
		lng < -180 ||
		lng > 180
	) {
		return json({ error: 'Valid lat and lng query parameters are required.' }, { status: 400 });
	}

	const apiKey = PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
	if (!apiKey || apiKey === 'your_google_maps_api_key_here') {
		return json(
			{ error: 'PUBLIC_GOOGLE_MAPS_API_KEY is not configured.', status: 'MISSING_KEY' },
			{ status: 503 }
		);
	}

	const timestamp =
		timestampParam && !Number.isNaN(Number(timestampParam))
			? Math.floor(Number(timestampParam))
			: Math.floor(Date.now() / 1000);

	const upstreamUrl = new URL('https://maps.googleapis.com/maps/api/timezone/json');
	upstreamUrl.searchParams.set('location', `${lat},${lng}`);
	upstreamUrl.searchParams.set('timestamp', String(timestamp));
	upstreamUrl.searchParams.set('language', 'en');
	upstreamUrl.searchParams.set('key', apiKey);

	try {
		const upstreamRes = await fetch(upstreamUrl.toString());
		if (!upstreamRes.ok) {
			return json(
				{ error: `Time Zone API HTTP ${upstreamRes.status}`, status: 'UPSTREAM_ERROR' },
				{ status: 502 }
			);
		}
		const payload = (await upstreamRes.json()) as GoogleTimeZoneResponse;
		if (payload.status !== 'OK') {
			return json(
				{
					status: payload.status,
					error: payload.errorMessage ?? `Time Zone API returned ${payload.status}`
				},
				{ status: 200 }
			);
		}

		return json({
			status: payload.status,
			timeZoneId: payload.timeZoneId ?? '',
			timeZoneName: payload.timeZoneName ?? '',
			rawOffset: payload.rawOffset ?? 0,
			dstOffset: payload.dstOffset ?? 0
		});
	} catch (err) {
		return json(
			{
				status: 'NETWORK_ERROR',
				error: err instanceof Error ? err.message : 'Failed to reach Time Zone API.'
			},
			{ status: 502 }
		);
	}
};
