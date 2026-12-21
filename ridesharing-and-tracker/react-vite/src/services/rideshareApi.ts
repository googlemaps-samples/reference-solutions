import type {
  CandidateDriver,
  ComputedRouteOption,
  EcoSavingsSummary,
  EmissionType,
  FareEstimate,
  LatLngPoint,
  ResolvedPlace,
} from '../types/rideshare';

export const SEED_PICKUP_QUERY = 'Union Station, Los Angeles, CA';
export const SEED_DROPOFF_QUERY = 'Santa Monica Pier, Santa Monica, CA';

export const LA_CENTER: LatLngPoint = { lat: 34.0328, lng: -118.3669 };

export const CANDIDATE_DRIVERS: CandidateDriver[] = [
  {
    id: 'drv-arts-district',
    name: 'Elena M.',
    rating: 4.96,
    vehicleModel: 'Hyundai IONIQ 6',
    licensePlate: '8EVG412',
    vehicleType: 'Green EV',
    emissionType: 'ELECTRIC',
    location: { lat: 34.0412, lng: -118.2348 },
  },
  {
    id: 'drv-dtla-bunker',
    name: 'Marcus T.',
    rating: 4.91,
    vehicleModel: 'Toyota Camry Hybrid',
    licensePlate: '9HYB204',
    vehicleType: 'Comfort',
    emissionType: 'HYBRID',
    location: { lat: 34.0548, lng: -118.2512 },
  },
  {
    id: 'drv-echo-park',
    name: 'Sofia R.',
    rating: 4.89,
    vehicleModel: 'Honda Civic',
    licensePlate: '7LAA981',
    vehicleType: 'Economy',
    emissionType: 'GASOLINE',
    location: { lat: 34.0728, lng: -118.2606 },
  },
  {
    id: 'drv-boyle-heights',
    name: 'Devon K.',
    rating: 4.94,
    vehicleModel: 'Tesla Model 3',
    licensePlate: '9ZEV118',
    vehicleType: 'Green EV',
    emissionType: 'ELECTRIC',
    location: { lat: 34.0468, lng: -118.2195 },
  },
];

const LA_BOUNDS_BIAS = {
  rectangle: {
    low: { latitude: 33.7037, longitude: -118.6682 },
    high: { latitude: 34.3373, longitude: -118.1553 },
  },
};

export function parseProtobufDurationSeconds(durationStr?: string): number {
  if (!durationStr) return 0;
  const match = /^([0-9]+(?:\.[0-9]+)?)s$/.exec(durationStr.trim());
  if (!match) return 0;
  return Math.round(Number.parseFloat(match[1]));
}

export function formatDistance(meters: number): string {
  const miles = meters / 1609.344;
  if (miles < 0.2) {
    const feet = Math.round(meters * 3.28084);
    return `${feet} ft`;
  }
  return `${miles.toFixed(1)} mi`;
}

export function formatDuration(seconds: number): string {
  const roundedMin = Math.max(1, Math.round(seconds / 60));
  if (roundedMin < 60) {
    return `${roundedMin} min`;
  }
  const hrs = Math.floor(roundedMin / 60);
  const mins = roundedMin % 60;
  return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`;
}

export function formatEtaCountdown(seconds: number): string {
  if (seconds <= 0) return 'Arriving now';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs.toString().padStart(2, '0')}s`;
}

