import { NextRequest, NextResponse } from 'next/server';
import {
  getServerGoogleMapsApiKey,
  isValidLatLng,
} from '@/lib/gmp-server';
import { normalizeRestPlace } from '@/lib/polyline';
import type { RawPlacesApiPlace, ServiceProvider } from '@/lib/types';

export const dynamic = 'force-dynamic';

const PLACES_FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.primaryType,places.types,places.regularOpeningHours,places.evChargeOptions,places.nationalPhoneNumber,places.googleMapsUri';

const TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';

interface TextSearchBody {
  textQuery?: string;
  lat?: number;
  lng?: number;
  radiusMeters?: number;
}

export async function POST(req: NextRequest) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.', code: 'MISSING_API_KEY' },
      { status: 500 },
    );
  }

  let body: TextSearchBody;
  try {
    body = (await req.json()) as TextSearchBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const textQuery = (body.textQuery ?? '').trim();
  if (!textQuery) {
    return NextResponse.json({ error: 'textQuery is required.' }, { status: 400 });
  }

  const lat = typeof body.lat === 'number' ? body.lat : 47.6062;
  const lng = typeof body.lng === 'number' ? body.lng : -122.3321;
  if (!isValidLatLng(lat, lng)) {
    return NextResponse.json({ error: 'Invalid lat/lng bias coordinates.' }, { status: 400 });
  }

  const clampedRadius = Math.min(Math.max(Number(body.radiusMeters) || 10000, 1000), 20000);

  try {
    const referer = req.headers.get('referer');
    const upstreamRes = await fetch(TEXT_SEARCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': PLACES_FIELD_MASK,
        ...(referer ? { Referer: referer } : {}),
      },
      body: JSON.stringify({
        textQuery,
        pageSize: 15,
        locationBias: {
          circle: {
            center: { latitude: lat, longitude: lng },
            radius: clampedRadius,
          },
        },
      }),
      cache: 'no-store',
    });

    if (!upstreamRes.ok) {
      const errText = await upstreamRes.text().catch(() => '');
      return NextResponse.json(
        {
          error: `Places Text Search failed (${upstreamRes.status}): ${errText.slice(0, 240)}`,
          code: upstreamRes.status === 403 ? 'UPSTREAM_FORBIDDEN' : 'UPSTREAM_ERROR',
        },
        { status: upstreamRes.status },
      );
    }

    const data = (await upstreamRes.json()) as { places?: RawPlacesApiPlace[] };
    const places = (data.places ?? [])
      .map((p) => normalizeRestPlace(p))
      .filter((p): p is ServiceProvider => p !== null);

    return NextResponse.json({ places });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
