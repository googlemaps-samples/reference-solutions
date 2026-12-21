import { NextRequest, NextResponse } from 'next/server';
import { getServerGoogleMapsApiKey, missingApiKeyResponse } from '@/lib/server-gmp';

const PLACES_AUTOCOMPLETE_URL =
  'https://places.googleapis.com/v1/places:autocomplete';
const FIELD_MASK =
  'suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat';

interface AutocompleteRequestBody {
  input?: string;
  sessionToken?: string;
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

  let body: AutocompleteRequestBody;
  try {
    body = (await request.json()) as AutocompleteRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const input = typeof body.input === 'string' ? body.input.trim() : '';
  if (input.length < 2) {
    return NextResponse.json({ suggestions: [] }, { status: 200 });
  }

  const payload: Record<string, unknown> = {
    input,
    includedRegionCodes: ['us'],
    languageCode: 'en',
    locationBias: body.locationBias ?? {
      circle: {
        center: { latitude: 40.7549, longitude: -73.984 },
        radius: 25000.0,
      },
    },
  };

  if (typeof body.sessionToken === 'string' && body.sessionToken.trim()) {
    payload.sessionToken = body.sessionToken.trim();
  }

  try {
    const upstream = await fetch(PLACES_AUTOCOMPLETE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': FIELD_MASK,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    const data = await upstream.json();
    if (!upstream.ok) {
      return NextResponse.json(
        { error: data?.error?.message ?? 'Places Autocomplete failed', details: data },
        { status: upstream.status },
      );
    }

    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Upstream Places Autocomplete error',
      },
      { status: 502 },
    );
  }
}
