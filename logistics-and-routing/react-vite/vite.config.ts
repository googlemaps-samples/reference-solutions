import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin, type Connect } from 'vite';
import react from '@vitejs/plugin-react';

interface SnapPathPoint {
  lat: number;
  lng: number;
}

interface SnapRequestBody {
  path?: SnapPathPoint[];
  interpolate?: boolean;
}

function readJsonBody(req: IncomingMessage, maxBytes = 65536): Promise<unknown> {
  return new Promise((resolvePromise, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request payload exceeds maximum allowed size.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolvePromise(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload.'));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.end(JSON.stringify(payload));
}

function resolveApiKey(mode: string): string {
  const env = loadEnv(mode, process.cwd(), '');
  const candidate =
    env.VITE_GOOGLE_MAPS_API_KEY ||
    env.GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    '';

  if (candidate && candidate !== 'your_google_maps_api_key_here') {
    return candidate.trim();
  }

  // Fallback check on .env.local in case Vite preview was launched without mode env reload
  try {
    const envLocal = readFileSync(resolve(process.cwd(), '.env.local'), 'utf8');
    const match = envLocal.match(/^VITE_GOOGLE_MAPS_API_KEY=(.+)$/m);
    if (match?.[1] && match[1].trim() !== 'your_google_maps_api_key_here') {
      return match[1].trim().replace(/^["']|["']$/g, '');
    }
  } catch {
    // .env.local not present
  }

  return '';
}

function attachRoadsMiddleware(middlewares: Connect.Server, mode: string): void {
  middlewares.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    next();
  });

  middlewares.use('/api/roads/snap', async (req, res, next) => {
    if (req.method !== 'POST') {
      if (req.method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
        return;
      }
      next();
      return;
    }

    try {
      const body = (await readJsonBody(req)) as SnapRequestBody;
      const points = Array.isArray(body?.path) ? body.path : [];

      if (points.length < 2 || points.length > 100) {
        sendJson(res, 200, {
          ok: false,
          error: 'Snap to Roads requires between 2 and 100 GPS coordinates.',
          snappedPoints: [],
        });
        return;
      }

      const validPoints = points.every(
        (pt) =>
          pt &&
          typeof pt.lat === 'number' &&
          Number.isFinite(pt.lat) &&
          typeof pt.lng === 'number' &&
          Number.isFinite(pt.lng),
      );

      if (!validPoints) {
        sendJson(res, 200, {
          ok: false,
          error: 'All path coordinates must contain finite numeric lat and lng values.',
          snappedPoints: [],
        });
        return;
      }

      const apiKey = resolveApiKey(mode);
      if (!apiKey) {
        sendJson(res, 200, {
          ok: false,
          code: 'MISSING_API_KEY',
          error:
            'VITE_GOOGLE_MAPS_API_KEY is not configured. Add it to .env.local to run live Roads API Snap to Roads.',
          snappedPoints: [],
        });
        return;
      }

      const pathParam = points.map((pt) => `${pt.lat},${pt.lng}`).join('|');
      const interpolate = body.interpolate !== false ? 'true' : 'false';
      const upstreamUrl = new URL('https://roads.googleapis.com/v1/snapToRoads');
      upstreamUrl.searchParams.set('path', pathParam);
      upstreamUrl.searchParams.set('interpolate', interpolate);
      upstreamUrl.searchParams.set('key', apiKey);

      const upstreamRes = await fetch(upstreamUrl.toString(), {
        method: 'GET',
        headers: {
          'X-Goog-Maps-Solution-ID': 'gmp_git_agentsamples_v1.0.0',
        },
      });

      const upstreamData = (await upstreamRes.json()) as {
        snappedPoints?: Array<{
          location: { latitude: number; longitude: number };
          originalIndex?: number;
          placeId: string;
        }>;
        warningMessage?: string;
        error?: { message?: string; status?: string };
      };

      if (!upstreamRes.ok || upstreamData.error) {
        sendJson(res, 200, {
          ok: false,
          code: upstreamData.error?.status ?? `HTTP_${upstreamRes.status}`,
          error:
            upstreamData.error?.message ??
            `Roads API returned status ${upstreamRes.status}. Ensure Roads API is enabled for your key.`,
          snappedPoints: [],
        });
        return;
      }

      sendJson(res, 200, {
        ok: true,
        snappedPoints: upstreamData.snappedPoints ?? [],
        warningMessage: upstreamData.warningMessage ?? null,
      });
    } catch (err) {
      sendJson(res, 200, {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to process Roads API snap request.',
        snappedPoints: [],
      });
    }
  });
}

function gmpRoadsProxyPlugin(mode: string): Plugin {
  return {
    name: 'gmp-roads-proxy',
    configureServer(server) {
      attachRoadsMiddleware(server.middlewares, mode);
    },
    configurePreviewServer(server) {
      attachRoadsMiddleware(server.middlewares, mode);
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), gmpRoadsProxyPlugin(mode)],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
}));
