import { NextResponse } from 'next/server';
import { DENVER_BOULDER_VIEWPORT, getServerMapsApiKey } from '@/lib/gmp-server';

export const dynamic = 'force-dynamic';

interface AutocompleteRequestBody {
  input?: string;
  sessionToken?: string;
}

export async function POST(request: Request) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 503 },
    );
  }

  let body: AutocompleteRequestBody;
  try {
    body = (await request.json()) as AutocompleteRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const input = body.input?.trim();
  if (!input) {
    return NextResponse.json({ suggestions: [] });
  }

  try {
    const requestPayload: Record<string, unknown> = {
      input,
      locationBias: {
        rectangle: DENVER_BOULDER_VIEWPORT,
      },
    };
    if (body.sessionToken) {
      requestPayload.sessionToken = body.sessionToken;
    }

    const upstreamResponse = await fetch(
      'https://places.googleapis.com/v1/places:autocomplete',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat',
        },
        body: JSON.stringify(requestPayload),
        cache: 'no-store',
      },
    );

    const payload = await upstreamResponse.json();
    if (!upstreamResponse.ok) {
      return NextResponse.json(
        {
          error: payload?.error?.message ?? 'Places autocomplete request failed.',
          details: payload,
        },
        { status: upstreamResponse.status },
      );
    }

    return NextResponse.json(payload);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to reach Places Autocomplete API.' },
      { status: 502 },
    );
  }
}
