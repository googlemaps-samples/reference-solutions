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

  const url = new URL('https://maps.googleapis.com/maps/api/elevation/json');
  url.searchParams.set('locations', `${coords.lat},${coords.lng}`);
  url.searchParams.set('key', apiKey);

  try {
    const upstreamRes = await fetch(url.toString(), { cache: 'no-store' });
    const data = await upstreamRes.json();

    if (!upstreamRes.ok || (data?.status && data.status !== 'OK')) {
      return withSecurityHeaders(
        NextResponse.json(
          {
            error: data?.error_message ?? `Elevation API returned status ${data?.status ?? upstreamRes.status}.`,
            status: data?.status,
          },
          { status: upstreamRes.ok ? 502 : upstreamRes.status },
        ),
      );
    }

    const first = Array.isArray(data?.results) ? data.results[0] : null;
    return withSecurityHeaders(
      NextResponse.json(
        {
          elevationMeters: typeof first?.elevation === 'number' ? first.elevation : null,
          resolutionMeters: typeof first?.resolution === 'number' ? first.resolution : null,
          results: data?.results ?? [],
        },
        { status: 200 },
      ),
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upstream Elevation API error.';
    return withSecurityHeaders(
      NextResponse.json({ error: message }, { status: 502 }),
    );
  }
}
