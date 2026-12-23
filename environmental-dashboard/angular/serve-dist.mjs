import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseCliArgs(argv) {
  let host = '127.0.0.1';
  let port = Number(process.env.PORT || 4200);

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--host' && argv[i + 1]) {
      host = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--host=')) {
      host = arg.slice('--host='.length);
    } else if (arg === '--port' && argv[i + 1]) {
      port = Number(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--port=')) {
      port = Number(arg.slice('--port='.length));
    }
  }

  // Enforce strict local loopback binding (never 0.0.0.0)
  const normalizedHost = host === 'localhost' || host === '127.0.0.1' ? '127.0.0.1' : '127.0.0.1';
  const normalizedPort = Number.isFinite(port) && port > 0 && port < 65536 ? port : 4200;

  return { host: normalizedHost, port: normalizedPort };
}

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env) || !process.env[key]) {
      process.env[key] = value;
    }
  }
}

function resolveDistDir() {
  const candidates = [
    path.join(__dirname, 'dist', 'environmental-dashboard-angular', 'browser'),
    path.join(__dirname, 'dist', 'environmental-dashboard-angular'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'index.html'))) {
      return candidate;
    }
  }

  const distRoot = path.join(__dirname, 'dist');
  if (fs.existsSync(distRoot)) {
    for (const entry of fs.readdirSync(distRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const browserDir = path.join(distRoot, entry.name, 'browser');
      if (fs.existsSync(path.join(browserDir, 'index.html'))) {
        return browserDir;
      }
      const directDir = path.join(distRoot, entry.name);
      if (fs.existsSync(path.join(directDir, 'index.html'))) {
        return directDir;
      }
    }
  }

  return candidates[0];
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const ALLOWED_AQI_MAP_TYPES = new Set([
  'US_AQI',
  'UAQI_RED_GREEN',
  'UAQI_INDIGO_PERSIAN',
  'PM25_INDIGO_PERSIAN',
]);

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

function sendJson(res, statusCode, payload) {
  setSecurityHeaders(res);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > 64 * 1024) {
      throw new Error('Request body too large');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function parseCoordinates(searchParams, body = null) {
  const rawLat = searchParams.get('lat') ?? body?.lat ?? body?.location?.latitude;
  const rawLng = searchParams.get('lng') ?? body?.lng ?? body?.location?.longitude;
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }
  return { lat, lng };
}

function getApiKey() {
  const key = (process.env.GOOGLE_MAPS_API_KEY || '').trim();
  if (!key || key === 'your_google_maps_api_key_here') {
    return '';
  }
  return key;
}

async function fetchUpstreamJson({ url, method = 'GET', apiKey, fieldMask, body, referer, requireFieldMask = false }) {
  const buildHeaders = (includeFieldMask) => {
    const headers = {
      'X-Goog-Api-Key': apiKey,
      Accept: 'application/json',
    };
    if (includeFieldMask && fieldMask) {
      headers['X-Goog-FieldMask'] = fieldMask;
    }
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (referer) {
      headers['Referer'] = referer;
    }
    return headers;
  };

  let response = await fetch(url, {
    method,
    headers: buildHeaders(true),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!requireFieldMask && response.status === 400 && fieldMask) {
    const text = await response.text();
    if (/field\s*mask/i.test(text)) {
      response = await fetch(url, {
        method,
        headers: buildHeaders(false),
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } else {
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { error: { message: text } };
      }
      return { status: response.status, ok: response.ok, data: parsed };
    }
  }

  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }

  return { status: response.status, ok: response.ok, data };
}

loadEnvFile(path.join(__dirname, '.env'));

const { host, port } = parseCliArgs(process.argv.slice(2));
const distDir = resolveDistDir();

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || '/', `http://${host}:${port}`);
    const pathname = reqUrl.pathname;
    const referer = req.headers.referer || `http://${host}:${port}/`;

    if (pathname === '/env-config.js' && req.method === 'GET') {
      setSecurityHeaders(res);
      const apiKey = getApiKey();
      res.writeHead(200, {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(`window.__ENV__ = Object.freeze({ GOOGLE_MAPS_API_KEY: ${JSON.stringify(apiKey)} });\n`);
      return;
    }

    if (pathname.startsWith('/api/')) {
      const apiKey = getApiKey();
      if (!apiKey) {
        sendJson(res, 503, {
          error: 'MISSING_API_KEY',
          message: 'GOOGLE_MAPS_API_KEY is not configured. Copy .env.example to .env and set your Google Maps Platform API key.',
        });
        return;
      }

      if (pathname === '/api/weather/current' && req.method === 'GET') {
        const coords = parseCoordinates(reqUrl.searchParams);
        if (!coords) {
          sendJson(res, 400, { error: 'INVALID_COORDINATES', message: 'Valid lat and lng query parameters are required.' });
          return;
        }
        const unitsSystem = reqUrl.searchParams.get('unitsSystem') === 'METRIC' ? 'METRIC' : 'IMPERIAL';
        const upstreamUrl = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
        upstreamUrl.searchParams.set('location.latitude', coords.lat.toFixed(6));
        upstreamUrl.searchParams.set('location.longitude', coords.lng.toFixed(6));
        upstreamUrl.searchParams.set('unitsSystem', unitsSystem);
        upstreamUrl.searchParams.set('languageCode', 'en');

        const result = await fetchUpstreamJson({
          url: upstreamUrl.toString(),
          apiKey,
          fieldMask:
            'currentTime,timeZone,weatherCondition,temperature,feelsLikeTemperature,relativeHumidity,uvIndex,wind,precipitation,cloudCover,isDaytime',
          referer,
        });
        sendJson(res, result.status, result.data);
        return;
      }

      if (pathname === '/api/weather/forecast' && req.method === 'GET') {
        const coords = parseCoordinates(reqUrl.searchParams);
        if (!coords) {
          sendJson(res, 400, { error: 'INVALID_COORDINATES', message: 'Valid lat and lng query parameters are required.' });
          return;
        }
        const unitsSystem = reqUrl.searchParams.get('unitsSystem') === 'METRIC' ? 'METRIC' : 'IMPERIAL';
        const daysRaw = Number(reqUrl.searchParams.get('days') || 5);
        const days = Number.isInteger(daysRaw) && daysRaw >= 1 && daysRaw <= 10 ? daysRaw : 5;
        const upstreamUrl = new URL('https://weather.googleapis.com/v1/forecast/days:lookup');
        upstreamUrl.searchParams.set('location.latitude', coords.lat.toFixed(6));
        upstreamUrl.searchParams.set('location.longitude', coords.lng.toFixed(6));
        upstreamUrl.searchParams.set('unitsSystem', unitsSystem);
        upstreamUrl.searchParams.set('days', String(days));
        upstreamUrl.searchParams.set('pageSize', String(days));
        upstreamUrl.searchParams.set('languageCode', 'en');

        const result = await fetchUpstreamJson({
          url: upstreamUrl.toString(),
          apiKey,
          fieldMask: 'forecastDays,timeZone',
          referer,
        });
        sendJson(res, result.status, result.data);
        return;
      }

      if (pathname === '/api/air-quality/current' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const coords = parseCoordinates(reqUrl.searchParams, body);
        if (!coords) {
          sendJson(res, 400, { error: 'INVALID_COORDINATES', message: 'Valid lat and lng coordinates are required.' });
          return;
        }

        const result = await fetchUpstreamJson({
          url: 'https://airquality.googleapis.com/v1/currentConditions:lookup',
          method: 'POST',
          apiKey,
          fieldMask: 'dateTime,regionCode,indexes,pollutants,healthRecommendations',
          referer,
          body: {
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
          },
        });
        sendJson(res, result.status, result.data);
        return;
      }

      if (
        (pathname === '/api/air-quality/tiles' || pathname.startsWith('/api/air-quality/tiles/')) &&
        req.method === 'GET'
      ) {
        let mapType = reqUrl.searchParams.get('mapType') || 'US_AQI';
        let zoomStr = reqUrl.searchParams.get('zoom') ?? reqUrl.searchParams.get('z');
        let xStr = reqUrl.searchParams.get('x');
        let yStr = reqUrl.searchParams.get('y');

        if (pathname.startsWith('/api/air-quality/tiles/')) {
          const parts = pathname.slice('/api/air-quality/tiles/'.length).split('/').filter(Boolean);
          if (parts.length === 4) {
            [mapType, zoomStr, xStr, yStr] = parts;
          }
        }

        const zoom = Number(zoomStr);
        const x = Number(xStr);
        const y = Number(yStr);

        if (!ALLOWED_AQI_MAP_TYPES.has(mapType)) {
          sendJson(res, 400, { error: 'INVALID_MAP_TYPE', message: 'Unsupported air quality mapType.' });
          return;
        }
        if (!Number.isInteger(zoom) || zoom < 0 || zoom > 16) {
          sendJson(res, 400, { error: 'INVALID_ZOOM', message: 'Zoom must be an integer between 0 and 16.' });
          return;
        }
        const maxTile = 1 << zoom;
        if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= maxTile || y < 0 || y >= maxTile) {
          sendJson(res, 400, { error: 'INVALID_TILE_COORDS', message: 'Tile coordinates out of bounds.' });
          return;
        }

        const tileUrl = `https://airquality.googleapis.com/v1/mapTypes/${encodeURIComponent(mapType)}/heatmapTiles/${zoom}/${x}/${y}`;
        const tileRes = await fetch(tileUrl, {
          headers: {
            'X-Goog-Api-Key': apiKey,
            Referer: referer,
          },
        });

        setSecurityHeaders(res);
        if (!tileRes.ok) {
          res.writeHead(tileRes.status, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: 'TILE_FETCH_FAILED', status: tileRes.status }));
          return;
        }

        const buffer = Buffer.from(await tileRes.arrayBuffer());
        res.writeHead(200, {
          'Content-Type': 'image/png',
          'Cache-Control': 'public, max-age=300',
        });
        res.end(buffer);
        return;
      }

      if (pathname === '/api/pollen/forecast' && req.method === 'GET') {
        const coords = parseCoordinates(reqUrl.searchParams);
        if (!coords) {
          sendJson(res, 400, { error: 'INVALID_COORDINATES', message: 'Valid lat and lng query parameters are required.' });
          return;
        }
        const daysRaw = Number(reqUrl.searchParams.get('days') || 3);
        const days = Number.isInteger(daysRaw) && daysRaw >= 1 && daysRaw <= 5 ? daysRaw : 3;
        const upstreamUrl = new URL('https://pollen.googleapis.com/v1/forecast:lookup');
        upstreamUrl.searchParams.set('location.latitude', coords.lat.toFixed(6));
        upstreamUrl.searchParams.set('location.longitude', coords.lng.toFixed(6));
        upstreamUrl.searchParams.set('days', String(days));
        upstreamUrl.searchParams.set('plantsDescription', 'true');
        upstreamUrl.searchParams.set('languageCode', 'en');

        const result = await fetchUpstreamJson({
          url: upstreamUrl.toString(),
          apiKey,
          fieldMask: 'regionCode,dailyInfo',
          referer,
        });
        sendJson(res, result.status, result.data);
        return;
      }

      if (pathname === '/api/solar/building-insights' && req.method === 'GET') {
        const coords = parseCoordinates(reqUrl.searchParams);
        if (!coords) {
          sendJson(res, 400, { error: 'INVALID_COORDINATES', message: 'Valid lat and lng query parameters are required.' });
          return;
        }
        const upstreamUrl = new URL('https://solar.googleapis.com/v1/buildingInsights:findClosest');
        upstreamUrl.searchParams.set('location.latitude', coords.lat.toFixed(6));
        upstreamUrl.searchParams.set('location.longitude', coords.lng.toFixed(6));
        upstreamUrl.searchParams.set('requiredQuality', 'BASE');

        const result = await fetchUpstreamJson({
          url: upstreamUrl.toString(),
          apiKey,
          fieldMask:
            'name,center,boundingBox,imageryDate,imageryQuality,postalCode,administrativeArea,regionCode,solarPotential',
          referer,
        });

        if (result.status === 404) {
          sendJson(res, 200, {
            available: false,
            upstreamStatus: 404,
            status: 'NOT_FOUND',
            message:
              result.data?.error?.message ||
              'No building rooftop coverage found within 50 meters of these coordinates.',
          });
          return;
        }

        if (!result.ok) {
          sendJson(res, result.status, result.data);
          return;
        }

        sendJson(res, 200, { available: true, ...result.data });
        return;
      }

      if (pathname === '/api/places/search-text' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const textQuery = String(body?.textQuery || '').trim();
        if (!textQuery) {
          sendJson(res, 400, { error: 'INVALID_QUERY', message: 'textQuery is required.' });
          return;
        }

        const result = await fetchUpstreamJson({
          url: 'https://places.googleapis.com/v1/places:searchText',
          method: 'POST',
          apiKey,
          fieldMask: 'places.id,places.displayName,places.formattedAddress,places.location',
          requireFieldMask: true,
          referer,
          body: {
            textQuery,
            languageCode: 'en',
            pageSize: 1,
          },
        });
        sendJson(res, result.status, result.data);
        return;
      }

      sendJson(res, 404, { error: 'NOT_FOUND', message: `Unknown API route: ${pathname}` });
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      setSecurityHeaders(res);
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    const decodedPath = decodeURIComponent(pathname);
    const relativePath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
    let filePath = path.resolve(distDir, relativePath);

    if (!filePath.startsWith(path.resolve(distDir))) {
      setSecurityHeaders(res);
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(distDir, 'index.html');
    }

    if (!fs.existsSync(filePath)) {
      setSecurityHeaders(res);
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Build output not found. Run `npm run build` first.');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    setSecurityHeaders(res);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error('[serve-dist] Request error:', err);
    if (!res.headersSent) {
      sendJson(res, 500, {
        error: 'INTERNAL_SERVER_ERROR',
        message: err instanceof Error ? err.message : 'Unexpected server error',
      });
    } else {
      res.end();
    }
  }
});

server.listen(port, host, () => {
  console.log(`Environmental Dashboard server listening at http://${host}:${port}`);
  console.log(`Serving static assets from ${distDir}`);
});
