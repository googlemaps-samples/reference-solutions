import { Injectable, inject } from '@angular/core';
import {
  CandidateDriver,
  ComputedRouteInfo,
  EcoSavingsSummary,
  EmissionType,
  FareEstimate,
  PlacePoint,
} from '../models/rideshare.models';
import { MapsLoaderService } from './maps-loader.service';

export const LA_DEFAULT_CENTER: google.maps.LatLngLiteral = {
  lat: 34.0328,
  lng: -118.3669,
};

export const SEED_PICKUP_QUERY = 'Union Station, Los Angeles, CA';
export const SEED_DROPOFF_QUERY = 'Santa Monica Pier, Santa Monica, CA';

export const CANDIDATE_DRIVERS: CandidateDriver[] = [
  {
    id: 'drv-1',
    name: 'Elena Vargas',
    rating: 4.96,
    tripsCompleted: 2140,
    vehicleModel: 'Hyundai Ioniq 5',
    vehicleColor: 'Atlas White',
    plate: '8EVR419',
    emissionType: 'ELECTRIC',
    location: { lat: 34.0485, lng: -118.2341 }, // Arts District
  },
  {
    id: 'drv-2',
    name: 'Marcus Chen',
    rating: 4.92,
    tripsCompleted: 1680,
    vehicleModel: 'Toyota Prius Prime',
    vehicleColor: 'Sonic Silver',
    plate: '9HYB204',
    emissionType: 'HYBRID',
    location: { lat: 34.0619, lng: -118.2905 }, // Koreatown
  },
  {
    id: 'drv-3',
    name: 'Sofia Alvarez',
    rating: 4.98,
    tripsCompleted: 3095,
    vehicleModel: 'Tesla Model 3',
    vehicleColor: 'Stealth Grey',
    plate: '8ZEV912',
    emissionType: 'ELECTRIC',
    location: { lat: 34.0407, lng: -118.2682 }, // South Park DTLA
  },
  {
    id: 'drv-4',
    name: 'Devon Brooks',
    rating: 4.89,
    tripsCompleted: 1210,
    vehicleModel: 'Honda Accord',
    vehicleColor: 'Urban Gray',
    plate: '7LAX653',
    emissionType: 'GASOLINE',
    location: { lat: 34.0728, lng: -118.2606 }, // Echo Park
  },
];

interface RestPlaceResponse {
  places?: Array<{
    id?: string;
    displayName?: { text?: string };
    formattedAddress?: string;
    location?: { latitude?: number; longitude?: number };
  }>;
}

interface RestComputeRoutesResponse {
  routes?: Array<{
    distanceMeters?: number;
    duration?: string;
    staticDuration?: string;
    polyline?: { encodedPolyline?: string };
    routeLabels?: string[];
    travelAdvisory?: { fuelConsumptionMicroliters?: string | number };
    localizedValues?: {
      distance?: { text?: string };
      duration?: { text?: string };
    };
  }>;
}

interface RestMatrixElement {
  originIndex?: number;
  destinationIndex?: number;
  duration?: string;
  distanceMeters?: number;
  condition?: string;
}

function parseProtoDurationSeconds(durationStr?: string | null): number {
  if (!durationStr) return 0;
  const trimmed = durationStr.trim();
  if (trimmed.endsWith('s')) {
    const val = Number.parseFloat(trimmed.slice(0, -1));
    return Number.isFinite(val) ? Math.round(val) : 0;
  }
  const val = Number.parseFloat(trimmed);
  return Number.isFinite(val) ? Math.round(val) : 0;
}

function toLatLngLiteral(
  point: google.maps.LatLng | google.maps.LatLngLiteral | google.maps.LatLngAltitude | null | undefined,
): google.maps.LatLngLiteral | null {
  if (!point) return null;
  if (typeof (point as google.maps.LatLng).lat === 'function') {
    const ll = point as google.maps.LatLng;
    return { lat: ll.lat(), lng: ll.lng() };
  }
  const literal = point as { lat: number; lng: number };
  if (typeof literal.lat === 'number' && typeof literal.lng === 'number') {
    return { lat: literal.lat, lng: literal.lng };
  }
  return null;
}

@Injectable({ providedIn: 'root' })
export class RideshareApiService {
  private readonly mapsLoader = inject(MapsLoaderService);

