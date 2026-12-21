import { NextRequest, NextResponse } from 'next/server';
import { getServerGoogleMapsApiKey, withSecurityHeaders } from '@/lib/server-api-key';

const ROUTES_FIELD_MASK =
  'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.routeLabels,routes.legs.duration,routes.legs.distanceMeters,routes.legs.steps.navigationInstruction,routes.legs.steps.distanceMeters';

const ALLOWED_TRAVEL_MODES = new Set(['DRIVE', 'WALK', 'BICYCLE', 'TWO_WHEELER']);

interface LatLngInput {
  lat: number;
  lng: number;
}

interface RoutesComputeBody {
  origin?: LatLngInput;
  destination?: LatLngInput;
  intermediates?: Array<{ lat: number; lng: number; via?: boolean }>;
  travelMode?: string;
  computeAlternativeRoutes?: boolean;
}

function isValidCoord(pt: unknown): pt is LatLngInput {
  if (!pt || typeof pt !== 'object') return false;
  const { lat, lng } = pt as LatLngInput;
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
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return withSecurityHeaders(
      NextResponse.json(
        { error: 'Google Maps API key is not configured on the server.' },
        { status: 503 },
      ),
    );
  }

  let body: RoutesComputeBody;
  try {
    body = (await request.json()) as RoutesComputeBody;
  } catch {
    return withSecurityHeaders(
      NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 }),
    );
  }

  if (!isValidCoord(body.origin) || !isValidCoord(body.destination)) {
    return withSecurityHeaders(
      NextResponse.json({ error: 'Valid origin and destination lat/lng coordinates are required.' }, { status: 400 }),
    );
  }

  const travelMode =
    body.travelMode && ALLOWED_TRAVEL_MODES.has(body.travelMode) ? body.travelMode : 'DRIVE';

  const intermediates = Array.isArray(body.intermediates)
    ? body.intermediates
        .filter((wp) => isValidCoord(wp))
        .slice(0, 6)
        .map((wp) => ({
          location: {
            latLng: {
              latitude: wp.lat,
              longitude: wp.lng,
            },
          },
          via: wp.via ?? true,
        }))
    : [];

  const upstreamPayload: Record<string, unknown> = {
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
    travelMode,
    routingPreference: travelMode === 'DRIVE' || travelMode === 'TWO_WHEELER' ? 'TRAFFIC_AWARE' : undefined,
    computeAlternativeRoutes: Boolean(body.computeAlternativeRoutes) && intermediates.length === 0,
    languageCode: 'en-US',
    units: 'METRIC',
  };

  if (intermediates.length > 0) {
    upstreamPayload['intermediates'] = intermediates;
  }

  try {
    const upstreamRes = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': ROUTES_FIELD_MASK,
      },
      body: JSON.stringify(upstreamPayload),
      cache: 'no-store',
    });

    const data = await upstreamRes.json();
    if (!upstreamRes.ok) {
      return withSecurityHeaders(
        NextResponse.json(
          {
            error: data?.error?.message ?? 'Routes API v2 computeRoutes failed.',
            status: upstreamRes.status,
          },
          { status: upstreamRes.status },
        ),
      );
    }

    return withSecurityHeaders(NextResponse.json(data, { status: 200 }));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upstream Routes API error.';
    return withSecurityHeaders(
      NextResponse.json({ error: message }, { status: 502 }),
    );
  }
}
