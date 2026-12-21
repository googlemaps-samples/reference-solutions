import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import { Layers, Radio, ShieldAlert, Truck } from 'lucide-react';
import { FleetMapCanvas } from './components/FleetMapCanvas';
import { FleetSidebar } from './components/FleetSidebar';
import { PlaceAutocompleteInput } from './components/PlaceAutocompleteInput';
import {
  CENTRAL_DEPOT_HUB,
  INITIAL_FLEET_VEHICLES,
} from './data/dallasFleetData';
import {
  computeHubTravelMatrix,
  computeMultiStopDispatchRoute,
  discoverDallasLogisticsHubs,
  snapVehicleTraceToRoads,
} from './services/gmpLogisticsService';
import type {
  ActiveSelection,
  DispatchRouteSummary,
  FleetVehicle,
  LogisticsHub,
  MatrixEntry,
  SnappedRoadTrace,
  StatusFilter,
} from './types/logistics';

const API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const HAS_VALID_API_KEY =
  API_KEY.length > 0 && API_KEY !== 'your_google_maps_api_key_here';

const LIBRARIES: string[] = [
  'core',
  'maps',
  'marker',
  'places',
  'routes',
  'geometry',
];

function DispatchConsole() {
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const geometryLib = useMapsLibrary('geometry');

  const [vehicles] = useState<FleetVehicle[]>(INITIAL_FLEET_VEHICLES);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [inspectedVehicleId, setInspectedVehicleId] = useState<string>(
    INITIAL_FLEET_VEHICLES[0].id
  );
  const [selection, setSelection] = useState<ActiveSelection>({
    kind: 'vehicle',
    id: INITIAL_FLEET_VEHICLES[0].id,
  });

  const [showTrafficLayer, setShowTrafficLayer] = useState<boolean>(false);
  const [showSnappedRoad, setShowSnappedRoad] = useState<boolean>(true);

  const [snappedCache, setSnappedCache] = useState<
    Record<string, SnappedRoadTrace>
  >({});
  const [isSnapping, setIsSnapping] = useState<boolean>(false);
  const [snapError, setSnapError] = useState<string | null>(null);

  const [hubs, setHubs] = useState<LogisticsHub[]>([]);
  const [isDiscoveringHubs, setIsDiscoveringHubs] = useState<boolean>(true);
  const [hubDiscoveryError, setHubDiscoveryError] = useState<string | null>(
    null
  );

  const [optimizeWaypoints, setOptimizeWaypoints] = useState<boolean>(true);
  const [dispatchRoute, setDispatchRoute] =
    useState<DispatchRouteSummary | null>(null);
  const [matrixEntries, setMatrixEntries] = useState<MatrixEntry[]>([]);
  const [isComputingDispatch, setIsComputingDispatch] =
    useState<boolean>(false);
  const [dispatchError, setDispatchError] = useState<string | null>(null);

  // Refs to keep StrictMode mounts and async requests race-free and loop-free
  const hubDiscoveryInFlightRef = useRef<Promise<LogisticsHub[]> | null>(null);
  const hubDiscoveryDoneRef = useRef<boolean>(false);

  const snapInFlightRef = useRef<{
    key: string;
    promise: Promise<SnappedRoadTrace>;
  } | null>(null);
  const snapAttemptedKeysRef = useRef<Record<string, boolean>>({});

  const dispatchInFlightRef = useRef<{
    key: string;
    promise: Promise<{
      route: DispatchRouteSummary;
      matrix: MatrixEntry[];
    }>;
  } | null>(null);
  const lastAutoDispatchKeyRef = useRef<string>('');

  const statusCounts = useMemo(() => {
    const counts = { ALL: vehicles.length, EN_ROUTE: 0, DELAYED: 0, IDLE: 0 };
    vehicles.forEach((v) => {
      counts[v.status] += 1;
    });
    return counts;
  }, [vehicles]);

  const filteredVehicles = useMemo(() => {
    if (statusFilter === 'ALL') return vehicles;
    return vehicles.filter((v) => v.status === statusFilter);
  }, [vehicles, statusFilter]);

  const inspectedVehicle = useMemo(() => {
    return (
      vehicles.find((v) => v.id === inspectedVehicleId) ??
      filteredVehicles[0] ??
      vehicles[0] ??
      null
    );
  }, [vehicles, inspectedVehicleId, filteredVehicles]);

  const activeSnappedTrace = inspectedVehicle
    ? snappedCache[inspectedVehicle.id] ?? null
    : null;

  // 1. Live Places API (New) hub discovery on load
  useEffect(() => {
    if (!placesLib || hubDiscoveryDoneRef.current) return;

    let cancelled = false;
    setIsDiscoveringHubs(true);

    if (!hubDiscoveryInFlightRef.current) {
      hubDiscoveryInFlightRef.current = discoverDallasLogisticsHubs(placesLib);
    }

    hubDiscoveryInFlightRef.current
      .then((discovered) => {
        if (cancelled) return;
        hubDiscoveryDoneRef.current = true;
        setHubs(discovered);
        setHubDiscoveryError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        hubDiscoveryDoneRef.current = true;
        setHubDiscoveryError(
          err instanceof Error
            ? err.message
            : 'Unable to discover Dallas logistics hubs.'
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsDiscoveringHubs(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib]);

  // 2. Roads API Snap-to-Roads for the active inspected vehicle
  const activeVehicleId = inspectedVehicle?.id ?? '';
  useEffect(() => {
    if (!showSnappedRoad || !activeVehicleId) return;
    if (snappedCache[activeVehicleId] || snapAttemptedKeysRef.current[activeVehicleId]) {
      return;
    }

    const targetVehicle = vehicles.find((v) => v.id === activeVehicleId);
    if (!targetVehicle || targetVehicle.rawBreadcrumbs.length < 2) return;

    let cancelled = false;
    setIsSnapping(true);
    setSnapError(null);

    if (snapInFlightRef.current?.key !== activeVehicleId) {
      snapInFlightRef.current = {
        key: activeVehicleId,
        promise: snapVehicleTraceToRoads(
          activeVehicleId,
          targetVehicle.rawBreadcrumbs,
          geometryLib
        ),
      };
    }

    snapInFlightRef.current.promise
      .then((trace) => {
        if (cancelled) return;
        snapAttemptedKeysRef.current[activeVehicleId] = true;
        setSnappedCache((prev) => ({ ...prev, [activeVehicleId]: trace }));
        setSnapError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        snapAttemptedKeysRef.current[activeVehicleId] = true;
        setSnapError(
          err instanceof Error ? err.message : 'Roads API request failed.'
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsSnapping(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [showSnappedRoad, activeVehicleId, snappedCache, vehicles, geometryLib]);

  // 3. Multi-Stop Dispatch Route + Travel Matrix computation
  const runDispatchCalculation = useCallback(
    async (
      targetHubs: LogisticsHub[],
      useOptimize: boolean,
      forceKey: string
    ) => {
      if (!routesLib) return;
      const selectedStops = targetHubs.filter((h) => h.selectedForDispatch);
      if (selectedStops.length === 0) {
        setDispatchRoute(null);
        setMatrixEntries([]);
        setDispatchError('Select at least one drop-off hub to compute a route.');
        return;
      }

      setIsComputingDispatch(true);
      setDispatchError(null);

      if (dispatchInFlightRef.current?.key !== forceKey) {
        dispatchInFlightRef.current = {
          key: forceKey,
          promise: (async () => {
            const [route, matrix] = await Promise.all([
              computeMultiStopDispatchRoute(
                routesLib,
                geometryLib,
                CENTRAL_DEPOT_HUB,
                selectedStops,
                useOptimize
              ),
              computeHubTravelMatrix(routesLib, CENTRAL_DEPOT_HUB, selectedStops),
            ]);
            return { route, matrix };
          })(),
        };
      }

      try {
        const result = await dispatchInFlightRef.current.promise;
        setDispatchRoute(result.route);
        setMatrixEntries(result.matrix);
        setDispatchError(null);
      } catch (err) {
        setDispatchError(
          err instanceof Error
            ? err.message
            : 'Unable to compute dispatch route.'
        );
      } finally {
        setIsComputingDispatch(false);
        if (dispatchInFlightRef.current?.key === forceKey) {
          dispatchInFlightRef.current = null;
        }
      }
    },
    [routesLib, geometryLib]
  );

  // Auto-compute initial dispatch route once hubs load
  const selectedHubIdsKey = useMemo(
    () =>
      hubs
        .filter((h) => h.selectedForDispatch)
        .map((h) => h.id)
        .join(','),
    [hubs]
  );

  useEffect(() => {
    if (!routesLib || !selectedHubIdsKey) return;
    const autoKey = `auto:${selectedHubIdsKey}:opt=${String(optimizeWaypoints)}`;
    if (lastAutoDispatchKeyRef.current === autoKey) return;
    lastAutoDispatchKeyRef.current = autoKey;
    void runDispatchCalculation(hubs, optimizeWaypoints, autoKey);
  }, [routesLib, selectedHubIdsKey, optimizeWaypoints, hubs, runDispatchCalculation]);

  const handleSelectVehicle = useCallback((vehicleId: string) => {
    setInspectedVehicleId(vehicleId);
    setSelection({ kind: 'vehicle', id: vehicleId });
  }, []);

  const handleSelectHub = useCallback((hubId: string) => {
    setSelection({ kind: 'hub', id: hubId });
  }, []);

  const handleStatusFilterChange = useCallback(
    (nextFilter: StatusFilter) => {
      setStatusFilter(nextFilter);
      const nextMatches =
        nextFilter === 'ALL'
          ? vehicles
          : vehicles.filter((v) => v.status === nextFilter);
      if (
        nextMatches.length > 0 &&
        !nextMatches.some((v) => v.id === inspectedVehicleId)
      ) {
        setInspectedVehicleId(nextMatches[0].id);
        setSelection({ kind: 'vehicle', id: nextMatches[0].id });
      }
    },
    [vehicles, inspectedVehicleId]
  );

  const handleToggleSnappedRoad = useCallback(() => {
    setShowSnappedRoad((prev) => {
      const next = !prev;
      if (next && inspectedVehicle) {
        // Allow retry if user toggles snapping back on after a prior error
        delete snapAttemptedKeysRef.current[inspectedVehicle.id];
      }
      return next;
    });
  }, [inspectedVehicle]);

  const handleToggleHubSelection = useCallback((hubId: string) => {
    setHubs((prev) =>
      prev.map((hub) =>
        hub.id === hubId
          ? { ...hub, selectedForDispatch: !hub.selectedForDispatch }
          : hub
      )
    );
  }, []);

  const handleAutocompleteHubSelected = useCallback((newHub: LogisticsHub) => {
    setHubs((prev) => {
      const existing = prev.find((h) => h.placeId === newHub.placeId);
      if (existing) {
        return prev.map((h) =>
          h.placeId === newHub.placeId
            ? { ...h, selectedForDispatch: true }
            : h
        );
      }
      return [newHub, ...prev];
    });
    setSelection({ kind: 'hub', id: newHub.id });
  }, []);

  const handleManualDispatchCompute = useCallback(() => {
    const manualKey = `manual:${selectedHubIdsKey}:opt=${String(optimizeWaypoints)}:${Date.now()}`;
    void runDispatchCalculation(hubs, optimizeWaypoints, manualKey);
  }, [hubs, selectedHubIdsKey, optimizeWaypoints, runDispatchCalculation]);

  return (
    <div className="app-shell">
      <header className="command-bar">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <Truck size={18} />
          </div>
          <div className="brand-text">
            <h1>Dallas Fleet Dispatch</h1>
            <span className="brand-subtitle">Telematics &amp; Corridor Ops</span>
          </div>
        </div>

        <div className="filter-pill-group" role="group" aria-label="Fleet status filters">
          <button
            type="button"
            data-testid="status-filter-all"
            className={`filter-pill ${statusFilter === 'ALL' ? 'filter-pill-active' : ''}`}
            onClick={() => handleStatusFilterChange('ALL')}
          >
            All <span className="pill-count">{statusCounts.ALL}</span>
          </button>
          <button
            type="button"
            data-testid="status-filter-en-route"
            className={`filter-pill filter-pill-enroute ${statusFilter === 'EN_ROUTE' ? 'filter-pill-active' : ''}`}
            onClick={() => handleStatusFilterChange('EN_ROUTE')}
          >
            En Route <span className="pill-count">{statusCounts.EN_ROUTE}</span>
          </button>
          <button
            type="button"
            data-testid="status-filter-delayed"
            className={`filter-pill filter-pill-delayed ${statusFilter === 'DELAYED' ? 'filter-pill-active' : ''}`}
            onClick={() => handleStatusFilterChange('DELAYED')}
          >
            Delayed <span className="pill-count">{statusCounts.DELAYED}</span>
          </button>
          <button
            type="button"
            data-testid="status-filter-idle"
            className={`filter-pill filter-pill-idle ${statusFilter === 'IDLE' ? 'filter-pill-active' : ''}`}
            onClick={() => handleStatusFilterChange('IDLE')}
          >
            Idle <span className="pill-count">{statusCounts.IDLE}</span>
          </button>
        </div>

        <div className="command-right-controls">
          <button
            type="button"
            data-testid="traffic-layer-toggle"
            aria-pressed={showTrafficLayer}
            className={`traffic-toggle-btn ${showTrafficLayer ? 'traffic-toggle-active' : ''}`}
            onClick={() => setShowTrafficLayer((prev) => !prev)}
          >
            <Layers size={14} />
            <span>Traffic</span>
          </button>

          <PlaceAutocompleteInput onHubSelected={handleAutocompleteHubSelected} />
        </div>
      </header>

      <main className="workspace-split">
        <FleetSidebar
          vehicles={filteredVehicles}
          inspectedVehicle={inspectedVehicle}
          onSelectVehicle={handleSelectVehicle}
          snappedTrace={activeSnappedTrace}
          showSnappedRoad={showSnappedRoad}
          onToggleSnappedRoad={handleToggleSnappedRoad}
          isSnapping={isSnapping}
          snapError={snapError}
          depot={CENTRAL_DEPOT_HUB}
          hubs={hubs}
          hubDiscoveryError={hubDiscoveryError}
          isDiscoveringHubs={isDiscoveringHubs}
          onToggleHubSelection={handleToggleHubSelection}
          onSelectHubOnMap={handleSelectHub}
          optimizeWaypoints={optimizeWaypoints}
          onToggleOptimizeWaypoints={() => setOptimizeWaypoints((prev) => !prev)}
          onComputeDispatch={handleManualDispatchCompute}
          isComputingDispatch={isComputingDispatch}
          dispatchError={dispatchError}
          dispatchRoute={dispatchRoute}
          matrixEntries={matrixEntries}
        />

        <section className="map-pane" aria-label="Interactive Dallas dispatch map">
          <FleetMapCanvas
            vehicles={filteredVehicles}
            inspectedVehicle={inspectedVehicle}
            snappedTrace={activeSnappedTrace}
            showSnappedRoad={showSnappedRoad}
            showTrafficLayer={showTrafficLayer}
            depot={CENTRAL_DEPOT_HUB}
            hubs={hubs}
            dispatchRoute={dispatchRoute}
            selection={selection}
            onSelectVehicle={handleSelectVehicle}
            onSelectHub={handleSelectHub}
            onCloseInfoWindow={() => setSelection(null)}
          />
        </section>
      </main>
    </div>
  );
}

function MissingApiKeyFallback() {
  return (
    <div className="app-shell">
      <header className="command-bar">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <Radio size={18} />
          </div>
          <div className="brand-text">
            <h1>Dallas Fleet Dispatch</h1>
            <span className="brand-subtitle">Telematics &amp; Corridor Ops</span>
          </div>
        </div>
      </header>
      <main className="workspace-split">
        <aside className="dispatch-sidebar">
          <div className="sidebar-section">
            <div className="empty-state">
              Configure <code>VITE_GOOGLE_MAPS_API_KEY</code> in{' '}
              <code>.env.local</code> to load live fleet telemetry, Roads API
              snapping, and Routes API dispatch planning.
            </div>
          </div>
        </aside>
        <section className="map-pane" data-testid="map-container">
          <div className="missing-key-card">
            <ShieldAlert size={28} color="#D97706" />
            <h2>Google Maps Platform API Key Required</h2>
            <p>
              Set <code>VITE_GOOGLE_MAPS_API_KEY</code> in{' '}
              <code>.env.local</code> (never hardcode keys in source files).
            </p>
            <p>
              Need a key for zero-cost prototyping? Get a{' '}
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                target="_blank"
                rel="noreferrer"
              >
                free Google Maps Demo Key
              </a>{' '}
              (no billing card required) or enable Maps JS, Places (New),
              Routes, and Roads APIs in Google Cloud Console.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

export default function App() {
  if (!HAS_VALID_API_KEY) {
    return <MissingApiKeyFallback />;
  }

  return (
    <APIProvider
      apiKey={API_KEY}
      libraries={LIBRARIES}
      language="en"
      region="US"
    >
      <DispatchConsole />
    </APIProvider>
  );
}
