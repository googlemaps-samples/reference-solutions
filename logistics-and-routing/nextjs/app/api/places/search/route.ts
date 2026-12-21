import { NextRequest, NextResponse } from 'next/server';
import { DALLAS_CENTER, SEED_SEARCH_QUERY } from '@/lib/fleet-data';
import {
  GMP_SOLUTION_ID,
  getServerGoogleMapsApiKey,
  missingApiKeyResponse,
  sanitizeUpstreamError,
} from '@/lib/server-maps';
import type { LogisticsHub } from '@/lib/types';

interface PlacesSearchBody {
  textQuery?: string;
  pageSize?: number;
}

interface UpstreamPlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  let body: PlacesSearchBody = {};
  try {
    body = (await request.json()) as PlacesSearchBody;
  } catch {
    body = {};
  }

  const textQuery =
    typeof body.textQuery === 'string' && body.textQuery.trim().length > 0
      ? body.textQuery.trim()
      : SEED_SEARCH_QUERY;

  const pageSize =
    typeof body.pageSize === 'number' && body.pageSize >= 1 && body.pageSize <= 10
      ? Math.floor(body.pageSize)
      : 5;

  try {
    const upstreamRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.location',
        'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
      },
      body: JSON.stringify({
        textQuery,
        pageSize,
        locationBias: {
          circle: {
            center: {
              latitude: DALLAS_CENTER.lat,
              longitude: DALLAS_CENTER.lng,
            },
            radius: 35000.0,
          },
        },
      }),
      cache: 'no-store',
    });

    if (!upstreamRes.ok) {
      const errJson = (await upstreamRes.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      return sanitizeUpstreamError(
        upstreamRes.status,
        errJson?.error?.message || `Places API Text Search failed (${upstreamRes.status}).`
      );
    }

    const data = (await upstreamRes.json()) as { places?: UpstreamPlace[] };
    const places: LogisticsHub[] = (data.places ?? [])
      .filter(
        (p) =>
          p.id &&
          p.displayName?.text &&
          typeof p.location?.latitude === 'number' &&
          typeof p.location?.longitude === 'number'
      )
      .map((p, index) => ({
        id: p.id as string,
        name: p.displayName?.text as string,
        address: p.formattedAddress ?? 'Dallas, TX',
        location: {
          lat: p.location?.latitude as number,
          lng: p.location?.longitude as number,
        },
        role: index === 0 ? 'depot' : 'stop',
        source: 'places-search',
      }));

    return NextResponse.json({ places });
  } catch {
    return NextResponse.json(
      { error: 'Unable to reach Places API Text Search service.' },
      { status: 502 }
    );
  }
}
