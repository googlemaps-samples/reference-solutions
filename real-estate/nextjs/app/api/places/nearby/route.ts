import { NextRequest, NextResponse } from 'next/server';
import { getServerMapsApiKey, haversineMeters } from '@/lib/gmp-server';
import type { AmenityCategory, NearbyAmenity } from '@/types/real-estate';

const NEARBY_ENDPOINT = 'https://places.googleapis.com/v1/places:searchNearby';
const FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location,places.primaryType,places.rating,places.userRatingCount';

const CATEGORY_TYPES: Record<Exclude<AmenityCategory, 'all'>, string[]> = {
  schools: ['school', 'primary_school', 'secondary_school'],
  groceries: ['supermarket', 'grocery_store'],
  transit: ['subway_station', 'transit_station', 'light_rail_station', 'train_station', 'bus_station'],
};

interface RawNearbyPlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  primaryType?: string;
  rating?: number;
  userRatingCount?: number;
}

async function fetchCategoryPlaces(
  apiKey: string,
  lat: number,
  lng: number,
  radiusMeters: number,
  category: Exclude<AmenityCategory, 'all'>,
  maxResultCount: number
): Promise<NearbyAmenity[]> {
  const response = await fetch(NEARBY_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': FIELD_MASK,
    },
    body: JSON.stringify({
      includedTypes: CATEGORY_TYPES[category],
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

  const data = (await response.json()) as {
    places?: RawNearbyPlace[];
    error?: { message?: string };
  };

  if (!response.ok) {
    throw new Error(data.error?.message || `Places Nearby Search failed (${response.status})`);
  }

  return (data.places ?? [])
    .filter(
      (p) =>
        p.id &&
        typeof p.location?.latitude === 'number' &&
        typeof p.location?.longitude === 'number'
    )
    .map((p) => {
      const placeLat = p.location!.latitude as number;
      const placeLng = p.location!.longitude as number;
      return {
        id: p.id as string,
        name: p.displayName?.text || 'Local Amenity',
        formattedAddress: p.formattedAddress || '',
        primaryType: p.primaryType || category,
        category,
        lat: placeLat,
        lng: placeLng,
        rating: typeof p.rating === 'number' ? p.rating : undefined,
        userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
        distanceMeters: Math.round(haversineMeters({ lat, lng }, { lat: placeLat, lng: placeLng })),
      };
    });
}

export async function POST(request: NextRequest) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 500 }
    );
  }

  let body: { lat?: number; lng?: number; radiusMeters?: number; category?: AmenityCategory };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (typeof body.lat !== 'number' || typeof body.lng !== 'number') {
    return NextResponse.json({ error: 'Valid numeric lat and lng are required.' }, { status: 400 });
  }

  const radiusMeters =
    typeof body.radiusMeters === 'number' && body.radiusMeters > 0
      ? Math.min(body.radiusMeters, 5000)
      : 5000;

  const category: AmenityCategory =
    body.category === 'schools' || body.category === 'groceries' || body.category === 'transit'
      ? body.category
      : 'all';

  try {
    if (category === 'all') {
      const [schools, groceries, transit] = await Promise.all([
        fetchCategoryPlaces(apiKey, body.lat, body.lng, radiusMeters, 'schools', 5),
        fetchCategoryPlaces(apiKey, body.lat, body.lng, radiusMeters, 'groceries', 5),
        fetchCategoryPlaces(apiKey, body.lat, body.lng, radiusMeters, 'transit', 5),
      ]);

      const deduped = new Map<string, NearbyAmenity>();
      for (const item of [...schools, ...groceries, ...transit]) {
        if (!deduped.has(item.id)) {
          deduped.set(item.id, item);
        }
      }

      const places = Array.from(deduped.values()).sort(
        (a, b) => a.distanceMeters - b.distanceMeters
      );

      return NextResponse.json({ places });
    }

    const places = await fetchCategoryPlaces(apiKey, body.lat, body.lng, radiusMeters, category, 8);
    places.sort((a, b) => a.distanceMeters - b.distanceMeters);
    return NextResponse.json({ places });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
