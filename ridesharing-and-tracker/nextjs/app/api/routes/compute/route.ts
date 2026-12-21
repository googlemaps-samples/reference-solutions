import { NextRequest, NextResponse } from 'next/server';

const ROUTES_COMPUTE_URL =
  'https://routes.googleapis.com/directions/v2:computeRoutes';
const ROUTES_FIELD_MASK =
  'routes.distanceMeters,routes.duration,routes.staticDuration,routes.polyline.encodedPolyline,routes.routeLabels,routes.travelAdvisory.fuelConsumptionMicroliters,routes.localizedValues';

type EmissionType = 'GASOLINE' | 'HYBRID' | 'ELECTRIC';

interface ComputeRouteBody {
  origin?: { lat?: number; lng?: number };
  destination?: { lat?: number; lng?: number };
  emissionType?: EmissionType;
  includeEco?: boolean;
}

const VALID_EMISSION_TYPES = new Set<EmissionType>([
  'GASOLINE',
  'HYBRID',
  'ELECTRIC',
]);

function isValidLatLng(
  pt?: { lat?: number; lng?: number },
): pt is { lat: number; lng: number } {
  return Boolean(
    pt &&
      typeof pt.lat === 'number' &&
      Number.isFinite(pt.lat) &&
      typeof pt.lng === 'number' &&
      Number.isFinite(pt.lng),
  );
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

  let body: ComputeRouteBody;
  try {
    body = (await request.json()) as ComputeRouteBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!isValidLatLng(body.origin) || !isValidLatLng(body.destination)) {
    return NextResponse.json(
      { error: 'Valid origin and destination lat/lng coordinates are required.' },
      { status: 400 },
    );
  }

  const emissionType: EmissionType =
    body.emissionType && VALID_EMISSION_TYPES.has(body.emissionType)
      ? body.emissionType
      : 'GASOLINE';
  const includeEco = body.includeEco !== false;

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
    travelMode: 'DRIVE',
    routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
    polylineQuality: 'HIGH_QUALITY',
    polylineEncoding: 'ENCODED_POLYLINE',
    units: 'IMPERIAL',
    languageCode: 'en-US',
  };

  if (includeEco) {
    payload['extraComputations'] = ['FUEL_CONSUMPTION'];
    payload['requestedReferenceRoutes'] = ['FUEL_EFFICIENT'];
    payload['routeModifiers'] = {
      vehicleInfo: {
        emissionType,
      },
    };
  }

  try {
    const upstreamRes = await fetch(ROUTES_COMPUTE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': ROUTES_FIELD_MASK,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    const data = (await upstreamRes.json()) as {
      routes?: unknown[];
      error?: { message?: string };
    };

    if (!upstreamRes.ok) {
      return NextResponse.json(
        {
          error:
            data.error?.message ||
            `Routes API upstream error (${upstreamRes.status})`,
        },
        { status: upstreamRes.status },
      );
    }

    return NextResponse.json({ routes: data.routes ?? [] });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to reach Routes API.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
