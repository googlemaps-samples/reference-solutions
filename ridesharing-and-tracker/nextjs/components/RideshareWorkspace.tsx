'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  MapsLibraryLoader,
  useMapsLibrary,
  type LibraryName,
} from '@googlemaps/react';
import { MapsErrorBoundary } from '@/components/MapsErrorBoundary';
import { RideshareMap } from '@/components/RideshareMap';
import {
  ATTRIBUTION_IDS,
  CANDIDATE_DRIVERS,
  SEED_DROPOFF_QUERY,
  SEED_PICKUP_QUERY,
  calculateEcoComparison,
  calculateFares,
  formatCurrency,
  formatDistanceMiles,
  formatDurationMinutes,
  formatEtaClock,
  parseDurationSeconds,
} from '@/lib/rideshare';
import type {
  CandidateDriver,
  ComputedRouteSummary,
  DriverMatrixEntry,
  EmissionType,
  FareTierId,
  LatLngLiteral,
  LiveDriverTelemetry,
  PlaceSelection,
  RouteOptionKey,
} from '@/lib/types';

const MAP_LIBRARIES: LibraryName[] = [
  'core',
  'maps',
  'marker',
  'places',
  'routes',
  'geometry',
];

const US_REGION_CODES = ['US'];
const LA_LOCATION_BIAS: google.maps.CircleLiteral = {
  center: { lat: 34.0522, lng: -118.2437 },
  radius: 45000,
};

interface RestRouteItem {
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
}

interface RestMatrixItem {
  originIndex?: number;
  destinationIndex?: number;
  duration?: string;
  distanceMeters?: number;
  condition?: string;
}

const INITIAL_TELEMETRY: LiveDriverTelemetry = {
  phase: 'IDLE',
  statusLabel: 'Preparing closest driver dispatch',
  remainingEtaSeconds: 0,
  remainingDistanceMeters: 0,
  progressPercent: 0,
  currentHeading: 0,
};

function normalizeRestRoute(
  item: RestRouteItem,
  id: RouteOptionKey,
): ComputedRouteSummary {
  const distanceMeters = item.distanceMeters ?? 0;
  const durationSeconds = parseDurationSeconds(item.duration);
  const staticDurationSeconds =
    parseDurationSeconds(item.staticDuration) || durationSeconds;
  const rawFuel = item.travelAdvisory?.fuelConsumptionMicroliters;
  const fuelMicroliters =
    rawFuel !== undefined && rawFuel !== null
      ? Number(rawFuel)
      : null;

  return {
    id,
    distanceMeters,
    durationSeconds,
    staticDurationSeconds,
    encodedPolyline: item.polyline?.encodedPolyline ?? '',
    routeLabels: item.routeLabels ?? [],
    fuelConsumptionMicroliters:
      fuelMicroliters !== null && Number.isFinite(fuelMicroliters)
        ? fuelMicroliters
        : null,
    localizedDistance:
      item.localizedValues?.distance?.text ||
      formatDistanceMiles(distanceMeters),
    localizedDuration:
      item.localizedValues?.duration?.text ||
      formatDurationMinutes(durationSeconds),
  };
}

