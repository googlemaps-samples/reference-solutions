import { Injectable } from '@angular/core';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

declare global {
  interface Window {
    __ENV__?: {
      GOOGLE_MAPS_API_KEY?: string;
    };
  }
}

export interface LoadedGmpLibraries {
  core: google.maps.CoreLibrary;
  maps: google.maps.MapsLibrary;
  marker: google.maps.MarkerLibrary;
  places: google.maps.PlacesLibrary;
  routes: google.maps.RoutesLibrary;
  geocoding: google.maps.GeocodingLibrary;
  elevation: google.maps.ElevationLibrary;
  geometry: google.maps.GeometryLibrary;
}

@Injectable({ providedIn: 'root' })
export class GmpLoaderService {
  private loadPromise: Promise<LoadedGmpLibraries> | null = null;
  private optionsConfigured = false;

  getApiKey(): string {
    const raw = window.__ENV__?.GOOGLE_MAPS_API_KEY?.trim() ?? '';
    if (!raw || raw === 'your_google_maps_api_key_here') {
      return '';
    }
    return raw;
  }

  hasValidApiKey(): boolean {
    return this.getApiKey().length > 0;
  }

  async loadAllLibraries(): Promise<LoadedGmpLibraries> {
    if (this.loadPromise) {
      return this.loadPromise;
    }

    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error(
        'GOOGLE_MAPS_API_KEY is not configured. Copy .env.example to .env and provide a valid key.'
      );
    }

    if (!this.optionsConfigured) {
      setOptions({
        key: apiKey,
        v: 'weekly',
        language: 'en',
        region: 'US',
        mapIds: ['DEMO_MAP_ID'],
      });
      this.optionsConfigured = true;
    }

    this.loadPromise = Promise.all([
      importLibrary('core'),
      importLibrary('maps'),
      importLibrary('marker'),
      importLibrary('places'),
      importLibrary('routes'),
      importLibrary('geocoding'),
      importLibrary('elevation'),
      importLibrary('geometry'),
    ]).then(([core, maps, marker, places, routes, geocoding, elevation, geometry]) => ({
      core,
      maps,
      marker,
      places,
      routes,
      geocoding,
      elevation,
      geometry,
    }));

    return this.loadPromise;
  }
}