  /**
   * Resolves a place query using the BFF `/api/places/search` endpoint first,
   * falling back cleanly to the Maps JS SDK `Place.searchByText`.
   */
  async resolvePlaceByText(textQuery: string): Promise<PlacePoint> {
    const libs = await this.mapsLoader.ensureLoaded();

    // 1. Try local BFF proxy endpoint (/api/places/search -> places:searchText)
    try {
      const response = await fetch('/api/places/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          textQuery,
          maxResultCount: 1,
          locationBias: {
            circle: {
              center: {
                latitude: LA_DEFAULT_CENTER.lat,
                longitude: LA_DEFAULT_CENTER.lng,
              },
              radius: 45000,
            },
          },
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as RestPlaceResponse;
        const first = data.places?.[0];
        if (first?.location?.latitude != null && first.location.longitude != null) {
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
      // Fallback to Maps JS SDK Places library below
    }

    // 2. Fallback to Maps JS SDK Place.searchByText
    const { Place } = libs.places;
    const { places } = await Place.searchByText({
      textQuery,
      fields: ['id', 'displayName', 'formattedAddress', 'location'],
      maxResultCount: 1,
      locationBias: {
        center: LA_DEFAULT_CENTER,
        radius: 45000,
      },
    });

    const match = places[0];
    const loc = toLatLngLiteral(match?.location);
    if (!match || !loc) {
      throw new Error(`Could not resolve location for "${textQuery}".`);
    }

    return {
      id: match.id,
      displayName: match.displayName ?? textQuery,
      formattedAddress: match.formattedAddress ?? textQuery,
      location: loc,
    };
  }

  /**
   * Computes both TRAFFIC_AWARE_OPTIMAL fastest route and FUEL_EFFICIENT eco-friendly route
   * with FUEL_CONSUMPTION via `/api/routes/compute` or JS `Route.computeRoutes` fallback.
   */
  async computeTripRoutes(
    origin: google.maps.LatLngLiteral,
    destination: google.maps.LatLngLiteral,
    emissionType: EmissionType,
  ): Promise<{ fastest: ComputedRouteInfo; eco: ComputedRouteInfo }> {
    const libs = await this.mapsLoader.ensureLoaded();

    // 1. Try BFF proxy endpoint (/api/routes/compute -> directions/v2:computeRoutes)
    try {
      const response = await fetch('/api/routes/compute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origin: {
            location: {
              latLng: { latitude: origin.lat, longitude: origin.lng },
            },
          },
          destination: {
            location: {
              latLng: { latitude: destination.lat, longitude: destination.lng },
            },
          },
          travelMode: 'DRIVE',
          routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
          requestedReferenceRoutes: ['FUEL_EFFICIENT'],
          extraComputations: ['FUEL_CONSUMPTION'],
          routeModifiers: {
            vehicleInfo: {
              emissionType,
            },
          },
          units: 'IMPERIAL',
        }),
      });

