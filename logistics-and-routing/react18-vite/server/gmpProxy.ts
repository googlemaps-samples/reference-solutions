import https from 'node:https';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Connect } from 'vite';

const SOLUTION_ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';
const MAX_BODY_BYTES = 1024 * 1024;

interface LatLngPoint {
  lat: number;
  lng: number;
}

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
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        if (!raw) {
          resolve({});
          return;
        }
        const parsed = JSON.parse(raw) as unknown;
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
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

function isValidLatLng(point: unknown): point is LatLngPoint {
  if (typeof point !== 'object' || point === null) return false;
  const candidate = point as Record<string, unknown>;
  return (
    typeof candidate.lat === 'number' &&
    Number.isFinite(candidate.lat) &&
    candidate.lat >= -90 &&
    candidate.lat <= 90 &&
    typeof candidate.lng === 'number' &&
    Number.isFinite(candidate.lng) &&
    candidate.lng >= -180 &&
    candidate.lng <= 180
  );
}

function buildRefererHeader(req: IncomingMessage): Record<string, string> {
  const referer = req.headers.referer;
  return typeof referer === 'string' && referer.length > 0 ? { Referer: referer } : {};
}

function httpsJsonRequest(
  targetUrl: string,
  method: 'GET' | 'POST',
  headers: Record<string, string>,
  body?: unknown
): Promise<{ status: number; data: unknown }> {
  return new Promise((resolve, reject) => {
    const url = new URL(targetUrl);
    const serializedBody = body !== undefined ? JSON.stringify(body) : undefined;
    const reqHeaders: Record<string, string> = {
      ...headers,
      ...(serializedBody !== undefined
        ? {
            'Content-Type': 'application/json',
            'Content-Length': String(Buffer.byteLength(serializedBody, 'utf8')),
          }
        : {}),
    };

    const upstreamReq = https.request(
      url,
      {
        method,
        headers: reqHeaders,
      },
      (upstreamRes) => {
        const chunks: Buffer[] = [];
        upstreamRes.on('data', (chunk: Buffer) => chunks.push(chunk));
        upstreamRes.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          try {
            const data = text ? (JSON.parse(text) as unknown) : {};
            resolve({ status: upstreamRes.statusCode ?? 500, data });
          } catch {
            resolve({
              status: upstreamRes.statusCode ?? 500,
              data: { error: text || 'Upstream returned non-JSON response' },
            });
          }
        });
      }
    );

    upstreamReq.on('error', (err) => reject(err));
    if (serializedBody !== undefined) {
      upstreamReq.write(serializedBody);
    }
    upstreamReq.end();
  });
}

export function createGmpProxyMiddleware(apiKey: string): Connect.NextHandleFunction {
  return (req, res, next) => {
    setSecurityHeaders(res);

    const requestUrl = req.url?.split('?')[0] ?? '';
    if (!requestUrl.startsWith('/api/')) {
      next();
      return;
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method Not Allowed. Use POST.' });
      return;
    }

    if (!apiKey || apiKey === 'your_google_maps_api_key_here') {
      sendJson(res, 503, {
        error: 'VITE_GOOGLE_MAPS_API_KEY is not configured on the server.',
      });
      return;
    }

    void (async () => {
      try {
        const body = await readJsonBody(req);
        const refererHeaders = buildRefererHeader(req);

        if (requestUrl === '/api/roads/snap') {
          const rawPath = body.path;
          if (!Array.isArray(rawPath) || rawPath.length < 2 || rawPath.length > 100) {
            sendJson(res, 400, {
              error: 'path must contain between 2 and 100 { lat, lng } coordinates.',
            });
            return;
          }
          const validPoints = rawPath.filter(isValidLatLng);
          if (validPoints.length !== rawPath.length) {
            sendJson(res, 400, { error: 'Invalid coordinate in path array.' });
            return;
          }

          const interpolate = body.interpolate !== false;
          const pathParam = validPoints.map((p) => `${p.lat},${p.lng}`).join('|');
          const upstreamUrl = new URL('https://roads.googleapis.com/v1/snapToRoads');
          upstreamUrl.searchParams.set('path', pathParam);
          upstreamUrl.searchParams.set('interpolate', String(interpolate));
          upstreamUrl.searchParams.set('key', apiKey);

          const upstream = await httpsJsonRequest(upstreamUrl.toString(), 'GET', {
            'X-Goog-Maps-Solution-ID': SOLUTION_ATTRIBUTION_ID,
            ...refererHeaders,
          });
          sendJson(res, upstream.status, upstream.data);
          return;
        }

        if (requestUrl === '/api/routes/compute') {
          const upstream = await httpsJsonRequest(
            'https://routes.googleapis.com/directions/v2:computeRoutes',
            'POST',
            {
              'X-Goog-Api-Key': apiKey,
              'X-Goog-FieldMask':
                'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.legs.duration,routes.legs.distanceMeters,routes.legs.startLocation,routes.legs.endLocation,routes.optimizedIntermediateWaypointIndex',
              'X-Goog-Maps-Solution-ID': SOLUTION_ATTRIBUTION_ID,
              ...refererHeaders,
            },
            body
          );
          sendJson(res, upstream.status, upstream.data);
          return;
        }

        if (requestUrl === '/api/routes/matrix') {
          const upstream = await httpsJsonRequest(
            'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix',
            'POST',
            {
              'X-Goog-Api-Key': apiKey,
              'X-Goog-FieldMask':
                'originIndex,destinationIndex,duration,distanceMeters,status,condition',
              'X-Goog-Maps-Solution-ID': SOLUTION_ATTRIBUTION_ID,
              ...refererHeaders,
            },
            body
          );
          sendJson(res, upstream.status, upstream.data);
          return;
        }

        if (requestUrl === '/api/places/search') {
          const upstream = await httpsJsonRequest(
            'https://places.googleapis.com/v1/places:searchText',
            'POST',
            {
              'X-Goog-Api-Key': apiKey,
              'X-Goog-FieldMask':
                'places.id,places.displayName,places.formattedAddress,places.location',
              'X-Goog-Maps-Solution-ID': SOLUTION_ATTRIBUTION_ID,
              ...refererHeaders,
            },
            body
          );
          sendJson(res, upstream.status, upstream.data);
          return;
        }

        sendJson(res, 404, { error: `Unknown API route: ${requestUrl}` });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Proxy request failed';
        sendJson(res, 400, { error: message });
      }
    })();
  };
}
