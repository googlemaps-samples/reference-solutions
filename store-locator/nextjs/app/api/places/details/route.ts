import { NextRequest, NextResponse } from 'next/server';
import { getServerGoogleMapsApiKey, missingApiKeyResponse } from '@/lib/server-gmp';

const FIELD_MASK =
  'id,displayName,formattedAddress,location,regularOpeningHours.weekdayDescriptions,rating,userRatingCount,nationalPhoneNumber';

export async function GET(request: NextRequest) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  const placeId = request.nextUrl.searchParams.get('placeId')?.trim() ?? '';
  if (!placeId || !/^[A-Za-z0-9_-]+$/.test(placeId)) {
    return NextResponse.json(
      { error: 'Valid placeId query parameter is required.' },
      { status: 400 },
    );
  }

  const sessionToken =
    request.nextUrl.searchParams.get('sessionToken')?.trim() ?? '';
  const query = sessionToken
    ? `?sessionToken=${encodeURIComponent(sessionToken)}&languageCode=en`
    : '?languageCode=en';

  const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}${query}`;

  try {
    const upstream = await fetch(url, {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': FIELD_MASK,
      },
      cache: 'no-store',
    });

    const data = await upstream.json();
    if (!upstream.ok) {
      return NextResponse.json(
        { error: data?.error?.message ?? 'Place Details failed', details: data },
        { status: upstream.status },
      );
    }

    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Upstream Place Details error',
      },
      { status: 502 },
    );
  }
}
