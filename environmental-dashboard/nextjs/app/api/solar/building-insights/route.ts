import { type NextRequest } from 'next/server';
import {
  forwardGoogleApiJson,
  getServerGoogleMapsApiKey,
  invalidCoordinatesResponse,
  jsonResponse,
  missingApiKeyResponse,
  parseLatLng,
} from '@/lib/server/google-maps';

export const dynamic = 'force-dynamic';

const ALLOWED_QUALITIES = new Set(['HIGH', 'MEDIUM', 'BASE']);

export async function GET(request: NextRequest) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  const { searchParams } = request.nextUrl;
  const coords = parseLatLng(searchParams.get('lat'), searchParams.get('lng'));
  if (!coords) {
    return invalidCoordinatesResponse();
  }

  const rawQuality = searchParams.get('requiredQuality') ?? 'MEDIUM';
  const requiredQuality = ALLOWED_QUALITIES.has(rawQuality)
    ? rawQuality
    : 'MEDIUM';

  const upstreamUrl = new URL(
    'https://solar.googleapis.com/v1/buildingInsights:findClosest',
  );
  upstreamUrl.searchParams.set('location.latitude', String(coords.lat));
  upstreamUrl.searchParams.set('location.longitude', String(coords.lng));
  upstreamUrl.searchParams.set('requiredQuality', requiredQuality);

  try {
    const { status, data } = await forwardGoogleApiJson(
      upstreamUrl.toString(),
      { method: 'GET' },
      apiKey,
    );

    if (status === 404) {
      return jsonResponse(
        {
          coverage: false,
          reason: 'NOT_FOUND',
          message:
            'No rooftop solar building insights coverage was found within 50m of these coordinates. Try clicking directly on a nearby building roof.',
        },
        404,
      );
    }

    return jsonResponse(data, status);
  } catch (error) {
    return jsonResponse(
      {
        error: 'SOLAR_UPSTREAM_ERROR',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to fetch building solar insights.',
      },
      502,
    );
  }
}
