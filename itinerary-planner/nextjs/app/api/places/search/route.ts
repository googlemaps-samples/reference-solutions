import { NextRequest, NextResponse } from 'next/server';
import { getServerMapsApiKey, PLACES_SEARCH_FIELD_MASK } from '@/lib/server-maps';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 503 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const textQuery = typeof body.textQuery === 'string' ? body.textQuery.trim() : '';
  if (!textQuery) {
    return NextResponse.json({ error: 'textQuery is required.' }, { status: 400 });
  }

  const payload: Record<string, unknown> = {
    textQuery,
    pageSize: typeof body.pageSize === 'number' ? Math.min(Math.max(body.pageSize, 1), 20) : 10,
    languageCode: typeof body.languageCode === 'string' ? body.languageCode : 'en',
  };

  if (typeof body.includedType === 'string' && body.includedType.trim()) {
    payload.includedType = body.includedType.trim();
  }
  if (body.locationBias && typeof body.locationBias === 'object') {
    payload.locationBias = body.locationBias;
  }

  try {
    const upstream = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': PLACES_SEARCH_FIELD_MASK,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    const data = await upstream.json();
    if (!upstream.ok) {
      return NextResponse.json(
        { error: data?.error?.message || 'Places Text Search request failed.', details: data },
        { status: upstream.status },
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upstream Places API request failed.' },
      { status: 502 },
    );
  }
}
