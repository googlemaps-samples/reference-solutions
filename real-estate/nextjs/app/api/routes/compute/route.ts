import { NextRequest, NextResponse } from 'next/server';
import {
  formatDistanceMilesOrKm,
  formatDurationText,
  getServerMapsApiKey,
  parseDurationSeconds,
} from '@/lib/gmp-server';
import type { LatLngLiteral } from '@/types/real-estate';

const COMPUTE_ROUTES_ENDPOINT = 'https://routes.googleapis.com/directions/v2:computeRoutes';
const FIELD_MASK =
  'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.localizedValues';

interface ComputeRoutesResponse {
  routes?: Array<{
    duration?: string;
    distanceMeters?: number;
    polyline?: { encodedPolyline?: string };
    localizedValues?: {
      distance?: { text?: string };
      duration?: { text?: string };
    };
  }>;
  error?: { message?: string };
}

export async function POST(request: NextRequest) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 500 }
    );
  }

  let body: {
    origin?: LatLngLiteral;
    destination?: LatLngLiteral;
    travelMode?: 'DRIVE' | 'TRANSIT';
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (
    typeof body.origin?.lat !== 'number' ||
    typeof body.origin?.lng !== 'number' ||
    typeof body.destination?.lat !== 'number' ||
    typeof body.destination?.lng !== 'number'
  ) {
    return NextResponse.json(
      { error: 'Numeric origin and destination coordinates are required.' },
      { status: 400 }
    );
  }

  const travelMode = body.travelMode === 'TRANSIT' ? 'TRANSIT' : 'DRIVE';
  const payload: Record<string, unknown> = {
    origin: {
      location: {
        latLng: { latitude: body.origin.lat, longitude: body.origin.lng },
      },
    },
    destination: {
      location: {
        latLng: { latitude: body.destination.lat, longitude: body.destination.lng },
      },
    },
    travelMode,
    units: 'IMPERIAL',
  };

  if (travelMode === 'DRIVE') {
    payload['routingPreference'] = 'TRAFFIC_AWARE';
  }

  try {
    const response = await fetch(COMPUTE_ROUTES_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': FIELD_MASK,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    const data = (await response.json()) as ComputeRoutesResponse;
    if (!response.ok) {
      return NextResponse.json(
        { error: data.error?.message || `Compute Routes failed (${response.status})` },
        { status: response.status }
      );
    }

    const route = data.routes?.[0];
    if (!route) {
      return NextResponse.json({ route: null });
    }

    const durationSeconds = parseDurationSeconds(route.duration);
    const distanceMeters = typeof route.distanceMeters === 'number' ? route.distanceMeters : 0;

    return NextResponse.json({
      route: {
        durationSeconds,
        durationText: route.localizedValues?.duration?.text || formatDurationText(durationSeconds),
        distanceMeters,
        distanceText:
          route.localizedValues?.distance?.text || formatDistanceMilesOrKm(distanceMeters),
        encodedPolyline: route.polyline?.encodedPolyline || null,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
