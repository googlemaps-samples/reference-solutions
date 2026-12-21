import { NextRequest, NextResponse } from 'next/server';

const STATIC_MAP_BASE_URL = 'https://maps.googleapis.com/maps/api/staticmap';

function parseCoord(raw: string | null): number | null {
  if (!raw) return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

export async function GET(request: NextRequest) {
  const apiKey =
    process.env['GOOGLE_MAPS_API_KEY'] ||
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'];

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'Server API key is not configured. Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY (or GOOGLE_MAPS_API_KEY) in .env.local.',
      },
      { status: 500 }
    );
  }

  const { searchParams } = request.nextUrl;
  const originLat = parseCoord(searchParams.get('originLat'));
  const originLng = parseCoord(searchParams.get('originLng'));
  const destLat = parseCoord(searchParams.get('destLat'));
  const destLng = parseCoord(searchParams.get('destLng'));
  const encodedPolyline = searchParams.get('encodedPolyline') || '';

  if (
    originLat === null ||
    originLng === null ||
    destLat === null ||
    destLng === null
  ) {
    return NextResponse.json(
      {
        error:
          'Query parameters originLat, originLng, destLat, and destLng are required numeric coordinates.',
      },
      { status: 400 }
    );
  }

  const size = searchParams.get('size') || '560x280';
  if (!/^\d{2,4}x\d{2,4}$/.test(size)) {
    return NextResponse.json(
      { error: 'Invalid size format. Expected WxH (e.g. 560x280).' },
      { status: 400 }
    );
  }

  const params = new URLSearchParams();
  params.set('size', size);
  params.set('scale', '2');
  params.set('maptype', 'roadmap');
  params.set('format', 'png');
  params.append(
    'markers',
    `color:0x0F766E|label:K|${originLat.toFixed(6)},${originLng.toFixed(6)}`
  );
  params.append(
    'markers',
    `color:0xEA580C|label:C|${destLat.toFixed(6)},${destLng.toFixed(6)}`
  );

  if (encodedPolyline && encodedPolyline.length < 8000) {
    params.append(
      'path',
      `color:0x2563EBFF|weight:5|enc:${encodedPolyline}`
    );
  } else {
    params.append(
      'path',
      `color:0x2563EBFF|weight:5|${originLat.toFixed(6)},${originLng.toFixed(6)}|${destLat.toFixed(6)},${destLng.toFixed(6)}`
    );
  }

  params.set('key', apiKey);

  const upstreamUrl = `${STATIC_MAP_BASE_URL}?${params.toString()}`;

  try {
    const upstreamResponse = await fetch(upstreamUrl, {
      method: 'GET',
      cache: 'no-store',
    });

    if (!upstreamResponse.ok) {
      const errorText = await upstreamResponse.text();
      return NextResponse.json(
        {
          error: `Maps Static API returned HTTP ${upstreamResponse.status}`,
          details: errorText.slice(0, 200),
        },
        { status: upstreamResponse.status }
      );
    }

    const imageBuffer = await upstreamResponse.arrayBuffer();
    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        'Content-Type':
          upstreamResponse.headers.get('content-type') || 'image/png',
        'Cache-Control': 'private, max-age=300',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to fetch Maps Static API';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
