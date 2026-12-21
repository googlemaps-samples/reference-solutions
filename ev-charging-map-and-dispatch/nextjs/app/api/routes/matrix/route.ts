import { NextRequest, NextResponse } from 'next/server';
import {
  getServerGoogleMapsApiKey,
  isValidLatLng,
} from '@/lib/gmp-server';
import { parseDurationSeconds } from '@/lib/polyline';
import type { LatLngLiteral } from '@/lib/types';

export const dynamic = 'force-dynamic';

const MATRIX_FIELD_MASK =
  'originIndex,destinationIndex,status,condition,distanceMeters,duration';

const MATRIX_URL = 'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix';

interface MatrixDestinationInput {
  id: string;
  lat: number;
  lng: number;
}

interface MatrixRequestBody {
  origin?: LatLngLiteral;
  destinations?: MatrixDestinationInput[];
}

interface RawMatrixElement {
  originIndex?: number;
  destinationIndex?: number;
  status?: { code?: number; message?: string };
  condition?: string;
  distanceMeters?: number;
  duration?: string;
}

export async function POST(req: NextRequest) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.', code: 'MISSING_API_KEY' },
      { status: 500 },
    );
  }

  let body: MatrixRequestBody;
  try {
    body = (await req.json()) as MatrixRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const origin = body.origin;
  const destinations = Array.isArray(body.destinations) ? body.destinations.slice(0, 25) : [];

  if (!origin || !isValidLatLng(origin.lat, origin.lng)) {
    return NextResponse.json({ error: 'Valid origin coordinates are required.' }, { status: 400 });
  }

  if (destinations.length === 0) {
    return NextResponse.json({ results: [] });
  }

  for (const dest of destinations) {
    if (!dest.id || !isValidLatLng(dest.lat, dest.lng)) {
      return NextResponse.json(
        { error: 'Every destination must include a valid id, lat, and lng.' },
        { status: 400 },
      );
    }
  }

  try {
    const referer = req.headers.get('referer');
    const upstreamRes = await fetch(MATRIX_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': MATRIX_FIELD_MASK,
        ...(referer ? { Referer: referer } : {}),
      },
      body: JSON.stringify({
        origins: [
          {
            waypoint: {
              location: {
                latLng: { latitude: origin.lat, longitude: origin.lng },
              },
            },
          },
        ],
        destinations: destinations.map((d) => ({
          waypoint: {
            location: {
              latLng: { latitude: d.lat, longitude: d.lng },
            },
          },
        })),
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE',
      }),
      cache: 'no-store',
    });

    if (!upstreamRes.ok) {
      const errText = await upstreamRes.text().catch(() => '');
      return NextResponse.json(
        {
          error: `Routes Matrix failed (${upstreamRes.status}): ${errText.slice(0, 240)}`,
          code: upstreamRes.status === 403 ? 'UPSTREAM_FORBIDDEN' : 'UPSTREAM_ERROR',
        },
        { status: upstreamRes.status },
      );
    }

    const elements = (await upstreamRes.json()) as RawMatrixElement[];
    const results = (Array.isArray(elements) ? elements : []).map((el) => {
      const destIndex = typeof el.destinationIndex === 'number' ? el.destinationIndex : -1;
      const dest = destinations[destIndex];
      return {
        id: dest?.id ?? null,
        destinationIndex: destIndex,
        condition: el.condition ?? null,
        distanceMeters:
          typeof el.distanceMeters === 'number' ? el.distanceMeters : null,
        durationSeconds: parseDurationSeconds(el.duration),
      };
    });

    return NextResponse.json({ results });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
