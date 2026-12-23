import { Injectable } from '@angular/core';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import {
  ActiveRouteInfo,
  EvConnectorBadge,
  HoursStatus,
  LatLngPoint,
  ProviderCategory,
  RouteStepInfo,
  ServiceProvider,
} from '../models/dispatch.models';

export const GMP_ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';
export const SEATTLE_CENTER: LatLngPoint = { lat: 47.6062, lng: -122.3321 };

const CONNECTOR_LABELS: Record<string, string> = {
  EV_CONNECTOR_TYPE_CCS_COMBO_1: 'CCS1',
  EV_CONNECTOR_TYPE_CCS_COMBO_2: 'CCS2',
  EV_CONNECTOR_TYPE_J1772: 'J1772',
  EV_CONNECTOR_TYPE_TESLA: 'NACS / Tesla',
  EV_CONNECTOR_TYPE_NACS: 'NACS',
  EV_CONNECTOR_TYPE_CHADEMO: 'CHAdeMO',
  EV_CONNECTOR_TYPE_TYPE_2: 'Type 2',
  EV_CONNECTOR_TYPE_WALL_OUTLET: 'Wall Outlet',
};

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

@Injectable({ providedIn: 'root' })
export class GoogleMapsDispatchService {
  private loaderConfigured = false;
  private librariesPromise: Promise<void> | null = null;

  private placesLib: google.maps.PlacesLibrary | null = null;
  private markerLib: google.maps.MarkerLibrary | null = null;
  private routesLib: google.maps.RoutesLibrary | null = null;
  private geocodingLib: google.maps.GeocodingLibrary | null = null;
  private coreLib: google.maps.CoreLibrary | null = null;

