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

function setSecurityHeaders(res: ServerResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  setSecurityHeaders(res);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function parseCoord(value: string | null, min: number, max: number): number | null {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

function parseIntInRange(value: string | null | undefined, min: number, max: number): number | null {
  if (value == null || value === '') return null;
  if (!/^-?\d+$/.test(value)) return null;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const maxBytes = 64 * 1024;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > maxBytes) {
      throw new Error('Request payload too large');
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('JSON body must be an object');
  }
  return parsed as Record<string, unknown>;
}

function createEnvironmentalProxyMiddleware(getApiKey: () => string): Connect.NextHandleFunction {
  return async (req, res, next) => {
    const rawUrl = req.url ?? '/';
    const url = new URL(rawUrl, 'http://127.0.0.1');

    if (!url.pathname.startsWith('/api/')) {
      setSecurityHeaders(res);
      next();
      return;
    }

    const apiKey = getApiKey().trim();
    if (!apiKey || apiKey === 'your_google_maps_api_key_here') {
      sendJson(res, 503, {
        error: 'MISSING_API_KEY',
        message: 'VITE_GOOGLE_MAPS_API_KEY is not configured in .env.local.',
      });
      return;
    }

    try {
      // 1. Weather Current Conditions: GET /api/weather/current
      if (req.method === 'GET' && url.pathname === '/api/weather/current') {
        const lat = parseCoord(url.searchParams.get('lat'), -90, 90);
        const lng = parseCoord(url.searchParams.get('lng'), -180, 180);
        if (lat === null || lng === null) {
          sendJson(res, 400, { error: 'INVALID_COORDINATES', message: 'Valid lat and lng query parameters are required.' });
          return;
        }
        const unitsSystem = url.searchParams.get('unitsSystem') === 'METRIC' ? 'METRIC' : 'IMPERIAL';
        const upstreamUrl = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
        upstreamUrl.searchParams.set('location.latitude', String(lat));
        upstreamUrl.searchParams.set('location.longitude', String(lng));
        upstreamUrl.searchParams.set('unitsSystem', unitsSystem);
        upstreamUrl.searchParams.set('languageCode', 'en');

        const upstream = await fetch(upstreamUrl, {
          headers: { 'X-Goog-Api-Key': apiKey },
        });
        const body = await upstream.text();
        setSecurityHeaders(res);
        res.statusCode = upstream.status;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(body);
        return;
      }

      // 2. Weather Daily Forecast: GET /api/weather/forecast
      if (req.method === 'GET' && url.pathname === '/api/weather/forecast') {
        const lat = parseCoord(url.searchParams.get('lat'), -90, 90);
        const lng = parseCoord(url.searchParams.get('lng'), -180, 180);
        if (lat === null || lng === null) {
          sendJson(res, 400, { error: 'INVALID_COORDINATES', message: 'Valid lat and lng query parameters are required.' });
          return;
        }
        const unitsSystem = url.searchParams.get('unitsSystem') === 'METRIC' ? 'METRIC' : 'IMPERIAL';
        const days = parseIntInRange(url.searchParams.get('days'), 1, 10) ?? 5;

        const upstreamUrl = new URL('https://weather.googleapis.com/v1/forecast/days:lookup');
        upstreamUrl.searchParams.set('location.latitude', String(lat));
        upstreamUrl.searchParams.set('location.longitude', String(lng));
        upstreamUrl.searchParams.set('unitsSystem', unitsSystem);
        upstreamUrl.searchParams.set('days', String(days));
        upstreamUrl.searchParams.set('pageSize', String(days));
        upstreamUrl.searchParams.set('languageCode', 'en');

        const upstream = await fetch(upstreamUrl, {
          headers: { 'X-Goog-Api-Key': apiKey },
        });
        const body = await upstream.text();
        setSecurityHeaders(res);
        res.statusCode = upstream.status;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(body);
        return;
      }

      // 3. Air Quality Current Conditions: POST /api/air-quality/current
      if (req.method === 'POST' && url.pathname === '/api/air-quality/current') {
        const payload = await readJsonBody(req);
        const lat = typeof payload.lat === 'number' && Number.isFinite(payload.lat) ? payload.lat : null;
        const lng = typeof payload.lng === 'number' && Number.isFinite(payload.lng) ? payload.lng : null;
        if (lat === null || lng === null || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
          sendJson(res, 400, { error: 'INVALID_COORDINATES', message: 'Valid numeric lat and lng fields are required.' });
          return;
        }

        const upstream = await fetch('https://airquality.googleapis.com/v1/currentConditions:lookup', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
          },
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
        const body = await upstream.text();
        setSecurityHeaders(res);
        res.statusCode = upstream.status;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(body);
        return;
      }

      // 4. Air Quality Heatmap Tiles: GET /api/air-quality/tiles or /api/air-quality/tiles/:mapType/:zoom/:x/:y
      if (req.method === 'GET' && url.pathname.startsWith('/api/air-quality/tiles')) {
        let mapType = url.searchParams.get('mapType') ?? 'US_AQI';
        let zoomStr = url.searchParams.get('zoom');
        let xStr = url.searchParams.get('x');
        let yStr = url.searchParams.get('y');

        const pathParts = url.pathname.replace(/^\/api\/air-quality\/tiles\/?/, '').split('/').filter(Boolean);
        if (pathParts.length === 4) {
          [mapType, zoomStr, xStr, yStr] = pathParts;
        }

        if (!ALLOWED_AQI_MAP_TYPES.has(mapType)) {
          sendJson(res, 400, { error: 'INVALID_MAP_TYPE', message: 'Unsupported Air Quality tile mapType.' });
          return;
        }

        const zoom = parseIntInRange(zoomStr, 0, 16);
        if (zoom === null) {
          sendJson(res, 400, { error: 'INVALID_ZOOM', message: 'Zoom must be an integer between 0 and 16.' });
          return;
        }

        const maxCoord = (1 << zoom) - 1;
        const x = parseIntInRange(xStr, 0, maxCoord);
        const y = parseIntInRange(yStr, 0, maxCoord);
        if (x === null || y === null) {
          sendJson(res, 400, { error: 'INVALID_TILE_COORDS', message: 'Tile x/y coordinates out of range for zoom level.' });
          return;
        }

        const tileUrl = `https://airquality.googleapis.com/v1/mapTypes/${encodeURIComponent(mapType)}/heatmapTiles/${zoom}/${x}/${y}`;
        const upstream = await fetch(tileUrl, {
          headers: { 'X-Goog-Api-Key': apiKey },
        });

        if (!upstream.ok) {
          const errText = await upstream.text();
          setSecurityHeaders(res);
          res.statusCode = upstream.status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(errText || JSON.stringify({ error: 'TILE_FETCH_FAILED' }));
          return;
        }

        const arrayBuf = await upstream.arrayBuffer();
        setSecurityHeaders(res);
        res.statusCode = 200;
        res.setHeader('Content-Type', upstream.headers.get('content-type') ?? 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=1800');
        res.end(Buffer.from(arrayBuf));
        return;
      }

      // 5. Pollen Forecast: GET /api/pollen/forecast
      if (req.method === 'GET' && url.pathname === '/api/pollen/forecast') {
        const lat = parseCoord(url.searchParams.get('lat'), -90, 90);
        const lng = parseCoord(url.searchParams.get('lng'), -180, 180);
        if (lat === null || lng === null) {
          sendJson(res, 400, { error: 'INVALID_COORDINATES', message: 'Valid lat and lng query parameters are required.' });
          return;
        }
        const days = parseIntInRange(url.searchParams.get('days'), 1, 5) ?? 5;

        const upstreamUrl = new URL('https://pollen.googleapis.com/v1/forecast:lookup');
        upstreamUrl.searchParams.set('location.latitude', String(lat));
        upstreamUrl.searchParams.set('location.longitude', String(lng));
        upstreamUrl.searchParams.set('days', String(days));
        upstreamUrl.searchParams.set('plantsDescription', 'true');
        upstreamUrl.searchParams.set('languageCode', 'en');

        const upstream = await fetch(upstreamUrl, {
          headers: { 'X-Goog-Api-Key': apiKey },
        });
        const body = await upstream.text();
        setSecurityHeaders(res);
        res.statusCode = upstream.status;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(body);
        return;
      }

      // 6. Solar Building Insights: GET /api/solar/building-insights
      if (req.method === 'GET' && url.pathname === '/api/solar/building-insights') {
        const lat = parseCoord(url.searchParams.get('lat'), -90, 90);
        const lng = parseCoord(url.searchParams.get('lng'), -180, 180);
        if (lat === null || lng === null) {
          sendJson(res, 400, { error: 'INVALID_COORDINATES', message: 'Valid lat and lng query parameters are required.' });
          return;
        }

        const requestedQuality = url.searchParams.get('requiredQuality');
        const requiredQuality =
          requestedQuality === 'HIGH' || requestedQuality === 'MEDIUM' || requestedQuality === 'BASE'
            ? requestedQuality
            : 'BASE';

        const upstreamUrl = new URL('https://solar.googleapis.com/v1/buildingInsights:findClosest');
        upstreamUrl.searchParams.set('location.latitude', String(lat));
        upstreamUrl.searchParams.set('location.longitude', String(lng));
        upstreamUrl.searchParams.set('requiredQuality', requiredQuality);

        const upstream = await fetch(upstreamUrl, {
          headers: { 'X-Goog-Api-Key': apiKey },
        });

        if (upstream.status === 404) {
          sendJson(res, 404, {
            coverage: false,
            error: 'NO_BUILDING_COVERAGE',
            message: 'No building solar insights found within 50m of these coordinates.',
          });
          return;
        }

        const body = await upstream.text();
        setSecurityHeaders(res);
        res.statusCode = upstream.status;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(body);
        return;
      }

      // 7. Places API (New) Text Search: POST /api/places/search-text
      if (req.method === 'POST' && url.pathname === '/api/places/search-text') {
        const payload = await readJsonBody(req);
        const textQuery = typeof payload.textQuery === 'string' ? payload.textQuery.trim() : '';
        if (!textQuery) {
          sendJson(res, 400, { error: 'INVALID_QUERY', message: 'textQuery is required.' });
          return;
        }
        const maxResultCount =
          typeof payload.maxResultCount === 'number' && payload.maxResultCount >= 1 && payload.maxResultCount <= 10
            ? Math.floor(payload.maxResultCount)
            : 1;

        const upstream = await fetch('https://places.googleapis.com/v1/places:searchText', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location',
          },
          body: JSON.stringify({
            textQuery,
            maxResultCount,
            languageCode: 'en',
          }),
        });
        const body = await upstream.text();
        setSecurityHeaders(res);
        res.statusCode = upstream.status;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(body);
        return;
      }

      sendJson(res, 404, { error: 'NOT_FOUND', message: `Unknown API route: ${url.pathname}` });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected proxy error';
      sendJson(res, 502, { error: 'PROXY_ERROR', message });
    }
  };
}

function environmentalApiProxyPlugin(apiKey: string): Plugin {
  const middleware = createEnvironmentalProxyMiddleware(() => {
    return (
      apiKey ||
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      ''
    );
  });

  return {
    name: 'environmental-gmp-api-proxy',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiKey =
    env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    env.GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    '';

  return {
    plugins: [react(), environmentalApiProxyPlugin(apiKey)],
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: false,
    },
    preview: {
      host: '127.0.0.1',
      port: 4173,
      strictPort: false,
    },
  };
});