export function decodePolylineWithFallback(
  encodedPolyline: string,
  geometryLib: google.maps.GeometryLibrary | null,
): LatLngPoint[] {
  if (!encodedPolyline) return [];
  if (geometryLib?.encoding?.decodePath) {
    return geometryLib.encoding
      .decodePath(encodedPolyline)
      .map((pt) => ({ lat: pt.lat(), lng: pt.lng() }));
  }

  // Standard Google Encoded Polyline Algorithm fallback
  const points: LatLngPoint[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encodedPolyline.length) {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = encodedPolyline.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dLat;

    shift = 0;
    result = 0;
    do {
      byte = encodedPolyline.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dLng;

    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}

export async function resolvePlaceByQuery(
  textQuery: string,
  placesLib: google.maps.PlacesLibrary | null,
): Promise<ResolvedPlace> {
  // Primary: Backend BFF proxy (/api/places/search -> places.googleapis.com/v1/places:searchText)
  try {
    const res = await fetch('/api/places/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        textQuery,
        maxResultCount: 1,
        locationBias: LA_BOUNDS_BIAS,
      }),
    });

    if (res.ok) {
      const json = (await res.json()) as {
        places?: Array<{
          id?: string;
          displayName?: { text?: string };
          formattedAddress?: string;
          location?: { latitude?: number; longitude?: number };
        }>;
      };
      const first = json.places?.[0];
      if (
        first?.location?.latitude !== undefined &&
        first?.location?.longitude !== undefined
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
    // Fall through to Maps JS Places library
  }

  // Fallback: Maps JavaScript API Places library (Place.searchByText)
  if (placesLib?.Place?.searchByText) {
    const { places } = await placesLib.Place.searchByText({
      textQuery,
      fields: ['id', 'displayName', 'formattedAddress', 'location'],
      locationBias: {
        south: 33.7037,
        west: -118.6682,
        north: 34.3373,
        east: -118.1553,
      },
      maxResultCount: 1,
    });
    const first = places?.[0];
    if (first?.location) {
      return {
        id: first.id ?? textQuery,
        displayName: first.displayName ?? textQuery,
        formattedAddress: first.formattedAddress ?? textQuery,
        location: {
          lat: first.location.lat(),
          lng: first.location.lng(),
        },
      };
    }
  }

  throw new Error(`Unable to resolve Los Angeles place for "${textQuery}"`);
}

interface RawRestRoute {
  distanceMeters?: number;
  duration?: string;
  staticDuration?: string;
  polyline?: { encodedPolyline?: string };
  routeLabels?: string[];
  travelAdvisory?: { fuelConsumptionMicroliters?: string };
  localizedValues?: {
    distance?: { text?: string };
    duration?: { text?: string };
  };
}

function mapRestRoute(
  raw: RawRestRoute,
  variant: 'fastest' | 'eco',
  geometryLib: google.maps.GeometryLibrary | null,
  sameAsFastest = false,
): ComputedRouteOption {
  const distanceMeters = raw.distanceMeters ?? 0;
  const durationSeconds = parseProtobufDurationSeconds(raw.duration);
  const staticDurationSeconds =
    parseProtobufDurationSeconds(raw.staticDuration) || durationSeconds;
  const encodedPolyline = raw.polyline?.encodedPolyline ?? '';
  const path = decodePolylineWithFallback(encodedPolyline, geometryLib);
  const fuelMicroliters = raw.travelAdvisory?.fuelConsumptionMicroliters
    ? Number.parseInt(raw.travelAdvisory.fuelConsumptionMicroliters, 10)
    : null;

  return {
    variant,
    routeLabels: raw.routeLabels ?? [],
    distanceMeters,
    durationSeconds,
    staticDurationSeconds,
    encodedPolyline,
    path,
    fuelConsumptionMicroliters: Number.isFinite(fuelMicroliters)
      ? fuelMicroliters
      : null,
    distanceText: raw.localizedValues?.distance?.text ?? formatDistance(distanceMeters),
    durationText: raw.localizedValues?.duration?.text ?? formatDuration(durationSeconds),
    sameAsFastest,
  };
}

export async function computeDualTripRoutes(
  origin: LatLngPoint,
  destination: LatLngPoint,
  emissionType: EmissionType,
  routesLib: google.maps.RoutesLibrary | null,
  geometryLib: google.maps.GeometryLibrary | null,
): Promise<{ fastest: ComputedRouteOption; eco: ComputedRouteOption }> {
  // Primary: Backend proxy to Routes API v2 computeRoutes with FUEL_EFFICIENT & FUEL_CONSUMPTION
  try {
    const res = await fetch('/api/routes/compute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin: {
          location: { latLng: { latitude: origin.lat, longitude: origin.lng } },
        },
        destination: {
          location: {
            latLng: { latitude: destination.lat, longitude: destination.lng },
          },
        },
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
        extraComputations: ['FUEL_CONSUMPTION'],
        requestedReferenceRoutes: ['FUEL_EFFICIENT'],
        routeModifiers: {
          vehicleInfo: { emissionType },
        },
        units: 'IMPERIAL',
        languageCode: 'en-US',
      }),
    });

    if (res.ok) {
      const json = (await res.json()) as { routes?: RawRestRoute[] };
      const routes = json.routes ?? [];
      if (routes.length > 0) {
        const defaultRaw =
          routes.find((r) => r.routeLabels?.includes('DEFAULT_ROUTE')) ?? routes[0];
        const ecoRaw =
          routes.find((r) => r.routeLabels?.includes('FUEL_EFFICIENT')) ??
          defaultRaw;

        const sameAsFastest =
          defaultRaw === ecoRaw ||
          Boolean(
            defaultRaw.routeLabels?.includes('DEFAULT_ROUTE') &&
              defaultRaw.routeLabels?.includes('FUEL_EFFICIENT'),
          );

        return {
          fastest: mapRestRoute(defaultRaw, 'fastest', geometryLib, false),
          eco: mapRestRoute(ecoRaw, 'eco', geometryLib, sameAsFastest),
        };
      }
    }
  } catch {
    // Fall back to Maps JS Routes library
  }

  // Fallback: Maps JavaScript API Route.computeRoutes
  if (routesLib?.Route?.computeRoutes) {
    const request: google.maps.routes.ComputeRoutesRequest = {
      origin,
      destination,
      travelMode: 'DRIVING',
      routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
      requestedReferenceRoutes: ['FUEL_EFFICIENT'],
      extraComputations: ['FUEL_CONSUMPTION'],
      routeModifiers: {
        vehicleInfo: { emissionType },
      },
      fields: [
        'path',
        'distanceMeters',
        'durationMillis',
        'staticDurationMillis',
        'routeLabels',
        'travelAdvisory',
        'localizedValues',
      ],
    };

    const { routes } = await routesLib.Route.computeRoutes(request);
    if (routes && routes.length > 0) {
      const defaultRoute =
        routes.find((r) => r.routeLabels?.includes('DEFAULT_ROUTE')) ?? routes[0];
      const ecoRoute =
        routes.find((r) => r.routeLabels?.includes('FUEL_EFFICIENT')) ??
        defaultRoute;

      const toOption = (
        r: google.maps.routes.Route,
        variant: 'fastest' | 'eco',
        sameAsFastest: boolean,
      ): ComputedRouteOption => {
        const dist = r.distanceMeters ?? 0;
        const durSec = Math.round((r.durationMillis ?? 0) / 1000);
        const staticSec =
          Math.round((r.staticDurationMillis ?? r.durationMillis ?? 0) / 1000) ||
          durSec;
        const path = (r.path ?? []).map((pt) => ({ lat: pt.lat, lng: pt.lng }));
        return {
          variant,
          routeLabels: (r.routeLabels as string[] | undefined) ?? [],
          distanceMeters: dist,
          durationSeconds: durSec,
          staticDurationSeconds: staticSec,
          encodedPolyline: '',
          path,
          fuelConsumptionMicroliters:
            r.travelAdvisory?.fuelConsumptionMicroliters ?? null,
          distanceText: r.localizedValues?.distance ?? formatDistance(dist),
          durationText: r.localizedValues?.duration ?? formatDuration(durSec),
          sameAsFastest,
        };
      };

      const same = defaultRoute === ecoRoute;
      return {
        fastest: toOption(defaultRoute, 'fastest', false),
        eco: toOption(ecoRoute, 'eco', same),
      };
    }
  }

  throw new Error('Failed to compute traffic-aware and eco-friendly routes.');
}

