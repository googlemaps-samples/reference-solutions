import {
  buildElevationProfileStats,
  decodePolyline,
  encodePolyline,
  formatDistance,
  formatDuration,
  parseDurationSeconds,
} from '@/lib/polyline';
import type {
  ComputedRouteOption,
  ElevationProfileStats,
  LatLngPoint,
  PlaceSummary,
  RouteModifiersState,
  TollInfoSummary,
  TravelMode,
} from '@/types/route';

const ROUTE_PALETTE = ['#0284c7', '#7c3aed', '#0d9488', '#d97706'];

function pickRouteColor(labels: string[], index: number): string {
  if (labels.includes('FUEL_EFFICIENT') && !labels.includes('DEFAULT_ROUTE')) {
    return '#059669';
  }
  return ROUTE_PALETTE[index % ROUTE_PALETTE.length];
}

const JS_TRAVEL_MODE_MAP: Record<TravelMode, google.maps.TravelModeString> = {
  DRIVE: 'DRIVING',
  BICYCLE: 'BICYCLING',
  WALK: 'WALKING',
  TRANSIT: 'TRANSIT',
};

export async function resolvePlaceByText(
  textQuery: string,
  placesLib?: google.maps.PlacesLibrary | null,
): Promise<PlaceSummary> {
  // Primary: server-side BFF proxy to Places API (New)
  try {
    const res = await fetch('/api/places/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ textQuery }),
    });

    if (res.ok) {
      const data = await res.json();
      const first = data?.places?.[0];
      if (first?.location) {
        return {
          id: first.id ?? textQuery,
          displayName: first.displayName?.text ?? textQuery,
          formattedAddress: first.formattedAddress ?? '',
          location: {
            lat: Number(first.location.latitude),
            lng: Number(first.location.longitude),
          },
        };
      }
    }
  } catch {
    // Fall through to Maps JS SDK Places fallback
  }

  if (placesLib?.Place) {
    const { places } = await placesLib.Place.searchByText({
      textQuery,
      fields: ['id', 'displayName', 'formattedAddress', 'location'],
      locationBias: {
        south: 39.62,
        west: -105.45,
        north: 40.15,
        east: -104.82,
      },
      maxResultCount: 1,
    });
    const first = places?.[0];
    if (first?.location) {
      return {
        id: first.id ?? textQuery,
        displayName: first.displayName ?? textQuery,
        formattedAddress: first.formattedAddress ?? '',
        location: {
          lat: first.location.lat(),
          lng: first.location.lng(),
        },
      };
    }
  }

  throw new Error(`Could not resolve place "${textQuery}".`);
}

interface RawRestRoute {
  routeLabels?: string[];
  distanceMeters?: number;
  duration?: string;
  staticDuration?: string;
  polyline?: { encodedPolyline?: string };
  travelAdvisory?: {
    tollInfo?: TollInfoSummary;
    fuelConsumptionMicroliters?: string | number;
  };
  warnings?: string[];
  localizedValues?: {
    distance?: { text?: string };
    duration?: { text?: string };
  };
}

