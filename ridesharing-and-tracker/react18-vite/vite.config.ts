import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin, type ViteDevServer, type PreviewServer } from 'vite';
import react from '@vitejs/plugin-react';

const MAX_BODY_BYTES = 1024 * 1024;

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
};

function applySecurityHeaders(res: ServerResponse): void {
  for (const [header, value] of Object.entries(SECURITY_HEADERS)) {
    if (!res.hasHeader(header)) {
      res.setHeader(header, value);
    }
  }
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  applySecurityHeaders(res);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error('Request payload exceeds 1MB limit'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw) as unknown;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new Error('JSON body must be an object'));
          return;
        }
        resolve(parsed as Record<string, unknown>);
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });

    req.on('error', (err) => reject(err));
  });
}

function createGmpProxyPlugin(apiKey: string): Plugin {
  const attachMiddleware = (server: ViteDevServer | PreviewServer) => {
    server.middlewares.use((req, res, next) => {
      applySecurityHeaders(res);

      const reqPath = (req.url ?? '').split('?')[0];
      if (!reqPath.startsWith('/api/')) {
        next();
        return;
      }

      if (req.method !== 'POST') {
        sendJson(res, 405, { error: 'Method Not Allowed. Use POST.' });
        return;
      }

      if (!apiKey || apiKey === 'your_google_maps_api_key_here') {
        sendJson(res, 503, {
          error:
            'Missing VITE_GOOGLE_MAPS_API_KEY. Set it in .env.local to enable Google Maps Platform proxy endpoints.',
        });
        return;
      }

      void (async () => {
        try {
          const body = await readJsonBody(req);
          const forwardHeaders: Record<string, string> = {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
          };
          const referer = req.headers.referer ?? req.headers.origin;
          if (typeof referer === 'string' && referer.length > 0) {
            forwardHeaders.Referer = referer;
          }

          let upstreamUrl = '';
          let fieldMask = '';

          if (reqPath === '/api/routes/compute') {
            upstreamUrl = 'https://routes.googleapis.com/directions/v2:computeRoutes';
            fieldMask =
              'routes.distanceMeters,routes.duration,routes.staticDuration,routes.polyline.encodedPolyline,routes.routeLabels,routes.travelAdvisory.fuelConsumptionMicroliters,routes.localizedValues';
          } else if (reqPath === '/api/routes/matrix') {
            upstreamUrl = 'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix';
            fieldMask = 'originIndex,destinationIndex,duration,distanceMeters,status,condition';
          } else if (reqPath === '/api/places/search') {
            upstreamUrl = 'https://places.googleapis.com/v1/places:searchText';
            fieldMask = 'places.id,places.displayName,places.formattedAddress,places.location';
          } else {
            sendJson(res, 404, { error: `Unknown API route: ${reqPath}` });
            return;
          }

          forwardHeaders['X-Goog-FieldMask'] = fieldMask;

          const upstreamRes = await fetch(upstreamUrl, {
            method: 'POST',
            headers: forwardHeaders,
            body: JSON.stringify(body),
          });

          const text = await upstreamRes.text();
          applySecurityHeaders(res);
          res.statusCode = upstreamRes.status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(text);
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Proxy request failed';
          sendJson(res, 500, { error: message });
        }
      })();
    });
  };

  return {
    name: 'gmp-bff-proxy',
    configureServer(server) {
      attachMiddleware(server);
    },
    configurePreviewServer(server) {
      attachMiddleware(server);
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

  return {
    plugins: [react(), createGmpProxyPlugin(apiKey)],
    server: {
      host: '127.0.0.1',
      port: 5173,
    },
    preview: {
      host: '127.0.0.1',
      port: 4173,
    },
  };
});
