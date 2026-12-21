import { NextResponse } from 'next/server';
import { normalizePlace, type RawPlaceResponse } from '@/lib/places-utils';
import { getServerGoogleMapsApiKey, SECURITY_HEADERS } from '@/lib/server-api-key';

export const dynamic = 'force-dynamic';

const DETAILS_FIELD_MASK =
  'id,displayName,formattedAddress,location,primaryType,primaryTypeDisplayName,types,rating,userRatingCount,priceLevel,regularOpeningHours,reviews,photos,websiteUri,internationalPhoneNumber,googleMapsUri';

const VALID_PLACE_ID = /^[A-Za-z0-9_-]{4,256}$/;

export async function GET(request: Request) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 500, headers: SECURITY_HEADERS }
    );
  }

  const { searchParams } = new URL(request.url);
  const placeId = searchParams.get('placeId')?.trim() ?? '';

  if (!VALID_PLACE_ID.test(placeId)) {
    return NextResponse.json(
      { error: 'Invalid or missing placeId query parameter.' },
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  try {
    const upstream = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=en&regionCode=GB`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': DETAILS_FIELD_MASK,
        },
        cache: 'no-store',
      }
    );

    if (!upstream.ok) {
      const errorText = await upstream.text();
      return NextResponse.json(
        { error: `Place details failed (${upstream.status}): ${errorText}` },
        { status: upstream.status, headers: SECURITY_HEADERS }
      );
    }

    const raw = (await upstream.json()) as RawPlaceResponse;
    const place = normalizePlace(raw, undefined, true);
    if (!place) {
      return NextResponse.json(
        { error: 'Place details response missing required fields.' },
        { status: 502, headers: SECURITY_HEADERS }
      );
    }

    return NextResponse.json({ place }, { status: 200, headers: SECURITY_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      { status: 500, headers: SECURITY_HEADERS }
    );
  }
}
