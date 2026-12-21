import { NextRequest, NextResponse } from 'next/server';
import { getServerGoogleMapsApiKey, parseLatLngParams, withSecurityHeaders } from '@/lib/server-api-key';

export async function GET(request: NextRequest) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return withSecurityHeaders(
      NextResponse.json(
        { error: 'Google Maps API key is not configured on the server.' },
        { status: 503 },
      ),
    );
  }

  const coords = parseLatLngParams(request.nextUrl.searchParams);
  if (!coords) {
    return withSecurityHeaders(
      NextResponse.json({ error: 'Valid lat and lng query parameters are required.' }, { status: 400 }),
    );
  }

  const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  url.searchParams.set('latlng', `${coords.lat},${coords.lng}`);
  url.searchParams.set('language', 'en');
  url.searchParams.set('key', apiKey);

  try {
    const upstreamRes = await fetch(url.toString(), { cache: 'no-store' });
    const data = await upstreamRes.json();

    if (!upstreamRes.ok || (data?.status && data.status !== 'OK' && data.status !== 'ZERO_RESULTS')) {
      return withSecurityHeaders(
        NextResponse.json(
          {
            error: data?.error_message ?? `Geocoding API returned status ${data?.status ?? upstreamRes.status}.`,
            status: data?.status,
          },
          { status: upstreamRes.ok ? 502 : upstreamRes.status },
        ),
      );
    }

    const topResult = Array.isArray(data?.results) ? data.results[0] : null;
    return withSecurityHeaders(
      NextResponse.json(
        {
          formattedAddress:
            topResult?.formatted_address ?? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`,
          placeId: topResult?.place_id ?? null,
          results: data?.results ?? [],
        },
        { status: 200 },
      ),
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upstream Geocoding API error.';
    return withSecurityHeaders(
      NextResponse.json({ error: message }, { status: 502 }),
    );
  }
}
