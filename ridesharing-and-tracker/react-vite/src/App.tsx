import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  MapsLibraryLoader,
  MapsSetup,
  useMapsLibrary,
} from '@googlemaps/react';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { RideshareHeader } from './components/RideshareHeader';
import { RideshareMap } from './components/RideshareMap';
import { TripSidebar } from './components/TripSidebar';
import {
  CANDIDATE_DRIVERS,
  SEED_DROPOFF_QUERY,
  SEED_PICKUP_QUERY,
  calculateEcoSavings,
  calculateFareEstimates,
  computeDualTripRoutes,
  evaluateClosestDriverAndApproach,
  interpolateAlongPath,
  resolvePlaceByQuery,
} from './services/rideshareApi';
import type {
  CandidateDriver,
  ComputedRouteOption,
  DriverSimulationState,
  EmissionType,
  FareTierId,
  ResolvedPlace,
  RouteVariant,
} from './types/rideshare';

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';

const MAPS_OPTIONS = {
  key: API_KEY,
  v: 'weekly',
  solutionChannel: 'gmp_git_agentsamples_v1.0.0',
  language: 'en',
  region: 'US',
};

const LIBRARIES: (keyof google.maps.ImportLibraryMap)[] = [
  'core',
  'maps',
  'marker',
  'places',
  'routes',
  'geometry',
];

const EMPTY_SIMULATION: DriverSimulationState = {
  phase: 'idle',
  isPaused: false,
  dispatchedDriver: null,
  approachPath: [],
  approachDurationSeconds: 0,
  approachDistanceMeters: 0,
  tripPath: [],
  tripDurationSeconds: 0,
  tripDistanceMeters: 0,
  currentPosition: null,
  currentHeading: 0,
  remainingEtaSeconds: 0,
  remainingDistanceMeters: 0,
  progressPercent: 0,
};

