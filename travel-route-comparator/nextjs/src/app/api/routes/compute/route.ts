import { NextResponse } from 'next/server';
import { getServerMapsApiKey } from '@/lib/gmp-server';
import type { LatLngPoint, TravelMode } from '@/types/route';

export const dynamic = 'force-dynamic';

interface ComputeRoutesBody {
  origin?: LatLngPoint;
  destination?: LatLngPoint;
  travelMode?: TravelMode;
  avoidTolls?: boolean;
  avoidHighways?: boolean;
  ecoFriendly?: boolean;
}

const VALID_MODES = new Set<TravelMode>(['DRIVE', 'BICYCLE', 'WALK', 'TRANSIT']);

export async function POST(request: Request) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 503 },
    );
  }

  let body: ComputeRoutesBody;
  try {
    body = (await request.json()) as ComputeRoutesBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (
    !body.origin ||
    !body.destination ||
    typeof body.origin.lat !== 'number' ||
    typeof body.origin.lng !== 'number' ||
    typeof body.destination.lat !== 'number' ||
    typeof body.destination.lng !== 'number'
  ) {
    return NextResponse.json(
      { error: 'Valid origin and destination coordinates are required.' },
      { status: 400 },
    );
  }

  const travelMode: TravelMode =
    body.travelMode && VALID_MODES.has(body.travelMode) ? body.travelMode : 'BICYCLE';

  const requestBody: Record<string, unknown> = {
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
    computeAlternativeRoutes: true,
    polylineQuality:
      travelMode === 'BICYCLE' || travelMode === 'WALK' ? 'HIGH_QUALITY' : 'OVERVIEW',
    units: 'IMPERIAL',
    languageCode: 'en-US',
  };

  if (travelMode === 'DRIVE') {
    const ecoFriendly = Boolean(body.ecoFriendly);
    requestBody.routingPreference = 'TRAFFIC_AWARE_OPTIMAL';
    requestBody.routeModifiers = {
      avoidTolls: Boolean(body.avoidTolls),
      avoidHighways: Boolean(body.avoidHighways),
      ...(ecoFriendly ? { vehicleInfo: { emissionType: 'GASOLINE' } } : {}),
    };
    requestBody.extraComputations = ecoFriendly
      ? ['TOLLS', 'FUEL_CONSUMPTION']
      : ['TOLLS'];
    if (ecoFriendly) {
      requestBody.requestedReferenceRoutes = ['FUEL_EFFICIENT'];
    }
  }

  try {
    const upstreamResponse = await fetch(
      'https://routes.googleapis.com/directions/v2:computeRoutes',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'routes.routeLabels,routes.distanceMeters,routes.duration,routes.staticDuration,routes.polyline.encodedPolyline,routes.legs.distanceMeters,routes.legs.duration,routes.travelAdvisory.tollInfo,routes.travelAdvisory.fuelConsumptionMicroliters,routes.warnings,routes.localizedValues',
        },
        body: JSON.stringify(requestBody),
        cache: 'no-store',
      },
    );

    const payload = await upstreamResponse.json();
    if (!upstreamResponse.ok) {
      return NextResponse.json(
        {
          error: payload?.error?.message ?? 'Routes API computeRoutes request failed.',
          details: payload,
        },
        { status: upstreamResponse.status },
      );
    }

    return NextResponse.json(payload);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to reach Routes API.' },
      { status: 502 },
    );
  }
}
