import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const ALLOWED_AQI_MAP_TYPES = new Set([
  'US_AQI',
  'UAQI_RED_GREEN',
  'UAQI_INDIGO_PERSIAN',
  'PM25_INDIGO_PERSIAN',
  'GBR_DEFRA',
  'DEU_UBA',
  'CAN_EC',
  'FRA_ATMO',
]);

const ALLOWED_UNITS = new Set(['IMPERIAL', 'METRIC']);

function setSecurityHeaders(res: ServerResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  setSecurityHeaders(res);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function parseCoordinate(value: string | null, min: number, max: number): number | null {
  if (!value) return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

function parseIntInRange(value: string | null, min: number, max: number, fallback: number): number | null {
  if (value === null || value === '') return fallback;
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) return null;
  return num;
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > 64 * 1024) {
      throw new Error('Request body too large');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Expected JSON object');
  }
  return parsed as Record<string, unknown>;
}

function buildUpstreamHeaders(
  apiKey: string,
  req: IncomingMessage,
  extra?: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Goog-Api-Key': apiKey,
    ...extra,
  };
  const referer = req.headers.referer;
  if (typeof referer === 'string' && referer.length > 0) {
    headers['Referer'] = referer;
  }
  return headers;
}

function createEnvironmentalProxyMiddleware(getApiKey: () => string): Connect.NextHandleFunction {
  return async (req, res, next) => {
    setSecurityHeaders(res);

    const rawUrl = req.url ?? '/';
    const url = new URL(rawUrl, 'http://127.0.0.1');
    const pathname = url.pathname;

    if (!pathname.startsWith('/api/')) {
      next();
      return;
    }

    const apiKey = getApiKey();
    if (!apiKey) {
      sendJson(res, 503, {
        error: 'Server API key is not configured. Set VITE_GOOGLE_MAPS_API_KEY in .env.local.',
      });
      return;
    }

    try {
      // 1. GET /api/weather/current
      if (req.method === 'GET' && pathname === '/api/weather/current') {
        const lat = parseCoordinate(url.searchParams.get('lat'), -90, 90);
        const lng = parseCoordinate(url.searchParams.get('lng'), -180, 180);
        const units = url.searchParams.get('unitsSystem') ?? 'IMPERIAL';
        if (lat === null || lng === null || !ALLOWED_UNITS.has(units)) {
          sendJson(res, 400, { error: 'Invalid lat, lng, or unitsSystem parameter.' });
          return;
        }
        const upstreamUrl = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
        upstreamUrl.searchParams.set('location.latitude', lat.toFixed(6));
        upstreamUrl.searchParams.set('location.longitude', lng.toFixed(6));
        upstreamUrl.searchParams.set('unitsSystem', units);
        upstreamUrl.searchParams.set('languageCode', 'en');

        const upstreamRes = await fetch(upstreamUrl, {
          headers: buildUpstreamHeaders(apiKey, req),
        });
        const data = await upstreamRes.json();
        sendJson(res, upstreamRes.status, data);
        return;
      }

      // 2. GET /api/weather/forecast
      if (req.method === 'GET' && pathname === '/api/weather/forecast') {
        const lat = parseCoordinate(url.searchParams.get('lat'), -90, 90);
        const lng = parseCoordinate(url.searchParams.get('lng'), -180, 180);
        const units = url.searchParams.get('unitsSystem') ?? 'IMPERIAL';
        const days = parseIntInRange(url.searchParams.get('days'), 1, 10, 5);
        if (lat === null || lng === null || !ALLOWED_UNITS.has(units) || days === null) {
          sendJson(res, 400, { error: 'Invalid lat, lng, unitsSystem, or days parameter.' });
          return;
        }
        const upstreamUrl = new URL('https://weather.googleapis.com/v1/forecast/days:lookup');
        upstreamUrl.searchParams.set('location.latitude', lat.toFixed(6));
        upstreamUrl.searchParams.set('location.longitude', lng.toFixed(6));
        upstreamUrl.searchParams.set('unitsSystem', units);
        upstreamUrl.searchParams.set('days', String(days));
        upstreamUrl.searchParams.set('pageSize', String(days));
        upstreamUrl.searchParams.set('languageCode', 'en');

        const upstreamRes = await fetch(upstreamUrl, {
          headers: buildUpstreamHeaders(apiKey, req),
        });
        const data = await upstreamRes.json();
        sendJson(res, upstreamRes.status, data);
        return;
      }

      // 3. POST /api/air-quality/current
      if (req.method === 'POST' && pathname === '/api/air-quality/current') {
        const body = await readJsonBody(req);
        const lat = typeof body.lat === 'number' && Number.isFinite(body.lat) && body.lat >= -90 && body.lat <= 90 ? body.lat : null;
        const lng = typeof body.lng === 'number' && Number.isFinite(body.lng) && body.lng >= -180 && body.lng <= 180 ? body.lng : null;
        if (lat === null || lng === null) {
          sendJson(res, 400, { error: 'Invalid lat or lng in request body.' });
          return;
        }
        const upstreamRes = await fetch('https://airquality.googleapis.com/v1/currentConditions:lookup', {
          method: 'POST',
          headers: buildUpstreamHeaders(apiKey, req, {
            'Content-Type': 'application/json',
          }),
          body: JSON.stringify({
            universalAqi: true,
            location: { latitude: lat, longitude: lng },
            extraComputations: [
              'HEALTH_RECOMMENDATIONS',
              'DOMINANT_POLLUTANT_CONCENTRATION',
              'POLLUTANT_CONCENTRATION',
              'LOCAL_AQI',
              'POLLUTANT_ADDITIONAL_INFO',
            ],
            languageCode: 'en',
          }),
        });
        const data = await upstreamRes.json();
        sendJson(res, upstreamRes.status, data);
        return;
      }

      // 4. GET /api/air-quality/tiles (query params) OR /api/air-quality/tiles/:mapType/:zoom/:x/:y
      if (req.method === 'GET' && pathname.startsWith('/api/air-quality/tiles')) {
        let mapType = url.searchParams.get('mapType') ?? 'US_AQI';
        let zoomStr = url.searchParams.get('zoom');
        let xStr = url.searchParams.get('x');
        let yStr = url.searchParams.get('y');

        if (pathname !== '/api/air-quality/tiles') {
          const segments = pathname.replace('/api/air-quality/tiles/', '').split('/');
          if (segments.length === 4) {
            [mapType, zoomStr, xStr, yStr] = segments;
          }
        }

        const zoom = parseIntInRange(zoomStr, 0, 16, -1);
        if (!ALLOWED_AQI_MAP_TYPES.has(mapType) || zoom === null || zoom < 0) {
          sendJson(res, 400, { error: 'Invalid mapType or zoom parameter.' });
          return;
        }
        const maxTile = (1 << zoom) - 1;
        const x = parseIntInRange(xStr, 0, maxTile, -1);
        const y = parseIntInRange(yStr, 0, maxTile, -1);
        if (x === null || x < 0 || y === null || y < 0) {
          sendJson(res, 400, { error: 'Invalid tile x or y parameter.' });
          return;
        }

        const upstreamUrl = `https://airquality.googleapis.com/v1/mapTypes/${encodeURIComponent(mapType)}/heatmapTiles/${zoom}/${x}/${y}`;
        const upstreamRes = await fetch(upstreamUrl, {
          headers: buildUpstreamHeaders(apiKey, req),
        });
        if (!upstreamRes.ok) {
          res.statusCode = upstreamRes.status;
          res.end();
          return;
        }
        const arrayBuf = await upstreamRes.arrayBuffer();
        res.statusCode = 200;
        res.setHeader('Content-Type', upstreamRes.headers.get('content-type') ?? 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=300');
        res.end(Buffer.from(arrayBuf));
        return;
      }

      // 5. GET /api/pollen/forecast
      if (req.method === 'GET' && pathname === '/api/pollen/forecast') {
        const lat = parseCoordinate(url.searchParams.get('lat'), -90, 90);
        const lng = parseCoordinate(url.searchParams.get('lng'), -180, 180);
        const days = parseIntInRange(url.searchParams.get('days'), 1, 5, 3);
        if (lat === null || lng === null || days === null) {
          sendJson(res, 400, { error: 'Invalid lat, lng, or days parameter.' });
          return;
        }
        const upstreamUrl = new URL('https://pollen.googleapis.com/v1/forecast:lookup');
        upstreamUrl.searchParams.set('location.latitude', lat.toFixed(6));
        upstreamUrl.searchParams.set('location.longitude', lng.toFixed(6));
        upstreamUrl.searchParams.set('days', String(days));
        upstreamUrl.searchParams.set('plantsDescription', 'true');
        upstreamUrl.searchParams.set('languageCode', 'en');

        const upstreamRes = await fetch(upstreamUrl, {
          headers: buildUpstreamHeaders(apiKey, req),
        });
        const data = await upstreamRes.json();
        sendJson(res, upstreamRes.status, data);
        return;
      }

      // 6. GET /api/solar/building-insights
      if (req.method === 'GET' && pathname === '/api/solar/building-insights') {
        const lat = parseCoordinate(url.searchParams.get('lat'), -90, 90);
        const lng = parseCoordinate(url.searchParams.get('lng'), -180, 180);
        if (lat === null || lng === null) {
          sendJson(res, 400, { error: 'Invalid lat or lng parameter.' });
          return;
        }
        const upstreamUrl = new URL('https://solar.googleapis.com/v1/buildingInsights:findClosest');
        upstreamUrl.searchParams.set('location.latitude', lat.toFixed(5));
        upstreamUrl.searchParams.set('location.longitude', lng.toFixed(5));
        upstreamUrl.searchParams.set('requiredQuality', 'BASE');

        const upstreamRes = await fetch(upstreamUrl, {
          headers: buildUpstreamHeaders(apiKey, req),
        });
        const data = (await upstreamRes.json()) as Record<string, unknown>;
        if (upstreamRes.status === 404) {
          sendJson(res, 200, {
            covered: false,
            status: 'NOT_FOUND',
            message:
              'No Solar API building footprint found within 50 meters of these coordinates. Click a nearby building rooftop or search an address to inspect solar potential.',
          });
          return;
        }
        if (!upstreamRes.ok) {
          sendJson(res, upstreamRes.status, data);
          return;
        }
        sendJson(res, 200, {
          covered: true,
          ...data,
        });
        return;
      }

      // 7. POST /api/places/search-text
      if (req.method === 'POST' && pathname === '/api/places/search-text') {
        const body = await readJsonBody(req);
        const textQuery = typeof body.textQuery === 'string' ? body.textQuery.trim() : '';
        if (!textQuery || textQuery.length > 200) {
          sendJson(res, 400, { error: 'Invalid textQuery parameter.' });
          return;
        }
        const upstreamRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
          method: 'POST',
          headers: buildUpstreamHeaders(apiKey, req, {
            'Content-Type': 'application/json',
            'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location',
          }),
          body: JSON.stringify({
            textQuery,
            languageCode: 'en',
            maxResultCount: 1,
          }),
        });
        const data = await upstreamRes.json();
        sendJson(res, upstreamRes.status, data);
        return;
      }

      sendJson(res, 404, { error: 'Unknown API route' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upstream proxy error';
      sendJson(res, 502, { error: message });
    }
  };
}

function environmentalApiProxyPlugin(): Plugin {
  let resolvedApiKey = '';
  return {
    name: 'environmental-api-proxy',
    configResolved(config) {
      const env = loadEnv(config.mode, config.root, '');
      resolvedApiKey =
        env.VITE_GOOGLE_MAPS_API_KEY ||
        process.env.VITE_GOOGLE_MAPS_API_KEY ||
        process.env.GOOGLE_MAPS_API_KEY ||
        '';
    },
    configureServer(server) {
      server.middlewares.use(createEnvironmentalProxyMiddleware(() => resolvedApiKey));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createEnvironmentalProxyMiddleware(() => resolvedApiKey));
    },
  };
}

export default defineConfig({
  plugins: [react(), environmentalApiProxyPlugin()],
  server: {
    host: '127.0.0.1',
  },
  preview: {
    host: '127.0.0.1',
  },
});
