import { NextResponse } from 'next/server';

export function getServerGoogleMapsApiKey(): string {
  const serverKey = process.env['GOOGLE_MAPS_API_KEY']?.trim();
  if (serverKey) return serverKey;
  const publicKey = process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']?.trim();
  return publicKey ?? '';
}

export function withSecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  return response;
}

export function parseLatLngParams(searchParams: URLSearchParams): { lat: number; lng: number } | null {
  const latRaw = searchParams.get('lat');
  const lngRaw = searchParams.get('lng');
  if (!latRaw || !lngRaw) return null;

  const lat = Number(latRaw);
  const lng = Number(lngRaw);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

  return { lat, lng };
}