export async function computeRoutesForMode(
  origin: LatLngPoint,
  destination: LatLngPoint,
  travelMode: TravelMode,
  modifiers: RouteModifiersState,
  routesLib?: google.maps.RoutesLibrary | null,
): Promise<ComputedRouteOption[]> {
  let lastErrorMessage = 'Unable to compute routes.';

  // Primary: server-side BFF proxy to Routes API v2
  try {
    const res = await fetch('/api/routes/compute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin,
        destination,
        travelMode,
        avoidTolls: modifiers.avoidTolls,
        avoidHighways: modifiers.avoidHighways,
        ecoFriendly: modifiers.ecoFriendly,
      }),
    });

    const data = await res.json();
    if (res.ok && Array.isArray(data?.routes)) {
      return (data.routes as RawRestRoute[]).map((route, idx) => {
        const encoded = route.polyline?.encodedPolyline ?? '';
        const path = decodePolyline(encoded);
        const distanceMeters = Number(route.distanceMeters ?? 0);
        const durationSeconds = parseDurationSeconds(route.duration);
        const staticDurationSeconds =
          parseDurationSeconds(route.staticDuration) || durationSeconds;
        const labels = Array.isArray(route.routeLabels)
          ? route.routeLabels
          : idx === 0
            ? ['DEFAULT_ROUTE']
            : ['DEFAULT_ROUTE_ALTERNATE'];

        return {
          index: idx,
          routeLabels: labels,
          distanceMeters,
          durationSeconds,
          staticDurationSeconds,
          encodedPolyline: encoded,
          path,
          localizedDistance:
            route.localizedValues?.distance?.text ?? formatDistance(distanceMeters),
          localizedDuration:
            route.localizedValues?.duration?.text ?? formatDuration(durationSeconds),
          fuelConsumptionMicroliters: route.travelAdvisory
            ?.fuelConsumptionMicroliters
            ? Number(route.travelAdvisory.fuelConsumptionMicroliters)
            : undefined,
          tollInfo: route.travelAdvisory?.tollInfo,
          warnings: Array.isArray(route.warnings) ? route.warnings : [],
          color: pickRouteColor(labels, idx),
        };
      });
    }

    if (data?.error) {
      lastErrorMessage = String(data.error);
    }
  } catch (err) {
    lastErrorMessage =
      err instanceof Error ? err.message : 'Network error calling /api/routes/compute';
  }

  // Fallback: Maps JavaScript SDK Route.computeRoutes (never raw browser fetch to googleapis.com)
  if (routesLib?.Route) {
    const request: google.maps.routes.ComputeRoutesRequest = {
      origin,
      destination,
      travelMode: JS_TRAVEL_MODE_MAP[travelMode],
      computeAlternativeRoutes: true,
      polylineQuality:
        travelMode === 'BICYCLE' || travelMode === 'WALK'
          ? 'HIGH_QUALITY'
          : 'OVERVIEW',
      fields: [
        'path',
        'distanceMeters',
        'durationMillis',
        'staticDurationMillis',
        'routeLabels',
        'localizedValues',
        'travelAdvisory',
        'warnings',
      ],
      internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
    };

    if (travelMode === 'DRIVE') {
      request.routingPreference = 'TRAFFIC_AWARE_OPTIMAL';
      request.routeModifiers = {
        avoidTolls: modifiers.avoidTolls,
        avoidHighways: modifiers.avoidHighways,
        ...(modifiers.ecoFriendly
          ? { vehicleInfo: { emissionType: 'GASOLINE' } }
          : {}),
      };
      request.extraComputations = modifiers.ecoFriendly
        ? ['TOLLS', 'FUEL_CONSUMPTION']
        : ['TOLLS'];
      if (modifiers.ecoFriendly) {
        request.requestedReferenceRoutes = ['FUEL_EFFICIENT'];
      }
    }

    const { routes } = await routesLib.Route.computeRoutes(request);
    if (Array.isArray(routes)) {
      return routes.map((route, idx) => {
        const path: LatLngPoint[] = (route.path ?? []).map((pt) => ({
          lat: pt.lat,
          lng: pt.lng,
        }));
        const encoded = encodePolyline(path, 500);
        const distanceMeters = Number(route.distanceMeters ?? 0);
        const durationSeconds = Math.round((route.durationMillis ?? 0) / 1000);
        const staticDurationSeconds = Math.round(
          (route.staticDurationMillis ?? route.durationMillis ?? 0) / 1000,
        );
        const labels = route.routeLabels ?? [
          idx === 0 ? 'DEFAULT_ROUTE' : 'DEFAULT_ROUTE_ALTERNATE',
        ];

        return {
          index: idx,
          routeLabels: labels,
          distanceMeters,
          durationSeconds,
          staticDurationSeconds,
          encodedPolyline: encoded,
          path,
          localizedDistance:
            route.localizedValues?.distance ?? formatDistance(distanceMeters),
          localizedDuration:
            route.localizedValues?.duration ?? formatDuration(durationSeconds),
          fuelConsumptionMicroliters: route.travelAdvisory
            ?.fuelConsumptionMicroliters
            ? Number(route.travelAdvisory.fuelConsumptionMicroliters)
            : undefined,
          tollInfo: route.travelAdvisory?.tollInfo
            ? {
                estimatedPrice: route.travelAdvisory.tollInfo.estimatedPrices?.map(
                  (p) => ({
                    currencyCode: p.currencyCode ?? undefined,
                    units: p.units ? String(p.units) : undefined,
                    nanos: p.nanos ?? undefined,
                  }),
                ),
              }
            : undefined,
          warnings: route.warnings ?? [],
          color: pickRouteColor(labels, idx),
        };
      });
    }
  }

  throw new Error(lastErrorMessage);
}

export async function fetchElevationProfile(
  encodedPolyline: string,
  path: LatLngPoint[],
  routeDistanceMeters: number,
  elevationLib?: google.maps.ElevationLibrary | null,
): Promise<ElevationProfileStats> {
  // Primary: server-side BFF proxy to Elevation API
  try {
    const res = await fetch('/api/elevation/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        encodedPolyline,
        path,
        samples: 64,
      }),
    });

    const data = await res.json();
    if (res.ok && Array.isArray(data?.results) && data.results.length > 0) {
      return buildElevationProfileStats(data.results, routeDistanceMeters);
    }
  } catch {
    // Fall through to Maps JS SDK ElevationService fallback
  }

  if (elevationLib?.ElevationService && path.length >= 2) {
    const service = new elevationLib.ElevationService();
    // Downsample to <= 250 vertices so getElevationAlongPath URL stays compact
    const maxVertices = 250;
    const sampledPath =
      path.length <= maxVertices
        ? path
        : Array.from({ length: maxVertices }, (_, i) => {
            const idx =
              i === maxVertices - 1
                ? path.length - 1
                : Math.round((i * (path.length - 1)) / (maxVertices - 1));
            return path[idx];
          });

    const response = await service.getElevationAlongPath({
      path: sampledPath,
      samples: 64,
    });

    const mapped = response.results.map((r) => ({
      elevation: r.elevation,
      location: {
        lat: r.location?.lat() ?? 0,
        lng: r.location?.lng() ?? 0,
      },
      resolution: r.resolution ?? 0,
    }));

    return buildElevationProfileStats(mapped, routeDistanceMeters);
  }

  throw new Error('Elevation profile could not be loaded for this route.');
}
