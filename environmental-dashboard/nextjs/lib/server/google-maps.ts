import { NextResponse } from 'next/server';

export function getServerGoogleMapsApiKey(): string {
  return (
    process.env['GOOGLE_MAPS_API_KEY'] ||
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ||
    ''
  ).trim();
}

export function parseLatLng(
  latInput: unknown,
  lngInput: unknown,
): { lat: number; lng: number } | null {
  const lat = typeof latInput === 'string' ? Number(latInput) : Number(latInput);
  const lng = typeof lngInput === 'string' ? Number(lngInput) : Number(lngInput);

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

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export function missingApiKeyResponse(): NextResponse {
  return jsonResponse(
    {
      error: 'MISSING_API_KEY',
      message:
        'Google Maps API key is not configured on the server. Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY (or GOOGLE_MAPS_API_KEY) in .env.local.',
    },
    503,
  );
}

export function invalidCoordinatesResponse(): NextResponse {
  return jsonResponse(
    {
      error: 'INVALID_COORDINATES',
      message:
        'Valid latitude (-90 to 90) and longitude (-180 to 180) parameters are required.',
    },
    400,
  );
}

export async function forwardGoogleApiJson(
  url: string,
  init: RequestInit,
  apiKey: string,
): Promise<{ status: number; data: unknown }> {
  const headers = new Headers(init.headers);
  headers.set('X-Goog-Api-Key', apiKey);

  const response = await fetch(url, {
    ...init,
    headers,
    cache: 'no-store',
  });

  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text || response.statusText };
  }

  return { status: response.status, data };
}
