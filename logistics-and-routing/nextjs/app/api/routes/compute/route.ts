import { NextRequest, NextResponse } from 'next/server';
import { parseDurationSeconds } from '@/lib/fleet-data';
import {
  GMP_SOLUTION_ID,
  getServerGoogleMapsApiKey,
  missingApiKeyResponse,
  sanitizeUpstreamError,
} from '@/lib/server-maps';
import type { DispatchRouteResult, LatLngPoint, RouteLegSummary } from '@/lib/types';

interface ComputeRouteBody {
  origin?: LatLngPoint;
  destination?: LatLngPoint;
  intermediates?: LatLngPoint[];
  optimizeWaypointOrder?: boolean;
  travelMode?: 'DRIVE' | 'TWO_WHEELER';
}

interface UpstreamLatLng {
  latLng?: { latitude?: number; longitude?: number };
}

interface UpstreamLeg {
  distanceMeters?: number;
  duration?: string;
  startLocation?: UpstreamLatLng;
  endLocation?: UpstreamLatLng;
}

interface UpstreamComputeRoutesResponse {
  routes?: Array<{
    distanceMeters?: number;
    duration?: string;
    polyline?: { encodedPolyline?: string };
    legs?: UpstreamLeg[];
    optimizedIntermediateWaypointIndex?: number[];
  }>;
  error?: { message?: string };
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

function toWaypoint(pt: LatLngPoint) {
  return {
    location: {
      latLng: {
        latitude: pt.lat,
        longitude: pt.lng,
      },
    },
  };
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  let body: ComputeRouteBody;
  try {
    body = (await request.json()) as ComputeRouteBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!isValidLatLng(body.origin) || !isValidLatLng(body.destination)) {
    return NextResponse.json(
      { error: 'Valid origin and destination coordinates are required.' },
      { status: 400 }
    );
  }

  const intermediates = Array.isArray(body.intermediates)
    ? body.intermediates.filter(isValidLatLng)
    : [];

  const optimizeWaypointOrder = Boolean(body.optimizeWaypointOrder && intermediates.length > 0);
  const travelMode = body.travelMode === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'DRIVE';

  const payload: Record<string, unknown> = {
    origin: toWaypoint(body.origin),
    destination: toWaypoint(body.destination),
    travelMode,
    routingPreference: 'TRAFFIC_AWARE',
    polylineQuality: 'HIGH_QUALITY',
    polylineEncoding: 'ENCODED_POLYLINE',
    units: 'IMPERIAL',
  };

  if (intermediates.length > 0) {
    payload.intermediates = intermediates.map(toWaypoint);
    payload.optimizeWaypointOrder = optimizeWaypointOrder;
  }

  try {
    const upstreamRes = await fetch(
      'https://routes.googleapis.com/directions/v2:computeRoutes',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.legs.duration,routes.legs.distanceMeters,routes.legs.startLocation,routes.legs.endLocation,routes.optimizedIntermediateWaypointIndex',
          'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
        },
        body: JSON.stringify(payload),
        cache: 'no-store',
      }
    );

    const data = (await upstreamRes.json().catch(() => ({}))) as UpstreamComputeRoutesResponse;
    if (!upstreamRes.ok) {
      return sanitizeUpstreamError(
        upstreamRes.status,
        data.error?.message || `Routes API computeRoutes failed (${upstreamRes.status}).`
      );
    }

    const firstRoute = data.routes?.[0];
    if (!firstRoute) {
      return NextResponse.json(
        { error: 'No dispatch corridor route found between the selected stops.' },
        { status: 404 }
      );
    }

    const legs: RouteLegSummary[] = (firstRoute.legs ?? []).map((leg) => ({
      distanceMeters: leg.distanceMeters ?? 0,
      duration: leg.duration ?? '0s',
      durationSeconds: parseDurationSeconds(leg.duration),
      startLocation:
        typeof leg.startLocation?.latLng?.latitude === 'number' &&
        typeof leg.startLocation?.latLng?.longitude === 'number'
          ? {
              lat: leg.startLocation.latLng.latitude,
              lng: leg.startLocation.latLng.longitude,
            }
          : undefined,
      endLocation:
        typeof leg.endLocation?.latLng?.latitude === 'number' &&
        typeof leg.endLocation?.latLng?.longitude === 'number'
          ? {
              lat: leg.endLocation.latLng.latitude,
              lng: leg.endLocation.latLng.longitude,
            }
          : undefined,
    }));

    const result: DispatchRouteResult = {
      encodedPolyline: firstRoute.polyline?.encodedPolyline ?? '',
      totalDistanceMeters: firstRoute.distanceMeters ?? 0,
      totalDuration: firstRoute.duration ?? '0s',
      totalDurationSeconds: parseDurationSeconds(firstRoute.duration),
      legs,
      optimizedIntermediateWaypointIndex: firstRoute.optimizedIntermediateWaypointIndex,
    };

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: 'Unable to reach Routes API computeRoutes service.' },
      { status: 502 }
    );
  }
}
