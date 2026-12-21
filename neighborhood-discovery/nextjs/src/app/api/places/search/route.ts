import { NextResponse } from 'next/server';
import { CORE_CATEGORIES, INITIAL_CENTER, SEARCH_RADIUS_METERS } from '@/lib/constants';
import { normalizePlace, type RawPlaceResponse } from '@/lib/places-utils';
import { getServerGoogleMapsApiKey, SECURITY_HEADERS } from '@/lib/server-api-key';
import type { CoreCategory, NormalizedPlace } from '@/types/neighborhood';

export const dynamic = 'force-dynamic';

const SEARCH_FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location,places.primaryType,places.primaryTypeDisplayName,places.types,places.rating,places.userRatingCount,places.priceLevel,places.regularOpeningHours,places.photos,places.googleMapsUri';

interface SearchRequestBody {
  query?: string;
  lat?: number;
  lng?: number;
  radiusMeters?: number;
  category?: 'all' | CoreCategory;
}

export async function POST(request: Request) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 500, headers: SECURITY_HEADERS }
    );
  }

  let body: SearchRequestBody = {};
  try {
    body = (await request.json()) as SearchRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  const textQuery = typeof body.query === 'string' ? body.query.trim() : '';
  if (!textQuery) {
    return NextResponse.json(
      { error: 'Missing required search query.' },
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  const lat = typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : INITIAL_CENTER.lat;
  const lng = typeof body.lng === 'number' && Number.isFinite(body.lng) ? body.lng : INITIAL_CENTER.lng;
  const radiusMeters =
    typeof body.radiusMeters === 'number' && Number.isFinite(body.radiusMeters)
      ? Math.min(Math.max(body.radiusMeters, 500), 50000)
      : SEARCH_RADIUS_METERS;

  const requestedCategory =
    body.category && body.category !== 'all' && CORE_CATEGORIES.includes(body.category)
      ? body.category
      : undefined;

  const payload: Record<string, unknown> = {
    textQuery,
    maxResultCount: 20,
    languageCode: 'en',
    regionCode: 'GB',
    locationBias: {
      circle: {
        center: { latitude: lat, longitude: lng },
        radius: radiusMeters,
      },
    },
  };

  if (requestedCategory) {
    payload.includedType = requestedCategory;
  }

  try {
    const upstream = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': SEARCH_FIELD_MASK,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    if (!upstream.ok) {
      const errorText = await upstream.text();
      return NextResponse.json(
        { error: `Places searchText failed (${upstream.status}): ${errorText}` },
        { status: upstream.status, headers: SECURITY_HEADERS }
      );
    }

    const data = (await upstream.json()) as { places?: RawPlaceResponse[] };
    const places = (Array.isArray(data.places) ? data.places : [])
      .map((raw) => normalizePlace(raw, requestedCategory))
      .filter((p): p is NormalizedPlace => p !== null);

    return NextResponse.json(
      {
        places,
        center: { lat, lng },
        radiusMeters,
      },
      { status: 200, headers: SECURITY_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      { status: 500, headers: SECURITY_HEADERS }
    );
  }
}
