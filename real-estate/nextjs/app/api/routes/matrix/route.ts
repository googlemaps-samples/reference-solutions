import { NextRequest, NextResponse } from 'next/server';
import {
  formatDistanceMilesOrKm,
  formatDurationText,
  getServerMapsApiKey,
  parseDurationSeconds,
} from '@/lib/gmp-server';
import type { LatLngLiteral, ModeCommuteStats } from '@/types/real-estate';

const ROUTE_MATRIX_ENDPOINT = 'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix';
const FIELD_MASK =
  'originIndex,destinationIndex,status,condition,distanceMeters,duration,localizedValues';

interface RawMatrixElement {
  originIndex?: number;
  destinationIndex?: number;
  status?: { code?: number; message?: string };
  condition?: string;
  distanceMeters?: number;
  duration?: string;
  localizedValues?: {
    distance?: { text?: string };
    duration?: { text?: string };
    staticDuration?: { text?: string };
  };
}

async function computeSingleModeMatrix(
  apiKey: string,
  origin: LatLngLiteral,
  destination: LatLngLiteral,
  travelMode: 'DRIVE' | 'TRANSIT'
): Promise<ModeCommuteStats | null> {
  const payload: Record<string, unknown> = {
    origins: [
      {
        waypoint: {
          location: {
            latLng: { latitude: origin.lat, longitude: origin.lng },
          },
        },
      },
    ],
    destinations: [
      {
        waypoint: {
          location: {
            latLng: { latitude: destination.lat, longitude: destination.lng },
          },
        },
      },
    ],
    travelMode,
    units: 'IMPERIAL',
  };

  if (travelMode === 'DRIVE') {
    payload['routingPreference'] = 'TRAFFIC_AWARE';
  }

  const response = await fetch(ROUTE_MATRIX_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': FIELD_MASK,
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });

  if (!response.ok) {
    const errPayload = (await response.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    throw new Error(
      errPayload.error?.message || `Routes Matrix (${travelMode}) failed (${response.status})`
    );
  }

  const elements = (await response.json()) as RawMatrixElement[];
  const element = Array.isArray(elements) ? elements[0] : undefined;
  if (!element || element.condition === 'ROUTE_NOT_FOUND') {
    return null;
  }

  const durationSeconds = parseDurationSeconds(element.duration);
  const distanceMeters = typeof element.distanceMeters === 'number' ? element.distanceMeters : 0;

  return {
    durationText:
      element.localizedValues?.duration?.text || formatDurationText(durationSeconds),
    durationSeconds,
    distanceText:
      element.localizedValues?.distance?.text || formatDistanceMilesOrKm(distanceMeters),
    distanceMeters,
    condition: element.condition,
  };
}

export async function POST(request: NextRequest) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 500 }
    );
  }

  let body: { origin?: LatLngLiteral; destination?: LatLngLiteral };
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

  try {
    const [driveResult, transitResult] = await Promise.allSettled([
      computeSingleModeMatrix(apiKey, body.origin, body.destination, 'DRIVE'),
      computeSingleModeMatrix(apiKey, body.origin, body.destination, 'TRANSIT'),
    ]);

    const drive = driveResult.status === 'fulfilled' ? driveResult.value : null;
    const transit = transitResult.status === 'fulfilled' ? transitResult.value : null;

    if (driveResult.status === 'rejected' && transitResult.status === 'rejected') {
      const reason =
        driveResult.reason instanceof Error
          ? driveResult.reason.message
          : 'Route matrix request failed.';
      return NextResponse.json({ error: reason }, { status: 502 });
    }

    return NextResponse.json({ drive, transit });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
