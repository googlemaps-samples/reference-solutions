import {
  evaluateOpeningHoursStatus,
  formatConnectorType,
  formatDistance,
  formatDuration,
  inferCategory,
} from './polyline';
import type {
  CategoryFilter,
  ComputedRouteResult,
  ConnectorSummary,
  EvSummary,
  LatLngLiteral,
  ProviderCategory,
  RouteStep,
  ServiceProvider,
} from './types';

interface ApiErrorPayload {
  error?: string;
  code?: string;
}

function shouldFallbackToJsSdk(status: number, code?: string): boolean {
  return status === 403 || code === 'UPSTREAM_FORBIDDEN';
}

function normalizeJsPlace(
  place: google.maps.places.Place,
  forcedCategory?: ProviderCategory,
): ServiceProvider | null {
  const loc = place.location;
  if (!place.id || !loc) return null;

  const category =
    forcedCategory ??
    inferCategory(place.primaryType, place.types, place.evChargeOptions);

  let evSummary: EvSummary | null = null;
  if (category === 'ev' && place.evChargeOptions) {
    const rawAgg = place.evChargeOptions.connectorAggregations ?? [];
    const connectors: ConnectorSummary[] = rawAgg.map((agg) => ({
      type: String(agg.type ?? 'UNKNOWN'),
      label: formatConnectorType(String(agg.type ?? '')),
      maxChargeRateKw:
        typeof agg.maxChargeRateKw === 'number'
          ? Math.round(agg.maxChargeRateKw)
          : null,
      count: agg.count ?? 0,
      availableCount:
        typeof agg.availableCount === 'number' ? agg.availableCount : null,
      outOfServiceCount:
        typeof agg.outOfServiceCount === 'number' ? agg.outOfServiceCount : null,
      availabilityLastUpdateTime: agg.availabilityLastUpdateTime
        ? agg.availabilityLastUpdateTime.toISOString()
        : null,
    }));

    const totalConnectors =
      typeof place.evChargeOptions.connectorCount === 'number'
        ? place.evChargeOptions.connectorCount
        : connectors.reduce((sum, c) => sum + c.count, 0);

    const hasAvailable = connectors.some((c) => c.availableCount !== null);
    const availableConnectors = hasAvailable
      ? connectors.reduce((sum, c) => sum + (c.availableCount ?? 0), 0)
      : null;

    const kwList = connectors
      .map((c) => c.maxChargeRateKw)
      .filter((v): v is number => typeof v === 'number' && v > 0);

    evSummary = {
      totalConnectors,
      availableConnectors,
      maxKw: kwList.length > 0 ? Math.max(...kwList) : null,
      connectors,
    };
  }

  // Evaluate regularOpeningHours safely on weekly channel (never call beta-only place.isOpen())
  const periods = place.regularOpeningHours?.periods?.map((p) => ({
    open: p.open
      ? { day: p.open.day, hour: p.open.hour, minute: p.open.minute }
      : undefined,
    close: p.close
      ? { day: p.close.day, hour: p.close.hour, minute: p.close.minute }
      : undefined,
  }));

  const openStatus = evaluateOpeningHoursStatus(
    place.regularOpeningHours
      ? {
          periods,
          weekdayDescriptions: place.regularOpeningHours.weekdayDescriptions ?? [],
        }
      : null,
  );

  return {
    id: place.id,
    name: place.displayName ?? 'Local Service Provider',
    address: place.formattedAddress ?? 'Seattle, WA',
    location: { lat: loc.lat(), lng: loc.lng() },
    category,
    primaryType: place.primaryType ?? null,
    rating: typeof place.rating === 'number' ? place.rating : null,
    userRatingCount:
      typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
    phoneNumber: place.nationalPhoneNumber ?? null,
    googleMapsUri: place.googleMapsURI ?? null,
    isOpenNow: openStatus.isOpenNow,
    openStatusLabel:
      category === 'ev' && evSummary && evSummary.availableConnectors !== null
        ? `${evSummary.availableConnectors}/${evSummary.totalConnectors} ports free`
        : openStatus.label,
    weekdayDescriptions: place.regularOpeningHours?.weekdayDescriptions ?? [],
    evSummary,
    distanceMeters: null,
    durationSeconds: null,
    distanceText: null,
    etaText: null,
  };
}

