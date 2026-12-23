import { Injectable } from '@angular/core';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

declare global {
  interface Window {
    __GMP_CONFIG__?: {
      googleMapsApiKey?: string;
    };
  }
}

@Injectable({ providedIn: 'root' })
export class MapsLoaderService {
  private loadPromise: Promise<void> | null = null;
  private configured = false;

  getApiKey(): string {
    return (window.__GMP_CONFIG__?.googleMapsApiKey || '').trim();
  }

  hasApiKey(): boolean {
    return this.getApiKey().length > 0;
  }

  async load(): Promise<void> {
    if (this.loadPromise) {
      return this.loadPromise;
    }

    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error(
        'Missing GOOGLE_MAPS_API_KEY. Create a .env file from .env.example and restart the server.',
      );
    }

    if (!this.configured) {
      setOptions({
        key: apiKey,
        v: 'weekly',
        language: 'en',
        region: 'US',
      });
      this.configured = true;
    }

    this.loadPromise = Promise.all([
      importLibrary('maps'),
      importLibrary('marker'),
      importLibrary('places'),
      importLibrary('addressValidation'),
      importLibrary('routes'),
      importLibrary('geometry'),
      importLibrary('core'),
    ]).then(() => undefined);

    return this.loadPromise;
  }
}
