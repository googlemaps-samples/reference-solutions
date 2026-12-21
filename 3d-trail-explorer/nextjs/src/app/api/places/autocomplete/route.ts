import { NextRequest, NextResponse } from 'next/server';
import { getServerMapsApiKey } from '@/lib/server-api-key';

const PLACES_AUTOCOMPLETE_URL =
  'https://places.googleapis.com/v1/places:autocomplete';
const FIELD_MASK =
  'suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat';

interface AutocompleteRequestBody {
  input?: string;
  sessionToken?: string;
}

export async function POST(request: NextRequest) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'Google Maps API key is not configured. Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY or GOOGLE_MAPS_API_KEY in .env.local.',
        suggestions: [],
      },
      { status: 503 }
    );
  }

  let body: AutocompleteRequestBody;
  try {
    body = (await request.json()) as AutocompleteRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.', suggestions: [] },
      { status: 400 }
    );
  }

  const input = typeof body.input === 'string' ? body.input.trim() : '';
  if (input.length < 2) {
    return NextResponse.json({ suggestions: [] });
  }

  const upstreamPayload: Record<string, unknown> = {
    input,
    locationBias: {
      circle: {
        center: { latitude: 38.9542, longitude: -120.1103 },
        radius: 40000.0,
      },
    },
  };

  if (typeof body.sessionToken === 'string' && body.sessionToken.trim()) {
    upstreamPayload.sessionToken = body.sessionToken.trim();
  }

  try {
    const upstreamRes = await fetch(PLACES_AUTOCOMPLETE_URL, {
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
      suggestions?: unknown[];
      error?: { message?: string };
    };

    if (!upstreamRes.ok) {
      return NextResponse.json(
        {
          error:
            data?.error?.message ??
            `Places Autocomplete failed with status ${upstreamRes.status}`,
          suggestions: [],
        },
        { status: upstreamRes.status }
      );
    }

    return NextResponse.json({
      suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Failed to reach Places Autocomplete API.';
    return NextResponse.json({ error: message, suggestions: [] }, { status: 502 });
  }
}