export async function evaluateClosestDriverAndApproach(
  drivers: CandidateDriver[],
  pickup: LatLngPoint,
  routesLib: google.maps.RoutesLibrary | null,
  geometryLib: google.maps.GeometryLibrary | null,
): Promise<{
  evaluatedDrivers: CandidateDriver[];
  closestDriver: CandidateDriver;
  approachRoute: ComputedRouteOption;
}> {
  let evaluatedDrivers = [...drivers];

  // Primary: /api/routes/matrix -> routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix
  try {
    const matrixRes = await fetch('/api/routes/matrix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origins: drivers.map((d) => ({
          waypoint: {
            location: {
              latLng: { latitude: d.location.lat, longitude: d.location.lng },
            },
          },
        })),
        destinations: [
          {
            waypoint: {
              location: {
                latLng: { latitude: pickup.lat, longitude: pickup.lng },
              },
            },
          },
        ],
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE',
      }),
    });

    if (matrixRes.ok) {
      const elements = (await matrixRes.json()) as Array<{
        originIndex?: number;
        destinationIndex?: number;
        distanceMeters?: number;
        duration?: string;
        condition?: string;
      }>;

      if (Array.isArray(elements)) {
        evaluatedDrivers = drivers.map((drv, idx) => {
          const match = elements.find((el) => el.originIndex === idx);
          if (match && match.condition === 'ROUTE_EXISTS') {
            return {
              ...drv,
              matrixDistanceMeters: match.distanceMeters ?? 0,
              matrixDurationSeconds: parseProtobufDurationSeconds(match.duration),
            };
          }
          return drv;
        });
      }
    }
  } catch {
    // Fallback to spherical distance ranking if matrix proxy is unavailable
  }

  // Ensure every driver has a fallback metric if matrix didn't populate
  evaluatedDrivers = evaluatedDrivers.map((drv) => {
    if (
      drv.matrixDurationSeconds !== undefined &&
      drv.matrixDistanceMeters !== undefined
    ) {
      return drv;
    }
    const meters = geometryLib?.spherical?.computeDistanceBetween
      ? Math.round(
          geometryLib.spherical.computeDistanceBetween(drv.location, pickup),
        )
      : Math.round(
          Math.hypot(
            (drv.location.lat - pickup.lat) * 111_000,
            (drv.location.lng - pickup.lng) * 92_000,
          ),
        );
    // Estimated LA urban speed ~9 m/s (~20 mph) for fallback ranking only
    return {
      ...drv,
      matrixDistanceMeters: meters,
      matrixDurationSeconds: Math.max(60, Math.round(meters / 9)),
    };
  });

  evaluatedDrivers.sort(
    (a, b) =>
      (a.matrixDurationSeconds ?? Number.MAX_SAFE_INTEGER) -
      (b.matrixDurationSeconds ?? Number.MAX_SAFE_INTEGER),
  );

  const closestDriver = evaluatedDrivers[0];

  // Compute live driver-to-pickup approach route
  const approachRoutes = await computeSingleDriveRoute(
    closestDriver.location,
    pickup,
    closestDriver.emissionType,
    routesLib,
    geometryLib,
  );

  return {
    evaluatedDrivers,
    closestDriver,
    approachRoute: approachRoutes,
  };
}