function RideshareWorkspace() {
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const geometryLib = useMapsLibrary('geometry');

  const placesLibRef = useRef(placesLib);
  const routesLibRef = useRef(routesLib);
  const geometryLibRef = useRef(geometryLib);
  placesLibRef.current = placesLib;
  routesLibRef.current = routesLib;
  geometryLibRef.current = geometryLib;

  const [pickup, setPickup] = useState<ResolvedPlace | null>(null);
  const [dropoff, setDropoff] = useState<ResolvedPlace | null>(null);
  const [emissionType, setEmissionType] = useState<EmissionType>('HYBRID');
  const [selectedRouteVariant, setSelectedRouteVariant] =
    useState<RouteVariant>('eco');
  const [selectedFareTier, setSelectedFareTier] = useState<FareTierId>('green');

  const [fastestRoute, setFastestRoute] = useState<ComputedRouteOption | null>(
    null,
  );
  const [ecoRoute, setEcoRoute] = useState<ComputedRouteOption | null>(null);
  const [candidateDrivers, setCandidateDrivers] =
    useState<CandidateDriver[]>(CANDIDATE_DRIVERS);
  const [simulation, setSimulation] =
    useState<DriverSimulationState>(EMPTY_SIMULATION);

  const [isLoadingRoutes, setIsLoadingRoutes] = useState<boolean>(true);
  const [routeError, setRouteError] = useState<string | null>(null);

  const driverMarkerRef =
    useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const driverArrowRef = useRef<HTMLDivElement | null>(null);

  const didSeedRef = useRef(false);
  const requestCounterRef = useRef(0);

  // Simulation timing refs for smooth 60fps animation without camera resets
  const simMetaRef = useRef<{
    active: boolean;
    paused: boolean;
    runId: number;
    phase: DriverSimulationState['phase'];
    elapsedMs: number;
    approachAnimMs: number;
    dwellAnimMs: number;
    tripAnimMs: number;
    approachPath: DriverSimulationState['approachPath'];
    approachDurationSeconds: number;
    approachDistanceMeters: number;
    tripPath: DriverSimulationState['tripPath'];
    tripDurationSeconds: number;
    tripDistanceMeters: number;
    dispatchedDriver: CandidateDriver | null;
  }>({
    active: false,
    paused: false,
    runId: 0,
    phase: 'idle',
    elapsedMs: 0,
    approachAnimMs: 14_000,
    dwellAnimMs: 1_500,
    tripAnimMs: 24_000,
    approachPath: [],
    approachDurationSeconds: 0,
    approachDistanceMeters: 0,
    tripPath: [],
    tripDurationSeconds: 0,
    tripDistanceMeters: 0,
    dispatchedDriver: null,
  });

  // 1. Pre-seed Los Angeles pickup & drop-off via Places API (New)
  useEffect(() => {
    if (didSeedRef.current) return;
    didSeedRef.current = true;

    let cancelled = false;
    (async () => {
      try {
        const [resolvedPickup, resolvedDropoff] = await Promise.all([
          resolvePlaceByQuery(SEED_PICKUP_QUERY, placesLibRef.current),
          resolvePlaceByQuery(SEED_DROPOFF_QUERY, placesLibRef.current),
        ]);
        if (cancelled) return;
        setPickup(resolvedPickup);
        setDropoff(resolvedDropoff);
      } catch (err) {
        if (cancelled) return;
        setRouteError(
          err instanceof Error
            ? err.message
            : 'Unable to resolve initial Los Angeles locations.',
        );
        setIsLoadingRoutes(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const startDriverDispatch = useCallback(
    (
      driver: CandidateDriver,
      approach: ComputedRouteOption,
      trip: ComputedRouteOption,
    ) => {
      const firstPos = approach.path[0] ?? driver.location;
      const initialInterp = interpolateAlongPath(
        approach.path,
        0,
        geometryLibRef.current,
      );

      const nextRunId = simMetaRef.current.runId + 1;
      simMetaRef.current = {
        active: true,
        paused: false,
        runId: nextRunId,
        phase: 'approaching_pickup',
        elapsedMs: 0,
        approachAnimMs: 14_000,
        dwellAnimMs: 1_500,
        tripAnimMs: 24_000,
        approachPath: approach.path,
        approachDurationSeconds: approach.durationSeconds,
        approachDistanceMeters: approach.distanceMeters,
        tripPath: trip.path,
        tripDurationSeconds: trip.durationSeconds,
        tripDistanceMeters: trip.distanceMeters,
        dispatchedDriver: driver,
      };

      setSimulation({
        phase: 'approaching_pickup',
        isPaused: false,
        dispatchedDriver: driver,
        approachPath: approach.path,
        approachDurationSeconds: approach.durationSeconds,
        approachDistanceMeters: approach.distanceMeters,
        tripPath: trip.path,
        tripDurationSeconds: trip.durationSeconds,
        tripDistanceMeters: trip.distanceMeters,
        currentPosition: firstPos,
        currentHeading: initialInterp.heading,
        remainingEtaSeconds: approach.durationSeconds,
        remainingDistanceMeters: approach.distanceMeters,
        progressPercent: 0,
      });
    },
    [],
  );

  // 2. Compute dual Fastest vs. Eco-Friendly routes + candidate driver Route Matrix on primitive deps
  const pickupKey = pickup
    ? `${pickup.id}:${pickup.location.lat.toFixed(5)},${pickup.location.lng.toFixed(5)}`
    : '';
  const dropoffKey = dropoff
    ? `${dropoff.id}:${dropoff.location.lat.toFixed(5)},${dropoff.location.lng.toFixed(5)}`
    : '';

  const selectedRouteVariantRef = useRef(selectedRouteVariant);
  selectedRouteVariantRef.current = selectedRouteVariant;

  useEffect(() => {
    if (!pickup || !dropoff) return;
    const reqId = ++requestCounterRef.current;
    setIsLoadingRoutes(true);
    setRouteError(null);

    (async () => {
      try {
        const [dualRoutes, driverEval] = await Promise.all([
          computeDualTripRoutes(
            pickup.location,
            dropoff.location,
            emissionType,
            routesLibRef.current,
            geometryLibRef.current,
          ),
          evaluateClosestDriverAndApproach(
            CANDIDATE_DRIVERS,
            pickup.location,
            routesLibRef.current,
            geometryLibRef.current,
          ),
        ]);

        if (reqId !== requestCounterRef.current) return;

        setFastestRoute(dualRoutes.fastest);
        setEcoRoute(dualRoutes.eco);
        setCandidateDrivers(driverEval.evaluatedDrivers);

        const activeTrip =
          selectedRouteVariantRef.current === 'eco'
            ? dualRoutes.eco
            : dualRoutes.fastest;
        startDriverDispatch(
          driverEval.closestDriver,
          driverEval.approachRoute,
          activeTrip,
        );
      } catch (err) {
        if (reqId !== requestCounterRef.current) return;
        setRouteError(
          err instanceof Error
            ? err.message
            : 'Route calculation failed. Check your API key and enabled APIs.',
        );
      } finally {
        if (reqId === requestCounterRef.current) {
          setIsLoadingRoutes(false);
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickupKey, dropoffKey, emissionType, startDriverDispatch]);

  // Update active trip path in simulation when user toggles Fastest vs. Eco route
  useEffect(() => {
    const chosen = selectedRouteVariant === 'eco' ? ecoRoute : fastestRoute;
    if (!chosen) return;
    simMetaRef.current.tripPath = chosen.path;
    simMetaRef.current.tripDurationSeconds = chosen.durationSeconds;
    simMetaRef.current.tripDistanceMeters = chosen.distanceMeters;
  }, [selectedRouteVariant, fastestRoute, ecoRoute]);

  // 3. Smooth 60fps requestAnimationFrame loop for driver marker + periodic ETA state sync
  useEffect(() => {
    let rafId = 0;
    let lastFrameTime = performance.now();
    let lastStateSyncTime = 0;

    const tick = (now: number) => {
      const dt = Math.min(100, now - lastFrameTime);
      lastFrameTime = now;

      const meta = simMetaRef.current;
      if (meta.active && !meta.paused && meta.phase !== 'completed') {
        meta.elapsedMs += dt;

        const { approachAnimMs, dwellAnimMs, tripAnimMs } = meta;
        const totalAnimMs = approachAnimMs + dwellAnimMs + tripAnimMs;

        let nextPhase: DriverSimulationState['phase'] = 'approaching_pickup';
        let pos = meta.dispatchedDriver?.location ?? null;
        let heading = 0;
        let remainingEtaSeconds = 0;
        let remainingDistanceMeters = 0;
        let progressPercent = 0;

        if (meta.elapsedMs < approachAnimMs) {
          nextPhase = 'approaching_pickup';
          const frac = meta.elapsedMs / approachAnimMs;
          const interp = interpolateAlongPath(
            meta.approachPath,
            frac,
            geometryLibRef.current,
          );
          pos = interp.position;
          heading = interp.heading;
          remainingEtaSeconds = Math.max(
            1,
            Math.round(meta.approachDurationSeconds * (1 - frac)),
          );
          remainingDistanceMeters = Math.max(
            0,
            Math.round(meta.approachDistanceMeters * (1 - frac)),
          );
          progressPercent = Math.round((meta.elapsedMs / totalAnimMs) * 100);
        } else if (meta.elapsedMs < approachAnimMs + dwellAnimMs) {
          nextPhase = 'arrived_pickup';
          const interp = interpolateAlongPath(
            meta.approachPath,
            1,
            geometryLibRef.current,
          );
          pos = interp.position;
          heading = interp.heading;
          remainingEtaSeconds = 0;
          remainingDistanceMeters = 0;
          progressPercent = Math.round((meta.elapsedMs / totalAnimMs) * 100);
        } else if (meta.elapsedMs < totalAnimMs) {
          nextPhase = 'en_route_dropoff';
          const tripElapsed = meta.elapsedMs - (approachAnimMs + dwellAnimMs);
          const frac = tripElapsed / tripAnimMs;
          const interp = interpolateAlongPath(
            meta.tripPath,
            frac,
            geometryLibRef.current,
          );
          pos = interp.position;
          heading = interp.heading;
          remainingEtaSeconds = Math.max(
            1,
            Math.round(meta.tripDurationSeconds * (1 - frac)),
          );
          remainingDistanceMeters = Math.max(
            0,
            Math.round(meta.tripDistanceMeters * (1 - frac)),
          );
          progressPercent = Math.round((meta.elapsedMs / totalAnimMs) * 100);
        } else {
          nextPhase = 'completed';
          const interp = interpolateAlongPath(
            meta.tripPath,
            1,
            geometryLibRef.current,
          );
          pos = interp.position;
          heading = interp.heading;
          remainingEtaSeconds = 0;
          remainingDistanceMeters = 0;
          progressPercent = 100;
          meta.active = false;
        }

        const phaseChanged = meta.phase !== nextPhase;
        meta.phase = nextPhase;

        // Direct DOM mutation for 60fps smooth gliding without full React tree re-renders
        if (pos && driverMarkerRef.current) {
          driverMarkerRef.current.position = pos;
        }
        if (driverArrowRef.current) {
          driverArrowRef.current.style.transform = `rotate(${heading}deg)`;
        }

        if (phaseChanged || now - lastStateSyncTime >= 250 || nextPhase === 'completed') {
          lastStateSyncTime = now;
          setSimulation((prev) => ({
            ...prev,
            phase: nextPhase,
            currentPosition: pos ?? prev.currentPosition,
            currentHeading: heading,
            remainingEtaSeconds,
            remainingDistanceMeters,
            progressPercent,
          }));
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleSwapLocations = useCallback(() => {
    if (!pickup || !dropoff) return;
    const prevPickup = pickup;
    const prevDropoff = dropoff;
    setPickup(prevDropoff);
    setDropoff(prevPickup);
  }, [pickup, dropoff]);

  const handleDispatchDriver = useCallback(() => {
    const closest = candidateDrivers[0];
    const trip =
      (selectedRouteVariant === 'eco' ? ecoRoute : fastestRoute) ?? fastestRoute;
    if (!closest || !trip) return;

    startDriverDispatch(
      closest,
      {
        variant: 'fastest',
        routeLabels: [],
        distanceMeters:
          simulation.approachDistanceMeters || closest.matrixDistanceMeters || 1500,
        durationSeconds:
          simulation.approachDurationSeconds || closest.matrixDurationSeconds || 180,
        staticDurationSeconds:
          simulation.approachDurationSeconds || closest.matrixDurationSeconds || 180,
        encodedPolyline: '',
        path:
          simulation.approachPath.length > 1
            ? simulation.approachPath
            : [closest.location, pickup?.location ?? closest.location],
        fuelConsumptionMicroliters: null,
        distanceText: '',
        durationText: '',
      },
      trip,
    );
  }, [
    candidateDrivers,
    selectedRouteVariant,
    ecoRoute,
    fastestRoute,
    startDriverDispatch,
    simulation.approachDistanceMeters,
    simulation.approachDurationSeconds,
    simulation.approachPath,
    pickup,
  ]);

  const handleToggleSimulation = useCallback(() => {
    const nextPaused = !simMetaRef.current.paused;
    simMetaRef.current.paused = nextPaused;
    setSimulation((prev) => ({ ...prev, isPaused: nextPaused }));
  }, []);

  const handleSelectFareTier = useCallback((tier: FareTierId) => {
    setSelectedFareTier(tier);
    if (tier === 'green') {
      setSelectedRouteVariant('eco');
      setEmissionType('ELECTRIC');
    }
  }, []);

  const activeRoute = useMemo(() => {
    if (selectedRouteVariant === 'eco' && ecoRoute) return ecoRoute;
    return fastestRoute ?? ecoRoute;
  }, [selectedRouteVariant, ecoRoute, fastestRoute]);

  const ecoSavings = useMemo(() => {
    if (!fastestRoute || !ecoRoute) return null;
    return calculateEcoSavings(fastestRoute, ecoRoute, emissionType);
  }, [fastestRoute, ecoRoute, emissionType]);

  const fares = useMemo(() => {
    if (!activeRoute || !ecoSavings) return [];
    const pickupEta =
      candidateDrivers[0]?.matrixDurationSeconds ??
      simulation.approachDurationSeconds ??
      240;
    return calculateFareEstimates(activeRoute, ecoSavings, pickupEta);
  }, [
    activeRoute,
    ecoSavings,
    candidateDrivers,
    simulation.approachDurationSeconds,
  ]);

  return (
    <div className="app-shell">
      <RideshareHeader
        pickup={pickup}
        dropoff={dropoff}
        selectedRouteVariant={selectedRouteVariant}
        dispatchPhase={simulation.phase}
        hasApiKey={Boolean(API_KEY)}
      />

      <main className="workspace">
        <TripSidebar
          pickup={pickup}
          dropoff={dropoff}
          onPickupSelect={setPickup}
          onDropoffSelect={setDropoff}
          onSwapLocations={handleSwapLocations}
          emissionType={emissionType}
          onEmissionTypeChange={setEmissionType}
          fastestRoute={fastestRoute}
          ecoRoute={ecoRoute}
          selectedRouteVariant={selectedRouteVariant}
          onSelectRouteVariant={setSelectedRouteVariant}
          ecoSavings={ecoSavings}
          fares={fares}
          selectedFareTier={selectedFareTier}
          onSelectFareTier={handleSelectFareTier}
          candidateDrivers={candidateDrivers}
          simulation={simulation}
          onDispatchDriver={handleDispatchDriver}
          onToggleSimulation={handleToggleSimulation}
          isLoadingRoutes={isLoadingRoutes}
          routeError={routeError}
        />

        <RideshareMap
          pickup={pickup}
          dropoff={dropoff}
          fastestRoute={fastestRoute}
          ecoRoute={ecoRoute}
          selectedRouteVariant={selectedRouteVariant}
          candidateDrivers={candidateDrivers}
          simulation={simulation}
          driverMarkerRef={driverMarkerRef}
          driverArrowRef={driverArrowRef}
        />
      </main>
    </div>
  );
}

export function App() {
  return (
    <>
      <MapsSetup options={MAPS_OPTIONS} />
      <MapsErrorBoundary>
        <MapsLibraryLoader
          libraries={LIBRARIES}
          fallback={
            <div className="app-loading-shell">
              <div className="app-loading-card">
                Loading Los Angeles Rideshare &amp; Dispatch Map...
              </div>
            </div>
          }
        >
          <RideshareWorkspace />
        </MapsLibraryLoader>
      </MapsErrorBoundary>
    </>
  );
}

export default App;
