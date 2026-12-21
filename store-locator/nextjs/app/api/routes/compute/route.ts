import { NextRequest, NextResponse } from 'next/server';
import { getServerGoogleMapsApiKey, missingApiKeyResponse } from '@/lib/server-gmp';
import type { TravelMode } from '@/lib/types';

const COMPUTE_ROUTES_URL =
  'https://routes.googleapis.com/directions/v2:computeRoutes';
const FIELD_MASK =
  'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.legs.duration,routes.legs.distanceMeters,routes.localizedValues';

interface ComputeRouteBody {
  origin?: { lat: number; lng: number };
  destination?: { lat: number; lng: number };
  travelMode?: TravelMode;
}

const VALID_MODES = new Set<TravelMode>(['DRIVE', 'WALK', 'TRANSIT']);

export async function POST(request: NextRequest) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  let body: ComputeRouteBody;
  try {
    body = (await request.json()) as ComputeRouteBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (
    !body.origin ||
    typeof body.origin.lat !== 'number' ||
    typeof body.origin.lng !== 'number' ||
    !body.destination ||
    typeof body.destination.lat !== 'number' ||
    typeof body.destination.lng !== 'number'
  ) {
    return NextResponse.json(
      { error: 'Valid origin and destination { lat, lng } are required.' },
      { status: 400 },
    );
  }

  const travelMode: TravelMode =
    body.travelMode && VALID_MODES.has(body.travelMode)
      ? body.travelMode
      : 'DRIVE';

  const payload: Record<string, unknown> = {
    origin: {
      location: {
        latLng: {
          latitude: body.origin.lat,
          longitude: body.origin.lng,
        },
      },
    },
    destination: {
      location: {
        latLng: {
          latitude: body.destination.lat,
          longitude: body.destination.lng,
        },
      },
    },
    travelMode,
    polylineQuality: 'HIGH_QUALITY',
    units: 'IMPERIAL',
    languageCode: 'en-US',
  };

  if (travelMode === 'DRIVE') {
    payload.routingPreference = 'TRAFFIC_AWARE';
  }

  try {
    const upstream = await fetch(COMPUTE_ROUTES_URL, {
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
          error: data?.error?.message ?? 'Compute Routes failed',
          details: data,
        },
        { status: upstream.status },
      );
    }

    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Upstream Compute Routes error',
      },
      { status: 502 },
    );
  }
}
