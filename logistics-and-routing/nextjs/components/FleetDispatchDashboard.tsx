'use client';

import {
  Activity,
  AlertTriangle,
  Clock,
  Navigation,
  Route as RouteIcon,
  ShieldAlert,
  Sparkles,
  Truck,
  Waypoints,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FLEET_VEHICLES,
  SEED_SEARCH_QUERY,
  formatDurationSeconds,
  formatMiles,
  getStatusColors,
  getStatusLabel,
} from '@/lib/fleet-data';
import type {
  DispatchRouteResult,
  FleetVehicle,
  LogisticsHub,
  MatrixCell,
  SnapToRoadsResult,
  StatusFilter,
} from '@/lib/types';
import { DispatchMapCanvas } from './DispatchMapCanvas';
import { HubAutocomplete } from './HubAutocomplete';

interface FleetDispatchDashboardProps {
  hasApiKey: boolean;
}

export function FleetDispatchDashboard({ hasApiKey }: FleetDispatchDashboardProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(FLEET_VEHICLES[0].id);
  const [showSnappedPath, setShowSnappedPath] = useState<boolean>(true);
  const [showTraffic, setShowTraffic] = useState<boolean>(false);
  const [optimizeOrder, setOptimizeOrder] = useState<boolean>(true);
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    nonce: number;
  } | null>(null);

  // Live Dallas hubs discovered from Places API (New)
  const [hubs, setHubs] = useState<LogisticsHub[]>([]);
  const [hubsLoading, setHubsLoading] = useState<boolean>(false);
  const [hubsError, setHubsError] = useState<string | null>(null);

  // Roads API Snap-to-Roads state (cached per vehicle ID)
  const [snapByVehicle, setSnapByVehicle] = useState<Record<string, SnapToRoadsResult>>({});
  const [snapLoading, setSnapLoading] = useState<boolean>(false);
  const [snapError, setSnapError] = useState<string | null>(null);
  const snapInFlightRef = useRef<Set<string>>(new Set());

  // Routes API multi-stop dispatch & matrix state
  const [dispatchRoute, setDispatchRoute] = useState<DispatchRouteResult | null>(null);
  const [matrixCells, setMatrixCells] = useState<MatrixCell[]>([]);
  const [dispatchLoading, setDispatchLoading] = useState<boolean>(false);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [matrixError, setMatrixError] = useState<string | null>(null);

  const didInitHubsRef = useRef<boolean>(false);

  const statusCounts = useMemo(() => {
    let enRoute = 0;
    let delayed = 0;
    let idle = 0;
    for (const v of FLEET_VEHICLES) {
      if (v.status === 'en-route') enRoute += 1;
      else if (v.status === 'delayed') delayed += 1;
      else idle += 1;
    }
    return { all: FLEET_VEHICLES.length, enRoute, delayed, idle };
  }, []);

  const visibleVehicles = useMemo(() => {
    if (statusFilter === 'all') return FLEET_VEHICLES;
    return FLEET_VEHICLES.filter((v) => v.status === statusFilter);
  }, [statusFilter]);

  const selectedVehicle: FleetVehicle = useMemo(() => {
    return (
      FLEET_VEHICLES.find((v) => v.id === selectedVehicleId) ?? FLEET_VEHICLES[0]
    );
  }, [selectedVehicleId]);

  const currentSnapResult = snapByVehicle[selectedVehicle.id] ?? null;

  const snapVehicleTrace = useCallback(
    async (vehicle: FleetVehicle) => {
      if (!hasApiKey) return;
      if (snapByVehicle[vehicle.id] || snapInFlightRef.current.has(vehicle.id)) {
        return;
      }

      snapInFlightRef.current.add(vehicle.id);
      setSnapLoading(true);
      setSnapError(null);

      try {
        const res = await fetch('/api/roads/snap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path: vehicle.rawTrace,
            interpolate: true,
          }),
        });
        const data = (await res.json()) as Partial<SnapToRoadsResult> & {
          error?: string;
        };

        if (!res.ok || !Array.isArray(data.snappedPoints)) {
          setSnapError(
            data.error ||
              'Roads API snapToRoads is unavailable for the configured API key.'
          );
          return;
        }

        const result: SnapToRoadsResult = {
          snappedPoints: data.snappedPoints,
          uniqueRoadSegments: data.uniqueRoadSegments ?? 0,
          meanSnapOffsetMeters: data.meanSnapOffsetMeters ?? 0,
          warningMessage: data.warningMessage,
        };

        setSnapByVehicle((prev) => ({
          ...prev,
          [vehicle.id]: result,
        }));
      } catch {
        setSnapError('Failed to reach /api/roads/snap proxy endpoint.');
      } finally {
        snapInFlightRef.current.delete(vehicle.id);
        setSnapLoading(false);
      }
    },
    [hasApiKey, snapByVehicle]
  );

  const runDispatchAndMatrix = useCallback(
    async (targetHubs: LogisticsHub[], shouldOptimize: boolean, activeVehicle: FleetVehicle) => {
      if (!hasApiKey || targetHubs.length < 2) return;

      const depot = targetHubs[0];
      const stops = targetHubs.slice(1);
      const intermediates = stops.slice(0, -1).map((s) => s.location);
      const destination = stops[stops.length - 1].location;

      setDispatchLoading(true);
      setDispatchError(null);
      setMatrixError(null);

      const routePromise = fetch('/api/routes/compute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origin: depot.location,
          destination,
          intermediates,
          optimizeWaypointOrder: shouldOptimize && intermediates.length > 0,
          travelMode: 'DRIVE',
        }),
      });

      const matrixPromise = fetch('/api/routes/matrix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origins: [depot.location, activeVehicle.position],
          destinations: stops.map((s) => s.location),
        }),
      });

      const [routeRes, matrixRes] = await Promise.allSettled([
        routePromise,
        matrixPromise,
      ]);

      if (routeRes.status === 'fulfilled') {
        const routeJson = (await routeRes.value.json().catch(() => ({}))) as Partial<
          DispatchRouteResult
        > & { error?: string };
        if (routeRes.value.ok && routeJson.encodedPolyline !== undefined) {
          setDispatchRoute(routeJson as DispatchRouteResult);
        } else {
          setDispatchRoute(null);
          setDispatchError(
            routeJson.error || 'Routes API computeRoutes returned an error.'
          );
        }
      } else {
        setDispatchError('Unable to reach /api/routes/compute endpoint.');
      }

      if (matrixRes.status === 'fulfilled') {
        const matrixJson = (await matrixRes.value.json().catch(() => ({}))) as {
          elements?: MatrixCell[];
          error?: string;
        };
        if (matrixRes.value.ok && Array.isArray(matrixJson.elements)) {
          setMatrixCells(matrixJson.elements);
        } else {
          setMatrixCells([]);
          setMatrixError(
            matrixJson.error || 'Routes API computeRouteMatrix returned an error.'
          );
        }
      } else {
        setMatrixError('Unable to reach /api/routes/matrix endpoint.');
      }

      setDispatchLoading(false);
    },
    [hasApiKey]
  );

  // Discover real Dallas logistics hubs via Places API (New) on initial mount
  useEffect(() => {
    if (!hasApiKey || didInitHubsRef.current) return;
    didInitHubsRef.current = true;

    const controller = new AbortController();
    setHubsLoading(true);
    setHubsError(null);

    fetch('/api/places/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ textQuery: SEED_SEARCH_QUERY, pageSize: 5 }),
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          places?: LogisticsHub[];
          error?: string;
        };
        if (!res.ok || !Array.isArray(data.places)) {
          setHubsError(data.error || 'Failed to discover Dallas logistics hubs.');
          return;
        }
        setHubs(data.places);
        if (data.places.length >= 2) {
          void runDispatchAndMatrix(data.places, optimizeOrder, FLEET_VEHICLES[0]);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setHubsError('Unable to reach /api/places/search endpoint.');
      })
      .finally(() => {
        setHubsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [hasApiKey, optimizeOrder, runDispatchAndMatrix]);

  // Snap raw GPS trace for whichever vehicle is selected
  useEffect(() => {
    if (!hasApiKey) return;
    void snapVehicleTrace(selectedVehicle);
  }, [hasApiKey, selectedVehicle, snapVehicleTrace]);

  const handleSelectVehicle = useCallback(
    (vehicleId: string) => {
      setSelectedVehicleId(vehicleId);
      const found = FLEET_VEHICLES.find((v) => v.id === vehicleId);
      if (found) {
        setFocusTarget({
          lat: found.position.lat,
          lng: found.position.lng,
          nonce: Date.now(),
        });
      }
    },
    []
  );

  const handleToggleSnap = useCallback(() => {
    setShowSnappedPath((prev) => {
      const next = !prev;
      if (next) {
        void snapVehicleTrace(selectedVehicle);
      }
      return next;
    });
  }, [selectedVehicle, snapVehicleTrace]);

  const handleCalculateDispatch = useCallback(() => {
    if (hubs.length < 2) return;
    void runDispatchAndMatrix(hubs, optimizeOrder, selectedVehicle);
  }, [hubs, optimizeOrder, runDispatchAndMatrix, selectedVehicle]);

  const handleToggleOptimize = useCallback(() => {
    setOptimizeOrder((prev) => {
      const next = !prev;
      if (hubs.length >= 2) {
        void runDispatchAndMatrix(hubs, next, selectedVehicle);
      }
      return next;
    });
  }, [hubs, runDispatchAndMatrix, selectedVehicle]);

  const handleAutocompleteHub = useCallback(
    (newHub: LogisticsHub) => {
      setFocusTarget({
        lat: newHub.location.lat,
        lng: newHub.location.lng,
        nonce: Date.now(),
      });

      setHubs((prev) => {
        const exists = prev.some((h) => h.id === newHub.id);
        if (exists) return prev;
        const role: 'depot' | 'stop' = prev.length === 0 ? 'depot' : 'stop';
        const nextHubs = [...prev, { ...newHub, role }];
        if (nextHubs.length >= 2) {
          void runDispatchAndMatrix(nextHubs, optimizeOrder, selectedVehicle);
        }
        return nextHubs;
      });
    },
    [optimizeOrder, runDispatchAndMatrix, selectedVehicle]
  );

  // Ordered hubs reflecting Routes API `optimizedIntermediateWaypointIndex` when enabled
  const orderedHubs = useMemo(() => {
    if (hubs.length <= 2) return hubs;
    const depot = hubs[0];
    const stops = hubs.slice(1);
    const intermediates = stops.slice(0, -1);
    const finalStop = stops[stops.length - 1];
    const optIdx = dispatchRoute?.optimizedIntermediateWaypointIndex;

    if (
      optimizeOrder &&
      Array.isArray(optIdx) &&
      optIdx.length === intermediates.length
    ) {
      const reorderedIntermediates = optIdx.map((idx) => intermediates[idx]);
      return [depot, ...reorderedIntermediates, finalStop];
    }

    return hubs;
  }, [dispatchRoute?.optimizedIntermediateWaypointIndex, hubs, optimizeOrder]);

  const stopHubs = useMemo(() => orderedHubs.slice(1), [orderedHubs]);

  return (
    <div className="app-shell">
      <header className="command-bar">
        <div className="command-bar__brand">
          <div className="brand-icon" aria-hidden="true">
            <Truck size={18} />
          </div>
          <div>
            <h1 className="brand-title">MetroFreight Dallas</h1>
            <p className="brand-subtitle">Fleet Telematics &amp; Corridor Dispatch</p>
          </div>
        </div>

        <div className="command-bar__filters" role="group" aria-label="Fleet status filters">
          <button
            type="button"
            data-testid="status-filter-all"
            className={`filter-pill ${statusFilter === 'all' ? 'filter-pill--active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            All <span className="pill-count">{statusCounts.all}</span>
          </button>
          <button
            type="button"
            data-testid="status-filter-en-route"
            className={`filter-pill ${
              statusFilter === 'en-route' ? 'filter-pill--active filter-pill--emerald' : ''
            }`}
            onClick={() => setStatusFilter('en-route')}
          >
            En Route <span className="pill-count">{statusCounts.enRoute}</span>
          </button>
          <button
            type="button"
            data-testid="status-filter-delayed"
            className={`filter-pill ${
              statusFilter === 'delayed' ? 'filter-pill--active filter-pill--amber' : ''
            }`}
            onClick={() => setStatusFilter('delayed')}
          >
            Delayed <span className="pill-count">{statusCounts.delayed}</span>
          </button>
          <button
            type="button"
            data-testid="status-filter-idle"
            className={`filter-pill ${
              statusFilter === 'idle' ? 'filter-pill--active filter-pill--slate' : ''
            }`}
            onClick={() => setStatusFilter('idle')}
          >
            Idle <span className="pill-count">{statusCounts.idle}</span>
          </button>
        </div>

        <div className="command-bar__tools">
          <button
            type="button"
            data-testid="traffic-layer-toggle"
            className={`tool-toggle ${showTraffic ? 'tool-toggle--active' : ''}`}
            onClick={() => setShowTraffic((prev) => !prev)}
            aria-pressed={showTraffic}
          >
            <Activity size={14} />
            <span>Live Traffic</span>
          </button>

          <HubAutocomplete hasApiKey={hasApiKey} onSelectHub={handleAutocompleteHub} />
        </div>
      </header>

      <main className="split-workspace">
        <aside className="telemetry-sidebar">
          {/* Section 1: Active Fleet Telemetry */}
          <section className="sidebar-section">
            <div className="section-header">
              <div className="section-title-group">
                <Navigation size={15} />
                <h2>Active Fleet Telemetry</h2>
              </div>
              <span className="section-badge">{visibleVehicles.length} shown</span>
            </div>

            <div className="vehicle-list" data-testid="fleet-vehicle-list">
              {visibleVehicles.map((vehicle) => {
                const colors = getStatusColors(vehicle.status);
                const isSelected = vehicle.id === selectedVehicle.id;

                return (
                  <button
                    key={vehicle.id}
                    type="button"
                    className={`vehicle-card ${isSelected ? 'vehicle-card--selected' : ''}`}
                    onClick={() => handleSelectVehicle(vehicle.id)}
                  >
                    <div className="vehicle-card__top">
                      <div className="vehicle-card__id">
                        <span className="call-sign">{vehicle.callSign}</span>
                        <span className="vehicle-type">{vehicle.vehicleType}</span>
                      </div>
                      <span
                        className="status-badge"
                        style={{
                          backgroundColor: colors.bg,
                          borderColor: colors.border,
                          color: colors.text,
                        }}
                      >
                        {getStatusLabel(vehicle.status)}
                      </span>
                    </div>

                    <div className="vehicle-card__metrics">
                      <div className="metric-item">
                        <span className="metric-label">Speed</span>
                        <span className="metric-value">{vehicle.speedMph} mph</span>
                      </div>
                      <div className="metric-item">
                        <span className="metric-label">Next Stop</span>
                        <span className="metric-value metric-value--truncate">
                          {vehicle.nextStop}
                        </span>
                      </div>
                      <div className="metric-item">
                        <span className="metric-label">ETA</span>
                        <span className="metric-value">{vehicle.etaLabel}</span>
                      </div>
                    </div>

                    <div className="vehicle-card__corridor">{vehicle.corridor}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section 2: GPS Trace & Roads API Inspector */}
          <section className="sidebar-section" data-testid="raw-vs-snapped-panel">
            <div className="section-header">
              <div className="section-title-group">
                <Waypoints size={15} />
                <h2>Roads API GPS Snap</h2>
              </div>
              <button
                type="button"
                data-testid="snap-to-roads-toggle"
                className={`mini-toggle ${showSnappedPath ? 'mini-toggle--on' : ''}`}
                onClick={handleToggleSnap}
                aria-pressed={showSnappedPath}
              >
                {showSnappedPath ? 'Snapped On' : 'Snapped Off'}
              </button>
            </div>

            <div className="inspector-card">
              <div className="inspector-card__header">
                <span className="inspector-vehicle">
                  Active Trace: <strong>{selectedVehicle.callSign}</strong>
                </span>
                <span className="inspector-corridor">{selectedVehicle.corridor}</span>
              </div>

              <div className="inspector-stats">
                <div className="stat-box">
                  <span className="stat-box__label">Raw GPS</span>
                  <span className="stat-box__value">
                    {selectedVehicle.rawTrace.length} pts
                  </span>
                </div>
                <div className="stat-box">
                  <span className="stat-box__label">Snapped Path</span>
                  <span className="stat-box__value">
                    {snapLoading
                      ? '...'
                      : currentSnapResult
                        ? `${currentSnapResult.snappedPoints.length} pts`
                        : '—'}
                  </span>
                </div>
                <div className="stat-box">
                  <span className="stat-box__label">Road Segments</span>
                  <span className="stat-box__value">
                    {currentSnapResult ? currentSnapResult.uniqueRoadSegments : '—'}
                  </span>
                </div>
                <div className="stat-box">
                  <span className="stat-box__label">Mean Offset</span>
                  <span className="stat-box__value">
                    {currentSnapResult
                      ? `${currentSnapResult.meanSnapOffsetMeters} m`
                      : '—'}
                  </span>
                </div>
              </div>

              <div className="trace-compare-legend">
                <span>
                  <i className="swatch swatch--raw" /> Raw noisy breadcrumbs
                </span>
                <span>
                  <i className="swatch swatch--snapped" /> Roads API interpolated
                </span>
              </div>

              {snapError && (
                <div className="inline-notice inline-notice--warn" role="status">
                  <AlertTriangle size={14} />
                  <span>{snapError}</span>
                </div>
              )}
            </div>
          </section>

          {/* Section 3: Multi-Stop Dispatch & Route Matrix */}
          <section className="sidebar-section" data-testid="dispatch-matrix-panel">
            <div className="section-header">
              <div className="section-title-group">
                <RouteIcon size={15} />
                <h2>Multi-Stop Dispatch &amp; Matrix</h2>
              </div>
              <button
                type="button"
                data-testid="optimize-waypoints-toggle"
                className={`mini-toggle ${optimizeOrder ? 'mini-toggle--on' : ''}`}
                onClick={handleToggleOptimize}
                aria-pressed={optimizeOrder}
              >
                <Sparkles size={12} />
                <span>{optimizeOrder ? 'Optimized' : 'Fixed Order'}</span>
              </button>
            </div>

            <div className="dispatch-actions">
              <button
                type="button"
                data-testid="calculate-dispatch-route-btn"
                className="btn-primary btn-full"
                onClick={handleCalculateDispatch}
                disabled={dispatchLoading || hubs.length < 2 || !hasApiKey}
              >
                {dispatchLoading ? 'Computing Corridor & Matrix...' : 'Compute Dispatch'}
              </button>
            </div>

            {hubsLoading && (
              <div className="inline-notice">
                <Clock size={14} />
                <span>Discovering Dallas logistics hubs via Places API...</span>
              </div>
            )}

            {hubsError && (
              <div className="inline-notice inline-notice--warn" role="status">
                <ShieldAlert size={14} />
                <span>{hubsError}</span>
              </div>
            )}

            {dispatchError && (
              <div className="inline-notice inline-notice--warn" role="status">
                <AlertTriangle size={14} />
                <span>{dispatchError}</span>
              </div>
            )}

            {dispatchRoute && (
              <div className="dispatch-summary-bar">
                <div>
                  <span className="summary-label">Total Distance</span>
                  <strong className="summary-value">
                    {formatMiles(dispatchRoute.totalDistanceMeters)}
                  </strong>
                </div>
                <div>
                  <span className="summary-label">Traffic-Aware ETA</span>
                  <strong className="summary-value">
                    {formatDurationSeconds(dispatchRoute.totalDurationSeconds)}
                  </strong>
                </div>
                <div>
                  <span className="summary-label">Corridor Legs</span>
                  <strong className="summary-value">{dispatchRoute.legs.length}</strong>
                </div>
              </div>
            )}

            {orderedHubs.length > 0 && (
              <ol className="hub-sequence">
                {orderedHubs.map((hub, idx) => {
                  const leg = idx > 0 ? dispatchRoute?.legs[idx - 1] : undefined;
                  return (
                    <li key={hub.id} className="hub-step">
                      <span
                        className={`hub-step__marker ${
                          hub.role === 'depot'
                            ? 'hub-step__marker--depot'
                            : 'hub-step__marker--stop'
                        }`}
                      >
                        {hub.role === 'depot' ? 'D' : idx}
                      </span>
                      <div className="hub-step__body">
                        <div className="hub-step__name">{hub.name}</div>
                        <div className="hub-step__addr">{hub.address}</div>
                      </div>
                      {leg && (
                        <div className="hub-step__leg">
                          <span>{formatDurationSeconds(leg.durationSeconds)}</span>
                          <small>{formatMiles(leg.distanceMeters)}</small>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}

            {matrixError && (
              <div className="inline-notice inline-notice--warn" role="status">
                <AlertTriangle size={14} />
                <span>{matrixError}</span>
              </div>
            )}

            {stopHubs.length > 0 && matrixCells.length > 0 && (
              <div className="matrix-table-wrap">
                <div className="matrix-table-title">Hub-to-Stop ETA Matrix</div>
                <table className="matrix-table">
                  <thead>
                    <tr>
                      <th>Drop-off Hub</th>
                      <th>From Depot</th>
                      <th>From {selectedVehicle.callSign}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stopHubs.map((stop, stopIdx) => {
                      // Map ordered stop back to original stops index for matrix lookup
                      const originalIdx = Math.max(
                        0,
                        hubs.slice(1).findIndex((h) => h.id === stop.id)
                      );
                      const fromDepot = matrixCells.find(
                        (c) => c.originIndex === 0 && c.destinationIndex === originalIdx
                      );
                      const fromVeh = matrixCells.find(
                        (c) => c.originIndex === 1 && c.destinationIndex === originalIdx
                      );
                      return (
                        <tr key={stop.id}>
                          <td className="matrix-hub-cell">
                            <span className="matrix-stop-num">{stopIdx + 1}</span>
                            <span title={stop.name}>{stop.name}</span>
                          </td>
                          <td>
                            {fromDepot && fromDepot.condition === 'ROUTE_EXISTS'
                              ? `${formatDurationSeconds(fromDepot.durationSeconds)} (${formatMiles(fromDepot.distanceMeters)})`
                              : '—'}
                          </td>
                          <td>
                            {fromVeh && fromVeh.condition === 'ROUTE_EXISTS'
                              ? `${formatDurationSeconds(fromVeh.durationSeconds)} (${formatMiles(fromVeh.distanceMeters)})`
                              : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </aside>

        <DispatchMapCanvas
          hasApiKey={hasApiKey}
          vehicles={visibleVehicles}
          selectedVehicle={selectedVehicle}
          onSelectVehicle={handleSelectVehicle}
          orderedHubs={orderedHubs}
          snapResult={currentSnapResult}
          showSnappedPath={showSnappedPath}
          dispatchRoute={dispatchRoute}
          showTraffic={showTraffic}
          focusTarget={focusTarget}
        />
      </main>
    </div>
  );
}
