import { NextRequest, NextResponse } from 'next/server';
import { getServerGoogleMapsApiKey, missingApiKeyResponse } from '@/lib/server-gmp';

const PLACES_SEARCH_TEXT_URL = 'https://places.googleapis.com/v1/places:searchText';
const FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location,places.types,places.primaryType,places.rating,places.userRatingCount,places.regularOpeningHours.weekdayDescriptions,places.businessStatus';

interface SearchRequestBody {
  textQuery?: string;
  maxResultCount?: number;
  locationBias?: {
    circle?: {
      center?: { latitude: number; longitude: number };
      radius?: number;
    };
  };
}

export async function POST(request: NextRequest) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  let body: SearchRequestBody = {};
  try {
    body = (await request.json()) as SearchRequestBody;
  } catch {
    body = {};
  }

  const textQuery =
    typeof body.textQuery === 'string' && body.textQuery.trim().length > 0
      ? body.textQuery.trim()
      : 'flagship retail store, espresso kiosk, and 24/7 ATM in Manhattan, New York';

  const maxResultCount =
    typeof body.maxResultCount === 'number' &&
    Number.isFinite(body.maxResultCount)
      ? Math.min(20, Math.max(1, Math.round(body.maxResultCount)))
      : 15;

  const locationBias = body.locationBias ?? {
    circle: {
      center: { latitude: 40.7549, longitude: -73.984 },
      radius: 7500.0,
    },
  };

  try {
    const upstream = await fetch(PLACES_SEARCH_TEXT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': FIELD_MASK,
      },
      body: JSON.stringify({
        textQuery,
        maxResultCount,
        locationBias,
        languageCode: 'en',
        regionCode: 'US',
      }),
      cache: 'no-store',
    });

    const data = await upstream.json();
    if (!upstream.ok) {
      return NextResponse.json(
        { error: data?.error?.message ?? 'Places Text Search failed', details: data },
        { status: upstream.status },
      );
    }

    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Upstream Places Search error',
      },
      { status: 502 },
    );
  }
}
