import { NextRequest, NextResponse } from 'next/server';

const GEOCODE_V4_BASE = 'https://geocode.googleapis.com/v4/geocode/location';
const GEOCODE_FIELD_MASK =
  'results.formattedAddress,results.placeId,results.location';

export async function GET(request: NextRequest) {
  const apiKey =
    process.env['GOOGLE_MAPS_API_KEY'] ||
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ||
    '';

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'Missing Google Maps API key. Configure NEXT_PUBLIC_GOOGLE_MAPS_API_KEY or GOOGLE_MAPS_API_KEY in .env.local.',
      },
      { status: 500 }
    );
  }

  const latParam = request.nextUrl.searchParams.get('lat');
  const lngParam = request.nextUrl.searchParams.get('lng');

  const lat = latParam !== null ? Number(latParam) : Number.NaN;
  const lng = lngParam !== null ? Number(lngParam) : Number.NaN;

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return NextResponse.json(
      { error: 'Valid numeric lat and lng query parameters are required.' },
      { status: 400 }
    );
  }

  const url = `${GEOCODE_V4_BASE}/${encodeURIComponent(`${lat},${lng}`)}`;

  try {
    const upstreamResponse = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': GEOCODE_FIELD_MASK,
      },
      cache: 'no-store',
    });

    const data = (await upstreamResponse.json()) as {
      results?: Array<{
        formattedAddress?: string;
        placeId?: string;
        location?: { latitude?: number; longitude?: number };
      }>;
      error?: { message?: string; status?: string };
    };

    if (!upstreamResponse.ok) {
      return NextResponse.json(
        {
          error: data.error?.message || 'Geocoding API v4 reverse lookup failed.',
          upstreamStatus: upstreamResponse.status,
          statusCode: data.error?.status || 'UPSTREAM_ERROR',
        },
        { status: upstreamResponse.status }
      );
    }

    const results = data.results ?? [];
    return NextResponse.json({
      result: results[0] ?? null,
      results,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Unexpected error calling Geocoding API v4.',
      },
      { status: 502 }
    );
  }
}