async function computeSingleDriveRoute(
  origin: LatLngPoint,
  destination: LatLngPoint,
  emissionType: EmissionType,
  routesLib: google.maps.RoutesLibrary | null,
  geometryLib: google.maps.GeometryLibrary | null,
): Promise<ComputedRouteOption> {
  try {
    const res = await fetch('/api/routes/compute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin: {
          location: { latLng: { latitude: origin.lat, longitude: origin.lng } },
        },
        destination: {
          location: {
            latLng: { latitude: destination.lat, longitude: destination.lng },
          },
        },
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
        routeModifiers: {
          vehicleInfo: { emissionType },
        },
        units: 'IMPERIAL',
        languageCode: 'en-US',
      }),
    });

    if (res.ok) {
      const json = (await res.json()) as { routes?: RawRestRoute[] };
      const first = json.routes?.[0];
      if (first) {
        return mapRestRoute(first, 'fastest', geometryLib, false);
      }
    }
  } catch {
    // Fallback below
  }

  if (routesLib?.Route?.computeRoutes) {
    const { routes } = await routesLib.Route.computeRoutes({
      origin,
      destination,
      travelMode: 'DRIVING',
      routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
      fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues'],
    });
    const first = routes?.[0];
    if (first) {
      const dist = first.distanceMeters ?? 0;
      const durSec = Math.round((first.durationMillis ?? 0) / 1000);
      return {
        variant: 'fastest',
        routeLabels: [],
        distanceMeters: dist,
        durationSeconds: durSec,
        staticDurationSeconds: durSec,
        encodedPolyline: '',
        path: (first.path ?? []).map((p) => ({ lat: p.lat, lng: p.lng })),
        fuelConsumptionMicroliters: null,
        distanceText: first.localizedValues?.distance ?? formatDistance(dist),
        durationText: first.localizedValues?.duration ?? formatDuration(durSec),
      };
    }
  }

  return {
    variant: 'fastest',
    routeLabels: [],
    distanceMeters: 1500,
    durationSeconds: 180,
    staticDurationSeconds: 180,
    encodedPolyline: '',
    path: [origin, destination],
    fuelConsumptionMicroliters: null,
    distanceText: formatDistance(1500),
    durationText: formatDuration(180),
  };
}

