import { NextRequest, NextResponse } from 'next/server';
import { getServerGoogleMapsApiKey, withSecurityHeaders } from '@/lib/server-api-key';

const PLACES_FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location,places.types,places.rating,places.userRatingCount,places.businessStatus';

interface PlacesSearchBody {
  textQuery?: string;
  lat?: number;
  lng?: number;
  radiusMeters?: number;
  pageSize?: number;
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

  let body: PlacesSearchBody;
  try {
    body = (await request.json()) as PlacesSearchBody;
  } catch {
    return withSecurityHeaders(
      NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 }),
    );
  }

  const textQuery = (body.textQuery ?? 'hospital and community center in Miami, FL').trim();
  if (!textQuery || textQuery.length > 200) {
    return withSecurityHeaders(
      NextResponse.json({ error: 'textQuery must be between 1 and 200 characters.' }, { status: 400 }),
    );
  }

  const lat = Number.isFinite(body.lat) ? Number(body.lat) : 25.7743;
  const lng = Number.isFinite(body.lng) ? Number(body.lng) : -80.1937;
  const radius = Math.min(Math.max(Number(body.radiusMeters ?? 9000), 500), 50000);
  const pageSize = Math.min(Math.max(Math.round(Number(body.pageSize ?? 12)), 1), 20);

  const upstreamPayload = {
    textQuery,
    pageSize,
    languageCode: 'en',
    locationBias: {
      circle: {
        center: { latitude: lat, longitude: lng },
        radius,
      },
    },
  };

  try {
    const upstreamRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': PLACES_FIELD_MASK,
      },
      body: JSON.stringify(upstreamPayload),
      cache: 'no-store',
    });

    const data = await upstreamRes.json();
    if (!upstreamRes.ok) {
      return withSecurityHeaders(
        NextResponse.json(
          {
            error: data?.error?.message ?? 'Places API (New) request failed.',
            status: upstreamRes.status,
          },
          { status: upstreamRes.status },
        ),
      );
    }

    return withSecurityHeaders(NextResponse.json(data, { status: 200 }));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upstream Places API error.';
    return withSecurityHeaders(
      NextResponse.json({ error: message }, { status: 502 }),
    );
  }
}
