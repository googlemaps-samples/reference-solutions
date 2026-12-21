import { NextRequest, NextResponse } from 'next/server';
import { getServerMapsApiKey, ROUTES_COMPUTE_FIELD_MASK } from '@/lib/server-maps';

export const dynamic = 'force-dynamic';

interface LatLngPoint {
  lat: number;
  lng: number;
}

function toWaypoint(point: LatLngPoint) {
  return {
    location: {
      latLng: {
        latitude: point.lat,
        longitude: point.lng,
      },
    },
  };
}

function isValidLatLng(p: unknown): p is LatLngPoint {
  return (
    typeof p === 'object' &&
    p !== null &&
    Number.isFinite((p as LatLngPoint).lat) &&
    Number.isFinite((p as LatLngPoint).lng)
  );
}

const VALID_TRAVEL_MODES = new Set(['DRIVE', 'WALK', 'BICYCLE', 'TRANSIT', 'TWO_WHEELER']);

export async function POST(request: NextRequest) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 503 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!isValidLatLng(body.origin) || !isValidLatLng(body.destination)) {
    return NextResponse.json(
      { error: 'Valid origin and destination { lat, lng } coordinates are required.' },
      { status: 400 },
    );
  }

  const rawMode = typeof body.travelMode === 'string' ? body.travelMode.toUpperCase() : 'DRIVE';
  const travelMode = VALID_TRAVEL_MODES.has(rawMode) ? rawMode : 'DRIVE';

  const intermediates = Array.isArray(body.intermediates)
    ? body.intermediates.filter(isValidLatLng).map(toWaypoint)
    : [];

  const payload: Record<string, unknown> = {
    origin: toWaypoint(body.origin),
    destination: toWaypoint(body.destination),
    travelMode,
    computeAlternativeRoutes: false,
    languageCode: 'en-US',
    units: 'METRIC',
  };

  if (intermediates.length > 0 && travelMode !== 'TRANSIT') {
    payload.intermediates = intermediates;
    if (body.optimizeWaypointOrder === true) {
      payload.optimizeWaypointOrder = true;
    }
  }

  if (travelMode === 'DRIVE' || travelMode === 'TWO_WHEELER') {
    payload.routingPreference = 'TRAFFIC_AWARE';
  }

  try {
    const upstream = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': ROUTES_COMPUTE_FIELD_MASK,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    const data = await upstream.json();
    if (!upstream.ok) {
      return NextResponse.json(
        { error: data?.error?.message || 'Routes API computeRoutes failed.', details: data },
        { status: upstream.status },
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upstream Routes API request failed.' },
      { status: 502 },
    );
  }
}
