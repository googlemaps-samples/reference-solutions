import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
  getApiKey,
  missingApiKeyResponse,
  parseCoordinates,
  parseUnitsSystem,
  proxyGmpJson
} from '#lib/server/gmp';

const FIELD_MASK =
  'currentTime,timeZone,weatherCondition,temperature,feelsLikeTemperature,relativeHumidity,uvIndex,wind,precipitation,cloudCover,isDaytime';

export const GET: RequestHandler = async ({ url }) => {
  const apiKey = getApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  const coords = parseCoordinates(url);
  if (!coords) {
    return json({ error: 'INVALID_COORDINATES', message: 'Valid lat and lng parameters are required.' }, { status: 400 });
  }

  const unitsSystem = parseUnitsSystem(url);
  const upstreamUrl = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
  upstreamUrl.searchParams.set('location.latitude', String(coords.lat));
  upstreamUrl.searchParams.set('location.longitude', String(coords.lng));
  upstreamUrl.searchParams.set('unitsSystem', unitsSystem);
  upstreamUrl.searchParams.set('languageCode', 'en');

  return proxyGmpJson({
    url: upstreamUrl.toString(),
    method: 'GET',
    apiKey,
    fieldMask: FIELD_MASK
  });
};
