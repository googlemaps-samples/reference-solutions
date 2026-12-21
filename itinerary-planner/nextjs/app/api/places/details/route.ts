import { NextRequest, NextResponse } from 'next/server';
import { getServerMapsApiKey, PLACE_DETAILS_FIELD_MASK } from '@/lib/server-maps';

export const dynamic = 'force-dynamic';

const PLACE_ID_PATTERN = /^[A-Za-z0-9_-]{4,256}$/;

export async function GET(request: NextRequest) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 503 },
    );
  }

  const placeId = request.nextUrl.searchParams.get('placeId')?.trim() || '';
  if (!PLACE_ID_PATTERN.test(placeId)) {
    return NextResponse.json({ error: 'A valid placeId parameter is required.' }, { status: 400 });
  }

  const languageCode = request.nextUrl.searchParams.get('languageCode')?.trim() || 'en';

  try {
    const url = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`);
    url.searchParams.set('languageCode', languageCode);

    const upstream = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': PLACE_DETAILS_FIELD_MASK,
      },
      cache: 'no-store',
    });

    const data = await upstream.json();
    if (!upstream.ok) {
      return NextResponse.json(
        { error: data?.error?.message || 'Place Details request failed.', details: data },
        { status: upstream.status },
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upstream Place Details API failed.' },
      { status: 502 },
    );
  }
}
