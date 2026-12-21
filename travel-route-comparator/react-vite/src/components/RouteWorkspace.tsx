import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibraries } from '@googlemaps/react';
import { MODE_META, ROUTE_PALETTE, TRAVEL_MODES_ORDER } from '../constants/maps';
import { fetchElevationProfileAlongPath } from '../services/elevation';
import { resolveSeededEndpoints } from '../services/places';
import { computeModeRoutes } from '../services/routes';
import type {
  ElevationProfileSummary,
  ElevationSamplePoint,
  ModeRoutesResult,
  PlaceEndpoint,
  RouteModifiersState,
  TravelModeKey,
} from '../types/routing';
import { ElevationProfilePanel } from './ElevationProfilePanel';
import { HeaderBar } from './HeaderBar';
import { RouteMapView } from './RouteMapView';
import { SidebarControls } from './SidebarControls';

const INITIAL_MODE_RESULTS: Record<TravelModeKey, ModeRoutesResult> = {
  DRIVING: { status: 'idle', routes: [] },
  BICYCLING: { status: 'idle', routes: [] },
  WALKING: { status: 'idle', routes: [] },
  TRANSIT: { status: 'idle', routes: [] },
};

const INITIAL_MODIFIERS: RouteModifiersState = {
  avoidTolls: false,
  avoidHighways: false,
  ecoFriendly: true,
};

