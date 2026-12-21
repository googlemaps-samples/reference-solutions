import type { NextRequest } from 'next/server';

export function getServerGoogleMapsApiKey(): string {
  return (
    process.env['GOOGLE_MAPS_API_KEY'] ||
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ||
    ''
  );
}

export function isValidLat(lat: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90
  );
}

export function isValidLng(lng: unknown): lng is number {
  return (
    typeof lng === 'number' &&
    Number.isFinite(lng) &&
    lng >= -180 &&
    lng <= 180
  );
}

export function isValidLatLng(lat: unknown, lng: unknown): boolean {
  return isValidLat(lat) && isValidLng(lng);
}

export function buildUpstreamHeaders(
  apiKey: string,
  fieldMask: string,
  req: NextRequest,
): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Goog-Api-Key': apiKey,
    'X-Goog-FieldMask': fieldMask,
  };
  const referer = req.headers.get('referer');
  if (referer) {
    headers['Referer'] = referer;
  }
  return headers;
}
