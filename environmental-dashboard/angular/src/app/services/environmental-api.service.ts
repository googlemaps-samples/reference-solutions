import { Injectable } from '@angular/core';
import {
  AirQualityResponse,
  PlacesSearchTextResponse,
  PollenForecastResponse,
  SolarBuildingInsightsResponse,
  UnitsSystem,
  WeatherCurrentResponse,
  WeatherForecastResponse,
} from '../models/environmental.models';

@Injectable({
  providedIn: 'root',
})
export class EnvironmentalApiService {
  private async requestJson<T>(url: string, init?: RequestInit): Promise<T> {
    const response = await fetch(url, init);
    const payload = (await response.json()) as T & { error?: { message?: string } | string; message?: string };
    if (!response.ok) {
      const errMsg =
        typeof payload?.error === 'object'
          ? payload.error?.message
          : payload?.message || `HTTP ${response.status}`;
      throw new Error(errMsg || `Request failed with status ${response.status}`);
    }
    return payload;
  }

  getWeatherCurrent(lat: number, lng: number, unitsSystem: UnitsSystem, signal?: AbortSignal) {
    const params = new URLSearchParams({
      lat: String(lat),
      lng: String(lng),
      unitsSystem,
    });
    return this.requestJson<WeatherCurrentResponse>(`/api/weather/current?${params.toString()}`, { signal });
  }

  getWeatherForecast(lat: number, lng: number, unitsSystem: UnitsSystem, days = 5, signal?: AbortSignal) {
    const params = new URLSearchParams({
      lat: String(lat),
      lng: String(lng),
      unitsSystem,
      days: String(days),
    });
    return this.requestJson<WeatherForecastResponse>(`/api/weather/forecast?${params.toString()}`, { signal });
  }

  getAirQualityCurrent(lat: number, lng: number, signal?: AbortSignal) {
    return this.requestJson<AirQualityResponse>('/api/air-quality/current', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat, lng }),
      signal,
    });
  }

  getPollenForecast(lat: number, lng: number, days = 3, signal?: AbortSignal) {
    const params = new URLSearchParams({
      lat: String(lat),
      lng: String(lng),
      days: String(days),
    });
    return this.requestJson<PollenForecastResponse>(`/api/pollen/forecast?${params.toString()}`, { signal });
  }

  async getSolarBuildingInsights(
    lat: number,
    lng: number,
    signal?: AbortSignal
  ): Promise<SolarBuildingInsightsResponse> {
    const params = new URLSearchParams({
      lat: String(lat),
      lng: String(lng),
    });
    const response = await fetch(`/api/solar/building-insights?${params.toString()}`, { signal });
    const payload = (await response.json()) as SolarBuildingInsightsResponse & {
      error?: { message?: string };
    };
    if (response.status === 404 || payload.available === false) {
      return {
        available: false,
        upstreamStatus: payload.upstreamStatus ?? 404,
        status: payload.status ?? 'NOT_FOUND',
        message:
          payload.message ||
          payload.error?.message ||
          'No rooftop solar building insights available within 50m of this location.',
      };
    }
    if (!response.ok) {
      throw new Error(payload.error?.message || payload.message || `Solar API error (${response.status})`);
    }
    return { available: true, ...payload };
  }

  searchText(textQuery: string, signal?: AbortSignal) {
    return this.requestJson<PlacesSearchTextResponse>('/api/places/search-text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ textQuery }),
      signal,
    });
  }
}
