import { NextRequest, NextResponse } from 'next/server';
import { getServerGoogleMapsApiKey, parseLatLngParams, withSecurityHeaders } from '@/lib/server-api-key';

export async function GET(request: NextRequest) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return withSecurityHeaders(
      NextResponse.json(
        { error: 'Google Maps API key is not configured on the server.' },
        { status: 503 },
      ),
    );
  }

  const coords = parseLatLngParams(request.nextUrl.searchParams);
  if (!coords) {
    return withSecurityHeaders(
      NextResponse.json({ error: 'Valid lat and lng query parameters are required.' }, { status: 400 }),
    );
  }

  const unitsParam = request.nextUrl.searchParams.get('unitsSystem');
  const unitsSystem = unitsParam === 'IMPERIAL' ? 'IMPERIAL' : 'METRIC';

  const url = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
  url.searchParams.set('key', apiKey);
  url.searchParams.set('location.latitude', String(coords.lat));
  url.searchParams.set('location.longitude', String(coords.lng));
  url.searchParams.set('unitsSystem', unitsSystem);

  try {
    const upstreamRes = await fetch(url.toString(), { cache: 'no-store' });
    const data = await upstreamRes.json();

    if (!upstreamRes.ok) {
      return withSecurityHeaders(
        NextResponse.json(
          {
            error: data?.error?.message ?? 'Weather API currentConditions:lookup failed.',
            status: upstreamRes.status,
          },
          { status: upstreamRes.status },
        ),
      );
    }

    const telemetry = {
      conditionText: data?.weatherCondition?.description?.text ?? 'Unknown',
      conditionType: data?.weatherCondition?.type ?? 'UNKNOWN',
      iconBaseUri: data?.weatherCondition?.iconBaseUri ?? null,
      temperatureC: typeof data?.temperature?.degrees === 'number' ? data.temperature.degrees : null,
      feelsLikeC:
        typeof data?.feelsLikeTemperature?.degrees === 'number'
          ? data.feelsLikeTemperature.degrees
          : null,
      relativeHumidity:
        typeof data?.relativeHumidity === 'number' ? data.relativeHumidity : null,
      windSpeedKmh: typeof data?.wind?.speed?.value === 'number' ? data.wind.speed.value : null,
      windGustKmh: typeof data?.wind?.gust?.value === 'number' ? data.wind.gust.value : null,
      windDirectionCardinal: data?.wind?.direction?.cardinal ?? null,
      windDirectionDegrees:
        typeof data?.wind?.direction?.degrees === 'number' ? data.wind.direction.degrees : null,
      precipitationPercent:
        typeof data?.precipitation?.probability?.percent === 'number'
          ? data.precipitation.probability.percent
          : null,
      precipitationType: data?.precipitation?.probability?.type ?? null,
      precipitationQpfMm:
        typeof data?.precipitation?.qpf?.quantity === 'number'
          ? data.precipitation.qpf.quantity
          : null,
      thunderstormProbability:
        typeof data?.thunderstormProbability === 'number' ? data.thunderstormProbability : null,
      observedAt: data?.currentTime ?? null,
    };

    return withSecurityHeaders(NextResponse.json({ telemetry, raw: data }, { status: 200 }));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upstream Weather API error.';
    return withSecurityHeaders(
      NextResponse.json({ error: message }, { status: 502 }),
    );
  }
}
