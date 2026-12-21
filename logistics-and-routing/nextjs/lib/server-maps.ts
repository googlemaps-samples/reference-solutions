import { NextResponse } from 'next/server';

const PLACEHOLDER_KEY = 'your_google_maps_api_key_here';

export const GMP_SOLUTION_ID = 'gmp_git_agentsamples_v1.0.0';

export function getServerGoogleMapsApiKey(): string | null {
  const key =
    process.env['GOOGLE_MAPS_API_KEY'] ||
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ||
    '';

  const trimmed = key.trim();
  if (!trimmed || trimmed === PLACEHOLDER_KEY) {
    return null;
  }
  return trimmed;
}

export function missingApiKeyResponse(): NextResponse {
  return NextResponse.json(
    {
      error: 'Google Maps Platform API key is not configured on the server.',
      code: 'MISSING_API_KEY',
    },
    { status: 503 }
  );
}

export function sanitizeUpstreamError(status: number, fallbackMessage: string): NextResponse {
  return NextResponse.json(
    {
      error: fallbackMessage,
      upstreamStatus: status,
    },
    { status: status >= 400 && status < 600 ? status : 502 }
  );
}
