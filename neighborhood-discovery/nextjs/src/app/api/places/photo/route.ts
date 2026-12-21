import { NextResponse } from 'next/server';
import { getServerGoogleMapsApiKey, SECURITY_HEADERS } from '@/lib/server-api-key';

export const dynamic = 'force-dynamic';

const VALID_PHOTO_NAME = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;

export async function GET(request: Request) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 500, headers: SECURITY_HEADERS }
    );
  }

  const { searchParams } = new URL(request.url);
  const name = searchParams.get('name')?.trim() ?? '';
  const widthParam = Number(searchParams.get('maxWidthPx') ?? '640');
  const maxWidthPx = Number.isFinite(widthParam) ? Math.min(Math.max(Math.round(widthParam), 100), 1600) : 640;

  if (!VALID_PHOTO_NAME.test(name)) {
    return NextResponse.json(
      { error: 'Invalid photo resource name.' },
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  try {
    const upstream = await fetch(
      `https://places.googleapis.com/v1/${name}/media?maxWidthPx=${maxWidthPx}`,
      {
        method: 'GET',
        headers: {
          'X-Goog-Api-Key': apiKey,
        },
        cache: 'force-cache',
      }
    );

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `Failed to fetch place photo (${upstream.status}).` },
        { status: upstream.status, headers: SECURITY_HEADERS }
      );
    }

    const contentType = upstream.headers.get('content-type') ?? 'image/jpeg';
    const arrayBuffer = await upstream.arrayBuffer();

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        ...SECURITY_HEADERS,
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      { status: 500, headers: SECURITY_HEADERS }
    );
  }
}
