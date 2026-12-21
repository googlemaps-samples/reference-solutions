import type {
  CandidateDriver,
  ComputedRouteInfo,
  DriverMatrixResult,
  DualRouteComparison,
  EmissionType,
  ResolvedPlace,
} from '../types/rideshare';
import {
  formatDistanceMiles,
  formatDuration,
  LA_CENTER,
  parseDurationSeconds,
} from '../utils/faresAndEco';

interface RestPlaceSearchResponse {
  places?: Array<{
    id?: string;
    displayName?: { text?: string };
    formattedAddress?: string;
    location?: { latitude?: number; longitude?: number };
  }>;
  error?: { message?: string } | string;
}

interface RestRouteItem {
  distanceMeters?: number;
  duration?: string;
  staticDuration?: string;
  polyline?: { encodedPolyline?: string };
  routeLabels?: string[];
  travelAdvisory?: {
    fuelConsumptionMicroliters?: string;
  };
  localizedValues?: {
    distance?: { text?: string };
    duration?: { text?: string };
  };
}

interface RestComputeRoutesResponse {
  routes?: RestRouteItem[];
  error?: { message?: string } | string;
}

interface RestMatrixElement {
  originIndex?: number;
  destinationIndex?: number;
  duration?: string;
  distanceMeters?: number;
  condition?: string;
  status?: { code?: number; message?: string };
}

function decodePolylineWithGeometry(
  encodedPolyline: string,
  geometryLib: google.maps.GeometryLibrary | null,
): google.maps.LatLngLiteral[] {
  if (!encodedPolyline || !geometryLib?.encoding?.decodePath) {
    return [];
  }
  return geometryLib.encoding.decodePath(encodedPolyline).map((pt) => ({
    lat: pt.lat(),
    lng: pt.lng(),
  }));
}

function normalizeRestRoute(
  item: RestRouteItem,
  kind: 'fastest' | 'eco',
  label: string,
  geometryLib: google.maps.GeometryLibrary | null,
): ComputedRouteInfo {
  const distanceMeters = item.distanceMeters ?? 0;
  const durationSeconds = parseDurationSeconds(item.duration);
  const staticDurationSeconds = parseDurationSeconds(item.staticDuration) || durationSeconds;
  const encodedPolyline = item.polyline?.encodedPolyline ?? '';
  const path = decodePolylineWithGeometry(encodedPolyline, geometryLib);
  const fuelRaw = item.travelAdvisory?.fuelConsumptionMicroliters;
  const fuelMicroliters = fuelRaw ? Number.parseInt(fuelRaw, 10) : null;

  return {
    kind,
    label,
    routeLabels: item.routeLabels ?? [],
    distanceMeters,
    durationSeconds,
    staticDurationSeconds,
    encodedPolyline,
    path,
    fuelConsumptionMicroliters:
      fuelMicroliters != null && Number.isFinite(fuelMicroliters) ? fuelMicroliters : null,
    distanceText: item.localizedValues?.distance?.text ?? formatDistanceMiles(distanceMeters),
    durationText: item.localizedValues?.duration?.text ?? formatDuration(durationSeconds),
  };
}

export async function searchPlaceText(
  textQuery: string,
  placesLib: google.maps.PlacesLibrary | null,
): Promise<ResolvedPlace> {
  const proxyPayload = {
    textQuery,
    maxResultCount: 1,
    locationBias: {
      circle: {
        center: {
          latitude: LA_CENTER.lat,
          longitude: LA_CENTER.lng,
        },
        radius: 35000,
      },
    },
  };

  try {
    const res = await fetch('/api/places/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(proxyPayload),
    });

    if (res.ok) {
      const data = (await res.json()) as RestPlaceSearchResponse;
      const first = data.places?.[0];
      if (
        first?.location?.latitude != null &&
        first?.location?.longitude != null
      ) {
        return {
          id: first.id ?? textQuery,
          displayName: first.displayName?.text ?? textQuery,
          formattedAddress: first.formattedAddress ?? textQuery,
          location: {
            lat: first.location.latitude,
            lng: first.location.longitude,
          },
        };
      }
    }
  } catch {
    // Fall back to Maps JS SDK Place.searchByText below
  }

  if (placesLib?.Place?.searchByText) {
    const { places } = await placesLib.Place.searchByText({
      textQuery,
      fields: ['id', 'displayName', 'formattedAddress', 'location'],
      locationBias: { center: LA_CENTER, radius: 35000 },
      maxResultCount: 1,
    });
    const first = places?.[0];
    if (first?.location) {
      return {
        id: first.id,
        displayName: first.displayName ?? textQuery,
        formattedAddress: first.formattedAddress ?? textQuery,
        location: {
          lat: first.location.lat(),
          lng: first.location.lng(),
        },
      };
    }
  }

  throw new Error(`Unable to resolve Los Angeles location for "${textQuery}".`);
}

