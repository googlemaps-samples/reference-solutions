import type {
  AirQualityCurrentResponse,
  PanelResult,
  PollenForecastResponse,
  SolarBuildingInsightsResponse,
  UnitsSystem,
  WeatherCurrentResponse,
  WeatherForecastResponse,
} from '../types/environmental';

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const json = (await response.json()) as {
      message?: string;
      error?: { message?: string } | string;
    };
    if (typeof json.message === 'string' && json.message.trim()) {
      return json.message;
    }
    if (typeof json.error === 'object' && json.error && typeof json.error.message === 'string') {
      return json.error.message;
    }
    if (typeof json.error === 'string' && json.error.trim()) {
      return json.error;
    }
  } catch {
    // Ignore JSON parse failures on non-JSON error responses
  }
  return `${fallback} (HTTP ${response.status})`;
}

export async function fetchWeatherCurrent(
  lat: number,
  lng: number,
  unitsSystem: UnitsSystem,
  signal?: AbortSignal,
): Promise<PanelResult<WeatherCurrentResponse>> {
  try {
    const params = new URLSearchParams({
      lat: lat.toFixed(6),
      lng: lng.toFixed(6),
      unitsSystem,
    });
    const res = await fetch(`/api/weather/current?${params.toString()}`, { signal });
    if (!res.ok) {
      return {
        status: 'error',
        data: null,
        errorMessage: await parseErrorMessage(res, 'Unable to load current weather'),
      };
    }
    const data = (await res.json()) as WeatherCurrentResponse;
    return { status: 'success', data };
  } catch (err) {
    if (signal?.aborted) {
      return { status: 'loading', data: null };
    }
    return {
      status: 'error',
      data: null,
      errorMessage: err instanceof Error ? err.message : 'Unable to reach weather service',
    };
  }
}

export async function fetchWeatherForecast(
  lat: number,
  lng: number,
  unitsSystem: UnitsSystem,
  days = 5,
  signal?: AbortSignal,
): Promise<PanelResult<WeatherForecastResponse>> {
  try {
    const params = new URLSearchParams({
      lat: lat.toFixed(6),
      lng: lng.toFixed(6),
      unitsSystem,
      days: String(days),
    });
    const res = await fetch(`/api/weather/forecast?${params.toString()}`, { signal });
    if (!res.ok) {
      return {
        status: 'error',
        data: null,
        errorMessage: await parseErrorMessage(res, 'Unable to load weather forecast'),
      };
    }
    const data = (await res.json()) as WeatherForecastResponse;
    return { status: 'success', data };
  } catch (err) {
    if (signal?.aborted) {
      return { status: 'loading', data: null };
    }
    return {
      status: 'error',
      data: null,
      errorMessage: err instanceof Error ? err.message : 'Unable to reach forecast service',
    };
  }
}

export async function fetchAirQualityCurrent(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<PanelResult<AirQualityCurrentResponse>> {
  try {
    const res = await fetch('/api/air-quality/current', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat, lng }),
      signal,
    });
    if (!res.ok) {
      return {
        status: 'error',
        data: null,
        errorMessage: await parseErrorMessage(res, 'Unable to load air quality conditions'),
      };
    }
    const data = (await res.json()) as AirQualityCurrentResponse;
    return { status: 'success', data };
  } catch (err) {
    if (signal?.aborted) {
      return { status: 'loading', data: null };
    }
    return {
      status: 'error',
      data: null,
      errorMessage: err instanceof Error ? err.message : 'Unable to reach air quality service',
    };
  }
}

export async function fetchPollenForecast(
  lat: number,
  lng: number,
  days = 5,
  signal?: AbortSignal,
): Promise<PanelResult<PollenForecastResponse>> {
  try {
    const params = new URLSearchParams({
      lat: lat.toFixed(6),
      lng: lng.toFixed(6),
      days: String(days),
    });
    const res = await fetch(`/api/pollen/forecast?${params.toString()}`, { signal });
    if (!res.ok) {
      const msg = await parseErrorMessage(res, 'Unable to load pollen forecast');
      if (res.status === 400 && msg.toLowerCase().includes('unavailable')) {
        return { status: 'non-coverage', data: null, errorMessage: msg };
      }
      return { status: 'error', data: null, errorMessage: msg };
    }
    const data = (await res.json()) as PollenForecastResponse;
    return { status: 'success', data };
  } catch (err) {
    if (signal?.aborted) {
      return { status: 'loading', data: null };
    }
    return {
      status: 'error',
      data: null,
      errorMessage: err instanceof Error ? err.message : 'Unable to reach pollen service',
    };
  }
}

export async function fetchSolarBuildingInsights(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<PanelResult<SolarBuildingInsightsResponse>> {
  try {
    const params = new URLSearchParams({
      lat: lat.toFixed(6),
      lng: lng.toFixed(6),
      requiredQuality: 'BASE',
    });
    const res = await fetch(`/api/solar/building-insights?${params.toString()}`, { signal });
    if (res.status === 404) {
      const msg = await parseErrorMessage(
        res,
        'No rooftop solar coverage found within 50m of these coordinates.',
      );
      return { status: 'non-coverage', data: null, errorMessage: msg };
    }
    if (!res.ok) {
      return {
        status: 'error',
        data: null,
        errorMessage: await parseErrorMessage(res, 'Unable to load solar building insights'),
      };
    }
    const data = (await res.json()) as SolarBuildingInsightsResponse;
    return { status: 'success', data };
  } catch (err) {
    if (signal?.aborted) {
      return { status: 'loading', data: null };
    }
    return {
      status: 'error',
      data: null,
      errorMessage: err instanceof Error ? err.message : 'Unable to reach solar service',
    };
  }
}
