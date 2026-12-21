import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const MAX_BODY_BYTES = 64 * 1024;

const ROUTES_COMPUTE_FIELD_MASK =
  'routes.distanceMeters,routes.duration,routes.staticDuration,routes.polyline.encodedPolyline,routes.routeLabels,routes.travelAdvisory.fuelConsumptionMicroliters,routes.localizedValues';

const ROUTES_MATRIX_FIELD_MASK =
  'originIndex,destinationIndex,duration,distanceMeters,status,condition';

const PLACES_SEARCH_FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location';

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

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8').trim();
        if (!raw) {
          resolve({});
          return;
        }
        const parsed = JSON.parse(raw) as unknown;
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          reject(new Error('Request body must be a JSON object'));
          return;
        }
        resolve(parsed as Record<string, unknown>);
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });

    req.on('error', (err) => {
      reject(err);
    });
  });
}

function createGmpProxyMiddleware(apiKey: string) {
  return async (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ): Promise<void> => {
    const urlPath = (req.url ?? '').split('?')[0];
    if (!urlPath.startsWith('/api/')) {
      next();
      return;
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
      return;
    }

    if (!apiKey) {
      sendJson(res, 503, {
        error: 'Google Maps API key is not configured on the server.',
      });
      return;
    }

    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (error) {
      sendJson(res, 400, {
        error: error instanceof Error ? error.message : 'Bad request',
      });
      return;
    }

    try {
      if (urlPath === '/api/places/search') {
        const textQuery =
          typeof body.textQuery === 'string' ? body.textQuery.trim() : '';
        if (!textQuery) {
          sendJson(res, 400, { error: 'textQuery is required' });
          return;
        }

        const upstreamPayload: Record<string, unknown> = {
          textQuery,
          maxResultCount:
            typeof body.maxResultCount === 'number'
              ? Math.min(Math.max(1, body.maxResultCount), 10)
              : 1,
          languageCode: 'en',
          regionCode: 'US',
        };

        if (body.locationBias && typeof body.locationBias === 'object') {
          upstreamPayload.locationBias = body.locationBias;
        }

        const upstreamRes = await fetch(
          'https://places.googleapis.com/v1/places:searchText',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': apiKey,
              'X-Goog-FieldMask': PLACES_SEARCH_FIELD_MASK,
            },
            body: JSON.stringify(upstreamPayload),
          },
        );

        const data = (await upstreamRes.json()) as unknown;
        sendJson(res, upstreamRes.status, data);
        return;
      }

      if (urlPath === '/api/routes/compute') {
        if (!body.origin || !body.destination) {
          sendJson(res, 400, { error: 'origin and destination are required' });
          return;
        }

        const upstreamRes = await fetch(
          'https://routes.googleapis.com/directions/v2:computeRoutes',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': apiKey,
              'X-Goog-FieldMask': ROUTES_COMPUTE_FIELD_MASK,
            },
            body: JSON.stringify(body),
          },
        );

        const data = (await upstreamRes.json()) as unknown;
        sendJson(res, upstreamRes.status, data);
        return;
      }

      if (urlPath === '/api/routes/matrix') {
        if (!Array.isArray(body.origins) || !Array.isArray(body.destinations)) {
          sendJson(res, 400, {
            error: 'origins and destinations arrays are required',
          });
          return;
        }

        const upstreamRes = await fetch(
          'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': apiKey,
              'X-Goog-FieldMask': ROUTES_MATRIX_FIELD_MASK,
            },
            body: JSON.stringify(body),
          },
        );

        const data = (await upstreamRes.json()) as unknown;
        sendJson(res, upstreamRes.status, data);
        return;
      }

      sendJson(res, 404, { error: 'Unknown API endpoint' });
    } catch (error) {
      sendJson(res, 502, {
        error:
          error instanceof Error
            ? `Upstream Google Maps request failed: ${error.message}`
            : 'Upstream request failed',
      });
    }
  };
}

function gmpProxyPlugin(apiKey: string): Plugin {
  return {
    name: 'gmp-rideshare-proxy',
    configureServer(server) {
      server.middlewares.use(createGmpProxyMiddleware(apiKey));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createGmpProxyMiddleware(apiKey));
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiKey =
    env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    '';

  const securityHeaders = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
  };

  return {
    plugins: [react(), gmpProxyPlugin(apiKey)],
    server: {
      host: '127.0.0.1',
      port: 5173,
      headers: securityHeaders,
    },
    preview: {
      host: '127.0.0.1',
      port: 4173,
      headers: securityHeaders,
    },
  };
});
