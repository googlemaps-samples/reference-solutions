import { NextRequest, NextResponse } from 'next/server';
import type { CivicPlace } from '@/lib/types';

export const dynamic = 'force-dynamic';

const PLACES_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
const PLACES_FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location,places.types';

interface PlacesSearchRequestBody {
  query?: unknown;
  pageSize?: unknown;
}

interface UpstreamPlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  types?: string[];
}

export async function POST(req: NextRequest) {
  const apiKey =
    process.env['GOOGLE_MAPS_API_KEY'] || process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'];

  if (!apiKey || apiKey === 'your_google_maps_api_key_here') {
    return NextResponse.json(
      {
        status: 'UNCONFIGURED',
        places: [] as CivicPlace[],
        error: 'Google Maps API key is not configured on the server.',
      },
      {
        status: 503,
        headers: { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' },
      },
    );
  }

  let body: PlacesSearchRequestBody;
  try {
    body = (await req.json()) as PlacesSearchRequestBody;
  } catch {
    return NextResponse.json(
      { status: 'INVALID_REQUEST', places: [] as CivicPlace[], error: 'Invalid JSON payload.' },
      {
        status: 400,
        headers: { 'X-Content-Type-Options': 'nosniff' },
      },
    );
  }

  const rawQuery = typeof body.query === 'string' ? body.query.trim() : '';
  if (!rawQuery || rawQuery.length > 160) {
    return NextResponse.json(
      {
        status: 'INVALID_REQUEST',
        places: [] as CivicPlace[],
        error: 'Query must be a non-empty string under 160 characters.',
      },
      {
        status: 400,
        headers: { 'X-Content-Type-Options': 'nosniff' },
      },
    );
  }

  const pageSize =
    typeof body.pageSize === 'number' && Number.isFinite(body.pageSize)
      ? Math.max(1, Math.min(12, Math.floor(body.pageSize)))
      : 6;

  try {
    const upstreamRes = await fetch(PLACES_SEARCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': PLACES_FIELD_MASK,
      },
      body: JSON.stringify({
        textQuery: rawQuery,
        pageSize,
        locationBias: {
          circle: {
            center: { latitude: 40.73061, longitude: -73.98661 },
            radius: 18000.0,
          },
        },
      }),
      cache: 'no-store',
    });

    if (!upstreamRes.ok) {
      return NextResponse.json(
        {
          status: 'UPSTREAM_ERROR',
          places: [] as CivicPlace[],
          error: `Places API returned HTTP ${upstreamRes.status}. Verify Places API (New) is enabled for your key.`,
        },
        {
          status: upstreamRes.status === 403 || upstreamRes.status === 401 ? 403 : 502,
          headers: { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' },
        },
      );
    }

    const payload = (await upstreamRes.json()) as { places?: UpstreamPlace[] };
    const places: CivicPlace[] = (payload.places ?? [])
      .filter(
        (p): p is UpstreamPlace & { id: string; location: { latitude: number; longitude: number } } =>
          typeof p.id === 'string' &&
          typeof p.location?.latitude === 'number' &&
          typeof p.location?.longitude === 'number',
      )
      .map((p) => ({
        id: p.id,
        displayName: p.displayName?.text ?? 'NYC Civic Hub',
        formattedAddress: p.formattedAddress ?? 'New York, NY',
        location: {
          lat: p.location.latitude,
          lng: p.location.longitude,
        },
        types: Array.isArray(p.types) ? p.types.slice(0, 3) : [],
      }));

    return NextResponse.json(
      { status: 'OK', places },
      {
        status: 200,
        headers: { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' },
      },
    );
  } catch {
    return NextResponse.json(
      {
        status: 'NETWORK_ERROR',
        places: [] as CivicPlace[],
        error: 'Unable to reach Google Places API.',
      },
      {
        status: 502,
        headers: { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' },
      },
    );
  }
}
