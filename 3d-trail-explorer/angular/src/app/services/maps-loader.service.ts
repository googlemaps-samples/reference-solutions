import { Injectable } from '@angular/core';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { ATTRIBUTION_ID } from '../trail-data';

declare global {
  interface Window {
    __ENV__?: {
      GOOGLE_MAPS_API_KEY?: string;
    };
  }
}

export interface LoadedMapsLibraries {
  maps3d: google.maps.Maps3DLibrary;
  maps: google.maps.MapsLibrary;
  marker: google.maps.MarkerLibrary;
  places: google.maps.PlacesLibrary;
  elevation: google.maps.ElevationLibrary;
}

export interface ElevationSample {
  index: number;
  lat: number;
  lng: number;
  elevationM: number;
  distanceKm: number;
  resolutionM: number;
}

export interface TrailElevationSummary {
  samples: ElevationSample[];
  totalDistanceKm: number;
  minElevationM: number;
  maxElevationM: number;
  totalAscentM: number;
  totalDescentM: number;
}

export interface PlaceSummary {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: { lat: number; lng: number };
  rating: number | null;
  userRatingCount: number | null;
  googleMapsURI: string | null;
  elevationM: number | null;
}

const PLACE_DETAIL_FIELDS: string[] = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'rating',
  'userRatingCount',
  'googleMapsURI',
];

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * earthRadiusKm * Math.asin(Math.min(1, Math.sqrt(h)));
}

@Injectable({ providedIn: 'root' })
export class MapsLoaderService {
  private loadPromise: Promise<LoadedMapsLibraries> | null = null;
  private optionsConfigured = false;
  private elevationService: google.maps.ElevationService | null = null;

  getApiKey(): string {
    const key = window.__ENV__?.GOOGLE_MAPS_API_KEY?.trim() ?? '';
    if (!key || key === 'your_google_maps_api_key_here') {
      return '';
    }
    return key;
  }

  hasValidApiKey(): boolean {
    return this.getApiKey().length > 0;
  }

  async loadLibraries(): Promise<LoadedMapsLibraries> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error(
        'GOOGLE_MAPS_API_KEY is missing. Copy .env.example to .env and add your key.'
      );
    }

    if (!this.optionsConfigured) {
      setOptions({
        key: apiKey,
        v: 'weekly',
        language: 'en',
        region: 'US',
      });
      this.optionsConfigured = true;
    }

    if (!this.loadPromise) {
      this.loadPromise = Promise.all([
        importLibrary('maps3d'),
        importLibrary('maps'),
        importLibrary('marker'),
        importLibrary('places'),
        importLibrary('elevation'),
      ]).then(([maps3d, maps, marker, places, elevation]) => {
        this.elevationService = new elevation.ElevationService();
        return { maps3d, maps, marker, places, elevation };
      });
    }

    return this.loadPromise;
  }

  async fetchTrailElevationProfile(
    path: ReadonlyArray<{ lat: number; lng: number }>,
    sampleCount = 64
  ): Promise<TrailElevationSummary> {
    const libs = await this.loadLibraries();
    const elevator = this.elevationService ?? new libs.elevation.ElevationService();
    const response = await elevator.getElevationAlongPath({
      path: path.map((p) => ({ lat: p.lat, lng: p.lng })),
      samples: sampleCount,
    });

    const results = response.results ?? [];
    if (results.length === 0) {
      throw new Error('Elevation API returned no path samples.');
    }

    const samples: ElevationSample[] = [];
    let cumulativeKm = 0;
    let minElevationM = Number.POSITIVE_INFINITY;
    let maxElevationM = Number.NEGATIVE_INFINITY;
    let totalAscentM = 0;
    let totalDescentM = 0;

    for (let i = 0; i < results.length; i += 1) {
      const item = results[i];
      const lat = item.location?.lat() ?? path[0].lat;
      const lng = item.location?.lng() ?? path[0].lng;
      const elevationM = item.elevation;
      const resolutionM = item.resolution ?? 0;

      if (i > 0) {
        const prev = samples[i - 1];
        cumulativeKm += haversineKm({ lat: prev.lat, lng: prev.lng }, { lat, lng });
        const delta = elevationM - prev.elevationM;
        if (delta > 0) {
          totalAscentM += delta;
        } else {
          totalDescentM += Math.abs(delta);
        }
      }

      if (elevationM < minElevationM) {
        minElevationM = elevationM;
      }
      if (elevationM > maxElevationM) {
        maxElevationM = elevationM;
      }

      samples.push({
        index: i,
        lat,
        lng,
        elevationM,
        distanceKm: cumulativeKm,
        resolutionM,
      });
    }

    return {
      samples,
      totalDistanceKm: cumulativeKm,
      minElevationM,
      maxElevationM,
      totalAscentM,
      totalDescentM,
    };
  }

  async fetchPointElevation(location: { lat: number; lng: number }): Promise<number | null> {
    try {
      const libs = await this.loadLibraries();
      const elevator = this.elevationService ?? new libs.elevation.ElevationService();
      const response = await elevator.getElevationForLocations({
        locations: [location],
      });
      const first = response.results?.[0];
      return typeof first?.elevation === 'number' ? first.elevation : null;
    } catch {
      return null;
    }
  }

  async searchPlaceByText(textQuery: string): Promise<PlaceSummary | null> {
    const libs = await this.loadLibraries();
    const { Place } = libs.places;

    const { places } = await Place.searchByText({
      textQuery,
      fields: PLACE_DETAIL_FIELDS,
      locationBias: {
        center: { lat: 38.9542, lng: -120.1103 },
        radius: 35000,
      },
      maxResultCount: 1,
      language: 'en-US',
      region: 'us',
      internalUsageAttributionIds: [ATTRIBUTION_ID],
    });

    const place = places?.[0];
    if (!place || !place.location) {
      return null;
    }

    return this.mapPlaceToSummary(place);
  }

  async hydrateSelectedPlace(place: google.maps.places.Place): Promise<PlaceSummary | null> {
    await place.fetchFields({ fields: PLACE_DETAIL_FIELDS });
    if (!place.location) {
      return null;
    }
    return this.mapPlaceToSummary(place);
  }

  private async mapPlaceToSummary(place: google.maps.places.Place): Promise<PlaceSummary> {
    const loc = place.location!;
    const coords = { lat: loc.lat(), lng: loc.lng() };
    const elevationM = await this.fetchPointElevation(coords);

    return {
      id: place.id,
      displayName: place.displayName ?? 'Lake Tahoe Landmark',
      formattedAddress: place.formattedAddress ?? '',
      location: coords,
      rating: typeof place.rating === 'number' ? place.rating : null,
      userRatingCount:
        typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
      googleMapsURI: place.googleMapsURI ?? null,
      elevationM,
    };
  }
}
