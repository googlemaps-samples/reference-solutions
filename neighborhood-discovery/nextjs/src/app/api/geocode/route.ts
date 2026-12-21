import { NextResponse } from 'next/server';
import { getServerGoogleMapsApiKey, SECURITY_HEADERS } from '@/lib/server-api-key';
import type { GeocodeResult } from '@/types/neighborhood';

export const dynamic = 'force-dynamic';

interface RawGeocodeResponse {
  status?: string;
  error_message?: string;
  results?: Array<{
    formatted_address?: string;
    place_id?: string;
    geometry?: {
      location?: { lat?: number; lng?: number };
    };
    plus_code?: {
      global_code?: string;
      compound_code?: string;
    };
    address_components?: Array<{
      long_name: string;
      short_name: string;
      types: string[];
    }>;
  }>;
}

export async function GET(request: Request) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 500, headers: SECURITY_HEADERS }
    );
  }

  const { searchParams } = new URL(request.url);
  const address = searchParams.get('address')?.trim();
  const latStr = searchParams.get('lat')?.trim();
  const lngStr = searchParams.get('lng')?.trim();

  const upstreamUrl = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  upstreamUrl.searchParams.set('key', apiKey);
  upstreamUrl.searchParams.set('language', 'en');

  if (address) {
    upstreamUrl.searchParams.set('address', address);
    upstreamUrl.searchParams.set('region', 'gb');
    upstreamUrl.searchParams.set('bounds', '51.28,-0.51|51.69,0.33');
  } else if (latStr && lngStr) {
    const lat = Number(latStr);
    const lng = Number(lngStr);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return NextResponse.json(
        { error: 'Invalid lat/lng coordinates.' },
        { status: 400, headers: SECURITY_HEADERS }
      );
    }
    upstreamUrl.searchParams.set('latlng', `${lat},${lng}`);
  } else {
    return NextResponse.json(
      { error: 'Provide either address or lat and lng query parameters.' },
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  try {
    const upstream = await fetch(upstreamUrl.toString(), {
      method: 'GET',
      cache: 'no-store',
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `Geocoding upstream error (${upstream.status}).` },
        { status: upstream.status, headers: SECURITY_HEADERS }
      );
    }

    const data = (await upstream.json()) as RawGeocodeResponse;
    if (data.status && data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      return NextResponse.json(
        { error: data.error_message || `Geocoding failed with status ${data.status}.` },
        { status: 502, headers: SECURITY_HEADERS }
      );
    }

    const results: GeocodeResult[] = (Array.isArray(data.results) ? data.results : [])
      .slice(0, 5)
      .filter((r) => typeof r.geometry?.location?.lat === 'number' && typeof r.geometry?.location?.lng === 'number')
      .map((r) => ({
        formatted_address: r.formatted_address ?? 'Unknown address',
        place_id: r.place_id ?? '',
        location: {
          lat: r.geometry!.location!.lat!,
          lng: r.geometry!.location!.lng!,
        },
        plus_code: r.plus_code,
        address_components: r.address_components,
      }));

    return NextResponse.json(
      {
        status: data.status ?? 'OK',
        results,
      },
      { status: 200, headers: SECURITY_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      { status: 500, headers: SECURITY_HEADERS }
    );
  }
}
