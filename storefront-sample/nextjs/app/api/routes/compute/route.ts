import { NextRequest, NextResponse } from 'next/server';
import {
  formatDistanceMeters,
  formatDurationSeconds,
  type RouteResult,
  type TravelModeKey,
} from '@/lib/clinic';

const ROUTES_COMPUTE_URL =
  'https://routes.googleapis.com/directions/v2:computeRoutes';

const ROUTES_FIELD_MASK = [
  'routes.duration',
  'routes.distanceMeters',
  'routes.polyline.encodedPolyline',
  'routes.localizedValues',
].join(',');

interface ComputeRoutesRequestBody {
  origin?: { lat?: number; lng?: number };
  destination?: { lat?: number; lng?: number };
  travelMode?: TravelModeKey;
}

interface UpstreamRoute {
  duration?: string;
  distanceMeters?: number;
  polyline?: { encodedPolyline?: string };
  localizedValues?: {
    distance?: { text?: string };
    duration?: { text?: string };
  };
}

function isValidCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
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

  let body: ComputeRoutesRequestBody;
  try {
    body = (await request.json()) as ComputeRoutesRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const originLat = body.origin?.lat;
  const originLng = body.origin?.lng;
  const destLat = body.destination?.lat;
  const destLng = body.destination?.lng;
  const travelMode: TravelModeKey =
    body.travelMode === 'TRANSIT' || body.travelMode === 'WALK'
      ? body.travelMode
      : 'DRIVE';

  if (
    !isValidCoord(originLat, originLng) ||
    !isValidCoord(destLat, destLng)
  ) {
    return NextResponse.json(
      { error: 'Valid origin and destination coordinates are required.' },
      { status: 400 },
    );
  }

  const upstreamPayload: Record<string, unknown> = {
    origin: {
      location: {
        latLng: { latitude: originLat, longitude: originLng },
      },
    },
    destination: {
      location: {
        latLng: { latitude: destLat, longitude: destLng },
      },
    },
    travelMode,
    computeAlternativeRoutes: false,
    languageCode: 'en-US',
    units: 'IMPERIAL',
  };

  // routingPreference: TRAFFIC_AWARE is only valid for DRIVE / TWO_WHEELER
  if (travelMode === 'DRIVE') {
    upstreamPayload.routingPreference = 'TRAFFIC_AWARE';
  }

  try {
    const upstreamRes = await fetch(ROUTES_COMPUTE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': ROUTES_FIELD_MASK,
      },
      body: JSON.stringify(upstreamPayload),
      cache: 'no-store',
    });

    if (!upstreamRes.ok) {
      const errorText = await upstreamRes.text();
      return NextResponse.json(
        {
          error: 'Routes API v2 computeRoutes failed.',
          status: upstreamRes.status,
          details: errorText.slice(0, 300),
        },
        { status: upstreamRes.status === 403 ? 403 : 502 },
      );
    }

    const data = (await upstreamRes.json()) as { routes?: UpstreamRoute[] };
    const route = data.routes?.[0];
    if (!route) {
      return NextResponse.json(
        { error: `No ${travelMode.toLowerCase()} route returned for these points.` },
        { status: 404 },
      );
    }

    const durationSeconds = route.duration
      ? Number.parseInt(route.duration.replace('s', ''), 10)
      : 0;
    const distanceMeters = route.distanceMeters ?? 0;

    const result: RouteResult = {
      travelMode,
      durationSeconds: Number.isFinite(durationSeconds) ? durationSeconds : 0,
      durationText:
        route.localizedValues?.duration?.text ??
        formatDurationSeconds(durationSeconds),
      distanceMeters,
      distanceText:
        route.localizedValues?.distance?.text ??
        formatDistanceMeters(distanceMeters),
      encodedPolyline: route.polyline?.encodedPolyline ?? '',
    };

    return NextResponse.json({ route: result });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Unexpected error calling Routes API v2.',
      },
      { status: 500 },
    );
  }
}
