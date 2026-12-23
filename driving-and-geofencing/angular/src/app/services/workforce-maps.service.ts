import { Injectable } from '@angular/core';
import { importLibrary } from '@googlemaps/js-api-loader';
import { AUSTIN_CENTER, GMP_ATTRIBUTION_ID } from '../data/austin-seed.data';
import {
  AuditStop,
  GeofenceZone,
  LatLngPoint,
  RouteSummaryInfo,
} from '../models/workforce.models';

@Injectable({ providedIn: 'root' })
export class WorkforceMapsService {
  private geocoder: google.maps.Geocoder | null = null;

  evaluateContainment(position: LatLngPoint, zones: GeofenceZone[]): GeofenceZone | null {
    if (!google.maps.geometry?.poly) {
      return null;
    }
    const targetLatLng = new google.maps.LatLng(position.lat, position.lng);

    for (const zone of zones) {
      if (zone.paths.length < 3) continue;
      const polygon = new google.maps.Polygon({ paths: zone.paths });
      if (google.maps.geometry.poly.containsLocation(targetLatLng, polygon)) {
        return zone;
      }
    }
    return null;
  }

  async reverseGeocode(position: LatLngPoint): Promise<{
    formattedAddress: string;
    placeId: string | null;
  }> {
    const { Geocoder } = await importLibrary('geocoding');
    if (!this.geocoder) {
      this.geocoder = new Geocoder();
    }

    const response = await this.geocoder.geocode({
      location: position,
      region: 'us',
      language: 'en',
    });

    const primary = response.results?.[0];
    if (!primary) {
      return {
        formattedAddress: `${position.lat.toFixed(5)}, ${position.lng.toFixed(5)} (Austin, TX)`,
        placeId: null,
      };
    }

    return {
      formattedAddress: primary.formatted_address,
      placeId: primary.place_id ?? null,
    };
  }

  async searchAuditSites(query: string): Promise<AuditStop[]> {
    const trimmed = query.trim();
    if (!trimmed) {
      return [];
    }

    const { Place } = await importLibrary('places');
    const { places } = await Place.searchByText({
      textQuery: trimmed,
      fields: ['id', 'displayName', 'formattedAddress', 'location', 'primaryTypeDisplayName'],
      locationBias: {
        center: AUSTIN_CENTER,
        radius: 16000,
      },
      maxResultCount: 6,
      language: 'en-US',
      region: 'us',
      internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
    });

    const stops: AuditStop[] = [];
    places.forEach((place, idx) => {
      if (!place.location) return;
      stops.push({
        id: place.id || `site-${idx}`,
        placeId: place.id || '',
        name: place.displayName || `Audit Site ${idx + 1}`,
        address: place.formattedAddress || 'Austin, TX',
        category: place.primaryTypeDisplayName || 'Retail Store',
        location: {
          lat: place.location.lat(),
          lng: place.location.lng(),
        },
        originalIndex: idx,
        optimizedOrder: idx + 1,
      });
    });

    return stops;
  }

  async computeOptimizedAuditRoute(
    origin: LatLngPoint,
    stops: AuditStop[]
  ): Promise<{
    orderedStops: AuditStop[];
    path: LatLngPoint[];
    summary: RouteSummaryInfo;
    viewport: google.maps.LatLngBounds | null;
  }> {
    if (stops.length === 0) {
      return {
        orderedStops: [],
        path: [],
        summary: {
          totalDistanceText: '0 mi',
          totalDurationText: '0 min',
          stopCount: 0,
          optimized: false,
        },
        viewport: null,
      };
    }

    const { Route } = await importLibrary('routes');

    const intermediates: google.maps.routes.Waypoint[] = stops.map((stop) => ({
      location: stop.location,
      vehicleStopover: true,
    }));

    const { routes } = await Route.computeRoutes({
      origin,
      destination: origin,
      intermediates,
      travelMode: 'DRIVING',
      routingPreference: 'TRAFFIC_AWARE',
      optimizeWaypointOrder: true,
      units: google.maps.UnitSystem.IMPERIAL,
      language: 'en-US',
      region: 'us',
      internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
      fields: [
        'path',
        'distanceMeters',
        'durationMillis',
        'optimizedIntermediateWaypointIndices',
        'legs',
        'localizedValues',
        'viewport',
      ],
    });

    const route = routes?.[0];
    if (!route) {
      throw new Error('No drivable route returned by Routes API for the selected stops.');
    }

    const rawIndices = route.optimizedIntermediateWaypointIndices;
    const validOrder =
      Array.isArray(rawIndices) && rawIndices.length === stops.length
        ? rawIndices
        : stops.map((_, idx) => idx);

    const legs = route.legs ?? [];

    const orderedStops: AuditStop[] = validOrder.map((origIdx, visitIdx) => {
      const baseStop = stops[origIdx] ?? stops[visitIdx];
      const leg = legs[visitIdx];
      return {
        ...baseStop,
        optimizedOrder: visitIdx + 1,
        legDistanceText: leg ? this.formatLegDistance(leg) : undefined,
        legDurationText: leg ? this.formatLegDuration(leg) : undefined,
      };
    });

    const path: LatLngPoint[] = (route.path ?? []).map((pt) => ({
      lat: pt.lat,
      lng: pt.lng,
    }));

    const totalDistanceText =
      route.localizedValues?.distance ?? this.formatMeters(route.distanceMeters ?? 0);
    const totalDurationText =
      route.localizedValues?.duration ?? this.formatDurationMillis(route.durationMillis ?? 0);

    return {
      orderedStops,
      path,
      summary: {
        totalDistanceText,
        totalDurationText,
        stopCount: orderedStops.length,
        optimized: Array.isArray(rawIndices) && rawIndices.length === stops.length,
      },
      viewport: route.viewport ?? null,
    };
  }

  private formatLegDistance(leg: google.maps.routes.RouteLeg): string {
    return leg.localizedValues?.distance ?? this.formatMeters(leg.distanceMeters ?? 0);
  }

  private formatLegDuration(leg: google.maps.routes.RouteLeg): string {
    return leg.localizedValues?.duration ?? this.formatDurationMillis(leg.durationMillis ?? 0);
  }

  private formatMeters(meters: number): string {
    const miles = meters / 1609.344;
    return `${miles.toFixed(1)} mi`;
  }

  private formatDurationMillis(ms: number): string {
    const totalMinutes = Math.max(1, Math.round(ms / 60000));
    if (totalMinutes < 60) {
      return `${totalMinutes} min`;
    }
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
  }
}
