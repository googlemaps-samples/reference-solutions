import { NextRequest, NextResponse } from 'next/server';

const ROUTES_COMPUTE_URL =
  'https://routes.googleapis.com/directions/v2:computeRoutes';
const ROUTES_FIELD_MASK =
  'routes.optimizedIntermediateWaypointIndex,routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.legs.distanceMeters,routes.legs.duration,routes.legs.startLocation,routes.legs.endLocation';

interface LatLngInput {
  lat: number;
  lng: number;
}

interface ComputeRoutesRequestBody {
  origin?: LatLngInput;
  destination?: LatLngInput;
  intermediates?: LatLngInput[];
}

function isValidLatLng(point: unknown): point is LatLngInput {
  if (!point || typeof point !== 'object') return false;
  const p = point as Record<string, unknown>;
  return (
    typeof p.lat === 'number' &&
    Number.isFinite(p.lat) &&
    p.lat >= -90 &&
    p.lat <= 90 &&
    typeof p.lng === 'number' &&
    Number.isFinite(p.lng) &&
    p.lng >= -180 &&
    p.lng <= 180
  );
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

  let body: ComputeRoutesRequestBody;
  try {
    body = (await request.json()) as ComputeRoutesRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  if (!isValidLatLng(body.origin) || !isValidLatLng(body.destination)) {
    return NextResponse.json(
      { error: 'Valid origin and destination lat/lng coordinates are required.' },
      { status: 400 }
    );
  }

  const intermediates = Array.isArray(body.intermediates)
    ? body.intermediates.filter(isValidLatLng)
    : [];

  if (intermediates.length > 25) {
    return NextResponse.json(
      { error: 'Maximum of 25 intermediate waypoints supported.' },
      { status: 400 }
    );
  }

  const payload = {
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
    intermediates: intermediates.map((point) => ({
      location: {
        latLng: {
          latitude: point.lat,
          longitude: point.lng,
        },
      },
    })),
    travelMode: 'DRIVE',
    routingPreference: 'TRAFFIC_AWARE',
    optimizeWaypointOrder: intermediates.length > 1,
  };

  try {
    const upstreamResponse = await fetch(ROUTES_COMPUTE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': ROUTES_FIELD_MASK,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    const data = (await upstreamResponse.json()) as {
      routes?: Array<{
        optimizedIntermediateWaypointIndex?: number[];
        distanceMeters?: number;
        duration?: string;
        polyline?: { encodedPolyline?: string };
        legs?: Array<{
          distanceMeters?: number;
          duration?: string;
          startLocation?: unknown;
          endLocation?: unknown;
        }>;
      }>;
      error?: { message?: string; status?: string };
    };

    if (!upstreamResponse.ok) {
      return NextResponse.json(
        {
          error: data.error?.message || 'Routes API computeRoutes failed.',
          upstreamStatus: upstreamResponse.status,
          statusCode: data.error?.status || 'UPSTREAM_ERROR',
        },
        { status: upstreamResponse.status }
      );
    }

    const route = data.routes?.[0];
    if (!route) {
      return NextResponse.json(
        { error: 'No drivable route found between the specified audit sites.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ route });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Unexpected error calling Routes API v2.',
      },
      { status: 502 }
    );
  }
}
