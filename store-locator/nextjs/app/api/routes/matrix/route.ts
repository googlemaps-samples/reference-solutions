import { NextRequest, NextResponse } from 'next/server';
import { getServerGoogleMapsApiKey, missingApiKeyResponse } from '@/lib/server-gmp';
import type { TravelMode } from '@/lib/types';

const ROUTE_MATRIX_URL =
  'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix';
const FIELD_MASK =
  'originIndex,destinationIndex,status,condition,distanceMeters,duration,localizedValues';

interface MatrixRequestBody {
  origin?: { lat: number; lng: number };
  destinations?: Array<{ id: string; lat: number; lng: number }>;
  travelMode?: TravelMode;
}

const VALID_MODES = new Set<TravelMode>(['DRIVE', 'WALK', 'TRANSIT']);

export async function POST(request: NextRequest) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  let body: MatrixRequestBody;
  try {
    body = (await request.json()) as MatrixRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (
    !body.origin ||
    typeof body.origin.lat !== 'number' ||
    typeof body.origin.lng !== 'number'
  ) {
    return NextResponse.json(
      { error: 'Valid origin { lat, lng } is required.' },
      { status: 400 },
    );
  }

  const destinations = Array.isArray(body.destinations)
    ? body.destinations.filter(
        (d) =>
          typeof d?.id === 'string' &&
          typeof d?.lat === 'number' &&
          typeof d?.lng === 'number',
      )
    : [];

  if (destinations.length === 0) {
    return NextResponse.json({ elements: [] }, { status: 200 });
  }

  const travelMode: TravelMode =
    body.travelMode && VALID_MODES.has(body.travelMode)
      ? body.travelMode
      : 'DRIVE';

  const cappedDestinations = destinations.slice(0, 50);

  const payload: Record<string, unknown> = {
    origins: [
      {
        waypoint: {
          location: {
            latLng: {
              latitude: body.origin.lat,
              longitude: body.origin.lng,
            },
          },
        },
      },
    ],
    destinations: cappedDestinations.map((dest) => ({
      waypoint: {
        location: {
          latLng: {
            latitude: dest.lat,
            longitude: dest.lng,
          },
        },
      },
    })),
    travelMode,
    units: 'IMPERIAL',
    languageCode: 'en-US',
  };

  if (travelMode === 'DRIVE') {
    payload.routingPreference = 'TRAFFIC_AWARE';
  }

  try {
    const upstream = await fetch(ROUTE_MATRIX_URL, {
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
        {
          error: data?.error?.message ?? 'Routes Matrix computation failed',
          details: data,
        },
        { status: upstream.status },
      );
    }

    const rawElements = Array.isArray(data) ? data : [];
    const elements = rawElements.map((el) => {
      const idx =
        typeof el.destinationIndex === 'number' ? el.destinationIndex : -1;
      const dest = idx >= 0 && idx < cappedDestinations.length ? cappedDestinations[idx] : null;
      return {
        ...el,
        destinationId: dest?.id ?? null,
      };
    });

    return NextResponse.json({ elements }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Upstream Routes Matrix error',
      },
      { status: 502 },
    );
  }
}