export function RouteWorkspace() {
  const [coreLib, mapsLib, markerLib, placesLib, routesLib, elevationLib] =
    useMapsLibraries([
      'core',
      'maps',
      'marker',
      'places',
      'routes',
      'elevation',
    ]);

  // Keep references to loaded libraries cleanly in scope
  void coreLib;
  void mapsLib;
  void markerLib;

  const { Place } = placesLib;
  const { Route } = routesLib;
  const { ElevationService } = elevationLib;

  const [origin, setOrigin] = useState<PlaceEndpoint | null>(null);
  const [destination, setDestination] = useState<PlaceEndpoint | null>(null);
  const [isResolvingEndpoints, setIsResolvingEndpoints] = useState(true);
  const [endpointError, setEndpointError] = useState<string | null>(null);

  const [activeMode, setActiveMode] = useState<TravelModeKey>('BICYCLING');
  const [modifiers, setModifiers] =
    useState<RouteModifiersState>(INITIAL_MODIFIERS);
  const [modeResults, setModeResults] =
    useState<Record<TravelModeKey, ModeRoutesResult>>(INITIAL_MODE_RESULTS);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);

  const [elevationStatus, setElevationStatus] = useState<
    'idle' | 'loading' | 'success' | 'error'
  >('idle');
  const [elevationError, setElevationError] = useState<string | undefined>(
    undefined,
  );
  const [elevationProfile, setElevationProfile] =
    useState<ElevationProfileSummary | null>(null);
  const [hoveredSample, setHoveredSample] =
    useState<ElevationSamplePoint | null>(null);

  // Share seeded Places lookup promise across React <StrictMode> remounts
  const seedPromiseRef = useRef<Promise<{
    origin: PlaceEndpoint;
    destination: PlaceEndpoint;
  }> | null>(null);
  const routeSeqRef = useRef(0);
  const prevEndpointsKeyRef = useRef<string>('');
  const elevSeqRef = useRef(0);

  // 1. Resolve seeded Denver Union Station & Chautauqua Park via Places API (New)
  useEffect(() => {
    let cancelled = false;
    if (!seedPromiseRef.current) {
      seedPromiseRef.current = resolveSeededEndpoints(Place);
    }

    setIsResolvingEndpoints(true);
    seedPromiseRef.current
      .then((resolved) => {
        if (cancelled) return;
        setOrigin(resolved.origin);
        setDestination(resolved.destination);
        setEndpointError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setEndpointError(
          err instanceof Error
            ? err.message
            : 'Failed to resolve default Denver and Boulder locations.',
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsResolvingEndpoints(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [Place]);

  // Primitive keys to prevent object-identity re-fetch loops
  const endpointsKey =
    origin && destination
      ? `${origin.location.lat.toFixed(6)},${origin.location.lng.toFixed(6)}|${destination.location.lat.toFixed(6)},${destination.location.lng.toFixed(6)}`
      : '';
  const modifiersKey = `${modifiers.avoidTolls}|${modifiers.avoidHighways}|${modifiers.ecoFriendly}`;

  // 2. Compute live routes across travel modes whenever endpoints or modifiers change
  useEffect(() => {
    if (!origin || !destination || !endpointsKey) return;

    const endpointsChanged = prevEndpointsKeyRef.current !== endpointsKey;
    prevEndpointsKeyRef.current = endpointsKey;

    const modesToFetch: TravelModeKey[] = endpointsChanged
      ? TRAVEL_MODES_ORDER
      : ['DRIVING'];

    const currentSeq = ++routeSeqRef.current;

    setModeResults((prev) => {
      const next = { ...prev };
      for (const m of modesToFetch) {
        next[m] = { ...prev[m], status: 'loading', error: undefined };
      }
      return next;
    });

    if (endpointsChanged) {
      setSelectedRouteIndex(0);
    }

    void Promise.allSettled(
      modesToFetch.map(async (mode) => {
        const routes = await computeModeRoutes(
          Route,
          origin,
          destination,
          mode,
          modifiers,
        );
        return { mode, routes };
      }),
    ).then((settled) => {
      if (routeSeqRef.current !== currentSeq) return;
      setModeResults((prev) => {
        const next = { ...prev };
        settled.forEach((outcome, i) => {
          const mode = modesToFetch[i];
          if (outcome.status === 'fulfilled') {
            next[mode] = {
              status: 'success',
              routes: outcome.value.routes,
            };
          } else {
            next[mode] = {
              status: 'error',
              routes: [],
              error:
                outcome.reason instanceof Error
                  ? outcome.reason.message
                  : `Unable to compute ${mode.toLowerCase()} routes.`,
            };
          }
        });
        return next;
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Route, endpointsKey, modifiersKey]);

  const activeRoutes = modeResults[activeMode].routes;
  const safeSelectedIndex =
    selectedRouteIndex < activeRoutes.length ? selectedRouteIndex : 0;
  const selectedRoute = activeRoutes[safeSelectedIndex] ?? null;

  // 3. Query Elevation API along active Cycling or Walking route path
  const elevationPathKey =
    MODE_META[activeMode].supportsElevation && selectedRoute
      ? `${activeMode}|${safeSelectedIndex}|${selectedRoute.distanceMeters}|${selectedRoute.path.length}`
      : '';

  useEffect(() => {
    setHoveredSample(null);

    if (
      !MODE_META[activeMode].supportsElevation ||
      !selectedRoute ||
      selectedRoute.path.length < 2
    ) {
      setElevationStatus('idle');
      setElevationProfile(null);
      setElevationError(undefined);
      return;
    }

    const currentSeq = ++elevSeqRef.current;
    setElevationStatus('loading');
    setElevationError(undefined);

    void fetchElevationProfileAlongPath(ElevationService, selectedRoute.path)
      .then((summary) => {
        if (elevSeqRef.current !== currentSeq) return;
        setElevationProfile(summary);
        setElevationStatus('success');
      })
      .catch((err: unknown) => {
        if (elevSeqRef.current !== currentSeq) return;
        setElevationProfile(null);
        setElevationStatus('error');
        setElevationError(
          err instanceof Error
            ? err.message
            : 'Elevation API request failed for this route.',
        );
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ElevationService, elevationPathKey]);

  const handleOriginChange = useCallback((endpoint: PlaceEndpoint) => {
    setOrigin(endpoint);
    setSelectedRouteIndex(0);
  }, []);

  const handleDestinationChange = useCallback((endpoint: PlaceEndpoint) => {
    setDestination(endpoint);
    setSelectedRouteIndex(0);
  }, []);

  const handleSwapLocations = useCallback(() => {
    setOrigin((prevOrigin) => {
      setDestination(prevOrigin);
      return destination;
    });
    setSelectedRouteIndex(0);
  }, [destination]);

  const handleModeChange = useCallback((mode: TravelModeKey) => {
    setActiveMode(mode);
    setSelectedRouteIndex(0);
    setHoveredSample(null);
  }, []);

  const handleToggleModifier = useCallback((key: keyof RouteModifiersState) => {
    setModifiers((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }, []);

  const handleSelectRoute = useCallback((index: number) => {
    setSelectedRouteIndex(index);
    setHoveredSample(null);
  }, []);

  const handleSwitchToCycling = useCallback(() => {
    setActiveMode('BICYCLING');
    setSelectedRouteIndex(0);
  }, []);

  const activeRouteColor = useMemo(
    () => selectedRoute?.color ?? ROUTE_PALETTE[0],
    [selectedRoute],
  );

  return (
    <div className="app-shell">
      <HeaderBar
        activeMode={activeMode}
        selectedRoute={selectedRoute}
        elevationProfile={elevationProfile}
      />

      {endpointError && (
        <div className="global-error-strip" role="alert">
          {endpointError}
        </div>
      )}

      <main className="workspace-split">
        <SidebarControls
          origin={origin}
          destination={destination}
          isResolvingEndpoints={isResolvingEndpoints}
          activeMode={activeMode}
          modifiers={modifiers}
          modeResults={modeResults}
          selectedRouteIndex={safeSelectedIndex}
          onOriginChange={handleOriginChange}
          onDestinationChange={handleDestinationChange}
          onSwapLocations={handleSwapLocations}
          onModeChange={handleModeChange}
          onToggleModifier={handleToggleModifier}
          onSelectRoute={handleSelectRoute}
        />

        <div className="map-and-chart-pane">
          <RouteMapView
            origin={origin}
            destination={destination}
            activeMode={activeMode}
            routes={activeRoutes}
            selectedRouteIndex={safeSelectedIndex}
            hoveredSample={hoveredSample}
            onSelectRoute={handleSelectRoute}
          />

          <ElevationProfilePanel
            activeMode={activeMode}
            status={elevationStatus}
            error={elevationError}
            profile={elevationProfile}
            routeColor={activeRouteColor}
            hoveredSample={hoveredSample}
            onHoverSample={setHoveredSample}
            onSwitchToCycling={handleSwitchToCycling}
          />
        </div>
      </main>
    </div>
  );
}
