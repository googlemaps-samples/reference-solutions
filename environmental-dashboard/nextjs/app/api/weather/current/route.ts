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

  const unitsParam = searchParams.get('unitsSystem');
  const unitsSystem = unitsParam === 'METRIC' ? 'METRIC' : 'IMPERIAL';

  const upstreamUrl = new URL(
    'https://weather.googleapis.com/v1/currentConditions:lookup',
  );
  upstreamUrl.searchParams.set('location.latitude', String(coords.lat));
  upstreamUrl.searchParams.set('location.longitude', String(coords.lng));
  upstreamUrl.searchParams.set('unitsSystem', unitsSystem);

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
        error: 'WEATHER_UPSTREAM_ERROR',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to fetch current weather conditions.',
      },
      502,
    );
  }
}
