import { NextResponse } from 'next/server';
import { DENVER_BOULDER_VIEWPORT, getServerMapsApiKey } from '@/lib/gmp-server';

export const dynamic = 'force-dynamic';

interface SearchRequestBody {
  textQuery?: string;
}

export async function POST(request: Request) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 503 },
    );
  }

  let body: SearchRequestBody;
  try {
    body = (await request.json()) as SearchRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const textQuery = body.textQuery?.trim();
  if (!textQuery) {
    return NextResponse.json({ error: 'textQuery is required.' }, { status: 400 });
  }

  try {
    const upstreamResponse = await fetch(
      'https://places.googleapis.com/v1/places:searchText',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'places.id,places.displayName,places.formattedAddress,places.location',
        },
        body: JSON.stringify({
          textQuery,
          pageSize: 5,
          locationBias: {
            rectangle: DENVER_BOULDER_VIEWPORT,
          },
        }),
        cache: 'no-store',
      },
    );

    const payload = await upstreamResponse.json();
    if (!upstreamResponse.ok) {
      return NextResponse.json(
        {
          error: payload?.error?.message ?? 'Places search request failed.',
          details: payload,
        },
        { status: upstreamResponse.status },
      );
    }

    return NextResponse.json(payload);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to reach Places API.' },
      { status: 502 },
    );
  }
}
