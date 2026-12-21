import { NextRequest, NextResponse } from 'next/server';
import { parseDurationSeconds } from '@/lib/fleet-data';
import {
  GMP_SOLUTION_ID,
  getServerGoogleMapsApiKey,
  missingApiKeyResponse,
  sanitizeUpstreamError,
} from '@/lib/server-maps';
import type { LatLngPoint, MatrixCell } from '@/lib/types';

interface MatrixRequestBody {
  origins?: LatLngPoint[];
  destinations?: LatLngPoint[];
}

interface UpstreamMatrixElement {
  originIndex?: number;
  destinationIndex?: number;
  distanceMeters?: number;
  duration?: string;
  condition?: string;
  status?: { code?: number; message?: string };
}

function isValidLatLng(p: unknown): p is LatLngPoint {
  if (!p || typeof p !== 'object') return false;
  const candidate = p as Record<string, unknown>;
  return (
    typeof candidate.lat === 'number' &&
    Number.isFinite(candidate.lat) &&
    typeof candidate.lng === 'number' &&
    Number.isFinite(candidate.lng)
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  let body: MatrixRequestBody;
  try {
    body = (await request.json()) as MatrixRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const origins = Array.isArray(body.origins) ? body.origins.filter(isValidLatLng) : [];
  const destinations = Array.isArray(body.destinations)
    ? body.destinations.filter(isValidLatLng)
    : [];

  if (origins.length === 0 || destinations.length === 0) {
    return NextResponse.json(
      { error: 'At least one origin and one destination coordinate are required.' },
      { status: 400 }
    );
  }

  if (origins.length * destinations.length > 100) {
    return NextResponse.json(
      { error: 'Matrix size exceeds maximum allowed 100 elements per dispatch batch.' },
      { status: 400 }
    );
  }

  const payload = {
    origins: origins.map((pt) => ({
      waypoint: {
        location: {
          latLng: { latitude: pt.lat, longitude: pt.lng },
        },
      },
    })),
    destinations: destinations.map((pt) => ({
      waypoint: {
        location: {
          latLng: { latitude: pt.lat, longitude: pt.lng },
        },
      },
    })),
    travelMode: 'DRIVE',
    routingPreference: 'TRAFFIC_AWARE',
  };

  try {
    const upstreamRes = await fetch(
      'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'originIndex,destinationIndex,duration,distanceMeters,status,condition',
          'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
        },
        body: JSON.stringify(payload),
        cache: 'no-store',
      }
    );

    if (!upstreamRes.ok) {
      const errData = (await upstreamRes.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      return sanitizeUpstreamError(
        upstreamRes.status,
        errData?.error?.message ||
          `Routes API computeRouteMatrix failed (${upstreamRes.status}).`
      );
    }

    const elements = (await upstreamRes.json()) as UpstreamMatrixElement[];
    const cells: MatrixCell[] = (Array.isArray(elements) ? elements : []).map((el) => ({
      originIndex: el.originIndex ?? 0,
      destinationIndex: el.destinationIndex ?? 0,
      distanceMeters: el.distanceMeters ?? 0,
      duration: el.duration ?? '0s',
      durationSeconds: parseDurationSeconds(el.duration),
      condition: el.condition ?? 'ROUTE_NOT_FOUND',
    }));

    return NextResponse.json({ elements: cells });
  } catch {
    return NextResponse.json(
      { error: 'Unable to reach Routes API computeRouteMatrix service.' },
      { status: 502 }
    );
  }
}
