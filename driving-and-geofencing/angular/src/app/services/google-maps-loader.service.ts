import { Injectable, signal } from '@angular/core';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

interface WindowWithEnv extends Window {
  __ENV__?: {
    GOOGLE_MAPS_API_KEY?: string;
  };
}

@Injectable({ providedIn: 'root' })
export class GoogleMapsLoaderService {
  readonly isLoaded = signal(false);
  readonly isLoading = signal(false);
  readonly hasApiKey = signal(true);
  readonly loadError = signal<string | null>(null);

  private loadPromise: Promise<boolean> | null = null;
  private optionsConfigured = false;

  getApiKey(): string {
    const win = window as WindowWithEnv;
    const key = win.__ENV__?.GOOGLE_MAPS_API_KEY?.trim() ?? '';
    if (!key || key === 'your_google_maps_api_key_here') {
      return '';
    }
    return key;
  }

  async ensureLoaded(): Promise<boolean> {
    if (this.isLoaded()) {
      return true;
    }
    if (this.loadPromise) {
      return this.loadPromise;
    }

    const apiKey = this.getApiKey();
    if (!apiKey) {
      this.hasApiKey.set(false);
      this.loadError.set(
        'Missing GOOGLE_MAPS_API_KEY. Copy .env.example to .env and add a valid Google Maps API key or Maps Demo Key.'
      );
      return false;
    }

    this.hasApiKey.set(true);
    this.isLoading.set(true);
    this.loadError.set(null);

    this.loadPromise = (async () => {
      try {
        if (!this.optionsConfigured) {
          setOptions({
            key: apiKey,
            v: 'weekly',
            language: 'en',
            region: 'US',
          });
          this.optionsConfigured = true;
        }

        await Promise.all([
          importLibrary('core'),
          importLibrary('maps'),
          importLibrary('marker'),
          importLibrary('places'),
          importLibrary('routes'),
          importLibrary('geocoding'),
          importLibrary('geometry'),
        ]);

        this.isLoaded.set(true);
        return true;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to load Google Maps JavaScript API libraries.';
        this.loadError.set(message);
        this.loadPromise = null;
        return false;
      } finally {
        this.isLoading.set(false);
      }
    })();

    return this.loadPromise;
  }
}