export async function reverseGeocodeLocation(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<{ formattedAddress: string; placeId: string | null }> {
  const res = await fetch(
    `/api/geocode/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
    { signal },
  );

  if (res.ok) {
    return (await res.json()) as {
      formattedAddress: string;
      placeId: string | null;
    };
  }

  const errPayload = (await res.json().catch(() => ({}))) as ApiErrorPayload;
  if (!shouldFallbackToJsSdk(res.status, errPayload.code)) {
    throw new Error(errPayload.error || `Reverse geocoding failed (${res.status})`);
  }

  // Fallback to Maps JS Geocoder if API key is HTTP-referrer restricted
  const geocodingLib = (await google.maps.importLibrary(
    'geocoding',
  )) as google.maps.GeocodingLibrary;
  const geocoder = new geocodingLib.Geocoder();
  const geoResponse = await geocoder.geocode({ location: { lat, lng } });
  const first = geoResponse.results?.[0];
  return {
    formattedAddress:
      first?.formatted_address ?? `${lat.toFixed(4)}, ${lng.toFixed(4)} (Seattle, WA)`,
    placeId: first?.place_id ?? null,
  };
}

export async function searchNearbyProviders(
  lat: number,
  lng: number,
  radiusMeters: number,
  category: CategoryFilter,
  signal?: AbortSignal,
): Promise<ServiceProvider[]> {
  const res = await fetch('/api/places/nearby', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lat, lng, radiusMeters, category }),
    signal,
  });

  if (res.ok) {
    const data = (await res.json()) as { places: ServiceProvider[] };
    return data.places;
  }

  const errPayload = (await res.json().catch(() => ({}))) as ApiErrorPayload;
  if (!shouldFallbackToJsSdk(res.status, errPayload.code)) {
    throw new Error(errPayload.error || `Nearby search failed (${res.status})`);
  }

  // Fallback to Maps JS Place.searchNearby
  const { Place } = (await google.maps.importLibrary(
    'places',
  )) as google.maps.PlacesLibrary;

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

  const runCategory = async (
    includedTypes: string[],
    maxResultCount: number,
    forcedCategory: ProviderCategory,
  ): Promise<ServiceProvider[]> => {
    const { places } = await Place.searchNearby({
      fields,
      includedTypes,
      maxResultCount,
      rankPreference: 'DISTANCE',
      locationRestriction: {
        center: { lat, lng },
        radius: radiusMeters,
      },
    });
    return places
      .map((p) => normalizeJsPlace(p, forcedCategory))
      .filter((p): p is ServiceProvider => p !== null);
  };

  if (category === 'ev') {
    return runCategory(['electric_vehicle_charging_station'], 20, 'ev');
  }
  if (category === 'repair') {
    return runCategory(['car_repair'], 20, 'repair');
  }

  const [evPlaces, repairPlaces] = await Promise.all([
    runCategory(['electric_vehicle_charging_station'], 10, 'ev'),
    runCategory(['car_repair'], 10, 'repair'),
  ]);
  const map = new Map<string, ServiceProvider>();
  for (const p of [...evPlaces, ...repairPlaces]) {
    if (!map.has(p.id)) map.set(p.id, p);
  }
  return Array.from(map.values());
}

export async function computeProviderEtaMatrix(
  origin: LatLngLiteral,
  providers: ServiceProvider[],
  signal?: AbortSignal,
): Promise<ServiceProvider[]> {
  if (providers.length === 0) return [];

  const capped = providers.slice(0, 25);
  const res = await fetch('/api/routes/matrix', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      origin,
      destinations: capped.map((p) => ({
        id: p.id,
        lat: p.location.lat,
        lng: p.location.lng,
      })),
    }),
    signal,
  });

  if (res.ok) {
    const data = (await res.json()) as {
      results: Array<{
        id: string | null;
        destinationIndex: number;
        condition: string | null;
        distanceMeters: number | null;
        durationSeconds: number | null;
      }>;
    };

    const byId = new Map<
      string,
      { distanceMeters: number | null; durationSeconds: number | null }
    >();
    for (const item of data.results) {
      const targetId = item.id ?? capped[item.destinationIndex]?.id;
      if (targetId && item.condition === 'ROUTE_EXISTS') {
        byId.set(targetId, {
          distanceMeters: item.distanceMeters,
          durationSeconds: item.durationSeconds,
        });
      }
    }

    return providers
      .map((p) => {
        const match = byId.get(p.id);
        if (!match) return p;
        return {
          ...p,
          distanceMeters: match.distanceMeters,
          durationSeconds: match.durationSeconds,
          distanceText: formatDistance(match.distanceMeters),
          etaText: formatDuration(match.durationSeconds),
        };
      })
      .sort((a, b) => {
        const aEta = a.durationSeconds ?? Number.MAX_SAFE_INTEGER;
        const bEta = b.durationSeconds ?? Number.MAX_SAFE_INTEGER;
        if (aEta !== bEta) return aEta - bEta;
        return (a.distanceMeters ?? Number.MAX_SAFE_INTEGER) - (b.distanceMeters ?? Number.MAX_SAFE_INTEGER);
      });
  }

  const errPayload = (await res.json().catch(() => ({}))) as ApiErrorPayload;
  if (!shouldFallbackToJsSdk(res.status, errPayload.code)) {
    throw new Error(errPayload.error || `Route matrix failed (${res.status})`);
  }

  // Fallback to Maps JS RouteMatrix
  const { RouteMatrix } = (await google.maps.importLibrary(
    'routes',
  )) as google.maps.RoutesLibrary;
  const { matrix } = await RouteMatrix.computeRouteMatrix({
    origins: [origin],
    destinations: capped.map((p) => p.location),
    travelMode: 'DRIVING',
    routingPreference: 'TRAFFIC_AWARE',
    fields: ['condition', 'distanceMeters', 'durationMillis'],
  });

  const items = matrix.rows?.[0]?.items ?? [];
  const enriched = providers.map((p, idx) => {
    const item = idx < items.length ? items[idx] : undefined;
    if (!item || item.condition !== 'ROUTE_EXISTS') return p;
    const durationSeconds =
      typeof item.durationMillis === 'number'
        ? Math.round(item.durationMillis / 1000)
        : null;
    const distanceMeters =
      typeof item.distanceMeters === 'number' ? item.distanceMeters : null;
    return {
      ...p,
      distanceMeters,
      durationSeconds,
      distanceText: formatDistance(distanceMeters),
      etaText: formatDuration(durationSeconds),
    };
  });

  return enriched.sort((a, b) => {
    const aEta = a.durationSeconds ?? Number.MAX_SAFE_INTEGER;
    const bEta = b.durationSeconds ?? Number.MAX_SAFE_INTEGER;
    return aEta - bEta;
  });
}

export async function computeDispatchRoute(
  origin: LatLngLiteral,
  destination: LatLngLiteral,
  signal?: AbortSignal,
): Promise<ComputedRouteResult> {
  const res = await fetch('/api/routes/compute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ origin, destination }),
    signal,
  });

  if (res.ok) {
    const data = (await res.json()) as { route: ComputedRouteResult };
    return data.route;
  }

  const errPayload = (await res.json().catch(() => ({}))) as ApiErrorPayload;
  if (!shouldFallbackToJsSdk(res.status, errPayload.code)) {
    throw new Error(errPayload.error || `Route calculation failed (${res.status})`);
  }

  // Fallback to Maps JS Route.computeRoutes
  const { Route } = (await google.maps.importLibrary(
    'routes',
  )) as google.maps.RoutesLibrary;
  const { routes } = await Route.computeRoutes({
    origin,
    destination,
    travelMode: 'DRIVING',
    routingPreference: 'TRAFFIC_AWARE',
    polylineQuality: 'HIGH_QUALITY',
    fields: ['durationMillis', 'distanceMeters', 'path', 'viewport', 'legs'],
  });

  const primary = routes?.[0];
  if (!primary) {
    throw new Error('No driving route found to this provider.');
  }

  const durationSeconds = Math.round((primary.durationMillis ?? 0) / 1000);
  const distanceMeters = primary.distanceMeters ?? 0;
  const path = (primary.path ?? []).map((pt) => ({
    lat: pt.lat,
    lng: pt.lng,
  }));

  const steps: RouteStep[] = (primary.legs?.[0]?.steps ?? [])
    .filter((s) => Boolean(s.instructions))
    .map((s) => ({
      instruction: s.instructions ?? 'Continue',
      maneuver: s.maneuver ?? null,
      distanceMeters: s.distanceMeters ?? 0,
      durationSeconds: Math.round((s.staticDurationMillis ?? 0) / 1000),
    }));

  const vp = primary.viewport;
  return {
    distanceMeters,
    durationSeconds,
    distanceText: formatDistance(distanceMeters),
    durationText: formatDuration(durationSeconds),
    encodedPolyline: null,
    path,
    viewport: vp
      ? {
          low: { lat: vp.getSouthWest().lat(), lng: vp.getSouthWest().lng() },
          high: { lat: vp.getNorthEast().lat(), lng: vp.getNorthEast().lng() },
        }
      : null,
    steps,
  };
}
