import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getApiKey, missingApiKeyResponse, proxyGmpJson } from '#lib/server/gmp';

const FIELD_MASK = 'dateTime,regionCode,indexes,pollutants,healthRecommendations';

export const POST: RequestHandler = async ({ request }) => {
  const apiKey = getApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  let body: { lat?: unknown; lng?: unknown };
  try {
    body = (await request.json()) as { lat?: unknown; lng?: unknown };
  } catch {
    return json({ error: 'INVALID_JSON', message: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const lat = Number(body.lat);
  const lng = Number(body.lng);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return json({ error: 'INVALID_COORDINATES', message: 'Valid lat and lng coordinates are required.' }, { status: 400 });
  }

  return proxyGmpJson({
    url: 'https://airquality.googleapis.com/v1/currentConditions:lookup',
    method: 'POST',
    apiKey,
    fieldMask: FIELD_MASK,
    body: {
      universalAqi: true,
      location: { latitude: lat, longitude: lng },
      extraComputations: [
        'HEALTH_RECOMMENDATIONS',
        'DOMINANT_POLLUTANT_CONCENTRATION',
        'POLLUTANT_CONCENTRATION',
        'LOCAL_AQI',
        'POLLUTANT_ADDITIONAL_INFO'
      ],
      languageCode: 'en'
    }
  });
};
