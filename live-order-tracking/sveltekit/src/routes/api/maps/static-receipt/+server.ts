import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getServerGoogleMapsApiKey } from '#lib/server/apiKey';

export const GET: RequestHandler = async ({ url }) => {
	const apiKey = getServerGoogleMapsApiKey();
	if (!apiKey) {
		return json({ error: 'Google Maps API key is not configured on the server.' }, { status: 503 });
	}

	const originLat = Number(url.searchParams.get('originLat'));
	const originLng = Number(url.searchParams.get('originLng'));
	const destLat = Number(url.searchParams.get('destLat'));
	const destLng = Number(url.searchParams.get('destLng'));
	const enc = url.searchParams.get('enc')?.trim() ?? '';

	if (
		!Number.isFinite(originLat) ||
		!Number.isFinite(originLng) ||
		!Number.isFinite(destLat) ||
		!Number.isFinite(destLng)
	) {
		return json({ error: 'Valid origin and destination coordinates are required.' }, { status: 400 });
	}

	const params = new URLSearchParams({
		size: '600x260',
		scale: '2',
		maptype: 'roadmap',
		format: 'png',
		key: apiKey
	});

	params.append('markers', `size:mid|color:0x0F766E|label:K|${originLat},${originLng}`);
	params.append('markers', `size:mid|color:0xEA580C|label:D|${destLat},${destLng}`);

	if (enc) {
		params.append('path', `weight:4|color:0x0F766Eff|enc:${enc}`);
	} else {
		params.append('path', `weight:4|color:0x0F766Eff|${originLat},${originLng}|${destLat},${destLng}`);
	}

	const staticMapUrl = `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
	const upstream = await fetch(staticMapUrl);

	if (!upstream.ok) {
		return json(
			{ error: `Maps Static API returned status ${upstream.status}.` },
			{ status: upstream.status || 502 }
		);
	}

	const imageBytes = await upstream.arrayBuffer();
	return new Response(imageBytes, {
		status: 200,
		headers: {
			'Content-Type': upstream.headers.get('content-type') ?? 'image/png',
			'Cache-Control': 'private, max-age=300',
			'X-Content-Type-Options': 'nosniff',
			'X-Frame-Options': 'SAMEORIGIN'
		}
	});
};
