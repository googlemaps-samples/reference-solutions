import { NextRequest, NextResponse } from 'next/server';

const VALID_PHOTO_NAME_PATTERN =
  /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;

export async function GET(request: NextRequest) {
  const apiKey =
    process.env['GOOGLE_MAPS_API_KEY'] ||
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'];

  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 503 },
    );
  }

  const name = request.nextUrl.searchParams.get('name') ?? '';
  if (!VALID_PHOTO_NAME_PATTERN.test(name)) {
    return NextResponse.json(
      { error: 'Invalid place photo resource name.' },
      { status: 400 },
    );
  }

  const rawWidth = Number.parseInt(
    request.nextUrl.searchParams.get('maxWidthPx') ?? '640',
    10,
  );
  const maxWidthPx = Number.isFinite(rawWidth)
    ? Math.min(1600, Math.max(100, rawWidth))
    : 640;

  try {
    const upstreamUrl = `https://places.googleapis.com/v1/${name}/media?maxWidthPx=${maxWidthPx}`;
    const upstreamRes = await fetch(upstreamUrl, {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': apiKey,
      },
      redirect: 'follow',
      cache: 'no-store',
    });

    if (!upstreamRes.ok) {
      return NextResponse.json(
        { error: 'Failed to retrieve place photo media.' },
        { status: upstreamRes.status === 403 ? 403 : 502 },
      );
    }

    const contentType =
      upstreamRes.headers.get('content-type') ?? 'image/jpeg';
    const imageBytes = await upstreamRes.arrayBuffer();

    return new NextResponse(imageBytes, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Unexpected error fetching place photo.',
      },
      { status: 500 },
    );
  }
}