function normalizeSdkRoute(
  sdkRoute: google.maps.routes.Route,
  kind: 'fastest' | 'eco',
  label: string,
): ComputedRouteInfo {
  const distanceMeters = sdkRoute.distanceMeters ?? 0;
  const durationSeconds = Math.round((sdkRoute.durationMillis ?? 0) / 1000);
  const staticDurationSeconds =
    Math.round((sdkRoute.staticDurationMillis ?? 0) / 1000) || durationSeconds;
  const path = (sdkRoute.path ?? []).map((pt) => ({
    lat: pt.lat,
    lng: pt.lng,
  }));
  const advisory = sdkRoute.travelAdvisory as
    | (google.maps.routes.RouteTravelAdvisory & {
        fuelConsumptionMicroliters?: number | string;
      })
    | undefined;
  const rawFuel = advisory?.fuelConsumptionMicroliters;
  const fuelMicroliters =
    typeof rawFuel === 'number'
      ? rawFuel
      : typeof rawFuel === 'string'
        ? Number.parseInt(rawFuel, 10)
        : null;

  return {
    kind,
    label,
    routeLabels: (sdkRoute.routeLabels ?? []).map(String),
    distanceMeters,
    durationSeconds,
    staticDurationSeconds,
    encodedPolyline: '',
    path,
    fuelConsumptionMicroliters:
      fuelMicroliters != null && Number.isFinite(fuelMicroliters) ? fuelMicroliters : null,
    distanceText: sdkRoute.localizedValues?.distance ?? formatDistanceMiles(distanceMeters),
    durationText: sdkRoute.localizedValues?.duration ?? formatDuration(durationSeconds),
  };
}

export async function computeFastestAndEcoRoutes(
  origin: google.maps.LatLngLiteral,
  destination: google.maps.LatLngLiteral,
  emissionType: EmissionType,
  geometryLib: google.maps.GeometryLibrary | null,
  routesLib: google.maps.RoutesLibrary | null,
): Promise<DualRouteComparison> {
  const restBody = {
    origin: {
      location: { latLng: { latitude: origin.lat, longitude: origin.lng } },
    },
    destination: {
      location: { latLng: { latitude: destination.lat, longitude: destination.lng } },
    },
    travelMode: 'DRIVE',
    routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
    extraComputations: ['FUEL_CONSUMPTION'],
    requestedReferenceRoutes: ['FUEL_EFFICIENT'],
    routeModifiers: {
      vehicleInfo: {
        emissionType,
      },
    },
  };

  try {
    const res = await fetch('/api/routes/compute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(restBody),
    });

    if (res.ok) {
      const data = (await res.json()) as RestComputeRoutesResponse;
      const routes = data.routes ?? [];
      if (routes.length > 0) {
        const defaultItem =
          routes.find((r) => r.routeLabels?.includes('DEFAULT_ROUTE')) ?? routes[0];
        const ecoItem =
          routes.find((r) => r.routeLabels?.includes('FUEL_EFFICIENT')) ?? defaultItem;

        const sameRoute =
          routes.length === 1 ||
          defaultItem === ecoItem ||
          defaultItem.polyline?.encodedPolyline === ecoItem.polyline?.encodedPolyline;

        return {
          fastest: normalizeRestRoute(defaultItem, 'fastest', 'Fastest (Traffic-Aware)', geometryLib),
          eco: normalizeRestRoute(ecoItem, 'eco', 'Eco-Friendly', geometryLib),
          sameRoute,
        };
      }
    }
  } catch {
    // Fall back to Maps JS SDK Route.computeRoutes below
  }

  if (routesLib?.Route?.computeRoutes) {
    const sdkRequest: google.maps.routes.ComputeRoutesRequest = {
      origin,
      destination,
      travelMode: 'DRIVING',
      routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
      extraComputations: ['FUEL_CONSUMPTION'],
      requestedReferenceRoutes: ['FUEL_EFFICIENT'],
      routeModifiers: {
        vehicleInfo: {
          emissionType,
        },
      },
      fields: [
        'distanceMeters',
        'durationMillis',
        'staticDurationMillis',
        'path',
        'routeLabels',
        'travelAdvisory',
        'localizedValues',
      ],
    };

    const { routes = [] } = await routesLib.Route.computeRoutes(sdkRequest);
    if (routes.length > 0) {
      const defaultRoute =
        routes.find((r) => r.routeLabels?.includes('DEFAULT_ROUTE')) ?? routes[0];
      const ecoRoute =
        routes.find((r) => r.routeLabels?.includes('FUEL_EFFICIENT')) ?? defaultRoute;

      return {
        fastest: normalizeSdkRoute(defaultRoute, 'fastest', 'Fastest (Traffic-Aware)'),
        eco: normalizeSdkRoute(ecoRoute, 'eco', 'Eco-Friendly'),
        sameRoute: routes.length === 1 || defaultRoute === ecoRoute,
      };
    }
  }

  throw new Error('Routes API returned no driving routes between pickup and drop-off.');
}

