import { NextResponse } from 'next/server';
import { CORE_CATEGORIES, INITIAL_CENTER, SEARCH_RADIUS_METERS } from '@/lib/constants';
import { normalizePlace, type RawPlaceResponse } from '@/lib/places-utils';
import { getServerGoogleMapsApiKey, SECURITY_HEADERS } from '@/lib/server-api-key';
import type { CoreCategory, NormalizedPlace } from '@/types/neighborhood';

export const dynamic = 'force-dynamic';

const NEARBY_FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location,places.primaryType,places.primaryTypeDisplayName,places.types,places.rating,places.userRatingCount,places.priceLevel,places.regularOpeningHours,places.photos,places.googleMapsUri';

interface NearbyRequestBody {
  lat?: number;
  lng?: number;
  radiusMeters?: number;
  category?: 'all' | CoreCategory;
  categories?: CoreCategory[];
}

export async function POST(request: Request) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 500, headers: SECURITY_HEADERS }
    );
  }

  let body: NearbyRequestBody = {};
  try {
    body = (await request.json()) as NearbyRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  const lat = typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : INITIAL_CENTER.lat;
  const lng = typeof body.lng === 'number' && Number.isFinite(body.lng) ? body.lng : INITIAL_CENTER.lng;
  const radiusMeters =
    typeof body.radiusMeters === 'number' && Number.isFinite(body.radiusMeters)
      ? Math.min(Math.max(body.radiusMeters, 500), 50000)
      : SEARCH_RADIUS_METERS;

  const requestedCategories: CoreCategory[] =
    Array.isArray(body.categories) && body.categories.length > 0
      ? body.categories.filter((c): c is CoreCategory => CORE_CATEGORIES.includes(c))
      : body.category && body.category !== 'all' && CORE_CATEGORIES.includes(body.category)
        ? [body.category]
        : CORE_CATEGORIES;

  const targetCategories = requestedCategories.length > 0 ? requestedCategories : CORE_CATEGORIES;
  const perCategoryLimit = targetCategories.length === 1 ? 20 : 6;

  const fetchCategory = async (category: CoreCategory): Promise<NormalizedPlace[]> => {
    const upstream = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': NEARBY_FIELD_MASK,
      },
      body: JSON.stringify({
        includedTypes: [category],
        maxResultCount: perCategoryLimit,
        rankPreference: 'POPULARITY',
        languageCode: 'en',
        regionCode: 'GB',
        locationRestriction: {
          circle: {
            center: { latitude: lat, longitude: lng },
            radius: radiusMeters,
          },
        },
      }),
      cache: 'no-store',
    });

    if (!upstream.ok) {
      const errorText = await upstream.text();
      throw new Error(`Places searchNearby (${category}) failed (${upstream.status}): ${errorText}`);
    }

    const data = (await upstream.json()) as { places?: RawPlaceResponse[] };
    const places = Array.isArray(data.places) ? data.places : [];
    return places
      .map((raw) => normalizePlace(raw, category))
      .filter((p): p is NormalizedPlace => p !== null);
  };

  try {
    const settled = await Promise.allSettled(targetCategories.map(fetchCategory));
    const seen = new Set<string>();
    const combined: NormalizedPlace[] = [];
    const errors: string[] = [];

    for (const result of settled) {
      if (result.status === 'fulfilled') {
        for (const place of result.value) {
          if (!seen.has(place.id)) {
            seen.add(place.id);
            combined.push(place);
          }
        }
      } else {
        errors.push(result.reason instanceof Error ? result.reason.message : String(result.reason));
      }
    }

    if (combined.length === 0 && errors.length > 0) {
      return NextResponse.json(
        { error: errors[0], places: [] },
        { status: 502, headers: SECURITY_HEADERS }
      );
    }

    return NextResponse.json(
      {
        places: combined,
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
