import { NextResponse } from 'next/server';

export function getServerGoogleMapsApiKey(): string {
  return (
    process.env['GOOGLE_MAPS_API_KEY'] ??
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ??
    ''
  ).trim();
}

export function missingApiKeyResponse() {
  return NextResponse.json(
    {
      error:
        'Google Maps API key is not configured on the server. Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY or GOOGLE_MAPS_API_KEY in .env.local.',
    },
    { status: 503 },
  );
}
