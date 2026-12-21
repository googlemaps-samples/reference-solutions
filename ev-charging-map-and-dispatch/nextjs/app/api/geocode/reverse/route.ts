import { NextRequest, NextResponse } from 'next/server';
import { getServerGoogleMapsApiKey, isValidLatLng } from '@/lib/gmp-server';

export const dynamic = 'force-dynamic';

const GEOCODE_URL = 'https://maps.googleapis.com/maps/api/geocode/json';

interface GeocodeApiResponse {
  status?: string;
  error_message?: string;
  results?: Array<{
    formatted_address?: string;
    place_id?: string;
  }>;
}

export async function GET(req: NextRequest) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.', code: 'MISSING_API_KEY' },
      { status: 500 },
    );
  }

  const latParam = req.nextUrl.searchParams.get('lat');
  const lngParam = req.nextUrl.searchParams.get('lng');
  const lat = latParam !== null ? Number(latParam) : NaN;
  const lng = lngParam !== null ? Number(lngParam) : NaN;

  if (!isValidLatLng(lat, lng)) {
    return NextResponse.json({ error: 'Valid lat and lng query params are required.' }, { status: 400 });
  }

  const referer = req.headers.get('referer');
  const headers: Record<string, string> = {};
  if (referer) headers['Referer'] = referer;

  const queryGeocode = async (useResultType: boolean): Promise<GeocodeApiResponse> => {
    const params = new URLSearchParams({
      latlng: `${lat},${lng}`,
      key: apiKey,
    });
    if (useResultType) {
      params.set('result_type', 'street_address|premise|route');
    }
    const upstreamRes = await fetch(`${GEOCODE_URL}?${params.toString()}`, {
      headers,
      cache: 'no-store',
    });
    return (await upstreamRes.json()) as GeocodeApiResponse;
  };

  try {
    let data = await queryGeocode(true);
    if (data.status === 'ZERO_RESULTS') {
      data = await queryGeocode(false);
    }

    if (data.status === 'REQUEST_DENIED') {
      return NextResponse.json(
        {
          error: data.error_message || 'Geocoding API request denied.',
          code: 'UPSTREAM_FORBIDDEN',
        },
        { status: 403 },
      );
    }

    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      return NextResponse.json(
        { error: data.error_message || `Geocoding failed (${data.status ?? 'UNKNOWN'})` },
        { status: 502 },
      );
    }

    const first = data.results?.[0];
    return NextResponse.json({
      formattedAddress:
        first?.formatted_address ?? `${lat.toFixed(4)}, ${lng.toFixed(4)} (Seattle, WA)`,
      placeId: first?.place_id ?? null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
