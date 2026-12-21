import { NextResponse } from 'next/server';
import { getServerMapsApiKey } from '@/lib/gmp-server';
import { decodePolyline, encodePolyline } from '@/lib/polyline';
import type { LatLngPoint } from '@/types/route';

export const dynamic = 'force-dynamic';

interface ElevationRequestBody {
  encodedPolyline?: string;
  path?: LatLngPoint[];
  samples?: number;
}

export async function POST(request: Request) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 503 },
    );
  }

  let body: ElevationRequestBody;
  try {
    body = (await request.json()) as ElevationRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const samples = Math.min(Math.max(Number(body.samples ?? 64), 8), 128);
  let encodedForElevation = body.encodedPolyline?.trim() ?? '';

  if (encodedForElevation) {
    const decoded = decodePolyline(encodedForElevation);
    if (decoded.length > 350) {
      encodedForElevation = encodePolyline(decoded, 350);
    }
  } else if (Array.isArray(body.path) && body.path.length >= 2) {
    encodedForElevation = encodePolyline(body.path, 350);
  }

  if (!encodedForElevation) {
    return NextResponse.json(
      { error: 'Either encodedPolyline or path with >= 2 points is required.' },
      { status: 400 },
    );
  }

  const url = new URL('https://maps.googleapis.com/maps/api/elevation/json');
  url.searchParams.set('path', `enc:${encodedForElevation}`);
  url.searchParams.set('samples', String(samples));
  url.searchParams.set('key', apiKey);

  try {
    const upstreamResponse = await fetch(url.toString(), {
      method: 'GET',
      cache: 'no-store',
    });

    const payload = await upstreamResponse.json();
    if (!upstreamResponse.ok || payload?.status !== 'OK') {
      return NextResponse.json(
        {
          error:
            payload?.error_message ??
            `Elevation API returned status ${payload?.status ?? upstreamResponse.status}.`,
          status: payload?.status,
        },
        { status: upstreamResponse.ok ? 400 : upstreamResponse.status },
      );
    }

    const trimmedResults = Array.isArray(payload.results)
      ? payload.results.map(
          (item: {
            elevation: number;
            location: { lat: number; lng: number };
            resolution?: number;
          }) => ({
            elevation: item.elevation,
            location: item.location,
            resolution: item.resolution ?? 0,
          }),
        )
      : [];

    return NextResponse.json({
      status: 'OK',
      results: trimmedResults,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to reach Elevation API.' },
      { status: 502 },
    );
  }
}
