import { defineConfig, loadEnv, type Connect } from 'vite';
import react from '@vitejs/plugin-react';
import type { IncomingMessage, ServerResponse } from 'node:http';

function createTimezoneMiddleware(apiKey: string): Connect.NextHandleFunction {
  return async (req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction) => {
    const reqUrl = req.url ?? '';
    if (!reqUrl.startsWith('/api/timezone')) {
      next();
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Cache-Control', 'no-store');

    if (req.method !== 'GET') {
      res.statusCode = 405;
      res.end(JSON.stringify({ ok: false, status: 'METHOD_NOT_ALLOWED', errorMessage: 'Method not allowed' }));
      return;
    }

    const parsed = new URL(reqUrl, 'http://127.0.0.1');
    const rawLat = parsed.searchParams.get('lat')?.trim() ?? '';
    const rawLng = parsed.searchParams.get('lng')?.trim() ?? '';
    const lat = rawLat ? Number(rawLat) : Number.NaN;
    const lng = rawLng ? Number(rawLng) : Number.NaN;
    const rawTs = parsed.searchParams.get('timestamp');
    const timestamp = rawTs ? Number(rawTs) : Math.floor(Date.now() / 1000);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180 ||
      !Number.isFinite(timestamp)
    ) {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, status: 'INVALID_REQUEST', errorMessage: 'Invalid coordinates or timestamp' }));
      return;
    }

    if (!apiKey) {
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          ok: false,
          status: 'MISSING_API_KEY',
          errorMessage: 'VITE_GOOGLE_MAPS_API_KEY is not configured; using Place UTC offset fallback.'
        })
      );
      return;
    }

    try {
      const upstream = new URL('https://maps.googleapis.com/maps/api/timezone/json');
      upstream.searchParams.set('location', `${lat},${lng}`);
      upstream.searchParams.set('timestamp', String(Math.floor(timestamp)));
      upstream.searchParams.set('language', 'en');
      upstream.searchParams.set('key', apiKey);

      const upstreamRes = await fetch(upstream.toString(), {
        headers: { Accept: 'application/json' }
      });

      if (!upstreamRes.ok) {
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            ok: false,
            status: 'UPSTREAM_HTTP_ERROR',
            errorMessage: `Time Zone API returned HTTP ${upstreamRes.status}`
          })
        );
        return;
      }

      const data = (await upstreamRes.json()) as {
        status?: string;
        timeZoneId?: string;
        timeZoneName?: string;
        rawOffset?: number;
        dstOffset?: number;
        errorMessage?: string;
      };

      if (data.status === 'OK' && data.timeZoneId) {
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            ok: true,
            status: data.status,
            timeZoneId: data.timeZoneId,
            timeZoneName: data.timeZoneName ?? data.timeZoneId,
            rawOffset: typeof data.rawOffset === 'number' ? data.rawOffset : 0,
            dstOffset: typeof data.dstOffset === 'number' ? data.dstOffset : 0
          })
        );
        return;
      }

      res.statusCode = 200;
      res.end(
        JSON.stringify({
          ok: false,
          status: data.status ?? 'UNKNOWN_ERROR',
          errorMessage: data.errorMessage ?? 'Time Zone API unavailable; using Place UTC offset fallback.'
        })
      );
    } catch (err) {
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          ok: false,
          status: 'NETWORK_ERROR',
          errorMessage: err instanceof Error ? err.message : 'Failed to reach Time Zone API'
        })
      );
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiKey = env.VITE_GOOGLE_MAPS_API_KEY ?? '';

  return {
    plugins: [
      react(),
      {
        name: 'gmp-timezone-proxy',
        configureServer(server) {
          server.middlewares.use(createTimezoneMiddleware(apiKey));
        },
        configurePreviewServer(server) {
          server.middlewares.use(createTimezoneMiddleware(apiKey));
        }
      }
    ],
    server: {
      host: '127.0.0.1',
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN'
      }
    },
    preview: {
      host: '127.0.0.1',
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN'
      }
    }
  };
});
