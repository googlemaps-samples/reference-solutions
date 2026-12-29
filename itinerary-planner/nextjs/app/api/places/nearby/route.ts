import { NextRequest, NextResponse } from 'next/server';
import { getServerMapsApiKey, PLACES_SEARCH_FIELD_MASK } from '@/lib/server-maps';

export const dynamic = 'force-dynamic';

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

  const lat = typeof body.lat === 'number' || (typeof body.lat === 'string' && body.lat.trim() !== '') ? Number(body.lat) : Number.NaN;
  const lng = typeof body.lng === 'number' || (typeof body.lng === 'string' && body.lng.trim() !== '') ? Number(body.lng) : Number.NaN;
  const radius = Number(body.radius ?? 5000);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return NextResponse.json({ error: 'Valid lat and lng coordinates are required.' }, { status: 400 });
  }

  const payload: Record<string, unknown> = {
    locationRestriction: {
      circle: {
        center: { latitude: lat, longitude: lng },
        radius: Math.min(Math.max(Number.isFinite(radius) ? radius : 5000, 200), 50000),
      },
    },
    maxResultCount:
      typeof body.maxResultCount === 'number' ? Math.min(Math.max(body.maxResultCount, 1), 20) : 10,
    languageCode: typeof body.languageCode === 'string' ? body.languageCode : 'en',
  };

  if (Array.isArray(body.includedTypes) && body.includedTypes.length > 0) {
    payload.includedTypes = body.includedTypes.filter((t): t is string => typeof t === 'string');
  }
  if (typeof body.rankPreference === 'string') {
    payload.rankPreference = body.rankPreference;
  }

  try {
    const upstream = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': PLACES_SEARCH_FIELD_MASK,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    const data = await upstream.json();
    if (!upstream.ok) {
      return NextResponse.json(
        { error: data?.error?.message || 'Places Nearby Search request failed.', details: data },
        { status: upstream.status },
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upstream Places Nearby API failed.' },
      { status: 502 },
    );
  }
}
