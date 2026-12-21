import { NextRequest, NextResponse } from 'next/server';
import type { ElevationSample } from '@/lib/types';

export const dynamic = 'force-dynamic';

const ELEVATION_API_URL = 'https://maps.googleapis.com/maps/api/elevation/json';

interface ElevationRequestBody {
  locations?: unknown;
}

interface UpstreamElevationResult {
  elevation?: number;
  location?: { lat?: number; lng?: number };
  resolution?: number;
}

export async function POST(req: NextRequest) {
  const apiKey =
    process.env['GOOGLE_MAPS_API_KEY'] || process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'];

  if (!apiKey || apiKey === 'your_google_maps_api_key_here') {
    return NextResponse.json(
      {
        status: 'UNCONFIGURED',
        results: [] as ElevationSample[],
        error: 'Google Maps API key is not configured on the server.',
      },
      {
        status: 503,
        headers: { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' },
      },
    );
  }

  let body: ElevationRequestBody;
  try {
    body = (await req.json()) as ElevationRequestBody;
  } catch {
    return NextResponse.json(
      { status: 'INVALID_REQUEST', results: [] as ElevationSample[], error: 'Invalid JSON payload.' },
      {
        status: 400,
        headers: { 'X-Content-Type-Options': 'nosniff' },
      },
    );
  }

  if (!Array.isArray(body.locations) || body.locations.length === 0 || body.locations.length > 64) {
    return NextResponse.json(
      {
        status: 'INVALID_REQUEST',
        results: [] as ElevationSample[],
        error: 'Provide between 1 and 64 valid lat/lng coordinate objects.',
      },
      {
        status: 400,
        headers: { 'X-Content-Type-Options': 'nosniff' },
      },
    );
  }

  const validLocations: Array<{ lat: number; lng: number }> = [];
  for (const item of body.locations) {
    if (
      item &&
      typeof item === 'object' &&
      typeof (item as { lat?: unknown }).lat === 'number' &&
      typeof (item as { lng?: unknown }).lng === 'number'
    ) {
      const { lat, lng } = item as { lat: number; lng: number };
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      ) {
        validLocations.push({ lat, lng });
      }
    }
  }

  if (validLocations.length === 0) {
    return NextResponse.json(
      {
        status: 'INVALID_REQUEST',
        results: [] as ElevationSample[],
        error: 'No valid coordinates supplied.',
      },
      {
        status: 400,
        headers: { 'X-Content-Type-Options': 'nosniff' },
      },
    );
  }

  const encodedLocations = validLocations
    .map((pt) => `${pt.lat.toFixed(6)},${pt.lng.toFixed(6)}`)
    .join('|');

  const params = new URLSearchParams({
    locations: encodedLocations,
    key: apiKey,
  });

  try {
    const upstreamRes = await fetch(`${ELEVATION_API_URL}?${params.toString()}`, {
      method: 'GET',
      cache: 'no-store',
    });

    if (!upstreamRes.ok) {
      return NextResponse.json(
        {
          status: 'UPSTREAM_ERROR',
          results: [] as ElevationSample[],
          error: `Elevation API returned HTTP ${upstreamRes.status}.`,
        },
        {
          status: 502,
          headers: { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' },
        },
      );
    }

    const payload = (await upstreamRes.json()) as {
      status?: string;
      results?: UpstreamElevationResult[];
      error_message?: string;
    };

    if (payload.status !== 'OK') {
      return NextResponse.json(
        {
          status: payload.status ?? 'ERROR',
          results: [] as ElevationSample[],
          error:
            payload.error_message ||
            `Elevation API status: ${payload.status ?? 'UNKNOWN'}. Enable Elevation API on your Google Cloud key.`,
        },
        {
          status: 200,
          headers: { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' },
        },
      );
    }

    const results: ElevationSample[] = (payload.results ?? [])
      .filter(
        (
          r,
        ): r is UpstreamElevationResult & {
          elevation: number;
          location: { lat: number; lng: number };
        } =>
          typeof r.elevation === 'number' &&
          typeof r.location?.lat === 'number' &&
          typeof r.location?.lng === 'number',
      )
      .map((r) => ({
        elevation: Number(r.elevation.toFixed(2)),
        location: {
          lat: r.location.lat,
          lng: r.location.lng,
        },
        resolution: typeof r.resolution === 'number' ? Number(r.resolution.toFixed(2)) : 0,
      }));

    return NextResponse.json(
      { status: 'OK', results },
      {
        status: 200,
        headers: { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' },
      },
    );
  } catch {
    return NextResponse.json(
      {
        status: 'NETWORK_ERROR',
        results: [] as ElevationSample[],
        error: 'Unable to reach Google Elevation API.',
      },
      {
        status: 502,
        headers: { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' },
      },
    );
  }
}
