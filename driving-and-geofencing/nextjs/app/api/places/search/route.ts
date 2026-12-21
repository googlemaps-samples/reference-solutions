import { NextRequest, NextResponse } from 'next/server';

const PLACES_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
const PLACES_FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location,places.primaryTypeDisplayName';

interface PlacesSearchRequestBody {
  textQuery?: string;
  maxResultCount?: number;
  center?: { lat?: number; lng?: number };
}

interface UpstreamPlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  primaryTypeDisplayName?: { text?: string };
}

export async function POST(request: NextRequest) {
  const apiKey =
    process.env['GOOGLE_MAPS_API_KEY'] ||
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ||
    '';

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'Missing Google Maps API key. Configure NEXT_PUBLIC_GOOGLE_MAPS_API_KEY or GOOGLE_MAPS_API_KEY in .env.local.',
      },
      { status: 500 }
    );
  }

  let body: PlacesSearchRequestBody = {};
  try {
    body = (await request.json()) as PlacesSearchRequestBody;
  } catch {
    body = {};
  }

  const rawQuery = typeof body.textQuery === 'string' ? body.textQuery.trim() : '';
  const textQuery = (rawQuery || 'retail stores in Austin, TX').slice(0, 200);
  const maxResultCount =
    typeof body.maxResultCount === 'number' &&
    body.maxResultCount >= 1 &&
    body.maxResultCount <= 10
      ? Math.floor(body.maxResultCount)
      : 6;

  const centerLat =
    typeof body.center?.lat === 'number' && Number.isFinite(body.center.lat)
      ? body.center.lat
      : 30.2672;
  const centerLng =
    typeof body.center?.lng === 'number' && Number.isFinite(body.center.lng)
      ? body.center.lng
      : -97.7431;

  try {
    const upstreamResponse = await fetch(PLACES_SEARCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': PLACES_FIELD_MASK,
      },
      body: JSON.stringify({
        textQuery,
        maxResultCount,
        locationBias: {
          circle: {
            center: {
              latitude: centerLat,
              longitude: centerLng,
            },
            radius: 15000.0,
          },
        },
      }),
      cache: 'no-store',
    });

    const data = (await upstreamResponse.json()) as {
      places?: UpstreamPlace[];
      error?: { message?: string; status?: string };
    };

    if (!upstreamResponse.ok) {
      return NextResponse.json(
        {
          error: data.error?.message || 'Places API Text Search failed.',
          upstreamStatus: upstreamResponse.status,
          statusCode: data.error?.status || 'UPSTREAM_ERROR',
        },
        { status: upstreamResponse.status }
      );
    }

    const places = (data.places ?? [])
      .filter(
        (place) =>
          typeof place.location?.latitude === 'number' &&
          typeof place.location?.longitude === 'number'
      )
      .map((place, idx) => ({
        id: place.id || `place-${idx}`,
        name: place.displayName?.text || `Austin Audit Site #${idx + 1}`,
        address: place.formattedAddress || 'Austin, TX',
        category: place.primaryTypeDisplayName?.text || 'Retail Site',
        location: {
          lat: place.location!.latitude!,
          lng: place.location!.longitude!,
        },
      }));

    return NextResponse.json({ places });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Unexpected error calling Places API Text Search.',
      },
      { status: 502 }
    );
  }
}
