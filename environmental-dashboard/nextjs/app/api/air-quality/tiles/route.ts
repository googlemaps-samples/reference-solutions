import { NextResponse, type NextRequest } from 'next/server';
import {
  getServerGoogleMapsApiKey,
  jsonResponse,
  missingApiKeyResponse,
} from '@/lib/server/google-maps';

export const dynamic = 'force-dynamic';

const ALLOWED_MAP_TYPES = new Set([
  'US_AQI',
  'UAQI_RED_GREEN',
  'UAQI_INDIGO_PERSIAN',
  'PM25_INDIGO_PERSIAN',
  'GBR_DEFRA',
  'DEU_UBA',
  'CAN_EC',
  'FRA_ATMO',
]);

export async function GET(request: NextRequest) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  const { searchParams } = request.nextUrl;
  const mapTypeRaw = searchParams.get('mapType') ?? 'US_AQI';
  const mapType = ALLOWED_MAP_TYPES.has(mapTypeRaw) ? mapTypeRaw : 'US_AQI';

  const rawZ = searchParams.get('z')?.trim() ?? '';
  const rawX = searchParams.get('x')?.trim() ?? '';
  const rawY = searchParams.get('y')?.trim() ?? '';
  const z = rawZ ? Number(rawZ) : Number.NaN;
  const x = rawX ? Number(rawX) : Number.NaN;
  const y = rawY ? Number(rawY) : Number.NaN;

  if (
    !Number.isInteger(z) ||
    z < 0 ||
    z > 16 ||
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    x < 0 ||
    y < 0
  ) {
    return jsonResponse(
      {
        error: 'INVALID_TILE_COORDS',
        message: 'Valid integer z (0-16), x, and y tile coordinates are required.',
      },
      400,
    );
  }

  const tileLimit = 1 << z;
  if (x >= tileLimit || y >= tileLimit) {
    return new NextResponse(null, { status: 204 });
  }

  const upstreamUrl = `https://airquality.googleapis.com/v1/mapTypes/${mapType}/heatmapTiles/${z}/${x}/${y}`;

  try {
    const response = await fetch(upstreamUrl, {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': apiKey,
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      return new NextResponse(null, {
        status: response.status === 404 ? 204 : response.status,
        headers: {
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    const arrayBuffer = await response.arrayBuffer();
    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': response.headers.get('content-type') || 'image/png',
        'Cache-Control': 'public, max-age=300',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new NextResponse(null, {
      status: 502,
      headers: { 'X-Content-Type-Options': 'nosniff' },
    });
  }
}
