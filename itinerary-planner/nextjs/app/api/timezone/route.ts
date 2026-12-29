import { NextRequest, NextResponse } from 'next/server';
import { getServerMapsApiKey } from '@/lib/server-maps';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 503 },
    );
  }

  const rawLat = request.nextUrl.searchParams.get('lat')?.trim() ?? '';
  const rawLng = request.nextUrl.searchParams.get('lng')?.trim() ?? '';
  const latParam = rawLat ? Number(rawLat) : Number.NaN;
  const lngParam = rawLng ? Number(rawLng) : Number.NaN;
  if (
    !Number.isFinite(latParam) ||
    !Number.isFinite(lngParam) ||
    latParam < -90 ||
    latParam > 90 ||
    lngParam < -180 ||
    lngParam > 180
  ) {
    return NextResponse.json({ error: 'Valid lat and lng query parameters are required.' }, { status: 400 });
  }

  const tsParam = Number(request.nextUrl.searchParams.get('timestamp'));
  const timestamp = Number.isFinite(tsParam) && tsParam > 0 ? Math.floor(tsParam) : Math.floor(Date.now() / 1000);
  const language = request.nextUrl.searchParams.get('language')?.trim() || 'en';

  const url = new URL('https://maps.googleapis.com/maps/api/timezone/json');
  url.searchParams.set('location', `${latParam},${lngParam}`);
  url.searchParams.set('timestamp', String(timestamp));
  url.searchParams.set('language', language);
  url.searchParams.set('key', apiKey);

  try {
    const upstream = await fetch(url.toString(), {
      method: 'GET',
      cache: 'no-store',
    });

    const data = await upstream.json();
    if (!upstream.ok || (data?.status && data.status !== 'OK')) {
      return NextResponse.json(
        {
          error: data?.errorMessage || `Time Zone API returned status ${data?.status || upstream.status}`,
          details: data,
        },
        { status: upstream.ok ? 502 : upstream.status },
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upstream Time Zone API request failed.' },
      { status: 502 },
    );
  }
}
