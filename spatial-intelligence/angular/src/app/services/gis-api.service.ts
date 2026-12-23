import { Injectable } from '@angular/core';
import { importLibrary } from '@googlemaps/js-api-loader';
import { NYC_CENTER } from '../data/nyc-spatial-data';
import type {
  CivicPlaceHub,
  ElevationProfileSummary,
  ElevationSamplePoint,
} from '../models/gis.models';

@Injectable({
  providedIn: 'root',
})
export class GisApiService {
  /**
   * Queries live NYC civic transit hubs via Places API (New) Place.searchByText.
   */
  async fetchCivicReferenceHubs(query: string): Promise<CivicPlaceHub[]> {
    const { Place } = await importLibrary('places');

    const { places } = await Place.searchByText({
      textQuery: query,
      fields: ['id', 'displayName', 'formattedAddress', 'location', 'types'],
      locationBias: {
        center: NYC_CENTER,
        radius: 14000,
      },
      language: 'en-US',
      region: 'us',
      maxResultCount: 8,
    });

    const hubs: CivicPlaceHub[] = [];
    for (const place of places) {
      if (!place.location) {
        continue;
      }
      hubs.push({
        id: place.id,
        displayName: place.displayName ?? 'NYC Reference Hub',
        formattedAddress: place.formattedAddress ?? 'New York, NY',
        location: {
          lat: place.location.lat(),
          lng: place.location.lng(),
        },
        types: (place.types ?? []).slice(0, 3),
      });
    }
    return hubs;
  }

  /**
   * Samples terrain elevation in meters above mean sea level via ElevationService.
   */
  async sampleTerrainElevation(
    points: Array<{ lat: number; lng: number; label: string }>
  ): Promise<ElevationProfileSummary> {
    if (points.length === 0) {
      return {
        status: 'idle',
        minMeters: 0,
        meanMeters: 0,
        maxMeters: 0,
        resolutionMeters: 0,
        sampleCount: 0,
        samples: [],
      };
    }

    const { ElevationService } = await importLibrary('elevation');
    const elevator = new ElevationService();

    const response = await elevator.getElevationForLocations({
      locations: points.map((pt) => ({ lat: pt.lat, lng: pt.lng })),
    });

    const results = response.results ?? [];
    if (results.length === 0) {
      return {
        status: 'error',
        minMeters: 0,
        meanMeters: 0,
        maxMeters: 0,
        resolutionMeters: 0,
        sampleCount: 0,
        samples: [],
        errorMessage: 'No elevation data returned for requested coordinates.',
      };
    }

    const samples: ElevationSamplePoint[] = results.map((res, idx) => ({
      lat: res.location ? res.location.lat() : points[idx]?.lat ?? NYC_CENTER.lat,
      lng: res.location ? res.location.lng() : points[idx]?.lng ?? NYC_CENTER.lng,
      elevation: Number(res.elevation.toFixed(2)),
      resolution: Number((res.resolution ?? 0).toFixed(1)),
      label: points[idx]?.label ?? `Sample ${idx + 1}`,
    }));

    const elevations = samples.map((s) => s.elevation);
    const minMeters = Math.min(...elevations);
    const maxMeters = Math.max(...elevations);
    const meanMeters =
      elevations.reduce((sum, val) => sum + val, 0) / elevations.length;
    const resolutionMeters =
      samples.reduce((sum, s) => sum + s.resolution, 0) / samples.length;

    return {
      status: 'ready',
      minMeters: Number(minMeters.toFixed(1)),
      meanMeters: Number(meanMeters.toFixed(1)),
      maxMeters: Number(maxMeters.toFixed(1)),
      resolutionMeters: Number(resolutionMeters.toFixed(1)),
      sampleCount: samples.length,
      samples,
    };
  }
}