export async function computeSingleApproachRoute(
  origin: google.maps.LatLngLiteral,
  destination: google.maps.LatLngLiteral,
  geometryLib: google.maps.GeometryLibrary | null,
  routesLib: google.maps.RoutesLibrary | null,
): Promise<ComputedRouteInfo> {
  const restBody = {
    origin: {
      location: { latLng: { latitude: origin.lat, longitude: origin.lng } },
    },
    destination: {
      location: { latLng: { latitude: destination.lat, longitude: destination.lng } },
    },
    travelMode: 'DRIVE',
    routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
  };

  try {
    const res = await fetch('/api/routes/compute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(restBody),
    });

    if (res.ok) {
      const data = (await res.json()) as RestComputeRoutesResponse;
      const first = data.routes?.[0];
      if (first) {
        return normalizeRestRoute(first, 'fastest', 'Driver Approach', geometryLib);
      }
    }
  } catch {
    // Fall back to Maps JS SDK Route.computeRoutes below
  }

  if (routesLib?.Route?.computeRoutes) {
    const { routes = [] } = await routesLib.Route.computeRoutes({
      origin,
      destination,
      travelMode: 'DRIVING',
      routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
      fields: ['distanceMeters', 'durationMillis', 'path', 'localizedValues'],
    });
    if (routes[0]) {
      return normalizeSdkRoute(routes[0], 'fastest', 'Driver Approach');
    }
  }

  return {
    kind: 'fastest',
    label: 'Driver Approach',
    routeLabels: ['DEFAULT_ROUTE'],
    distanceMeters: 2400,
    durationSeconds: 300,
    staticDurationSeconds: 300,
    encodedPolyline: '',
    path: [origin, destination],
    fuelConsumptionMicroliters: null,
    distanceText: formatDistanceMiles(2400),
    durationText: formatDuration(300),
  };
}

export async function evaluateCandidateDriversMatrix(
  drivers: CandidateDriver[],
  pickup: google.maps.LatLngLiteral,
  geometryLib: google.maps.GeometryLibrary | null,
): Promise<DriverMatrixResult[]> {
  const matrixBody = {
    origins: drivers.map((drv) => ({
      waypoint: {
        location: {
          latLng: {
            latitude: drv.startLocation.lat,
            longitude: drv.startLocation.lng,
          },
        },
      },
    })),
    destinations: [
      {
        waypoint: {
          location: {
            latLng: {
              latitude: pickup.lat,
              longitude: pickup.lng,
            },
          },
        },
      },
    ],
    travelMode: 'DRIVE',
    routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
  };

  try {
    const res = await fetch('/api/routes/matrix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(matrixBody),
    });

    if (res.ok) {
      const elements = (await res.json()) as RestMatrixElement[];
      if (Array.isArray(elements) && elements.length > 0) {
        const mapped: DriverMatrixResult[] = drivers.map((drv, idx) => {
          const match = elements.find((el) => el.originIndex === idx);
          const durationSeconds = parseDurationSeconds(match?.duration);
          const distanceMeters = match?.distanceMeters ?? 0;
          return {
            driverId: drv.id,
            durationSeconds: durationSeconds > 0 ? durationSeconds : 600,
            distanceMeters,
            durationText: formatDuration(durationSeconds > 0 ? durationSeconds : 600),
            distanceText: formatDistanceMiles(distanceMeters),
          };
        });
        return mapped.sort((a, b) => a.durationSeconds - b.durationSeconds);
      }
    }
  } catch {
    // Fall back to spherical distance ETA estimation if proxy matrix is unavailable
  }

  return drivers
    .map((drv) => {
      const meters = geometryLib?.spherical?.computeDistanceBetween
        ? Math.round(geometryLib.spherical.computeDistanceBetween(drv.startLocation, pickup) * 1.25)
        : 3200;
      const seconds = Math.max(120, Math.round(meters / 9.5));
      return {
        driverId: drv.id,
        durationSeconds: seconds,
        distanceMeters: meters,
        durationText: formatDuration(seconds),
        distanceText: formatDistanceMiles(meters),
      };
    })
    .sort((a, b) => a.durationSeconds - b.durationSeconds);
}
