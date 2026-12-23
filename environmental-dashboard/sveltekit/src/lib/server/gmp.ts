import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
import { json } from '@sveltejs/kit';

export function getApiKey(): string | null {
  const key = PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  if (!key || key === 'your_google_maps_api_key_here') {
    return null;
  }
  return key;
}

export function missingApiKeyResponse() {
  return json(
    {
      error: 'MISSING_API_KEY',
      message:
        'PUBLIC_GOOGLE_MAPS_API_KEY is not configured. Add a valid Google Maps Platform API key or Maps Demo Key to .env.'
    },
    { status: 503 }
  );
}

export function parseCoordinates(url: URL): { lat: number; lng: number } | null {
  const latRaw = url.searchParams.get('lat');
  const lngRaw = url.searchParams.get('lng');
  if (latRaw === null || lngRaw === null) {
    return null;
  }
  const lat = Number(latRaw);
  const lng = Number(lngRaw);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
  return { lat, lng };
}

export function parseUnitsSystem(url: URL): 'IMPERIAL' | 'METRIC' {
  const raw = url.searchParams.get('unitsSystem')?.toUpperCase();
  return raw === 'METRIC' ? 'METRIC' : 'IMPERIAL';
}

export async function proxyGmpJson(options: {
  url: string;
  method: 'GET' | 'POST';
  apiKey: string;
  fieldMask?: string;
  body?: unknown;
  treat404AsNonCoverage?: boolean;
}): Promise<Response> {
  const headers: Record<string, string> = {
    'X-Goog-Api-Key': options.apiKey
  };
  if (options.fieldMask) {
    headers['X-Goog-FieldMask'] = options.fieldMask;
  }
  if (options.method === 'POST') {
    headers['Content-Type'] = 'application/json';
  }

  let upstream: Response;
  try {
    upstream = await fetch(options.url, {
      method: options.method,
      headers,
      body: options.method === 'POST' ? JSON.stringify(options.body ?? {}) : undefined
    });
  } catch (err) {
    return json(
      {
        error: 'UPSTREAM_NETWORK_ERROR',
        message: err instanceof Error ? err.message : 'Failed to reach Google Maps Platform API.'
      },
      { status: 502 }
    );
  }

  const text = await upstream.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    parsed = { raw: text };
  }

  if (options.treat404AsNonCoverage && upstream.status === 404) {
    return json(
      {
        covered: false,
        statusCode: 404,
        error: 'NOT_FOUND',
        message: 'No rooftop solar building insights available within 50 meters of this coordinate.'
      },
      { status: 200 }
    );
  }

  if (!upstream.ok) {
    const upstreamErr = parsed.error as Record<string, unknown> | undefined;
    const message =
      (typeof upstreamErr?.message === 'string' && upstreamErr.message) ||
      `Upstream service returned HTTP ${upstream.status}.`;
    return json(
      {
        error: 'UPSTREAM_API_ERROR',
        statusCode: upstream.status,
        message
      },
      { status: upstream.status }
    );
  }

  if (options.treat404AsNonCoverage) {
    return json({ covered: true, ...parsed }, { status: 200 });
  }

  return json(parsed, { status: 200 });
}
