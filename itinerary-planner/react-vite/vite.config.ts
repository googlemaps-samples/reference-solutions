import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin, type ViteDevServer, type PreviewServer } from 'vite';
import react from '@vitejs/plugin-react';

interface TimeZoneUpstreamResponse {
  status?: string;
  errorMessage?: string;
  timeZoneId?: string;
  timeZoneName?: string;
  rawOffset?: number;
  dstOffset?: number;
}

function createTimeZoneMiddleware(apiKey: string) {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const reqUrl = req.url ?? '';
    if (!reqUrl.startsWith('/api/timezone')) {
      next();
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');

    try {
      const parsed = new URL(reqUrl, 'http://127.0.0.1');
      const rawLat = parsed.searchParams.get('lat')?.trim() ?? '';
      const rawLng = parsed.searchParams.get('lng')?.trim() ?? '';
      const lat = rawLat ? Number(rawLat) : Number.NaN;
      const lng = rawLng ? Number(rawLng) : Number.NaN;
      const rawTimestamp = parsed.searchParams.get('timestamp');
      const timestamp = rawTimestamp ? Number(rawTimestamp) : Math.floor(Date.now() / 1000);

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
        res.end(JSON.stringify({ ok: false, status: 'INVALID_REQUEST', errorMessage: 'Invalid coordinates or timestamp.' }));
        return;
      }

      if (!apiKey || apiKey === 'your_google_maps_api_key_here') {
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: false, status: 'NO_API_KEY', errorMessage: 'Missing VITE_GOOGLE_MAPS_API_KEY.' }));
        return;
      }

      const upstream = new URL('https://maps.googleapis.com/maps/api/timezone/json');
      upstream.searchParams.set('location', `${lat},${lng}`);
      upstream.searchParams.set('timestamp', String(Math.floor(timestamp)));
      upstream.searchParams.set('language', 'en');
      upstream.searchParams.set('key', apiKey);

      const upstreamRes = await fetch(upstream.toString());
      if (!upstreamRes.ok) {
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            ok: false,
            status: `HTTP_${upstreamRes.status}`,
            errorMessage: 'Time Zone API request failed.',
          }),
        );
        return;
      }

      const payload = (await upstreamRes.json()) as TimeZoneUpstreamResponse;
      if (payload.status === 'OK' && payload.timeZoneId && payload.timeZoneName) {
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            ok: true,
            status: 'OK',
            timeZoneId: payload.timeZoneId,
            timeZoneName: payload.timeZoneName,
            rawOffset: payload.rawOffset ?? 0,
            dstOffset: payload.dstOffset ?? 0,
          }),
        );
        return;
      }

      res.statusCode = 200;
      res.end(
        JSON.stringify({
          ok: false,
          status: payload.status ?? 'UNKNOWN_ERROR',
          errorMessage: payload.errorMessage ?? 'Time Zone API returned non-OK status.',
        }),
      );
    } catch {
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          ok: false,
          status: 'PROXY_ERROR',
          errorMessage: 'Unable to reach Time Zone API.',
        }),
      );
    }
  };
}

function timeZoneProxyPlugin(apiKey: string): Plugin {
  return {
    name: 'gmp-timezone-proxy',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(createTimeZoneMiddleware(apiKey));
    },
    configurePreviewServer(server: PreviewServer) {
      server.middlewares.use(createTimeZoneMiddleware(apiKey));
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiKey = env.VITE_GOOGLE_MAPS_API_KEY ?? process.env.VITE_GOOGLE_MAPS_API_KEY ?? '';

  return {
    plugins: [react(), timeZoneProxyPlugin(apiKey)],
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
