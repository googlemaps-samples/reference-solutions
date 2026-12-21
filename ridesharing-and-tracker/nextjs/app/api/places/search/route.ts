import { NextRequest, NextResponse } from 'next/server';

const PLACES_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
const PLACES_FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location';

interface PlacesSearchRequestBody {
  textQuery?: string;
}

interface UpstreamPlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
}

export async function POST(request: NextRequest) {
  const apiKey =
    process.env['GOOGLE_MAPS_API_KEY'] ||
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'];

  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 503 },
    );
  }

  let body: PlacesSearchRequestBody;
  try {
    body = (await request.json()) as PlacesSearchRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const textQuery = body.textQuery?.trim();
  if (!textQuery) {
    return NextResponse.json({ error: 'textQuery is required.' }, { status: 400 });
  }

  try {
    const upstreamRes = await fetch(PLACES_SEARCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': PLACES_FIELD_MASK,
      },
      body: JSON.stringify({
        textQuery,
        pageSize: 3,
        regionCode: 'US',
        locationBias: {
          circle: {
            center: { latitude: 34.0522, longitude: -118.2437 },
            radius: 45000.0,
          },
        },
      }),
      cache: 'no-store',
    });

    const data = (await upstreamRes.json()) as {
      places?: UpstreamPlace[];
      error?: { message?: string };
    };

    if (!upstreamRes.ok) {
      return NextResponse.json(
        {
          error:
            data.error?.message ||
            `Places API upstream error (${upstreamRes.status})`,
        },
        { status: upstreamRes.status },
      );
    }

    const places = (data.places ?? [])
      .filter(
        (p) =>
          typeof p.location?.latitude === 'number' &&
          typeof p.location?.longitude === 'number',
      )
      .map((p) => ({
        id: p.id ?? '',
        displayName: p.displayName?.text ?? textQuery,
        formattedAddress: p.formattedAddress ?? '',
        location: {
          lat: p.location!.latitude!,
          lng: p.location!.longitude!,
        },
      }));

    return NextResponse.json({ places });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to reach Places API.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
