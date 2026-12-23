import { Injectable, signal } from '@angular/core';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

declare global {
  interface Window {
    __ENV__?: {
      GOOGLE_MAPS_API_KEY?: string;
    };
  }
}

export interface ResolvedPlaceResult {
  name: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  placeId?: string;
  viewport?: google.maps.LatLngBounds | null;
}

@Injectable({
  providedIn: 'root',
})
export class GoogleMapsLoaderService {
  readonly mapsReady = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly apiKeyMissing = signal(false);

  private initPromise: Promise<boolean> | null = null;
  private geocoder: google.maps.Geocoder | null = null;
  private sizeCtor: typeof google.maps.Size | null = null;
  private imageMapTypeCtor: typeof google.maps.ImageMapType | null = null;
  private pinElementCtor: typeof google.maps.marker.PinElement | null = null;
  private placeCtor: typeof google.maps.places.Place | null = null;

  getApiKey(): string {
    const raw = window.__ENV__?.GOOGLE_MAPS_API_KEY ?? '';
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'your_google_maps_api_key_here') {
      return '';
    }
    return trimmed;
  }

  initialize(): Promise<boolean> {
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = this.loadInternal();
    return this.initPromise;
  }

  private async loadInternal(): Promise<boolean> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      this.apiKeyMissing.set(true);
      this.loadError.set(
        'Missing GOOGLE_MAPS_API_KEY. Copy .env.example to .env and configure a Google Maps Platform API key or Maps Demo Key.'
      );
      return false;
    }

    try {
      setOptions({
        key: apiKey,
        v: 'weekly',
        language: 'en',
        region: 'US',
      });

      const [coreLib, mapsLib, markerLib, placesLib, geocodingLib] = await Promise.all([
        importLibrary('core'),
        importLibrary('maps'),
        importLibrary('marker'),
        importLibrary('places'),
        importLibrary('geocoding'),
      ]);

      this.sizeCtor = coreLib.Size;
      this.imageMapTypeCtor = mapsLib.ImageMapType;
      this.pinElementCtor = markerLib.PinElement;
      this.placeCtor = placesLib.Place;
      this.geocoder = new geocodingLib.Geocoder();

      this.mapsReady.set(true);
      this.loadError.set(null);
      return true;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to load Google Maps JavaScript API libraries.';
      this.loadError.set(message);
      return false;
    }
  }

  createMarkerPin(background = '#0f766e', borderColor = '#064e3b'): google.maps.marker.PinElement | null {
    if (!this.pinElementCtor) return null;
    return new this.pinElementCtor({
      background,
      borderColor,
      glyphColor: '#ffffff',
      glyphText: '●',
      scale: 1.1,
    });
  }

  createAqiHeatmapLayer(): google.maps.ImageMapType | null {
    if (!this.imageMapTypeCtor || !this.sizeCtor) return null;
    const SizeCtor = this.sizeCtor;
    return new this.imageMapTypeCtor({
      name: 'US Air Quality Index',
      alt: 'US AQI Heatmap Overlay',
      minZoom: 0,
      maxZoom: 16,
      opacity: 0.6,
      tileSize: new SizeCtor(256, 256),
      getTileUrl: (coord, zoom) => {
        if (zoom < 0 || zoom > 16) return '';
        const maxTile = 1 << zoom;
        if (coord.y < 0 || coord.y >= maxTile) return '';
        const normalizedX = ((coord.x % maxTile) + maxTile) % maxTile;
        return `/api/air-quality/tiles?mapType=US_AQI&zoom=${zoom}&x=${normalizedX}&y=${coord.y}`;
      },
    });
  }

  async searchPlaceByText(textQuery: string): Promise<ResolvedPlaceResult | null> {
    if (!this.placeCtor) return null;
    const { places } = await this.placeCtor.searchByText({
      textQuery,
      fields: ['id', 'displayName', 'formattedAddress', 'location', 'viewport'],
      maxResultCount: 1,
    });
    const first = places?.[0];
    if (!first || !first.location) return null;
    return {
      name: first.displayName || textQuery,
      formattedAddress: first.formattedAddress || textQuery,
      lat: first.location.lat(),
      lng: first.location.lng(),
      placeId: first.id,
      viewport: first.viewport ?? null,
    };
  }

  async reverseGeocode(lat: number, lng: number): Promise<ResolvedPlaceResult> {
    const fallbackName = `Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    if (!this.geocoder) {
      return {
        name: fallbackName,
        formattedAddress: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        lat,
        lng,
      };
    }

    try {
      const response = await this.geocoder.geocode({ location: { lat, lng } });
      const top = response.results?.[0];
      if (!top) {
        return {
          name: fallbackName,
          formattedAddress: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          lat,
          lng,
        };
      }
      const streetPart =
        top.address_components?.find((c) => c.types.includes('point_of_interest') || c.types.includes('premise'))
          ?.long_name ||
        top.formatted_address?.split(',')[0] ||
        fallbackName;

      return {
        name: streetPart,
        formattedAddress: top.formatted_address || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        lat,
        lng,
        placeId: top.place_id,
      };
    } catch {
      return {
        name: fallbackName,
        formattedAddress: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        lat,
        lng,
      };
    }
  }
}
