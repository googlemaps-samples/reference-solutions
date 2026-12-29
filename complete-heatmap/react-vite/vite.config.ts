import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin, type ViteDevServer, type PreviewServer } from 'vite';
import react from '@vitejs/plugin-react';

function attachWeatherProxy(
  middlewares: ViteDevServer['middlewares'] | PreviewServer['middlewares'],
  apiKey: string,
) {
  middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const rawUrl = req.url || '';
    if (!rawUrl.startsWith('/api/weather/current')) {
      next();
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    if (req.method !== 'GET') {
      res.statusCode = 405;
      res.end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }

    const parsed = new URL(rawUrl, 'http://127.0.0.1');
    const rawLat = parsed.searchParams.get('lat')?.trim() ?? '';
    const rawLng = parsed.searchParams.get('lng')?.trim() ?? '';
    const lat = rawLat ? Number(rawLat) : Number.NaN;
    const lng = rawLng ? Number(rawLng) : Number.NaN;

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'Invalid lat/lng query parameters' }));
      return;
    }

    const resolvedKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || apiKey;

    if (!resolvedKey || resolvedKey === 'your_google_maps_api_key_here') {
      res.statusCode = 503;
      res.end(JSON.stringify({ error: 'Google Maps API key not configured for Weather API proxy' }));
      return;
    }

    try {
      const upstreamUrl = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
      upstreamUrl.searchParams.set('key', resolvedKey);
      upstreamUrl.searchParams.set('location.latitude', lat.toFixed(6));
      upstreamUrl.searchParams.set('location.longitude', lng.toFixed(6));

      const upstreamRes = await fetch(upstreamUrl.toString(), {
        headers: { Accept: 'application/json' },
      });

      const bodyText = await upstreamRes.text();
      res.statusCode = upstreamRes.status;
      res.end(bodyText);
    } catch (error) {
      res.statusCode = 502;
      res.end(
        JSON.stringify({
          error: error instanceof Error ? error.message : 'Weather API upstream request failed',
        }),
      );
    }
  });
}

function weatherApiProxyPlugin(apiKey: string): Plugin {
  return {
    name: 'gmp-weather-proxy',
    configureServer(server) {
      attachWeatherProxy(server.middlewares, apiKey);
    },
    configurePreviewServer(server) {
      attachWeatherProxy(server.middlewares, apiKey);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiKey = env.VITE_GOOGLE_MAPS_API_KEY || env.GOOGLE_MAPS_API_KEY || '';

  return {
    plugins: [react(), weatherApiProxyPlugin(apiKey)],
    server: {
      host: '127.0.0.1',
      port: 5173,
    },
    preview: {
      host: '127.0.0.1',
    },
  };
});