function RideshareWorkspaceInner() {
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const geometryLib = useMapsLibrary('geometry');

  const pickupAutocompleteRef =
    useRef<google.maps.places.PlaceAutocompleteElement>(null);
  const dropoffAutocompleteRef =
    useRef<google.maps.places.PlaceAutocompleteElement>(null);

  const [pickup, setPickup] = useState<PlaceSelection | null>(null);
  const [dropoff, setDropoff] = useState<PlaceSelection | null>(null);
  const [pickupInputText, setPickupInputText] = useState(SEED_PICKUP_QUERY);
  const [dropoffInputText, setDropoffInputText] = useState(SEED_DROPOFF_QUERY);

  const [emissionType, setEmissionType] = useState<EmissionType>('GASOLINE');
  const [fastestRoute, setFastestRoute] = useState<ComputedRouteSummary | null>(
    null,
  );
  const [ecoRoute, setEcoRoute] = useState<ComputedRouteSummary | null>(null);
  const [selectedRouteKey, setSelectedRouteKey] =
    useState<RouteOptionKey>('fastest');
  const [selectedFareTier, setSelectedFareTier] =
    useState<FareTierId>('economy');

  const [driverMatrix, setDriverMatrix] = useState<DriverMatrixEntry[]>([]);
  const [dispatchedDriver, setDispatchedDriver] =
    useState<CandidateDriver | null>(null);
  const [approachRoute, setApproachRoute] =
    useState<ComputedRouteSummary | null>(null);

  const [simulationRunId, setSimulationRunId] = useState(0);
  const [isSimulationPaused, setIsSimulationPaused] = useState(false);
  const [telemetry, setTelemetry] =
    useState<LiveDriverTelemetry>(INITIAL_TELEMETRY);

  const [isLoadingTrip, setIsLoadingTrip] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const seedInitPromiseRef = useRef<Promise<void> | null>(null);
  const routeRequestSeqRef = useRef(0);

  // Resolve a place query via BFF /api/places/search with Maps JS Place.searchByText fallback
  const resolvePlaceByText = useCallback(
    async (textQuery: string): Promise<PlaceSelection | null> => {
      try {
        const res = await fetch('/api/places/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ textQuery }),
        });
        if (res.ok) {
          const data = (await res.json()) as { places?: PlaceSelection[] };
          if (data.places && data.places.length > 0) {
            return data.places[0];
          }
        }
      } catch {
        // Fall through to Maps JS SDK Places fallback
      }

      const { places } = await placesLib.Place.searchByText({
        textQuery,
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        locationBias: LA_LOCATION_BIAS,
        region: 'US',
        maxResultCount: 1,
      });

      const match = places?.[0];
      if (!match?.location) return null;

      return {
        id: match.id ?? '',
        displayName: match.displayName ?? textQuery,
        formattedAddress: match.formattedAddress ?? textQuery,
        location: {
          lat: match.location.lat(),
          lng: match.location.lng(),
        },
      };
    },
    [placesLib],
  );

  // Compute routes via BFF /api/routes/compute with Maps JS Route.computeRoutes fallback
  const computeRoutesPair = useCallback(
    async (
      origin: LatLngLiteral,
      destination: LatLngLiteral,
      vehicleEmission: EmissionType,
      includeEco: boolean,
    ): Promise<{
      fastest: ComputedRouteSummary | null;
      eco: ComputedRouteSummary | null;
    }> => {
      try {
        const res = await fetch('/api/routes/compute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin,
            destination,
            emissionType: vehicleEmission,
            includeEco,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { routes?: RestRouteItem[] };
          const items = data.routes ?? [];
          if (items.length > 0) {
            const defaultItem =
              items.find((r) => r.routeLabels?.includes('DEFAULT_ROUTE')) ??
              items[0];
            const ecoItem = includeEco
              ? (items.find((r) => r.routeLabels?.includes('FUEL_EFFICIENT')) ??
                items[1] ??
                defaultItem)
              : null;

            return {
              fastest: normalizeRestRoute(defaultItem, 'fastest'),
              eco: ecoItem ? normalizeRestRoute(ecoItem, 'eco') : null,
            };
          }
        }
      } catch {
        // Fall through to Maps JS SDK Route.computeRoutes fallback
      }

      const sdkResponse = await routesLib.Route.computeRoutes({
        origin,
        destination,
        travelMode: 'DRIVING',
        routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
        polylineQuality: 'HIGH_QUALITY',
        extraComputations: includeEco ? ['FUEL_CONSUMPTION'] : undefined,
        requestedReferenceRoutes: includeEco ? ['FUEL_EFFICIENT'] : undefined,
        routeModifiers: includeEco
          ? { vehicleInfo: { emissionType: vehicleEmission } }
          : undefined,
        fields: [
          'path',
          'distanceMeters',
          'durationMillis',
          'staticDurationMillis',
          'routeLabels',
          'travelAdvisory',
          'localizedValues',
        ],
      });

      const sdkRoutes = sdkResponse.routes ?? [];
      if (sdkRoutes.length === 0) {
        return { fastest: null, eco: null };
      }

      const toSummary = (
        route: google.maps.routes.Route,
        id: RouteOptionKey,
      ): ComputedRouteSummary => {
        const distanceMeters = route.distanceMeters ?? 0;
        const durationSeconds = Math.round((route.durationMillis ?? 0) / 1000);
        const staticDurationSeconds =
          Math.round((route.staticDurationMillis ?? 0) / 1000) ||
          durationSeconds;
        const pathPts = (route.path ?? []).map((p) => ({
          lat: p.lat,
          lng: p.lng,
        }));
        const encodedPolyline =
          pathPts.length > 0 ? geometryLib.encoding.encodePath(pathPts) : '';

        return {
          id,
          distanceMeters,
          durationSeconds,
          staticDurationSeconds,
          encodedPolyline,
          routeLabels: route.routeLabels ?? [],
          fuelConsumptionMicroliters:
            route.travelAdvisory?.fuelConsumptionMicroliters ?? null,
          localizedDistance:
            route.localizedValues?.distance ??
            formatDistanceMiles(distanceMeters),
          localizedDuration:
            route.localizedValues?.duration ??
            formatDurationMinutes(durationSeconds),
        };
      };

      const defaultSdk =
        sdkRoutes.find((r) => r.routeLabels?.includes('DEFAULT_ROUTE')) ??
        sdkRoutes[0];
      const ecoSdk = includeEco
        ? (sdkRoutes.find((r) => r.routeLabels?.includes('FUEL_EFFICIENT')) ??
          sdkRoutes[1] ??
          defaultSdk)
        : null;

      return {
        fastest: toSummary(defaultSdk, 'fastest'),
        eco: ecoSdk ? toSummary(ecoSdk, 'eco') : null,
      };
    },
    [routesLib, geometryLib],
  );

  // Evaluate candidate drivers via BFF /api/routes/matrix with Maps JS RouteMatrix fallback
  const evaluateDriverMatrix = useCallback(
    async (
      drivers: CandidateDriver[],
      pickupLocation: LatLngLiteral,
    ): Promise<DriverMatrixEntry[]> => {
      try {
        const res = await fetch('/api/routes/matrix', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origins: drivers.map((d) => d.location),
            destination: pickupLocation,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { elements?: RestMatrixItem[] };
          const entries: DriverMatrixEntry[] = [];
          for (const el of data.elements ?? []) {
            if (
              typeof el.originIndex === 'number' &&
              el.originIndex >= 0 &&
              el.originIndex < drivers.length &&
              el.condition === 'ROUTE_EXISTS'
            ) {
              const durationSeconds = parseDurationSeconds(el.duration);
              entries.push({
                driverId: drivers[el.originIndex].id,
                durationSeconds,
                distanceMeters: el.distanceMeters ?? 0,
                etaMinutes: Math.max(1, Math.round(durationSeconds / 60)),
              });
            }
          }
          if (entries.length > 0) {
            return entries.sort((a, b) => a.durationSeconds - b.durationSeconds);
          }
        }
      } catch {
        // Fall through to Maps JS RouteMatrix fallback
      }

      const { matrix } = await routesLib.RouteMatrix.computeRouteMatrix({
        origins: drivers.map((d) => d.location),
        destinations: [pickupLocation],
        travelMode: 'DRIVING',
        routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
        fields: ['condition', 'distanceMeters', 'durationMillis'],
      });

      const entries: DriverMatrixEntry[] = [];
      matrix.rows.forEach((row, index) => {
        const item = row.items?.[0];
        if (item && item.condition === 'ROUTE_EXISTS' && drivers[index]) {
          const durationSeconds = Math.round((item.durationMillis ?? 0) / 1000);
          entries.push({
            driverId: drivers[index].id,
            durationSeconds,
            distanceMeters: item.distanceMeters ?? 0,
            etaMinutes: Math.max(1, Math.round(durationSeconds / 60)),
          });
        }
      });

      return entries.sort((a, b) => a.durationSeconds - b.durationSeconds);
    },
    [routesLib],
  );

  // Pre-seed pickup & dropoff live via Places API on initial mount
  useEffect(() => {
    if (!seedInitPromiseRef.current) {
      seedInitPromiseRef.current = (async () => {
        try {
          const [seedPickup, seedDropoff] = await Promise.all([
            resolvePlaceByText(SEED_PICKUP_QUERY),
            resolvePlaceByText(SEED_DROPOFF_QUERY),
          ]);
          if (seedPickup) {
            setPickup(seedPickup);
            setPickupInputText(seedPickup.displayName || SEED_PICKUP_QUERY);
          }
          if (seedDropoff) {
            setDropoff(seedDropoff);
            setDropoffInputText(seedDropoff.displayName || SEED_DROPOFF_QUERY);
          }
          if (!seedPickup || !seedDropoff) {
            setErrorMessage(
              'Could not resolve initial Los Angeles locations. Check your API key permissions for Places API (New).',
            );
            setIsLoadingTrip(false);
          }
        } catch (err) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : 'Failed to resolve initial Los Angeles places.',
          );
          setIsLoadingTrip(false);
        }
      })();
    }
  }, [resolvePlaceByText]);

  const pickupLat = pickup?.location.lat ?? null;
  const pickupLng = pickup?.location.lng ?? null;
  const dropoffLat = dropoff?.location.lat ?? null;
  const dropoffLng = dropoff?.location.lng ?? null;

  // Compute Fastest vs. Eco routes, evaluate candidate driver matrix, and compute approach route
  useEffect(() => {
    if (
      pickupLat === null ||
      pickupLng === null ||
      dropoffLat === null ||
      dropoffLng === null
    ) {
      return;
    }

    const origin = { lat: pickupLat, lng: pickupLng };
    const destination = { lat: dropoffLat, lng: dropoffLng };
    const seq = ++routeRequestSeqRef.current;

    void (async () => {
      await Promise.resolve();
      if (seq !== routeRequestSeqRef.current) return;
      setIsLoadingTrip(true);
      setErrorMessage(null);

      try {
        const [{ fastest, eco }, matrix] = await Promise.all([
          computeRoutesPair(origin, destination, emissionType, true),
          evaluateDriverMatrix(CANDIDATE_DRIVERS, origin),
        ]);

        if (seq !== routeRequestSeqRef.current) return;

        if (!fastest) {
          setErrorMessage('No driving route found between these locations.');
          setIsLoadingTrip(false);
          return;
        }

        setFastestRoute(fastest);
        setEcoRoute(eco ?? fastest);
        setDriverMatrix(matrix);

        const closestEntry = matrix[0];
        const closestDriver =
          CANDIDATE_DRIVERS.find((d) => d.id === closestEntry?.driverId) ??
          CANDIDATE_DRIVERS[0];

        const { fastest: approach } = await computeRoutesPair(
          closestDriver.location,
          origin,
          'GASOLINE',
          false,
        );

        if (seq !== routeRequestSeqRef.current) return;

        setDispatchedDriver(closestDriver);
        setApproachRoute(approach);
        setIsSimulationPaused(false);
        setSimulationRunId((prev) => prev + 1);
        setIsLoadingTrip(false);
      } catch (err) {
        if (seq !== routeRequestSeqRef.current) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to compute trip routes via Routes API.',
        );
        setIsLoadingTrip(false);
      }
    })();
  }, [
    pickupLat,
    pickupLng,
    dropoffLat,
    dropoffLng,
    emissionType,
    computeRoutesPair,
    evaluateDriverMatrix,
  ]);

  const handlePickupSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
        });
        if (!place.location) return;

        const name =
          place.displayName || place.formattedAddress || 'Selected Pickup';
        setPickup({
          id: place.id ?? '',
          displayName: name,
          formattedAddress: place.formattedAddress ?? name,
          location: { lat: place.location.lat(), lng: place.location.lng() },
        });
        setPickupInputText(name);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Failed to load selected pickup.',
        );
      }
    },
    [],
  );

  const handleDropoffSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
        });
        if (!place.location) return;

        const name =
          place.displayName || place.formattedAddress || 'Selected Drop-off';
        setDropoff({
          id: place.id ?? '',
          displayName: name,
          formattedAddress: place.formattedAddress ?? name,
          location: { lat: place.location.lat(), lng: place.location.lng() },
        });
        setDropoffInputText(name);
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Failed to load selected drop-off.',
        );
      }
    },
    [],
  );

  const handleSwapLocations = useCallback(() => {
    if (!pickup || !dropoff) return;
    const nextPickup = dropoff;
    const nextDropoff = pickup;
    const nextPickupText = nextPickup.displayName || dropoffInputText;
    const nextDropoffText = nextDropoff.displayName || pickupInputText;

    setPickup(nextPickup);
    setDropoff(nextDropoff);
    setPickupInputText(nextPickupText);
    setDropoffInputText(nextDropoffText);

    if (pickupAutocompleteRef.current) {
      pickupAutocompleteRef.current.value = nextPickupText;
    }
    if (dropoffAutocompleteRef.current) {
      dropoffAutocompleteRef.current.value = nextDropoffText;
    }
  }, [pickup, dropoff, pickupInputText, dropoffInputText]);

  const handleDispatchOrRestart = useCallback(() => {
    if (!dispatchedDriver || !approachRoute) return;
    setIsSimulationPaused(false);
    setSimulationRunId((prev) => prev + 1);
  }, [dispatchedDriver, approachRoute]);

  const handleToggleSimulation = useCallback(() => {
    setIsSimulationPaused((prev) => !prev);
  }, []);

  const handleTelemetryUpdate = useCallback((next: LiveDriverTelemetry) => {
    setTelemetry(next);
  }, []);

  const activeRoute =
    selectedRouteKey === 'eco' && ecoRoute ? ecoRoute : fastestRoute;

  const ecoComparison = useMemo(() => {
    if (!fastestRoute || !ecoRoute) return null;
    return calculateEcoComparison(fastestRoute, ecoRoute, emissionType);
  }, [fastestRoute, ecoRoute, emissionType]);

  const fareTiers = useMemo(() => {
    if (!activeRoute) return [];
    return calculateFares(
      activeRoute.distanceMeters,
      activeRoute.durationSeconds,
    );
  }, [activeRoute]);

  const dispatchedMatrixEntry = useMemo(() => {
    if (!dispatchedDriver) return null;
    return driverMatrix.find((m) => m.driverId === dispatchedDriver.id) ?? null;
  }, [driverMatrix, dispatchedDriver]);

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
              <path
                d="M12 2L20 9.5V20H14.5V14H9.5V20H4V9.5L12 2Z"
                fill="currentColor"
              />
            </svg>
          </div>
          <div>
            <h1 className="brand-title">MetroRide LA</h1>
            <p className="brand-subtitle">
              Rideshare Dispatch &amp; Eco Fare Studio
            </p>
          </div>
        </div>

        <div className="header-trip-pill">
          <span className="trip-pill-label">LA Trip:</span>
          <span className="trip-pill-route">
            {pickup?.displayName ?? 'Union Station'} →{' '}
            {dropoff?.displayName ?? 'Santa Monica Pier'}
          </span>
          {activeRoute ? (
            <span className="trip-pill-meta">
              {formatDistanceMiles(activeRoute.distanceMeters)} ·{' '}
              {formatDurationMinutes(activeRoute.durationSeconds)}
            </span>
          ) : null}
        </div>

        <div className="header-status-badge">
          <span
            className={`status-dot ${
              telemetry.phase === 'ARRIVED_AT_DROPOFF'
                ? 'status-dot-done'
                : isSimulationPaused
                  ? 'status-dot-paused'
                  : 'status-dot-live'
            }`}
          />
          <span>
            {isLoadingTrip
              ? 'Calculating trip...'
              : isSimulationPaused
                ? 'Simulation Paused'
                : telemetry.statusLabel}
          </span>
        </div>
      </header>

      <main className="workspace-split">
        <aside className="sidebar-panel">
          {errorMessage ? (
            <div className="inline-alert" role="alert">
              {errorMessage}
            </div>
          ) : null}

          {/* 1. Trip Planner Card */}
          <section className="panel-card" aria-label="Trip Planner">
            <div className="card-header-row">
              <h2 className="card-title">Trip Planner</h2>
              <button
                type="button"
                className="btn-icon-text"
                data-testid="swap-locations-btn"
                onClick={handleSwapLocations}
                disabled={!pickup || !dropoff || isLoadingTrip}
                title="Swap pickup and drop-off locations"
              >
                ⇅ Swap
              </button>
            </div>

            <div className="autocomplete-stack">
              <div className="input-group">
                <span className="input-label">
                  <span className="pin-badge pin-badge-a">A</span> Pickup
                </span>
                <div
                  className="autocomplete-host"
                  data-testid="pickup-autocomplete"
                >
                  <gmp-place-autocomplete
                    ref={pickupAutocompleteRef}
                    description="Pickup location in Los Angeles"
                    placeholder="Enter pickup location in Los Angeles"
                    value={pickupInputText}
                    includedRegionCodes={US_REGION_CODES}
                    locationBias={LA_LOCATION_BIAS}
                    internalUsageAttributionIds={ATTRIBUTION_IDS}
                    style={{ colorScheme: 'light' }}
                    ongmp-select={handlePickupSelect}
                  />
                </div>
              </div>

              <div className="input-group">
                <span className="input-label">
                  <span className="pin-badge pin-badge-b">B</span> Drop-off
                </span>
                <div
                  className="autocomplete-host"
                  data-testid="dropoff-autocomplete"
                >
                  <gmp-place-autocomplete
                    ref={dropoffAutocompleteRef}
                    description="Drop-off destination in Los Angeles"
                    placeholder="Enter drop-off destination in Los Angeles"
                    value={dropoffInputText}
                    includedRegionCodes={US_REGION_CODES}
                    locationBias={LA_LOCATION_BIAS}
                    internalUsageAttributionIds={ATTRIBUTION_IDS}
                    style={{ colorScheme: 'light' }}
                    ongmp-select={handleDropoffSelect}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 2. Fastest vs. Eco-Friendly Route Comparison */}
          <section className="panel-card" aria-label="Route Comparison">
            <div className="card-header-row">
              <h2 className="card-title">Route Comparison</h2>
              <label className="emission-select-wrap">
                <span className="sr-only">Vehicle Emission Type</span>
                <select
                  data-testid="emission-type-select"
                  className="emission-select"
                  value={emissionType}
                  onChange={(e) =>
                    setEmissionType(e.target.value as EmissionType)
                  }
                  aria-label="Vehicle emission type"
                >
                  <option value="GASOLINE">Gasoline</option>
                  <option value="HYBRID">Hybrid</option>
                  <option value="ELECTRIC">Electric (EV)</option>
                </select>
              </label>
            </div>

            <div className="route-options-grid">
              <button
                type="button"
                data-testid="route-option-fastest"
                aria-pressed={selectedRouteKey === 'fastest'}
                className={`route-option-card ${
                  selectedRouteKey === 'fastest' ? 'route-option-active-fast' : ''
                }`}
                onClick={() => setSelectedRouteKey('fastest')}
              >
                <div className="route-option-top">
                  <span className="route-badge route-badge-fast">Fastest</span>
                  <span className="route-duration">
                    {fastestRoute
                      ? formatDurationMinutes(fastestRoute.durationSeconds)
                      : '—'}
                  </span>
                </div>
                <div className="route-option-meta">
                  <span>
                    {fastestRoute
                      ? formatDistanceMiles(fastestRoute.distanceMeters)
                      : 'Calculating...'}
                  </span>
                  <span>
                    {ecoComparison?.fastestFuelLiters !== null &&
                    ecoComparison?.fastestFuelLiters !== undefined
                      ? emissionType === 'ELECTRIC'
                        ? `${(ecoComparison.fastestFuelLiters * 3.1).toFixed(1)} kWh`
                        : `${ecoComparison.fastestFuelLiters.toFixed(2)} L`
                      : 'Traffic-aware'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                data-testid="route-option-eco"
                aria-pressed={selectedRouteKey === 'eco'}
                className={`route-option-card ${
                  selectedRouteKey === 'eco' ? 'route-option-active-eco' : ''
                }`}
                onClick={() => setSelectedRouteKey('eco')}
              >
                <div className="route-option-top">
                  <span className="route-badge route-badge-eco">
                    Eco-Friendly
                  </span>
                  <span className="route-duration">
                    {ecoRoute
                      ? formatDurationMinutes(ecoRoute.durationSeconds)
                      : '—'}
                  </span>
                </div>
                <div className="route-option-meta">
                  <span>
                    {ecoRoute
                      ? formatDistanceMiles(ecoRoute.distanceMeters)
                      : 'Calculating...'}
                  </span>
                  <span>
                    {ecoComparison?.ecoFuelLiters !== null &&
                    ecoComparison?.ecoFuelLiters !== undefined
                      ? emissionType === 'ELECTRIC'
                        ? `${(ecoComparison.ecoFuelLiters * 3.1).toFixed(1)} kWh`
                        : `${ecoComparison.ecoFuelLiters.toFixed(2)} L`
                      : 'Fuel-efficient'}
                  </span>
                </div>
              </button>
            </div>

            <div className="eco-savings-banner" data-testid="eco-savings-banner">
              {ecoComparison ? (
                ecoComparison.fuelSavedLiters > 0.01 ? (
                  <>
                    <strong>
                      Eco route saves{' '}
                      {emissionType === 'ELECTRIC'
                        ? `${ecoComparison.energySavedKwh.toFixed(2)} kWh`
                        : `${ecoComparison.fuelSavedLiters.toFixed(2)} L (${ecoComparison.fuelSavingsPercent.toFixed(1)}%)`}
                    </strong>
                    <span>
                      Est. {ecoComparison.co2SavedKg.toFixed(2)} kg CO₂{' '}
                      {emissionType === 'ELECTRIC' ? 'equiv. ' : ''}saved
                      {ecoComparison.timeDeltaSeconds > 30
                        ? ` · +${Math.round(ecoComparison.timeDeltaSeconds / 60)} min vs fastest`
                        : ' · virtually no time penalty'}
                    </span>
                  </>
                ) : (
                  <>
                    <strong>
                      Fastest route is also the most eco-efficient path
                    </strong>
                    <span>
                      Est. {emissionType.toLowerCase()} usage:{' '}
                      {ecoComparison.ecoFuelLiters !== null
                        ? emissionType === 'ELECTRIC'
                          ? `${(ecoComparison.ecoFuelLiters * 3.1).toFixed(1)} kWh`
                          : `${ecoComparison.ecoFuelLiters.toFixed(2)} L (~${(ecoComparison.ecoFuelLiters * 2.31).toFixed(1)} kg CO₂)`
                        : 'Live telemetry active'}
                    </span>
                  </>
                )
              ) : (
                <span>Computing Routes API fuel &amp; energy telemetry...</span>
              )}
            </div>
          </section>

          {/* 3. Transparent Fare Estimates */}
          <section className="panel-card" aria-label="Fare Estimator">
            <div className="card-header-row">
              <h2 className="card-title">Transparent Fare Estimates</h2>
              <span className="card-caption">
                Based on {selectedRouteKey === 'eco' ? 'Eco' : 'Fastest'} route
              </span>
            </div>

            <div className="fare-tiers-list">
              {fareTiers.map((tier) => {
                const isSelected = selectedFareTier === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    data-testid={`fare-tier-${tier.id}`}
                    aria-pressed={isSelected}
                    className={`fare-tier-card ${
                      isSelected ? 'fare-tier-selected' : ''
                    } ${tier.id === 'green' ? 'fare-tier-green' : ''}`}
                    onClick={() => setSelectedFareTier(tier.id)}
                  >
                    <div className="fare-tier-header">
                      <div>
                        <div className="fare-tier-name-row">
                          <span className="fare-tier-name">{tier.name}</span>
                          <span className="fare-tier-badge">{tier.badge}</span>
                        </div>
                        <p className="fare-tier-subtitle">{tier.subtitle}</p>
                      </div>
                      <span className="fare-tier-price">
                        {formatCurrency(tier.totalFare)}
                      </span>
                    </div>

                    <div className="fare-breakdown-row">
                      <span>Base {formatCurrency(tier.baseFare)}</span>
                      <span>
                        Dist ({tier.distanceMiles.toFixed(1)} mi){' '}
                        {formatCurrency(tier.distanceCharge)}
                      </span>
                      <span>
                        Time ({Math.round(tier.durationMinutes)}m){' '}
                        {formatCurrency(tier.timeCharge)}
                      </span>
                      <span>Fee {formatCurrency(tier.bookingFee)}</span>
                    </div>

                    {tier.ecoCallout ? (
                      <div className="fare-eco-callout">{tier.ecoCallout}</div>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Live Driver Dispatch & ETA Tracker */}
          <section
            className="panel-card"
            aria-label="Live Driver Dispatch"
            data-testid="driver-live-eta"
          >
            <div className="card-header-row">
              <h2 className="card-title">Live Driver Dispatch</h2>
              <span className="dispatch-phase-pill">{telemetry.statusLabel}</span>
            </div>

            {dispatchedDriver ? (
              <div className="driver-summary-box">
                <div className="driver-identity">
                  <div className="driver-avatar" aria-hidden="true">
                    {dispatchedDriver.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')}
                  </div>
                  <div>
                    <div className="driver-name-row">
                      <strong>{dispatchedDriver.name}</strong>
                      <span className="driver-rating">
                        ★ {dispatchedDriver.rating.toFixed(2)}
                      </span>
                    </div>
                    <div className="driver-vehicle-meta">
                      {dispatchedDriver.vehicleYear}{' '}
                      {dispatchedDriver.vehicleModel} ·{' '}
                      <span className="plate-pill">
                        {dispatchedDriver.licensePlate}
                      </span>
                    </div>
                    <div className="driver-matrix-note">
                      Closest of {CANDIDATE_DRIVERS.length} nearby LA vehicles (
                      {dispatchedDriver.neighborhood}
                      {dispatchedMatrixEntry
                        ? ` · ${dispatchedMatrixEntry.etaMinutes} min pickup`
                        : ''}
                      )
                    </div>
                  </div>
                </div>

                <div className="eta-telemetry-grid">
                  <div className="eta-stat">
                    <span className="eta-stat-label">Live ETA</span>
                    <strong className="eta-stat-value">
                      {telemetry.phase === 'ARRIVED_AT_DROPOFF'
                        ? 'Arrived'
                        : formatEtaClock(telemetry.remainingEtaSeconds)}
                    </strong>
                  </div>
                  <div className="eta-stat">
                    <span className="eta-stat-label">Remaining</span>
                    <strong className="eta-stat-value">
                      {telemetry.phase === 'ARRIVED_AT_DROPOFF'
                        ? '0.0 mi'
                        : formatDistanceMiles(telemetry.remainingDistanceMeters)}
                    </strong>
                  </div>
                  <div className="eta-stat">
                    <span className="eta-stat-label">Leg Progress</span>
                    <strong className="eta-stat-value">
                      {telemetry.progressPercent}%
                    </strong>
                  </div>
                </div>

                <div className="progress-track" aria-hidden="true">
                  <div
                    className="progress-fill"
                    style={{ width: `${telemetry.progressPercent}%` }}
                  />
                </div>

                <div className="dispatch-actions-row">
                  <button
                    type="button"
                    data-testid="dispatch-driver-btn"
                    className="btn-primary"
                    onClick={handleDispatchOrRestart}
                    disabled={!approachRoute || isLoadingTrip}
                  >
                    {telemetry.phase === 'IDLE'
                      ? 'Dispatch Driver'
                      : 'Restart Dispatch'}
                  </button>
                  <button
                    type="button"
                    data-testid="toggle-simulation-btn"
                    className="btn-secondary"
                    onClick={handleToggleSimulation}
                    disabled={
                      simulationRunId === 0 ||
                      telemetry.phase === 'ARRIVED_AT_DROPOFF'
                    }
                  >
                    {isSimulationPaused ? 'Resume Live ETA' : 'Pause'}
                  </button>
                </div>
              </div>
            ) : (
              <p className="loading-note">
                Evaluating nearby candidate drivers via Route Matrix...
              </p>
            )}
          </section>
        </aside>

        <RideshareMap
          pickup={pickup}
          dropoff={dropoff}
          fastestRoute={fastestRoute}
          ecoRoute={ecoRoute}
          selectedRouteKey={selectedRouteKey}
          isSamePhysicalRoute={Boolean(ecoComparison?.isSamePhysicalRoute)}
          candidateDrivers={CANDIDATE_DRIVERS}
          driverMatrix={driverMatrix}
          dispatchedDriver={dispatchedDriver}
          approachRoute={approachRoute}
          simulationRunId={simulationRunId}
          isSimulationPaused={isSimulationPaused}
          onTelemetryUpdate={handleTelemetryUpdate}
        />
      </main>
    </div>
  );
}

export function RideshareWorkspace({ hasApiKey }: { hasApiKey: boolean }) {
  if (!hasApiKey) {
    return (
      <div className="app-shell">
        <header className="top-header">
          <div className="brand-group">
            <div className="brand-mark" aria-hidden="true">
              M
            </div>
            <div>
              <h1 className="brand-title">MetroRide LA</h1>
              <p className="brand-subtitle">
                Rideshare Dispatch &amp; Eco Fare Studio
              </p>
            </div>
          </div>
          <div className="header-status-badge">API Key Required</div>
        </header>
        <main className="missing-key-shell">
          <div className="error-boundary-card">
            <h2>Configure Your Google Maps Platform API Key</h2>
            <p>
              Set <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in{' '}
              <code>.env.local</code> to activate Los Angeles Places
              Autocomplete, Routes API v2 eco comparison, Route Matrix driver
              selection, and live AdvancedMarkerElement tracking.
            </p>
            <p className="error-hint">
              Need a free prototyping key with no billing account? Get a Maps
              Demo Key at{' '}
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                target="_blank"
                rel="noreferrer"
              >
                mapsplatform.google.com/maps-demo-key
              </a>
              .
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <MapsErrorBoundary>
      <MapsLibraryLoader
        libraries={MAP_LIBRARIES}
        fallback={
          <div className="app-shell">
            <header className="top-header">
              <div className="brand-group">
                <div className="brand-mark" aria-hidden="true">
                  M
                </div>
                <div>
                  <h1 className="brand-title">MetroRide LA</h1>
                  <p className="brand-subtitle">
                    Rideshare Dispatch &amp; Eco Fare Studio
                  </p>
                </div>
              </div>
              <div className="header-status-badge">Loading Maps SDK...</div>
            </header>
            <main className="workspace-split">
              <aside className="sidebar-panel">
                <div className="panel-card">
                  <p className="loading-note">
                    Loading Google Maps Platform libraries...
                  </p>
                </div>
              </aside>
              <div className="map-pane map-loading-skeleton">
                <span>Initializing Interactive Los Angeles Map...</span>
              </div>
            </main>
          </div>
        }
      >
        <RideshareWorkspaceInner />
      </MapsLibraryLoader>
    </MapsErrorBoundary>
  );
}