export function calculateEcoSavings(
  fastest: ComputedRouteOption,
  eco: ComputedRouteOption,
  emissionType: EmissionType,
): EcoSavingsSummary {
  const fastestFuelMicroliters = fastest.fuelConsumptionMicroliters ?? 0;
  const ecoFuelMicroliters = eco.fuelConsumptionMicroliters ?? 0;
  const savedMicroliters = Math.max(0, fastestFuelMicroliters - ecoFuelMicroliters);
  const fuelSavedLiters = savedMicroliters / 1_000_000;
  const fuelSavedPercent =
    fastestFuelMicroliters > 0
      ? Math.round((savedMicroliters / fastestFuelMicroliters) * 1000) / 10
      : 0;

  // Approximate gasoline energy equivalence (~8.9 kWh/L) and tailpipe CO2 (~2,310 g/L gasoline)
  const energySavedKwh = fuelSavedLiters * 8.9;
  const co2FactorGramsPerLiter =
    emissionType === 'ELECTRIC' ? 420 : emissionType === 'HYBRID' ? 1750 : 2310;
  const co2SavedGrams = Math.round(fuelSavedLiters * co2FactorGramsPerLiter);

  return {
    hasEcoAlternative: !eco.sameAsFastest,
    sameRouteAsFastest: Boolean(eco.sameAsFastest),
    fuelSavedLiters,
    fuelSavedPercent,
    energySavedKwh,
    co2SavedGrams,
    timeDeltaSeconds: eco.durationSeconds - fastest.durationSeconds,
    emissionType,
  };
}

