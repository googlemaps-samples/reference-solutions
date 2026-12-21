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

  const rawDays = Number(searchParams.get('days') ?? '5');
  const days = Number.isFinite(rawDays)
    ? Math.min(5, Math.max(1, Math.trunc(rawDays)))
    : 5;

  const upstreamUrl = new URL('https://pollen.googleapis.com/v1/forecast:lookup');
  upstreamUrl.searchParams.set('location.latitude', String(coords.lat));
  upstreamUrl.searchParams.set('location.longitude', String(coords.lng));
  upstreamUrl.searchParams.set('days', String(days));
  upstreamUrl.searchParams.set('plantsDescription', 'true');
  upstreamUrl.searchParams.set('languageCode', 'en');

  try {
    const { status, data } = await forwardGoogleApiJson(
      upstreamUrl.toString(),
      { method: 'GET' },
      apiKey,
    );
    return jsonResponse(data, status);
  } catch (error) {
    return jsonResponse(
      {
        error: 'POLLEN_UPSTREAM_ERROR',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to fetch pollen forecast.',
      },
      502,
    );
  }
}
