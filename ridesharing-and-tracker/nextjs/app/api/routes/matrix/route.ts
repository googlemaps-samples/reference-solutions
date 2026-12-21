import { NextRequest, NextResponse } from 'next/server';

const ROUTE_MATRIX_URL =
  'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix';
const MATRIX_FIELD_MASK =
  'originIndex,destinationIndex,duration,distanceMeters,status,condition';

interface MatrixRequestBody {
  origins?: Array<{ lat?: number; lng?: number }>;
  destination?: { lat?: number; lng?: number };
}

function isValidLatLng(
  pt?: { lat?: number; lng?: number },
): pt is { lat: number; lng: number } {
  return Boolean(
    pt &&
      typeof pt.lat === 'number' &&
      Number.isFinite(pt.lat) &&
      typeof pt.lng === 'number' &&
      Number.isFinite(pt.lng),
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

  let body: MatrixRequestBody;
  try {
    body = (await request.json()) as MatrixRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (
    !Array.isArray(body.origins) ||
    body.origins.length === 0 ||
    body.origins.length > 25 ||
    !body.origins.every(isValidLatLng) ||
    !isValidLatLng(body.destination)
  ) {
    return NextResponse.json(
      { error: 'Valid origins array (1-25) and destination are required.' },
      { status: 400 },
    );
  }

  const payload = {
    origins: body.origins.map((pt) => ({
      waypoint: {
        location: {
          latLng: {
            latitude: pt.lat,
            longitude: pt.lng,
          },
        },
      },
    })),
    destinations: [
      {
        waypoint: {
          location: {
            latLng: {
              latitude: body.destination.lat,
              longitude: body.destination.lng,
            },
          },
        },
      },
    ],
    travelMode: 'DRIVE',
    routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
  };

  try {
    const upstreamRes = await fetch(ROUTE_MATRIX_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': MATRIX_FIELD_MASK,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    const data = (await upstreamRes.json()) as unknown;

    if (!upstreamRes.ok) {
      const errObj = data as { error?: { message?: string } };
      return NextResponse.json(
        {
          error:
            errObj?.error?.message ||
            `Route Matrix API upstream error (${upstreamRes.status})`,
        },
        { status: upstreamRes.status },
      );
    }

    return NextResponse.json({ elements: Array.isArray(data) ? data : [] });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to reach Route Matrix API.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