      if (response.ok) {
        const payload = (await response.json()) as RestComputeRoutesResponse;
        if (payload.routes && payload.routes.length > 0) {
          return this.normalizeRestRoutes(payload.routes, libs.geometry);
        }
      }
    } catch {
      // Fallback to Maps JS SDK Route.computeRoutes below
    }

    // 2. Fallback to Maps JS SDK Route.computeRoutes
    const { Route, RoutingPreference, ReferenceRoute, ComputeRoutesExtraComputation } = libs.routes;
    try {
      const result = await Route.computeRoutes({
        origin,
        destination,
        travelMode: google.maps.TravelMode.DRIVING,
        routingPreference: RoutingPreference.TRAFFIC_AWARE_OPTIMAL,
        requestedReferenceRoutes: [ReferenceRoute.FUEL_EFFICIENT],
        extraComputations: [ComputeRoutesExtraComputation.FUEL_CONSUMPTION],
        routeModifiers: {
          vehicleInfo: {
            emissionType: emissionType as google.maps.routes.VehicleEmissionType,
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
        internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
      });

      if (result.routes && result.routes.length > 0) {
        return this.normalizeJsRoutes(result.routes);
      }
    } catch {
      // Secondary fallback without preview eco reference if key restricts it
      const basicResult = await Route.computeRoutes({
        origin,
        destination,
        travelMode: google.maps.TravelMode.DRIVING,
        routingPreference: RoutingPreference.TRAFFIC_AWARE,
        fields: ['distanceMeters', 'durationMillis', 'staticDurationMillis', 'path', 'routeLabels'],
        internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
      });

      if (basicResult.routes && basicResult.routes.length > 0) {
        return this.normalizeJsRoutes(basicResult.routes);
      }
    }

    throw new Error('Unable to compute driving routes for the selected locations.');
  }

  /**
   * Computes a single driving route polyline from a dispatched driver to the passenger pickup.
   */
  async computeDriverApproachRoute(
    driverOrigin: google.maps.LatLngLiteral,
    pickupDestination: google.maps.LatLngLiteral,
  ): Promise<ComputedRouteInfo> {
    const libs = await this.mapsLoader.ensureLoaded();

    try {
      const response = await fetch('/api/routes/compute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origin: {
            location: {
              latLng: { latitude: driverOrigin.lat, longitude: driverOrigin.lng },
            },
          },
          destination: {
            location: {
              latLng: { latitude: pickupDestination.lat, longitude: pickupDestination.lng },
            },
          },
          travelMode: 'DRIVE',
          routingPreference: 'TRAFFIC_AWARE',
          units: 'IMPERIAL',
        }),
      });

      if (response.ok) {
        const payload = (await response.json()) as RestComputeRoutesResponse;
        const first = payload.routes?.[0];
        if (first?.polyline?.encodedPolyline) {
          const decoded = libs.geometry.encoding
            .decodePath(first.polyline.encodedPolyline)
            .map((p) => ({ lat: p.lat(), lng: p.lng() }));
          const durationSeconds = parseProtoDurationSeconds(first.duration);
          const staticDurationSeconds =
            parseProtoDurationSeconds(first.staticDuration) || durationSeconds;
          return {
            type: 'fastest',
            labels: first.routeLabels ?? ['DEFAULT_ROUTE'],
            distanceMeters: first.distanceMeters ?? 0,
            durationSeconds,
            staticDurationSeconds,
            trafficDelaySeconds: Math.max(0, durationSeconds - staticDurationSeconds),
            fuelConsumptionMicroliters: Number(
              first.travelAdvisory?.fuelConsumptionMicroliters ?? 0,
            ),
            path: decoded,
          };
        }
      }
    } catch {
      // Fallback to JS SDK Route.computeRoutes
    }

    const { Route, RoutingPreference } = libs.routes;
    const { routes } = await Route.computeRoutes({
      origin: driverOrigin,
      destination: pickupDestination,
      travelMode: google.maps.TravelMode.DRIVING,
      routingPreference: RoutingPreference.TRAFFIC_AWARE,
      fields: ['distanceMeters', 'durationMillis', 'staticDurationMillis', 'path'],
      internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
    });

    const route = routes?.[0];
    if (!route) {
      throw new Error('Unable to compute driver pickup approach route.');
    }

    const path = (route.path ?? [])
      .map((p) => toLatLngLiteral(p))
      .filter((p): p is google.maps.LatLngLiteral => p !== null);
    const durationSeconds = Math.round((route.durationMillis ?? 0) / 1000);
    const staticDurationSeconds = Math.round(
      (route.staticDurationMillis ?? route.durationMillis ?? 0) / 1000,
    );

    return {
      type: 'fastest',
      labels: ['DEFAULT_ROUTE'],
      distanceMeters: route.distanceMeters ?? 0,
      durationSeconds,
      staticDurationSeconds,
      trafficDelaySeconds: Math.max(0, durationSeconds - staticDurationSeconds),
      fuelConsumptionMicroliters: 0,
      path,
    };
  }

  /**
   * Evaluates candidate drivers against the pickup location via `/api/routes/matrix`
   * (with fallback to JS `RouteMatrix.computeRouteMatrix` and `geometry.spherical` distance ranking).
   */
  async rankCandidateDrivers(
    drivers: CandidateDriver[],
    pickup: google.maps.LatLngLiteral,
  ): Promise<CandidateDriver[]> {
    const libs = await this.mapsLoader.ensureLoaded();

    // 1. Try BFF /api/routes/matrix (distanceMatrix/v2:computeRouteMatrix)
    try {
      const response = await fetch('/api/routes/matrix', {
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

      if (response.ok) {
        const elements = (await response.json()) as RestMatrixElement[];
        if (Array.isArray(elements) && elements.length > 0) {
          const enriched = drivers.map((driver, index) => {
            const match = elements.find((el) => el.originIndex === index);
            return {
              ...driver,
              etaToPickupSeconds: match ? parseProtoDurationSeconds(match.duration) : undefined,
              distanceToPickupMeters: match?.distanceMeters,
            };
          });
          return this.sortDrivers(enriched);
        }
      }
    } catch {
      // Fallback to Maps JS SDK RouteMatrix or spherical distance
    }

    // 2. Try Maps JS SDK RouteMatrix.computeRouteMatrix
    try {
      const { RouteMatrix, RoutingPreference } = libs.routes;
      const { matrix } = await RouteMatrix.computeRouteMatrix({
        origins: drivers.map((d) => d.location),
        destinations: [pickup],
        travelMode: google.maps.TravelMode.DRIVING,
        routingPreference: RoutingPreference.TRAFFIC_AWARE,
        fields: ['distanceMeters', 'durationMillis', 'condition'],
      });

      if (matrix?.rows?.length) {
        const enriched = drivers.map((driver, idx) => {
          const item = matrix.rows[idx]?.items?.[0];
          return {
            ...driver,
            etaToPickupSeconds:
              item?.durationMillis != null ? Math.round(item.durationMillis / 1000) : undefined,
            distanceToPickupMeters: item?.distanceMeters ?? undefined,
          };
        });
        return this.sortDrivers(enriched);
      }
    } catch {
      // Demo Key excludes computeRouteMatrix; rank via geodesic spherical distance + city speed estimate
    }

    // 3. Geodesic spherical fallback (e.g., when Maps Demo Key excludes computeRouteMatrix)
    const enriched = drivers.map((driver) => {
      const straightMeters = Math.round(
        libs.geometry.spherical.computeDistanceBetween(driver.location, pickup),
      );
      const estimatedRoadMeters = Math.round(straightMeters * 1.28);
      const estimatedSeconds = Math.max(90, Math.round(estimatedRoadMeters / 9.5));
      return {
        ...driver,
        distanceToPickupMeters: estimatedRoadMeters,
        etaToPickupSeconds: estimatedSeconds,
      };
    });
    return this.sortDrivers(enriched);
  }

  calculateEcoSavings(
    fastest: ComputedRouteInfo,
    eco: ComputedRouteInfo,
    emissionType: EmissionType,
  ): EcoSavingsSummary {
    const routesIdentical = Boolean(eco.isSameAsFastest);
    const fastMicro = fastest.fuelConsumptionMicroliters;
    const ecoMicro = eco.fuelConsumptionMicroliters;

    let fuelSavedLiters = 0;
    let percentSaved = 0;

    if (fastMicro > 0 && ecoMicro > 0 && fastMicro > ecoMicro) {
      fuelSavedLiters = (fastMicro - ecoMicro) / 1_000_000;
      percentSaved = Math.round(((fastMicro - ecoMicro) / fastMicro) * 1000) / 10;
    }

    const fuelSavedGallons = fuelSavedLiters * 0.264172;
    // EV routes report gasoline-equivalent microliters; ~3.4 kWh wheel-energy per L-eq in city driving
    const energySavedKwh = emissionType === 'ELECTRIC' ? fuelSavedLiters * 3.4 : 0;
    const co2FactorPerLiter = emissionType === 'ELECTRIC' ? 880 : 2310;
    const co2SavedGrams = Math.round(fuelSavedLiters * co2FactorPerLiter);
    const timeDeltaSeconds = eco.durationSeconds - fastest.durationSeconds;

    return {
      fuelSavedLiters,
      fuelSavedGallons,
      energySavedKwh,
      co2SavedGrams,
      percentSaved,
      timeDeltaSeconds,
      routesIdentical,
    };
  }

  calculateFareEstimates(
    route: ComputedRouteInfo,
    ecoSavings: EcoSavingsSummary | null,
  ): FareEstimate[] {
    const distanceMiles = route.distanceMeters / 1609.344;
    const durationMinutes = route.durationSeconds / 60;

    const buildTier = (
      id: FareEstimate['id'],
      name: string,
      tagline: string,
      vehicleBadge: string,
      baseFare: number,
      perMile: number,
      perMin: number,
      minFare: number,
      ecoCredit: number,
      ecoCallout: string,
    ): FareEstimate => {
      const distanceFare = distanceMiles * perMile;
      const timeFare = durationMinutes * perMin;
      const rawTotal = Math.max(minFare, baseFare + distanceFare + timeFare - ecoCredit);
      return {
        id,
        name,
        tagline,
        vehicleBadge,
        baseFare,
        distanceFare,
        timeFare,
        ecoCredit,
        totalFare: Math.round(rawTotal * 100) / 100,
        distanceMiles,
        durationMinutes,
        ecoCallout,
      };
    };

    const greenBonusCallout =
      ecoSavings && ecoSavings.co2SavedGrams > 0
        ? `Includes $1.25 Green EV credit · Saves ~${ecoSavings.co2SavedGrams}g CO₂ on Eco route`
        : 'Zero-tailpipe EV / Hybrid priority dispatch · $1.25 Green credit applied';

    return [
      buildTier(
        'economy',
        'MetroX Economy',
        'Everyday affordable rides for up to 4',
        'Sedan · 4 seats',
        2.85,
        1.65,
        0.38,
        9.0,
        0,
        'Standard LA city fare calculation',
      ),
      buildTier(
        'comfort',
        'Metro Comfort',
        'Newer midsize cabins with extra legroom',
        'Comfort · Top-rated',
        4.5,
        2.25,
        0.52,
        13.5,
        0,
        'Quiet ride & temperature preference',
      ),
      buildTier(
        'green',
        'Metro Green EV',
        'All-electric & hybrid vehicles prioritized',
        'EV / Hybrid · Low CO₂',
        3.25,
        1.75,
        0.4,
        9.5,
        1.25,
        greenBonusCallout,
      ),
    ];
  }

  private sortDrivers(drivers: CandidateDriver[]): CandidateDriver[] {
    return [...drivers].sort((a, b) => {
      const etaA = a.etaToPickupSeconds ?? Number.MAX_SAFE_INTEGER;
      const etaB = b.etaToPickupSeconds ?? Number.MAX_SAFE_INTEGER;
      return etaA - etaB;
    });
  }

  private normalizeRestRoutes(
    routes: NonNullable<RestComputeRoutesResponse['routes']>,
    geometry: google.maps.GeometryLibrary,
  ): { fastest: ComputedRouteInfo; eco: ComputedRouteInfo } {
    const mapped = routes.map((r) => {
      const labels = r.routeLabels ?? [];
      const durationSeconds = parseProtoDurationSeconds(r.duration);
      const staticDurationSeconds = parseProtoDurationSeconds(r.staticDuration) || durationSeconds;
      const path = r.polyline?.encodedPolyline
        ? geometry.encoding
            .decodePath(r.polyline.encodedPolyline)
            .map((p) => ({ lat: p.lat(), lng: p.lng() }))
        : [];
      return {
        labels,
        distanceMeters: r.distanceMeters ?? 0,
        durationSeconds,
        staticDurationSeconds,
        trafficDelaySeconds: Math.max(0, durationSeconds - staticDurationSeconds),
        fuelConsumptionMicroliters: Number(r.travelAdvisory?.fuelConsumptionMicroliters ?? 0),
        path,
        localizedDistance: r.localizedValues?.distance?.text,
        localizedDuration: r.localizedValues?.duration?.text,
      };
    });

    const fastestRaw =
      mapped.find((r) => r.labels.includes('DEFAULT_ROUTE')) ?? mapped[0];
    const ecoRaw =
      mapped.find((r) => r.labels.includes('FUEL_EFFICIENT')) ?? fastestRaw;

    const isSame =
      fastestRaw === ecoRaw ||
      (fastestRaw.labels.includes('DEFAULT_ROUTE') &&
        fastestRaw.labels.includes('FUEL_EFFICIENT'));

    return {
      fastest: { ...fastestRaw, type: 'fastest', isSameAsFastest: false },
      eco: { ...ecoRaw, type: 'eco', isSameAsFastest: isSame },
    };
  }

  private normalizeJsRoutes(
    routes: google.maps.routes.Route[],
  ): { fastest: ComputedRouteInfo; eco: ComputedRouteInfo } {
    const mapped = routes.map((r) => {
      const labels = (r.routeLabels ?? []) as string[];
      const durationSeconds = Math.round((r.durationMillis ?? 0) / 1000);
      const staticDurationSeconds = Math.round(
        (r.staticDurationMillis ?? r.durationMillis ?? 0) / 1000,
      );
      const path = (r.path ?? [])
        .map((p) => toLatLngLiteral(p))
        .filter((p): p is google.maps.LatLngLiteral => p !== null);

      return {
        labels,
        distanceMeters: r.distanceMeters ?? 0,
        durationSeconds,
        staticDurationSeconds,
        trafficDelaySeconds: Math.max(0, durationSeconds - staticDurationSeconds),
        fuelConsumptionMicroliters: Number(r.travelAdvisory?.fuelConsumptionMicroliters ?? 0),
        path,
        localizedDistance: r.localizedValues?.distance ?? undefined,
        localizedDuration: r.localizedValues?.duration ?? undefined,
      };
    });

    const fastestRaw =
      mapped.find((r) => r.labels.includes('DEFAULT_ROUTE')) ?? mapped[0];
    const ecoRaw =
      mapped.find((r) => r.labels.includes('FUEL_EFFICIENT')) ?? fastestRaw;

    const isSame =
      fastestRaw === ecoRaw ||
      (fastestRaw.labels.includes('DEFAULT_ROUTE') &&
        fastestRaw.labels.includes('FUEL_EFFICIENT'));

    return {
      fastest: { ...fastestRaw, type: 'fastest', isSameAsFastest: false },
      eco: { ...ecoRaw, type: 'eco', isSameAsFastest: isSame },
    };
  }
}
