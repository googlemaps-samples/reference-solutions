import type { WeatherSnapshot } from '../types/hazard';

interface WeatherApiResponse {
  weatherCondition?: {
    description?: { text?: string };
    type?: string;
  };
  temperature?: { degrees?: number; unit?: string };
  relativeHumidity?: number;
  wind?: {
    direction?: { cardinal?: string; degrees?: number };
    speed?: { value?: number; unit?: string };
    gust?: { value?: number; unit?: string };
  };
  precipitation?: {
    probability?: { percent?: number; type?: string };
    qpf?: { quantity?: number; unit?: string };
  };
}

function formatCardinal(cardinal?: string): string {
  if (!cardinal || cardinal === 'CARDINAL_UNSPECIFIED') return 'Var';
  return cardinal
    .replace('NORTH_NORTHEAST', 'NNE')
    .replace('EAST_NORTHEAST', 'ENE')
    .replace('EAST_SOUTHEAST', 'ESE')
    .replace('SOUTH_SOUTHEAST', 'SSE')
    .replace('SOUTH_SOUTHWEST', 'SSW')
    .replace('WEST_SOUTHWEST', 'WSW')
    .replace('WEST_NORTHWEST', 'WNW')
    .replace('NORTH_NORTHWEST', 'NNW')
    .replace('NORTHEAST', 'NE')
    .replace('SOUTHEAST', 'SE')
    .replace('SOUTHWEST', 'SW')
    .replace('NORTHWEST', 'NW')
    .replace('NORTH', 'N')
    .replace('SOUTH', 'S')
    .replace('EAST', 'E')
    .replace('WEST', 'W');
}

export async function fetchCurrentWeather(
  apiKey: string,
  lat: number,
  lng: number,
): Promise<WeatherSnapshot> {
  if (!apiKey) {
    return {
      available: false,
      conditionText: 'API key missing',
      temperatureC: null,
      windSpeedKmh: null,
      windGustKmh: null,
      windDirection: '--',
      precipProbabilityPct: null,
      precipQpfMm: null,
      relativeHumidityPct: null,
      errorReason: 'Missing VITE_GOOGLE_MAPS_API_KEY',
    };
  }

  try {
    const url = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
    url.searchParams.set('key', apiKey);
    url.searchParams.set('location.latitude', lat.toFixed(6));
    url.searchParams.set('location.longitude', lng.toFixed(6));
    url.searchParams.set('unitsSystem', 'METRIC');

    const response = await fetch(url.toString());
    if (!response.ok) {
      return {
        available: false,
        conditionText: 'Weather unavailable',
        temperatureC: null,
        windSpeedKmh: null,
        windGustKmh: null,
        windDirection: '--',
        precipProbabilityPct: null,
        precipQpfMm: null,
        relativeHumidityPct: null,
        errorReason: `Weather API HTTP ${response.status}`,
      };
    }

    const data = (await response.json()) as WeatherApiResponse;
    return {
      available: true,
      conditionText: data.weatherCondition?.description?.text ?? 'Live Conditions',
      temperatureC: data.temperature?.degrees ?? null,
      windSpeedKmh: data.wind?.speed?.value ?? null,
      windGustKmh: data.wind?.gust?.value ?? null,
      windDirection: formatCardinal(data.wind?.direction?.cardinal),
      precipProbabilityPct: data.precipitation?.probability?.percent ?? null,
      precipQpfMm: data.precipitation?.qpf?.quantity ?? null,
      relativeHumidityPct: data.relativeHumidity ?? null,
    };
  } catch (err) {
    return {
      available: false,
      conditionText: 'Weather lookup error',
      temperatureC: null,
      windSpeedKmh: null,
      windGustKmh: null,
      windDirection: '--',
      precipProbabilityPct: null,
      precipQpfMm: null,
      relativeHumidityPct: null,
      errorReason: err instanceof Error ? err.message : 'Network error',
    };
  }
}