  getApiKey(): string {
    const raw = window.__ENV__?.GOOGLE_MAPS_API_KEY ?? '';
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'your_google_maps_api_key_here') {
      return '';
    }
    return trimmed;
  }

  async ensureLoaded(): Promise<boolean> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return false;
    }

    if (!this.loaderConfigured) {
      setOptions({
        key: apiKey,
        v: 'weekly',
        language: 'en',
        region: 'US',
      });
      this.loaderConfigured = true;
    }

    if (!this.librariesPromise) {
      this.librariesPromise = Promise.all([
        importLibrary('maps'),
        importLibrary('marker'),
        importLibrary('places'),
        importLibrary('routes'),
        importLibrary('geocoding'),
        importLibrary('core'),
      ]).then(([, marker, places, routes, geocoding, core]) => {
        this.markerLib = marker;
        this.placesLib = places;
        this.routesLib = routes;
        this.geocodingLib = geocoding;
        this.coreLib = core;
      });
    }

    await this.librariesPromise;
    return true;
  }

  getMarkerLibrary(): google.maps.MarkerLibrary {
    if (!this.markerLib) {
      throw new Error('Marker library not yet loaded.');
    }
    return this.markerLib;
  }

  getPlacesLibrary(): google.maps.PlacesLibrary {
    if (!this.placesLib) {
      throw new Error('Places library not yet loaded.');
    }
    return this.placesLib;
  }

  getCoreLibrary(): google.maps.CoreLibrary {
    if (!this.coreLib) {
      throw new Error('Core library not yet loaded.');
    }
    return this.coreLib;
  }

  async reverseGeocode(location: LatLngPoint): Promise<string> {
    const geocoding = this.geocodingLib ?? (await importLibrary('geocoding'));
    this.geocodingLib = geocoding;
    const geocoder = new geocoding.Geocoder();

    try {
      const response = await geocoder.geocode({ location });
      const topResult = response.results?.[0];
      if (topResult?.formatted_address) {
        return topResult.formatted_address;
      }
    } catch {
      // Fallback cleanly to formatted coordinates if Geocoder quota or key limits trigger
    }

    return `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)} (Seattle Area)`;
  }

  async discoverNearbyProviders(
    center: LatLngPoint,
    radiusMeters: number
  ): Promise<{ providers: ServiceProvider[]; warning: string | null }> {
    const places = this.placesLib ?? (await importLibrary('places'));
    const marker = this.markerLib ?? (await importLibrary('marker'));
    this.placesLib = places;
    this.markerLib = marker;

    const { Place, SearchNearbyRankPreference } = places;

    const fields = [
      'id',
      'displayName',
      'formattedAddress',
      'location',
      'rating',
      'userRatingCount',
      'primaryType',
      'types',
      'regularOpeningHours',
      'evChargeOptions',
      'nationalPhoneNumber',
      'googleMapsURI',
    ];

    const [evResult, repairResult] = await Promise.allSettled([
      Place.searchNearby({
        fields,
        locationRestriction: { center, radius: radiusMeters },
        includedPrimaryTypes: ['electric_vehicle_charging_station'],
        maxResultCount: 10,
        rankPreference: SearchNearbyRankPreference.DISTANCE,
        internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
      }),
      Place.searchNearby({
        fields,
        locationRestriction: { center, radius: radiusMeters },
        includedPrimaryTypes: ['car_repair'],
        maxResultCount: 10,
        rankPreference: SearchNearbyRankPreference.DISTANCE,
        internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
      }),
    ]);

    const seenIds = new Set<string>();
    const providers: ServiceProvider[] = [];
    let warning: string | null = null;

    const ingestPlaces = (
      list: google.maps.places.Place[] | undefined,
      category: ProviderCategory
    ) => {
      if (!list) return;
      for (const place of list) {
        if (!place.id || !place.location || seenIds.has(place.id)) continue;
        seenIds.add(place.id);
        const point: LatLngPoint = {
          lat: place.location.lat(),
          lng: place.location.lng(),
        };
        const straightMeters = this.haversineMeters(center, point);
        providers.push({
          id: place.id,
          name: place.displayName || (category === 'ev_charging' ? 'EV Charging Station' : 'Auto Repair Shop'),
          category,
          address: place.formattedAddress || 'Seattle, WA',
          location: point,
          rating: place.rating ?? null,
          userRatingCount: place.userRatingCount ?? null,
          phoneNumber: place.nationalPhoneNumber ?? null,
          googleMapsUri: place.googleMapsURI ?? null,
          evInfo: category === 'ev_charging' ? this.extractEvInfo(place.evChargeOptions ?? null) : null,
          hoursStatus: this.evaluateOpeningHours(place.regularOpeningHours ?? null),
          distanceMeters: straightMeters,
          durationMillis: null,
          distanceLabel: this.formatDistance(straightMeters),
          etaLabel: 'Calculating…',
          pinContent: this.createProviderPin(category, false),
        });
      }
    };

    if (evResult.status === 'fulfilled') {
      ingestPlaces(evResult.value.places, 'ev_charging');
    } else {
      warning = 'EV charging lookup encountered an API error. Showing available service results.';
    }

    if (repairResult.status === 'fulfilled') {
      ingestPlaces(repairResult.value.places, 'auto_repair');
    } else {
      warning = warning
        ? 'Nearby search encountered an API error. Verify Places API (New) is enabled for your key.'
        : 'Auto repair lookup encountered an API error. Showing available EV results.';
    }

    // Fallback text search if Nearby Search returned zero results in an outer area
    if (providers.length === 0) {
      try {
        const textResponse = await Place.searchByText({
          textQuery: 'EV fast charging station or auto repair mechanic Seattle',
          fields,
          locationBias: { center, radius: radiusMeters },
          maxResultCount: 12,
          internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
        });
        for (const place of textResponse.places ?? []) {
          if (!place.id || !place.location || seenIds.has(place.id)) continue;
          const isEv =
            place.primaryType === 'electric_vehicle_charging_station' ||
            (place.types ?? []).includes('electric_vehicle_charging_station');
          ingestPlaces([place], isEv ? 'ev_charging' : 'auto_repair');
        }
      } catch {
        // Ignore if fallback also fails; UI handles empty state cleanly
      }
    }

    const ranked = await this.rankByDrivingEta(center, providers);
    return { providers: ranked, warning };
  }

  async rankByDrivingEta(
    origin: LatLngPoint,
    providers: ServiceProvider[]
  ): Promise<ServiceProvider[]> {
    if (providers.length === 0) return [];

    const routes = this.routesLib ?? (await importLibrary('routes'));
    const core = this.coreLib ?? (await importLibrary('core'));
    this.routesLib = routes;
    this.coreLib = core;

    const { RouteMatrix } = routes;
    const { UnitSystem } = core;

    const updated = providers.map((p) => ({ ...p }));

    try {
      const destinations = updated.map((p) => p.location);
      const { matrix } = await RouteMatrix.computeRouteMatrix({
        origins: [origin],
        destinations,
        travelMode: 'DRIVING',
        routingPreference: 'TRAFFIC_AWARE',
        units: UnitSystem.METRIC,
        fields: ['distanceMeters', 'durationMillis', 'condition', 'localizedValues'],
        internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
      });

      const rowItems = matrix.rows?.[0]?.items ?? [];
      for (let i = 0; i < updated.length; i += 1) {
        const item = rowItems[i];
        if (!item) continue;

        if (item.condition === 'ROUTE_EXISTS' || typeof item.durationMillis === 'number') {
          const distMeters = item.distanceMeters ?? updated[i].distanceMeters;
          const durMillis = item.durationMillis ?? null;
          updated[i].distanceMeters = distMeters ?? null;
          updated[i].durationMillis = durMillis;
          updated[i].distanceLabel =
            item.localizedValues?.distance ||
            (distMeters != null ? this.formatDistance(distMeters) : updated[i].distanceLabel);
          updated[i].etaLabel =
            item.localizedValues?.duration ||
            (durMillis != null ? this.formatEta(durMillis) : 'ETA N/A');
        } else {
          updated[i].etaLabel = 'No driving route';
        }
      }
    } catch {
      // Graceful fallback using straight-line urban speed estimate (~30 km/h in Seattle traffic)
      for (const provider of updated) {
        const dist = provider.distanceMeters ?? this.haversineMeters(origin, provider.location);
        const estMillis = Math.max(60_000, Math.round((dist / 500) * 60_000));
        provider.distanceMeters = dist;
        provider.durationMillis = estMillis;
        provider.distanceLabel = this.formatDistance(dist);
        provider.etaLabel = `~${this.formatEta(estMillis)}`;
      }
    }

    updated.sort((a, b) => {
      const durA = a.durationMillis ?? Number.MAX_SAFE_INTEGER;
      const durB = b.durationMillis ?? Number.MAX_SAFE_INTEGER;
      if (durA !== durB) return durA - durB;
      const distA = a.distanceMeters ?? Number.MAX_SAFE_INTEGER;
      const distB = b.distanceMeters ?? Number.MAX_SAFE_INTEGER;
      return distA - distB;
    });

    return updated;
  }

  async computeDispatchRoute(
    origin: LatLngPoint,
    provider: ServiceProvider
  ): Promise<ActiveRouteInfo> {
    const routes = this.routesLib ?? (await importLibrary('routes'));
    const places = this.placesLib ?? (await importLibrary('places'));
    const core = this.coreLib ?? (await importLibrary('core'));
    this.routesLib = routes;
    this.placesLib = places;
    this.coreLib = core;

    const { Route } = routes;
    const { Place } = places;
    const { UnitSystem } = core;

    const { routes: computedRoutes } = await Route.computeRoutes({
      origin,
      destination: provider.id ? new Place({ id: provider.id }) : provider.location,
      travelMode: 'DRIVING',
      routingPreference: 'TRAFFIC_AWARE',
      polylineQuality: 'HIGH_QUALITY',
      units: UnitSystem.METRIC,
      fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues', 'viewport', 'legs'],
      internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
    });

    const route = computedRoutes?.[0];
    if (!route) {
      throw new Error('No driving route returned for the selected destination.');
    }

    const path: google.maps.LatLngLiteral[] = (route.path ?? []).map((pt) => ({
      lat: pt.lat,
      lng: pt.lng,
    }));

    const steps: RouteStepInfo[] = [];
    const legSteps = route.legs?.[0]?.steps ?? [];
    legSteps.forEach((step, idx) => {
      const instructionText = step.instructions?.trim();
      if (!instructionText && !step.distanceMeters) return;
      steps.push({
        index: idx + 1,
        instructions: instructionText || 'Continue along route',
        maneuver: step.maneuver ?? null,
        distanceLabel:
          step.localizedValues?.distance ||
          (typeof step.distanceMeters === 'number' ? this.formatDistance(step.distanceMeters) : ''),
        durationLabel:
          step.localizedValues?.staticDuration ||
          (typeof step.staticDurationMillis === 'number'
            ? this.formatEta(step.staticDurationMillis)
            : ''),
      });
    });

    const distanceLabel =
      route.localizedValues?.distance ||
      (typeof route.distanceMeters === 'number'
        ? this.formatDistance(route.distanceMeters)
        : provider.distanceLabel);

    const etaLabel =
      route.localizedValues?.duration ||
      (typeof route.durationMillis === 'number'
        ? this.formatEta(route.durationMillis)
        : provider.etaLabel);

    return {
      providerId: provider.id,
      providerName: provider.name,
      category: provider.category,
      distanceLabel,
      etaLabel,
      path,
      viewport: route.viewport ?? null,
      steps,
    };
  }

  createDriverPin(): google.maps.marker.PinElement {
    const { PinElement } = this.getMarkerLibrary();
    return new PinElement({
      background: '#dc2626',
      borderColor: '#ffffff',
      glyphColor: '#ffffff',
      glyphText: 'SOS',
      scale: 1.25,
    });
  }

  createProviderPin(
    category: ProviderCategory,
    selected: boolean
  ): google.maps.marker.PinElement {
    const { PinElement } = this.getMarkerLibrary();
    if (category === 'ev_charging') {
      return new PinElement({
        background: selected ? '#047857' : '#059669',
        borderColor: selected ? '#0f172a' : '#ffffff',
        glyphColor: '#ffffff',
        glyphText: 'EV',
        scale: selected ? 1.25 : 1.0,
      });
    }

    return new PinElement({
      background: selected ? '#b45309' : '#d97706',
      borderColor: selected ? '#0f172a' : '#ffffff',
      glyphColor: '#ffffff',
      glyphText: 'FIX',
      scale: selected ? 1.25 : 1.0,
    });
  }

  private extractEvInfo(
    evChargeOptions: google.maps.places.EVChargeOptions | null
  ): EvConnectorBadge | null {
    if (!evChargeOptions) return null;

    const totalConnectors = evChargeOptions.connectorCount ?? 0;
    const aggregations = evChargeOptions.connectorAggregations ?? [];

    let availableSum = 0;
    let hasAvailabilityData = false;
    let maxKw: number | null = null;
    const typeSet = new Set<string>();

    for (const agg of aggregations) {
      if (typeof agg.availableCount === 'number') {
        availableSum += agg.availableCount;
        hasAvailabilityData = true;
      }
      if (typeof agg.maxChargeRateKw === 'number' && agg.maxChargeRateKw > 0) {
        maxKw = maxKw == null ? agg.maxChargeRateKw : Math.max(maxKw, agg.maxChargeRateKw);
      }
      if (agg.type) {
        typeSet.add(CONNECTOR_LABELS[agg.type] ?? agg.type.replace('EV_CONNECTOR_TYPE_', ''));
      }
    }

    const connectorTypes = Array.from(typeSet);
    const parts: string[] = [];

    if (hasAvailabilityData && totalConnectors > 0) {
      parts.push(`${availableSum}/${totalConnectors} Available`);
    } else if (totalConnectors > 0) {
      parts.push(`${totalConnectors} Ports`);
    }

    if (maxKw !== null) {
      parts.push(`${Math.round(maxKw)} kW`);
    }

    if (parts.length === 0) {
      parts.push('EV Charging');
    }

    return {
      totalConnectors,
      availableConnectors: hasAvailabilityData ? availableSum : null,
      maxChargeRateKw: maxKw,
      connectorTypes,
      summaryLabel: parts.join(' • '),
    };
  }

  /**
   * Evaluates open/closed status from regularOpeningHours.periods using Seattle local time
   * so the app remains 100% compatible with the Maps JS `weekly` channel (without calling beta-only place.isOpen()).
   */
  private evaluateOpeningHours(
    openingHours: google.maps.places.OpeningHours | null
  ): HoursStatus {
    if (!openingHours) {
      return {
        isOpenNow: null,
        statusLabel: 'Hours unavailable',
        todayHoursText: null,
      };
    }

    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    const parts = formatter.formatToParts(now);
    const weekdayStr = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
    const hourVal = Number(parts.find((p) => p.type === 'hour')?.value ?? '12') % 24;
    const minVal = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');

    const currentDay = WEEKDAY_INDEX[weekdayStr] ?? 1;
    const currentWeekMinutes = currentDay * 1440 + hourVal * 60 + minVal;

    const descriptions = openingHours.weekdayDescriptions ?? [];
    const todayDescription =
      descriptions.find((d) => d.toLowerCase().startsWith(weekdayStr.toLowerCase())) ?? null;

    const periods = openingHours.periods ?? [];
    if (periods.length === 0) {
      return {
        isOpenNow: null,
        statusLabel: todayDescription ? 'See hours' : 'Hours unavailable',
        todayHoursText: todayDescription,
      };
    }

    if (
      periods.length === 1 &&
      periods[0].open.day === 0 &&
      periods[0].open.hour === 0 &&
      periods[0].open.minute === 0 &&
      !periods[0].close
    ) {
      return {
        isOpenNow: true,
        statusLabel: 'Open 24 Hours',
        todayHoursText: todayDescription || 'Open 24 hours',
      };
    }

    const WEEK_MINUTES = 7 * 1440;
    let isOpen = false;

    for (const period of periods) {
      const openMin =
        period.open.day * 1440 + period.open.hour * 60 + period.open.minute;
      if (!period.close) {
        isOpen = true;
        break;
      }
      let closeMin =
        period.close.day * 1440 + period.close.hour * 60 + period.close.minute;
      if (closeMin <= openMin) {
        closeMin += WEEK_MINUTES;
      }

      if (
        (currentWeekMinutes >= openMin && currentWeekMinutes < closeMin) ||
        (currentWeekMinutes + WEEK_MINUTES >= openMin &&
          currentWeekMinutes + WEEK_MINUTES < closeMin)
      ) {
        isOpen = true;
        break;
      }
    }

    return {
      isOpenNow: isOpen,
      statusLabel: isOpen ? 'Open Now' : 'Closed Now',
      todayHoursText: todayDescription,
    };
  }

  private haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
    const R = 6371e3;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const sinLat = Math.sin(dLat / 2);
    const sinLng = Math.sin(dLng / 2);
    const h =
      sinLat * sinLat +
      Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
    return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }

  private formatDistance(meters: number): string {
    if (meters < 1000) {
      return `${Math.round(meters)} m`;
    }
    return `${(meters / 1000).toFixed(1)} km`;
  }

  private formatEta(durationMillis: number): string {
    const minutes = Math.max(1, Math.round(durationMillis / 60_000));
    if (minutes < 60) {
      return `${minutes} min`;
    }
    const hrs = Math.floor(minutes / 60);
    const rem = minutes % 60;
    return rem > 0 ? `${hrs} hr ${rem} min` : `${hrs} hr`;
  }
}
