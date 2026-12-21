import { NextRequest, NextResponse } from 'next/server';
import { parseDurationSeconds } from '@/lib/delivery-config';

const ROUTES_COMPUTE_URL =
  'https://routes.googleapis.com/directions/v2:computeRoutes';

const FIELD_MASK =
  'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.legs.steps.navigationInstruction,routes.legs.steps.distanceMeters,routes.legs.steps.staticDuration';

interface ComputeRouteBody {
  origin?: { lat?: unknown; lng?: unknown };
  destination?: { lat?: unknown; lng?: unknown };
}

function isValidCoord(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export async function POST(request: NextRequest) {
  const apiKey =
    process.env['GOOGLE_MAPS_API_KEY'] ||
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'];

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'Server API key is not configured. Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY (or GOOGLE_MAPS_API_KEY) in .env.local.',
      },
      { status: 500 }
    );
  }

  let body: ComputeRouteBody;
  try {
    body = (await request.json()) as ComputeRouteBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  if (
    !body.origin ||
    !body.destination ||
    !isValidCoord(body.origin.lat) ||
    !isValidCoord(body.origin.lng) ||
    !isValidCoord(body.destination.lat) ||
    !isValidCoord(body.destination.lng)
  ) {
    return NextResponse.json(
      { error: 'Valid numeric origin and destination { lat, lng } coordinates are required.' },
      { status: 400 }
    );
  }

  const upstreamBody = {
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
    routingPreference: 'TRAFFIC_AWARE',
    polylineQuality: 'HIGH_QUALITY',
    polylineEncoding: 'ENCODED_POLYLINE',
    computeAlternativeRoutes: false,
    languageCode: 'en-US',
    units: 'METRIC',
  };

  try {
    const upstreamResponse = await fetch(ROUTES_COMPUTE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': FIELD_MASK,
      },
      body: JSON.stringify(upstreamBody),
      cache: 'no-store',
    });

    const payload = (await upstreamResponse.json()) as {
      routes?: Array<{
        distanceMeters?: number;
        duration?: string;
        polyline?: { encodedPolyline?: string };
        legs?: Array<{
          steps?: Array<{
            distanceMeters?: number;
            staticDuration?: string;
            navigationInstruction?: {
              instructions?: string;
              maneuver?: string;
            };
          }>;
        }>;
      }>;
      error?: { message?: string; status?: string };
    };

    if (!upstreamResponse.ok) {
      return NextResponse.json(
        {
          error:
            payload.error?.message ||
            `Routes API returned HTTP ${upstreamResponse.status}`,
          status: payload.error?.status || 'UPSTREAM_ERROR',
        },
        { status: upstreamResponse.status }
      );
    }

    const route = payload.routes?.[0];
    if (!route || !route.polyline?.encodedPolyline) {
      return NextResponse.json(
        { error: 'No drivable route found between origin and destination.' },
        { status: 404 }
      );
    }

    const distanceMeters = route.distanceMeters ?? 0;
    const duration = route.duration ?? '0s';
    const durationSeconds = parseDurationSeconds(duration);
    const steps = (route.legs?.[0]?.steps ?? []).map((step) => ({
      instruction:
        step.navigationInstruction?.instructions || 'Continue along route',
      maneuver: step.navigationInstruction?.maneuver,
      distanceMeters: step.distanceMeters ?? 0,
      staticDuration: step.staticDuration ?? '0s',
    }));

    return NextResponse.json({
      distanceMeters,
      duration,
      durationSeconds,
      encodedPolyline: route.polyline.encodedPolyline,
      steps,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to reach Routes API';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
