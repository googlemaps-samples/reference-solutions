import { NextRequest, NextResponse } from 'next/server';
import { getServerMapsApiKey } from '@/lib/server-maps';

export const dynamic = 'force-dynamic';

const PHOTO_NAME_PATTERN = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;

export async function GET(request: NextRequest) {
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 503 },
    );
  }

  const photoName = request.nextUrl.searchParams.get('name')?.trim() || '';
  if (!PHOTO_NAME_PATTERN.test(photoName)) {
    return NextResponse.json({ error: 'Invalid Places photo resource name.' }, { status: 400 });
  }

  const maxWidthParam = Number(request.nextUrl.searchParams.get('maxWidthPx') ?? 640);
  const maxWidthPx = Number.isFinite(maxWidthParam)
    ? Math.min(Math.max(Math.round(maxWidthParam), 100), 1600)
    : 640;

  const mode = request.nextUrl.searchParams.get('mode');
  const upstreamUrl = new URL(`https://places.googleapis.com/v1/${photoName}/media`);
  upstreamUrl.searchParams.set('maxWidthPx', String(maxWidthPx));

  try {
    if (mode === 'json') {
      upstreamUrl.searchParams.set('skipHttpRedirect', 'true');
      const jsonRes = await fetch(upstreamUrl.toString(), {
        headers: { 'X-Goog-Api-Key': apiKey },
        cache: 'no-store',
      });
      const json = await jsonRes.json();
      if (!jsonRes.ok) {
        return NextResponse.json(
          { error: json?.error?.message || 'Failed to resolve place photo URI.' },
          { status: jsonRes.status },
        );
      }
      return NextResponse.json(json);
    }

    const mediaRes = await fetch(upstreamUrl.toString(), {
      headers: { 'X-Goog-Api-Key': apiKey },
      redirect: 'follow',
      cache: 'no-store',
    });

    if (!mediaRes.ok) {
      return NextResponse.json(
        { error: 'Failed to fetch place photo media.' },
        { status: mediaRes.status },
      );
    }

    const contentType = mediaRes.headers.get('content-type') || 'image/jpeg';
    const bytes = await mediaRes.arrayBuffer();

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upstream Places photo proxy failed.' },
      { status: 502 },
    );
  }
}
