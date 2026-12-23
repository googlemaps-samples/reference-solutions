import { Injectable, signal } from '@angular/core';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

declare global {
  interface Window {
    __ENV__?: {
      GOOGLE_MAPS_API_KEY?: string;
    };
  }
}

export interface LoadedMapsLibraries {
  core: google.maps.CoreLibrary;
  maps: google.maps.MapsLibrary;
  marker: google.maps.MarkerLibrary;
  places: google.maps.PlacesLibrary;
  routes: google.maps.RoutesLibrary;
  geometry: google.maps.GeometryLibrary;
}

@Injectable({ providedIn: 'root' })
export class MapsLoaderService {
  readonly isReady = signal(false);
  readonly hasApiKey = signal(false);
  readonly loadError = signal<string | null>(null);

  private loadPromise: Promise<LoadedMapsLibraries> | null = null;
  private optionsConfigured = false;

  getApiKey(): string {
    return (window.__ENV__?.GOOGLE_MAPS_API_KEY ?? '').trim();
  }

  async ensureLoaded(): Promise<LoadedMapsLibraries> {
    if (this.loadPromise) {
      return this.loadPromise;
    }

    const apiKey = this.getApiKey();
    if (!apiKey) {
      this.hasApiKey.set(false);
      const msg =
        'GOOGLE_MAPS_API_KEY is missing. Add it to .env (or obtain a free Maps Demo Key) and restart serve-dist.mjs.';
      this.loadError.set(msg);
      throw new Error(msg);
    }

    this.hasApiKey.set(true);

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
      importLibrary('geometry'),
    ])
      .then(([core, maps, marker, places, routes, geometry]) => {
        this.isReady.set(true);
        this.loadError.set(null);
        return { core, maps, marker, places, routes, geometry };
      })
      .catch((err: unknown) => {
        this.loadPromise = null;
        const message =
          err instanceof Error ? err.message : 'Failed to load Google Maps JavaScript API libraries.';
        this.loadError.set(message);
        throw err;
      });

    return this.loadPromise;
  }
}
