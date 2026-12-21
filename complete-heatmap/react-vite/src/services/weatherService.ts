import type { WeatherConditions } from '../types/hazard';

interface WeatherApiResponse {
  weatherCondition?: {
    description?: { text?: string };
    iconBaseUri?: string;
    type?: string;
  };
  temperature?: { degrees?: number; unit?: string };
  relativeHumidity?: number;
  thunderstormProbability?: number;
  precipitation?: {
    probability?: { percent?: number; type?: string };
    qpf?: { quantity?: number; unit?: string };
  };
  wind?: {
    direction?: { cardinal?: string; degrees?: number };
    speed?: { value?: number; unit?: string };
    gust?: { value?: number; unit?: string };
  };
  error?: string | { message?: string };
}

function toKmh(value: number | undefined, unit: string | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (unit === 'MILES_PER_HOUR') return Math.round(value * 1.60934);
  return Math.round(value);
}

function toMm(value: number | undefined, unit: string | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (unit === 'INCHES') return Number((value * 25.4).toFixed(1));
  return Number(value.toFixed(1));
}

export async function fetchCurrentWeather(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<WeatherConditions> {
  const url = `/api/weather/current?lat=${encodeURIComponent(lat.toFixed(6))}&lng=${encodeURIComponent(lng.toFixed(6))}`;

  try {
    const response = await fetch(url, { signal });
    const contentType = response.headers.get('content-type') || '';

    if (!contentType.includes('application/json')) {
      return {
        conditionText: 'Weather telemetry unavailable',
        temperatureC: null,
        temperatureF: null,
        windSpeedKmh: null,
        windGustKmh: null,
        windDirectionCardinal: null,
        precipProbabilityPct: null,
        precipQuantityMm: null,
        relativeHumidity: null,
        thunderstormProbabilityPct: null,
        status: 'unavailable',
        statusMessage: 'Weather proxy endpoint did not return JSON.',
      };
    }

    const data = (await response.json()) as WeatherApiResponse;

    if (!response.ok || data.error) {
      const errMsg =
        typeof data.error === 'string'
          ? data.error
          : data.error?.message || `Weather API HTTP ${response.status}`;
      return {
        conditionText: 'Weather telemetry unavailable',
        temperatureC: null,
        temperatureF: null,
        windSpeedKmh: null,
        windGustKmh: null,
        windDirectionCardinal: null,
        precipProbabilityPct: null,
        precipQuantityMm: null,
        relativeHumidity: null,
        thunderstormProbabilityPct: null,
        status: 'unavailable',
        statusMessage: errMsg,
      };
    }

    const tempDeg = data.temperature?.degrees;
    const tempUnit = data.temperature?.unit;
    const temperatureC =
      typeof tempDeg === 'number'
        ? tempUnit === 'FAHRENHEIT'
          ? Number((((tempDeg - 32) * 5) / 9).toFixed(1))
          : Number(tempDeg.toFixed(1))
        : null;
    const temperatureF =
      temperatureC !== null ? Number(((temperatureC * 9) / 5 + 32).toFixed(1)) : null;

    return {
      conditionText: data.weatherCondition?.description?.text || data.weatherCondition?.type || 'Active Conditions',
      iconBaseUri: data.weatherCondition?.iconBaseUri,
      temperatureC,
      temperatureF,
      windSpeedKmh: toKmh(data.wind?.speed?.value, data.wind?.speed?.unit),
      windGustKmh: toKmh(data.wind?.gust?.value, data.wind?.gust?.unit),
      windDirectionCardinal: data.wind?.direction?.cardinal
        ? data.wind.direction.cardinal.replace(/_/g, ' ')
        : null,
      precipProbabilityPct:
        typeof data.precipitation?.probability?.percent === 'number'
          ? data.precipitation.probability.percent
          : null,
      precipQuantityMm: toMm(data.precipitation?.qpf?.quantity, data.precipitation?.qpf?.unit),
      relativeHumidity:
        typeof data.relativeHumidity === 'number' ? data.relativeHumidity : null,
      thunderstormProbabilityPct:
        typeof data.thunderstormProbability === 'number' ? data.thunderstormProbability : null,
      status: 'live',
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    return {
      conditionText: 'Weather telemetry unavailable',
      temperatureC: null,
      temperatureF: null,
      windSpeedKmh: null,
      windGustKmh: null,
      windDirectionCardinal: null,
      precipProbabilityPct: null,
      precipQuantityMm: null,
      relativeHumidity: null,
      thunderstormProbabilityPct: null,
      status: 'unavailable',
      statusMessage: error instanceof Error ? error.message : 'Weather lookup failed',
    };
  }
}
