import { NextRequest, NextResponse } from 'next/server';
import { getServerMapsApiKey } from '@/lib/gmp-server';
import type { PlaceSearchResult } from '@/types/real-estate';

const SEARCH_TEXT_ENDPOINT = 'https://places.googleapis.com/v1/places:searchText';
const FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location,places.viewport';

interface RawPlaceTextItem {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  viewport?: {
    low?: { latitude?: number; longitude?: number };
    high?: { latitude?: number; longitude?: number };
  };
}

export async function POST(request: NextRequest) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 500 }
    );
  }

  let body: { textQuery?: string; maxResultCount?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const textQuery = typeof body.textQuery === 'string' ? body.textQuery.trim() : '';
  if (!textQuery) {
    return NextResponse.json({ error: 'textQuery is required.' }, { status: 400 });
  }

  const maxResultCount =
    typeof body.maxResultCount === 'number' && body.maxResultCount > 0
      ? Math.min(body.maxResultCount, 10)
      : 5;

  const upstreamPayload = {
    textQuery,
    maxResultCount,
    locationBias: {
      circle: {
        center: { latitude: 37.7749, longitude: -122.4194 },
        radius: 30000.0,
      },
    },
  };

  try {
    const response = await fetch(SEARCH_TEXT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': FIELD_MASK,
      },
      body: JSON.stringify(upstreamPayload),
      cache: 'no-store',
    });

    const data = (await response.json()) as {
      places?: RawPlaceTextItem[];
      error?: { message?: string };
    };

    if (!response.ok) {
      return NextResponse.json(
        { error: data.error?.message || `Places Text Search failed (${response.status})` },
        { status: response.status }
      );
    }

    const places: PlaceSearchResult[] = (data.places ?? [])
      .filter(
        (p) =>
          p.id &&
          typeof p.location?.latitude === 'number' &&
          typeof p.location?.longitude === 'number'
      )
      .map((p) => ({
        id: p.id as string,
        displayName: p.displayName?.text || 'Selected Location',
        formattedAddress: p.formattedAddress || '',
        location: {
          lat: p.location!.latitude as number,
          lng: p.location!.longitude as number,
        },
        viewport:
          p.viewport?.low?.latitude !== undefined &&
          p.viewport?.low?.longitude !== undefined &&
          p.viewport?.high?.latitude !== undefined &&
          p.viewport?.high?.longitude !== undefined
            ? {
                low: {
                  lat: p.viewport.low.latitude,
                  lng: p.viewport.low.longitude,
                },
                high: {
                  lat: p.viewport.high.latitude,
                  lng: p.viewport.high.longitude,
                },
              }
            : undefined,
      }));

    return NextResponse.json({ places });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
