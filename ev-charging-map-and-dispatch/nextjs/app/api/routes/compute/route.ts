import { NextRequest, NextResponse } from 'next/server';
import {
  getServerGoogleMapsApiKey,
  isValidLatLng,
} from '@/lib/gmp-server';
import {
  decodeEncodedPolyline,
  formatDistance,
  formatDuration,
  parseDurationSeconds,
} from '@/lib/polyline';
import type { ComputedRouteResult, LatLngLiteral, RouteStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

const COMPUTE_ROUTES_FIELD_MASK =
  'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.viewport,routes.legs.duration,routes.legs.distanceMeters,routes.legs.steps.navigationInstruction,routes.legs.steps.distanceMeters,routes.legs.steps.staticDuration';

const COMPUTE_ROUTES_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';

interface ComputeRouteBody {
  origin?: LatLngLiteral;
  destination?: LatLngLiteral;
}

interface RawComputeRoutesResponse {
  routes?: Array<{
    duration?: string;
    distanceMeters?: number;
    polyline?: { encodedPolyline?: string };
    viewport?: {
      low?: { latitude?: number; longitude?: number };
      high?: { latitude?: number; longitude?: number };
    };
    legs?: Array<{
      duration?: string;
      distanceMeters?: number;
      steps?: Array<{
        distanceMeters?: number;
        staticDuration?: string;
        navigationInstruction?: {
          maneuver?: string;
          instructions?: string;
        };
      }>;
    }>;
  }>;
}

export async function POST(req: NextRequest) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.', code: 'MISSING_API_KEY' },
      { status: 500 },
    );
  }

  let body: ComputeRouteBody;
  try {
    body = (await req.json()) as ComputeRouteBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const { origin, destination } = body;
  if (
    !origin ||
    !destination ||
    !isValidLatLng(origin.lat, origin.lng) ||
    !isValidLatLng(destination.lat, destination.lng)
  ) {
    return NextResponse.json(
      { error: 'Valid origin and destination coordinates are required.' },
      { status: 400 },
    );
  }

  try {
    const referer = req.headers.get('referer');
    const upstreamRes = await fetch(COMPUTE_ROUTES_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': COMPUTE_ROUTES_FIELD_MASK,
        ...(referer ? { Referer: referer } : {}),
      },
      body: JSON.stringify({
        origin: {
          location: {
            latLng: { latitude: origin.lat, longitude: origin.lng },
          },
        },
        destination: {
          location: {
            latLng: { latitude: destination.lat, longitude: destination.lng },
          },
        },
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE',
        polylineQuality: 'HIGH_QUALITY',
        polylineEncoding: 'ENCODED_POLYLINE',
        languageCode: 'en-US',
        units: 'METRIC',
      }),
      cache: 'no-store',
    });

    if (!upstreamRes.ok) {
      const errText = await upstreamRes.text().catch(() => '');
      return NextResponse.json(
        {
          error: `Compute Routes failed (${upstreamRes.status}): ${errText.slice(0, 240)}`,
          code: upstreamRes.status === 403 ? 'UPSTREAM_FORBIDDEN' : 'UPSTREAM_ERROR',
        },
        { status: upstreamRes.status },
      );
    }

    const data = (await upstreamRes.json()) as RawComputeRoutesResponse;
    const rawRoute = data.routes?.[0];
    if (!rawRoute) {
      return NextResponse.json(
        { error: 'No driving route found between the selected points.' },
        { status: 404 },
      );
    }

    const durationSeconds = parseDurationSeconds(rawRoute.duration) ?? 0;
    const distanceMeters = rawRoute.distanceMeters ?? 0;
    const encodedPolyline = rawRoute.polyline?.encodedPolyline ?? null;
    const path = encodedPolyline ? decodeEncodedPolyline(encodedPolyline) : [];

    const steps: RouteStep[] = (rawRoute.legs?.[0]?.steps ?? [])
      .filter((s) => Boolean(s.navigationInstruction?.instructions))
      .map((s) => ({
        instruction: s.navigationInstruction?.instructions ?? 'Continue',
        maneuver: s.navigationInstruction?.maneuver ?? null,
        distanceMeters: s.distanceMeters ?? 0,
        durationSeconds: parseDurationSeconds(s.staticDuration) ?? 0,
      }));

    const lowLat = rawRoute.viewport?.low?.latitude;
    const lowLng = rawRoute.viewport?.low?.longitude;
    const highLat = rawRoute.viewport?.high?.latitude;
    const highLng = rawRoute.viewport?.high?.longitude;

    const result: ComputedRouteResult = {
      distanceMeters,
      durationSeconds,
      distanceText: formatDistance(distanceMeters),
      durationText: formatDuration(durationSeconds),
      encodedPolyline,
      path,
      viewport:
        typeof lowLat === 'number' &&
        typeof lowLng === 'number' &&
        typeof highLat === 'number' &&
        typeof highLng === 'number'
          ? {
              low: { lat: lowLat, lng: lowLng },
              high: { lat: highLat, lng: highLng },
            }
          : null,
      steps,
    };

    return NextResponse.json({ route: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
