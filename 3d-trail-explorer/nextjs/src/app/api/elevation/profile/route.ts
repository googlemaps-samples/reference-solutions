import { NextRequest, NextResponse } from 'next/server';
import { getServerMapsApiKey } from '@/lib/server-api-key';
import { buildElevationProfile, type RawElevationPoint } from '@/lib/trail-data';
import type { LatLngPoint } from '@/types/trail';

const ELEVATION_REST_URL = 'https://maps.googleapis.com/maps/api/elevation/json';

interface ElevationRequestBody {
  path?: LatLngPoint[];
  locations?: LatLngPoint[];
  samples?: number;
}

function isValidLatLngList(points: unknown): points is LatLngPoint[] {
  return (
    Array.isArray(points) &&
    points.length > 0 &&
    points.every(
      (pt) =>
        pt !== null &&
        typeof pt === 'object' &&
        typeof (pt as LatLngPoint).lat === 'number' &&
        typeof (pt as LatLngPoint).lng === 'number' &&
        Number.isFinite((pt as LatLngPoint).lat) &&
        Number.isFinite((pt as LatLngPoint).lng)
    )
  );
}

export async function POST(request: NextRequest) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'Google Maps API key is not configured. Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY or GOOGLE_MAPS_API_KEY in .env.local.',
        results: [],
      },
      { status: 503 }
    );
  }

  let body: ElevationRequestBody;
  try {
    body = (await request.json()) as ElevationRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.', results: [] },
      { status: 400 }
    );
  }

  const params = new URLSearchParams();
  let isPathMode = false;

  if (isValidLatLngList(body.path) && body.path.length >= 2) {
    isPathMode = true;
    const encodedPath = body.path.map((pt) => `${pt.lat},${pt.lng}`).join('|');
    const samples =
      typeof body.samples === 'number'
        ? Math.min(Math.max(Math.round(body.samples), 2), 256)
        : 48;
    params.set('path', encodedPath);
    params.set('samples', String(samples));
  } else if (isValidLatLngList(body.locations)) {
    const encodedLocations = body.locations
      .slice(0, 100)
      .map((pt) => `${pt.lat},${pt.lng}`)
      .join('|');
    params.set('locations', encodedLocations);
  } else {
    return NextResponse.json(
      {
        error:
          'Provide either a path array (at least 2 coordinates) or a locations array.',
        results: [],
      },
      { status: 400 }
    );
  }

  params.set('key', apiKey);

  try {
    const upstreamRes = await fetch(
      `${ELEVATION_REST_URL}?${params.toString()}`,
      {
        method: 'GET',
        cache: 'no-store',
      }
    );

    const data = (await upstreamRes.json()) as {
      status: string;
      error_message?: string;
      results?: RawElevationPoint[];
    };

    if (!upstreamRes.ok || data.status !== 'OK' || !Array.isArray(data.results)) {
      return NextResponse.json(
        {
          status: data.status ?? 'ERROR',
          error:
            data.error_message ??
            `Elevation API returned status ${data.status ?? upstreamRes.status}`,
          results: [],
        },
        { status: upstreamRes.ok ? 400 : upstreamRes.status }
      );
    }

    if (isPathMode) {
      const profile = buildElevationProfile(data.results);
      return NextResponse.json({
        status: data.status,
        results: data.results,
        samples: profile.samples,
        metrics: profile.metrics,
      });
    }

    return NextResponse.json({
      status: data.status,
      results: data.results,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to reach Elevation API.';
    return NextResponse.json({ error: message, results: [] }, { status: 502 });
  }
}
