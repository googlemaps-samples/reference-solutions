import { NextRequest, NextResponse } from 'next/server';
import { getServerMapsApiKey } from '@/lib/server-api-key';

const PLACES_TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
const FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.googleMapsUri';

interface SearchRequestBody {
  textQuery?: string;
  pageSize?: number;
  locationBias?: {
    circle?: {
      center: { latitude: number; longitude: number };
      radius: number;
    };
  };
}

export async function POST(request: NextRequest) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'Google Maps API key is not configured. Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY or GOOGLE_MAPS_API_KEY in .env.local.',
        places: [],
      },
      { status: 503 }
    );
  }

  let body: SearchRequestBody;
  try {
    body = (await request.json()) as SearchRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.', places: [] },
      { status: 400 }
    );
  }

  const textQuery = typeof body.textQuery === 'string' ? body.textQuery.trim() : '';
  if (!textQuery) {
    return NextResponse.json(
      { error: 'textQuery is required.', places: [] },
      { status: 400 }
    );
  }

  const upstreamPayload = {
    textQuery,
    pageSize: typeof body.pageSize === 'number' ? Math.min(Math.max(body.pageSize, 1), 10) : 5,
    locationBias: body.locationBias ?? {
      circle: {
        center: { latitude: 38.9542, longitude: -120.1103 },
        radius: 35000.0,
      },
    },
  };

  try {
    const upstreamRes = await fetch(PLACES_TEXT_SEARCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': FIELD_MASK,
      },
      body: JSON.stringify(upstreamPayload),
      cache: 'no-store',
    });

    const data = (await upstreamRes.json()) as {
      places?: unknown[];
      error?: { message?: string };
    };

    if (!upstreamRes.ok) {
      return NextResponse.json(
        {
          error:
            data?.error?.message ??
            `Places Text Search failed with status ${upstreamRes.status}`,
          places: [],
        },
        { status: upstreamRes.status }
      );
    }

    return NextResponse.json({
      places: Array.isArray(data.places) ? data.places : [],
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to reach Places API.';
    return NextResponse.json({ error: message, places: [] }, { status: 502 });
  }
}
