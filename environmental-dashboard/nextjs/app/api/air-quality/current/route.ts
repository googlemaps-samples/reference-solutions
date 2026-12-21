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

export async function POST(request: NextRequest) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  let body: { lat?: unknown; lng?: unknown };
  try {
    body = (await request.json()) as { lat?: unknown; lng?: unknown };
  } catch {
    return jsonResponse(
      { error: 'INVALID_JSON', message: 'Request body must be valid JSON.' },
      400,
    );
  }

  const coords = parseLatLng(body.lat, body.lng);
  if (!coords) {
    return invalidCoordinatesResponse();
  }

  const payload = {
    universalAqi: true,
    location: {
      latitude: coords.lat,
      longitude: coords.lng,
    },
    extraComputations: [
      'HEALTH_RECOMMENDATIONS',
      'DOMINANT_POLLUTANT_CONCENTRATION',
      'POLLUTANT_CONCENTRATION',
      'LOCAL_AQI',
      'POLLUTANT_ADDITIONAL_INFO',
    ],
    languageCode: 'en',
  };

  try {
    const { status, data } = await forwardGoogleApiJson(
      'https://airquality.googleapis.com/v1/currentConditions:lookup',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      },
      apiKey,
    );
    return jsonResponse(data, status);
  } catch (error) {
    return jsonResponse(
      {
        error: 'AIR_QUALITY_UPSTREAM_ERROR',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to fetch air quality conditions.',
      },
      502,
    );
  }
}
