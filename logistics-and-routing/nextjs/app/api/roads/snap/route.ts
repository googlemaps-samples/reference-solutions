import { NextRequest, NextResponse } from 'next/server';
import { haversineMeters } from '@/lib/fleet-data';
import {
  GMP_SOLUTION_ID,
  getServerGoogleMapsApiKey,
  missingApiKeyResponse,
  sanitizeUpstreamError,
} from '@/lib/server-maps';
import type { LatLngPoint, SnappedRoadPoint } from '@/lib/types';

interface SnapRequestBody {
  path?: LatLngPoint[];
  interpolate?: boolean;
}

interface UpstreamSnappedPoint {
  location?: {
    latitude?: number;
    longitude?: number;
  };
  originalIndex?: number;
  placeId?: string;
}

interface UpstreamSnapResponse {
  snappedPoints?: UpstreamSnappedPoint[];
  warningMessage?: string;
  error?: { message?: string };
}

function isValidLatLng(p: unknown): p is LatLngPoint {
  if (!p || typeof p !== 'object') return false;
  const candidate = p as Record<string, unknown>;
  return (
    typeof candidate.lat === 'number' &&
    Number.isFinite(candidate.lat) &&
    candidate.lat >= -90 &&
    candidate.lat <= 90 &&
    typeof candidate.lng === 'number' &&
    Number.isFinite(candidate.lng) &&
    candidate.lng >= -180 &&
    candidate.lng <= 180
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  let body: SnapRequestBody;
  try {
    body = (await request.json()) as SnapRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const pathPoints = Array.isArray(body.path) ? body.path.filter(isValidLatLng) : [];
  if (pathPoints.length < 2 || pathPoints.length > 100) {
    return NextResponse.json(
      { error: 'Roads API snapToRoads requires between 2 and 100 valid coordinates.' },
      { status: 400 }
    );
  }

  const interpolate = body.interpolate !== false;
  const serializedPath = pathPoints.map((pt) => `${pt.lat},${pt.lng}`).join('|');

  const upstreamUrl = new URL('https://roads.googleapis.com/v1/snapToRoads');
  upstreamUrl.searchParams.set('path', serializedPath);
  upstreamUrl.searchParams.set('interpolate', String(interpolate));
  upstreamUrl.searchParams.set('key', apiKey);

  try {
    const upstreamRes = await fetch(upstreamUrl.toString(), {
      method: 'GET',
      headers: {
        'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
      },
      cache: 'no-store',
    });

    const data = (await upstreamRes.json().catch(() => ({}))) as UpstreamSnapResponse;
    if (!upstreamRes.ok) {
      return sanitizeUpstreamError(
        upstreamRes.status,
        data.error?.message || `Roads API snapToRoads failed (${upstreamRes.status}).`
      );
    }

    const snappedPoints: SnappedRoadPoint[] = (data.snappedPoints ?? [])
      .filter(
        (pt) =>
          typeof pt.location?.latitude === 'number' &&
          typeof pt.location?.longitude === 'number' &&
          typeof pt.placeId === 'string'
      )
      .map((pt) => ({
        location: {
          lat: pt.location?.latitude as number,
          lng: pt.location?.longitude as number,
        },
        originalIndex: typeof pt.originalIndex === 'number' ? pt.originalIndex : undefined,
        placeId: pt.placeId as string,
      }));

    const uniqueRoadSegments = new Set(snappedPoints.map((pt) => pt.placeId)).size;

    const offsets: number[] = [];
    for (const pt of snappedPoints) {
      if (pt.originalIndex !== undefined && pathPoints[pt.originalIndex]) {
        offsets.push(haversineMeters(pathPoints[pt.originalIndex], pt.location));
      }
    }
    const meanSnapOffsetMeters =
      offsets.length > 0
        ? Math.round((offsets.reduce((sum, v) => sum + v, 0) / offsets.length) * 10) / 10
        : 0;

    return NextResponse.json({
      snappedPoints,
      uniqueRoadSegments,
      meanSnapOffsetMeters,
      warningMessage: data.warningMessage,
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to reach Google Roads API snapToRoads service.' },
      { status: 502 }
    );
  }
}