export function calculateFareEstimates(
  activeRoute: ComputedRouteOption,
  ecoSavings: EcoSavingsSummary,
  pickupEtaSeconds: number,
): FareEstimate[] {
  const miles = activeRoute.distanceMeters / 1609.344;
  const minutes = activeRoute.durationSeconds / 60;
  const etaMinutes = Math.max(1, Math.round(pickupEtaSeconds / 60));

  const buildFare = (
    id: FareEstimate['id'],
    name: string,
    subtitle: string,
    baseFareUsd: number,
    perMileUsd: number,
    perMinuteUsd: number,
    bookingFeeUsd: number,
    badge?: string,
    co2SavingsCallout?: string,
  ): FareEstimate => {
    const distanceFareUsd = Number((miles * perMileUsd).toFixed(2));
    const timeFareUsd = Number((minutes * perMinuteUsd).toFixed(2));
    const totalUsd = Number(
      (baseFareUsd + distanceFareUsd + timeFareUsd + bookingFeeUsd).toFixed(2),
    );
    return {
      id,
      name,
      subtitle,
      badge,
      totalUsd,
      baseFareUsd,
      distanceFareUsd,
      timeFareUsd,
      bookingFeeUsd,
      etaMinutes,
      co2SavingsCallout,
    };
  };

  const evCo2ReductionKg = ((miles * 404) / 1000).toFixed(1);
  const greenCallout =
    ecoSavings.co2SavedGrams > 0
      ? `Zero tailpipe CO2 + ${ecoSavings.co2SavedGrams} g extra saved on Eco route`
      : `Est. ${evCo2ReductionKg} kg CO2 avoided vs. standard gas ride`;

  return [
    buildFare(
      'economy',
      'Economy',
      'Affordable everyday sedans for 1–4 riders',
      2.65,
      1.35,
      0.34,
      2.95,
      'Best Value',
    ),
    buildFare(
      'comfort',
      'Comfort',
      'Spacious mid-size vehicles with top-rated drivers',
      4.25,
      1.85,
      0.48,
      3.25,
      'Extra Legroom',
    ),
    buildFare(
      'green',
      'Green',
      'Zero-emission EVs & low-emission hybrids',
      3.15,
      1.48,
      0.37,
      2.75,
      'Eco Choice',
      greenCallout,
    ),
  ];
}

export function interpolateAlongPath(
  path: LatLngPoint[],
  fraction: number,
  geometryLib: google.maps.GeometryLibrary | null,
): { position: LatLngPoint; heading: number } {
  if (path.length === 0) {
    return { position: LA_CENTER, heading: 0 };
  }
  if (path.length === 1) {
    return { position: path[0], heading: 0 };
  }

  const clamped = Math.min(1, Math.max(0, fraction));
  const segLengths: number[] = [];
  let totalLength = 0;

  for (let i = 0; i < path.length - 1; i++) {
    const len = geometryLib?.spherical?.computeDistanceBetween
      ? geometryLib.spherical.computeDistanceBetween(path[i], path[i + 1])
      : Math.hypot(
          (path[i + 1].lat - path[i].lat) * 111_000,
          (path[i + 1].lng - path[i].lng) * 92_000,
        );
    segLengths.push(len);
    totalLength += len;
  }

  if (totalLength <= 0) {
    return { position: path[0], heading: 0 };
  }

  const targetDist = clamped * totalLength;
  let accum = 0;

  for (let i = 0; i < segLengths.length; i++) {
    const segLen = segLengths[i];
    if (accum + segLen >= targetDist || i === segLengths.length - 1) {
      const localFrac = segLen > 0 ? Math.min(1, Math.max(0, (targetDist - accum) / segLen)) : 0;
      const from = path[i];
      const to = path[i + 1];

      let position: LatLngPoint;
      if (geometryLib?.spherical?.interpolate) {
        const pt = geometryLib.spherical.interpolate(from, to, localFrac);
        position = { lat: pt.lat(), lng: pt.lng() };
      } else {
        position = {
          lat: from.lat + (to.lat - from.lat) * localFrac,
          lng: from.lng + (to.lng - from.lng) * localFrac,
        };
      }

      const heading = geometryLib?.spherical?.computeHeading
        ? geometryLib.spherical.computeHeading(from, to)
        : (Math.atan2(to.lng - from.lng, to.lat - from.lat) * 180) / Math.PI;

      return { position, heading };
    }
    accum += segLen;
  }

  const lastIdx = path.length - 1;
  const heading = geometryLib?.spherical?.computeHeading
    ? geometryLib.spherical.computeHeading(path[lastIdx - 1], path[lastIdx])
    : 0;
  return { position: path[lastIdx], heading };
}
