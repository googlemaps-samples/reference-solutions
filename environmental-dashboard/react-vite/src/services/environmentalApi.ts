import type {
  AirQualityCurrentResponse,
  PlaceSearchResult,
  PollenForecastResponse,
  SolarBuildingInsightsResponse,
  UnitsSystem,
  WeatherCurrentResponse,
  WeatherForecastResponse,
} from '../types/environmental';

async function fetchJson<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, init);
  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error(`Unexpected response format (${response.status})`);
    }
  }
  if (!response.ok) {
    const errObj = parsed as { error?: string | { message?: string }; message?: string } | null;
    const message =
      (typeof errObj?.error === 'string' ? errObj.error : errObj?.error?.message) ||
      errObj?.message ||
      `Request failed with HTTP ${response.status}`;
    throw new Error(message);
  }
  return parsed as T;
}

export function fetchCurrentWeather(
  lat: number,
  lng: number,
  unitsSystem: UnitsSystem,
  signal?: AbortSignal,
): Promise<WeatherCurrentResponse> {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    unitsSystem,
  });
  return fetchJson<WeatherCurrentResponse>(`/api/weather/current?${params.toString()}`, {
    signal,
  });
}

export function fetchDailyWeatherForecast(
  lat: number,
  lng: number,
  unitsSystem: UnitsSystem,
  days = 5,
  signal?: AbortSignal,
): Promise<WeatherForecastResponse> {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    unitsSystem,
    days: String(days),
  });
  return fetchJson<WeatherForecastResponse>(`/api/weather/forecast?${params.toString()}`, {
    signal,
  });
}

export function fetchCurrentAirQuality(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<AirQualityCurrentResponse> {
  return fetchJson<AirQualityCurrentResponse>('/api/air-quality/current', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lat, lng }),
    signal,
  });
}

export function fetchPollenForecast(
  lat: number,
  lng: number,
  days = 3,
  signal?: AbortSignal,
): Promise<PollenForecastResponse> {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    days: String(days),
  });
  return fetchJson<PollenForecastResponse>(`/api/pollen/forecast?${params.toString()}`, {
    signal,
  });
}

export function fetchSolarBuildingInsights(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<SolarBuildingInsightsResponse> {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
  });
  return fetchJson<SolarBuildingInsightsResponse>(
    `/api/solar/building-insights?${params.toString()}`,
    { signal },
  );
}

export function searchSeedPlace(
  textQuery: string,
  signal?: AbortSignal,
): Promise<PlaceSearchResult> {
  return fetchJson<PlaceSearchResult>('/api/places/search-text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ textQuery }),
    signal,
  });
}
