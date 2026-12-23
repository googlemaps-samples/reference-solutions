import { Injectable, signal } from '@angular/core';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

declare global {
  interface Window {
    __ENV__?: {
      GOOGLE_MAPS_API_KEY?: string;
    };
  }
}

@Injectable({
  providedIn: 'root',
})
export class GoogleMapsLoaderService {
  readonly mapsReady = signal(false);
  readonly loading = signal(false);
  readonly hasApiKey = signal(false);
  readonly loadError = signal<string | null>(null);

  private initPromise: Promise<boolean> | null = null;

  getApiKey(): string {
    if (typeof window === 'undefined') {
      return '';
    }
    const raw = window.__ENV__?.GOOGLE_MAPS_API_KEY?.trim() ?? '';
    if (!raw || raw === 'your_google_maps_api_key_here') {
      return '';
    }
    return raw;
  }

  ensureLoaded(): Promise<boolean> {
    if (this.mapsReady()) {
      return Promise.resolve(true);
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    const apiKey = this.getApiKey();
    if (!apiKey) {
      this.hasApiKey.set(false);
      this.loadError.set(
        'GOOGLE_MAPS_API_KEY is not configured in .env. Add a Maps Demo Key or Cloud API key to activate the interactive map, Places API (New), and Elevation API.'
      );
      return Promise.resolve(false);
    }

    this.hasApiKey.set(true);
    this.loading.set(true);
    this.loadError.set(null);

    this.initPromise = (async () => {
      try {
        setOptions({
          key: apiKey,
          v: 'weekly',
          language: 'en',
          region: 'US',
        });

        await Promise.all([
          importLibrary('core'),
          importLibrary('maps'),
          importLibrary('marker'),
          importLibrary('places'),
          importLibrary('elevation'),
        ]);

        this.mapsReady.set(true);
        return true;
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'Failed to load Google Maps JavaScript API.';
        this.loadError.set(message);
        return false;
      } finally {
        this.loading.set(false);
      }
    })();

    return this.initPromise;
  }
}
