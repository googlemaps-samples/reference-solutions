import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getApiKey, missingApiKeyResponse } from '#lib/server/gmp';

const ALLOWED_MAP_TYPES = new Set([
  'US_AQI',
  'UAQI_RED_GREEN',
  'UAQI_INDIGO_PERSIAN',
  'PM25_INDIGO_PERSIAN',
  'GBR_DEFRA',
  'DEU_UBA',
  'CAN_EC',
  'FRA_ATMO'
]);

export const GET: RequestHandler = async ({ url }) => {
  const apiKey = getApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  const mapType = url.searchParams.get('mapType') ?? 'US_AQI';
  if (!ALLOWED_MAP_TYPES.has(mapType)) {
    return json({ error: 'INVALID_MAP_TYPE', message: 'Unsupported AQI mapType.' }, { status: 400 });
  }

  const zoom = Number(url.searchParams.get('zoom'));
  const x = Number(url.searchParams.get('x'));
  const y = Number(url.searchParams.get('y'));

  if (
    !Number.isInteger(zoom) ||
    zoom < 0 ||
    zoom > 16 ||
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    x < 0 ||
    y < 0 ||
    x >= 1 << zoom ||
    y >= 1 << zoom
  ) {
    return json({ error: 'INVALID_TILE_COORDS', message: 'Valid zoom (0-16), x, and y tile indices are required.' }, { status: 400 });
  }

  const upstreamUrl = `https://airquality.googleapis.com/v1/mapTypes/${encodeURIComponent(mapType)}/heatmapTiles/${zoom}/${x}/${y}`;

  try {
    const upstream = await fetch(upstreamUrl, {
      headers: {
        'X-Goog-Api-Key': apiKey
      }
    });

    if (!upstream.ok) {
      return new Response(null, { status: upstream.status });
    }

    const bytes = await upstream.arrayBuffer();
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=300'
      }
    });
  } catch {
    return new Response(null, { status: 502 });
  }
};
