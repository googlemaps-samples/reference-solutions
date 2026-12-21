import { NextRequest, NextResponse } from 'next/server';
import {
  getServerGoogleMapsApiKey,
  isValidLat,
  isValidLng,
} from '@/lib/gmp-server';
import { normalizeRestPlace } from '@/lib/polyline';
import type { CategoryFilter, ProviderCategory, RawPlacesApiPlace, ServiceProvider } from '@/lib/types';

export const dynamic = 'force-dynamic';

const PLACES_FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.primaryType,places.types,places.regularOpeningHours,places.evChargeOptions,places.nationalPhoneNumber,places.googleMapsUri';

const NEARBY_URL = 'https://places.googleapis.com/v1/places:searchNearby';

interface NearbyRequestBody {
  lat?: number;
  lng?: number;
  radiusMeters?: number;
  category?: CategoryFilter;
}

async function fetchNearbyCategory(
  apiKey: string,
  req: NextRequest,
  lat: number,
  lng: number,
  radiusMeters: number,
  includedTypes: string[],
  maxResultCount: number,
  forcedCategory: ProviderCategory,
): Promise<{ ok: true; providers: ServiceProvider[] } | { ok: false; status: number; message: string }> {
  const referer = req.headers.get('referer');
  const upstreamRes = await fetch(NEARBY_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': PLACES_FIELD_MASK,
      ...(referer ? { Referer: referer } : {}),
    },
    body: JSON.stringify({
      includedTypes,
      maxResultCount,
      rankPreference: 'DISTANCE',
      locationRestriction: {
        circle: {
          center: { latitude: lat, longitude: lng },
          radius: radiusMeters,
        },
      },
    }),
    cache: 'no-store',
  });

  if (!upstreamRes.ok) {
    const errText = await upstreamRes.text().catch(() => '');
    return {
      ok: false,
      status: upstreamRes.status,
      message: `Places Nearby Search failed (${upstreamRes.status}): ${errText.slice(0, 240)}`,
    };
  }

  const data = (await upstreamRes.json()) as { places?: RawPlacesApiPlace[] };
  const providers = (data.places ?? [])
    .map((p) => normalizeRestPlace(p, forcedCategory))
    .filter((p): p is ServiceProvider => p !== null);

  return { ok: true, providers };
}

export async function POST(req: NextRequest) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.', code: 'MISSING_API_KEY' },
      { status: 500 },
    );
  }

  let body: NearbyRequestBody;
  try {
    body = (await req.json()) as NearbyRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const { lat, lng, radiusMeters = 10000, category = 'all' } = body;
  if (!isValidLat(lat) || !isValidLng(lng)) {
    return NextResponse.json({ error: 'Valid lat and lng coordinates are required.' }, { status: 400 });
  }

  const clampedRadius = Math.min(Math.max(Number(radiusMeters) || 10000, 1000), 20000);

  try {
    if (category === 'ev') {
      const res = await fetchNearbyCategory(
        apiKey,
        req,
        lat,
        lng,
        clampedRadius,
        ['electric_vehicle_charging_station'],
        20,
        'ev',
      );
      if (!res.ok) {
        return NextResponse.json(
          { error: res.message, code: res.status === 403 ? 'UPSTREAM_FORBIDDEN' : 'UPSTREAM_ERROR' },
          { status: res.status },
        );
      }
      return NextResponse.json({ places: res.providers });
    }

    if (category === 'repair') {
      const res = await fetchNearbyCategory(
        apiKey,
        req,
        lat,
        lng,
        clampedRadius,
        ['car_repair'],
        20,
        'repair',
      );
      if (!res.ok) {
        return NextResponse.json(
          { error: res.message, code: res.status === 403 ? 'UPSTREAM_FORBIDDEN' : 'UPSTREAM_ERROR' },
          { status: res.status },
        );
      }
      return NextResponse.json({ places: res.providers });
    }

    const [evRes, repairRes] = await Promise.all([
      fetchNearbyCategory(
        apiKey,
        req,
        lat,
        lng,
        clampedRadius,
        ['electric_vehicle_charging_station'],
        10,
        'ev',
      ),
      fetchNearbyCategory(
        apiKey,
        req,
        lat,
        lng,
        clampedRadius,
        ['car_repair'],
        10,
        'repair',
      ),
    ]);

    if (!evRes.ok && !repairRes.ok) {
      return NextResponse.json(
        {
          error: evRes.message,
          code: evRes.status === 403 ? 'UPSTREAM_FORBIDDEN' : 'UPSTREAM_ERROR',
        },
        { status: evRes.status },
      );
    }

    const combined = new Map<string, ServiceProvider>();
    if (evRes.ok) {
      for (const p of evRes.providers) combined.set(p.id, p);
    }
    if (repairRes.ok) {
      for (const p of repairRes.providers) {
        if (!combined.has(p.id)) combined.set(p.id, p);
      }
    }

    return NextResponse.json({ places: Array.from(combined.values()) });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
