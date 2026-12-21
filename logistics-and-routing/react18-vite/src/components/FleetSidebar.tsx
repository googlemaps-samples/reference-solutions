import {
  Activity,
  Clock,
  Compass,
  Gauge,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Truck,
} from 'lucide-react';
import type {
  DispatchRouteSummary,
  FleetVehicle,
  LogisticsHub,
  MatrixEntry,
  SnappedRoadTrace,
} from '../types/logistics';
import {
  formatDistance,
  formatDurationSeconds,
  formatShortMiles,
  VEHICLE_STATUS_META,
} from '../utils/formatters';

interface FleetSidebarProps {
  vehicles: FleetVehicle[];
  inspectedVehicle: FleetVehicle | null;
  onSelectVehicle: (vehicleId: string) => void;
  snappedTrace: SnappedRoadTrace | null;
  showSnappedRoad: boolean;
  onToggleSnappedRoad: () => void;
  isSnapping: boolean;
  snapError: string | null;
  depot: LogisticsHub;
  hubs: LogisticsHub[];
  hubDiscoveryError: string | null;
  isDiscoveringHubs: boolean;
  onToggleHubSelection: (hubId: string) => void;
  onSelectHubOnMap: (hubId: string) => void;
  optimizeWaypoints: boolean;
  onToggleOptimizeWaypoints: () => void;
  onComputeDispatch: () => void;
  isComputingDispatch: boolean;
  dispatchError: string | null;
  dispatchRoute: DispatchRouteSummary | null;
  matrixEntries: MatrixEntry[];
}

export function FleetSidebar({
  vehicles,
  inspectedVehicle,
  onSelectVehicle,
  snappedTrace,
  showSnappedRoad,
  onToggleSnappedRoad,
  isSnapping,
  snapError,
  depot,
  hubs,
  hubDiscoveryError,
  isDiscoveringHubs,
  onToggleHubSelection,
  onSelectHubOnMap,
  optimizeWaypoints,
  onToggleOptimizeWaypoints,
  onComputeDispatch,
  isComputingDispatch,
  dispatchError,
  dispatchRoute,
  matrixEntries,
}: FleetSidebarProps) {
  const selectedStopsCount = hubs.filter((h) => h.selectedForDispatch).length;

  return (
    <aside className="dispatch-sidebar" aria-label="Fleet telemetry and dispatch controls">
      {/* Section 1: Active Fleet Telemetry */}
      <section className="sidebar-section">
        <div className="section-header">
          <div className="section-title-row">
            <Truck size={15} className="section-icon" />
            <h2>Active Fleet Telemetry</h2>
          </div>
          <span className="section-pill">{vehicles.length} units</span>
        </div>

        <div className="fleet-list" data-testid="fleet-vehicle-list">
          {vehicles.length === 0 ? (
            <div className="empty-state">
              No fleet vehicles match the selected status filter.
            </div>
          ) : (
            vehicles.map((vehicle) => {
              const meta = VEHICLE_STATUS_META[vehicle.status];
              const isActive = inspectedVehicle?.id === vehicle.id;

              return (
                <button
                  key={vehicle.id}
                  type="button"
                  className={`vehicle-card ${isActive ? 'vehicle-card-active' : ''}`}
                  onClick={() => onSelectVehicle(vehicle.id)}
                >
                  <div className="vehicle-card-top">
                    <div className="vehicle-id-group">
                      <span className="vehicle-code">{vehicle.id}</span>
                      <span className="vehicle-name">{vehicle.unitName}</span>
                    </div>
                    <span
                      className="status-badge"
                      style={{
                        color: meta.color,
                        backgroundColor: meta.bgColor,
                        borderColor: meta.borderColor,
                      }}
                    >
                      {meta.label}
                    </span>
                  </div>

                  <div className="vehicle-corridor">
                    <Compass size={12} />
                    <span>{vehicle.corridor}</span>
                  </div>

                  <div className="vehicle-metrics-row">
                    <div className="metric-chip">
                      <Gauge size={12} />
                      <span>{vehicle.speedMph} mph</span>
                    </div>
                    <div className="metric-chip">
                      <Navigation size={12} />
                      <span className="metric-truncate">{vehicle.nextStopLabel}</span>
                    </div>
                    <div className="metric-chip metric-eta">
                      <Clock size={12} />
                      <span>
                        {vehicle.etaMinutes !== null ? `${vehicle.etaMinutes}m ETA` : 'Idle'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Section 2: GPS Trace & Roads API Inspector */}
      <section className="sidebar-section" data-testid="raw-vs-snapped-panel">
        <div className="section-header">
          <div className="section-title-row">
            <Activity size={15} className="section-icon" />
            <h2>GPS Trace &amp; Roads API</h2>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={showSnappedRoad}
            data-testid="snap-to-roads-toggle"
            className={`toggle-pill ${showSnappedRoad ? 'toggle-pill-active' : ''}`}
            onClick={onToggleSnappedRoad}
          >
            <span className="toggle-dot" />
            <span>{showSnappedRoad ? 'Snapped On' : 'Snapped Off'}</span>
          </button>
        </div>

        <div className="inspector-subtitle">
          Inspecting unit{' '}
          <strong>{inspectedVehicle ? inspectedVehicle.id : '—'}</strong> ·{' '}
          <span>{inspectedVehicle?.corridor ?? 'Select a vehicle'}</span>
        </div>

        <div className="trace-legend-bar">
          <span className="trace-legend-item">
            <span className="legend-line legend-line-dashed" />
            Raw GPS ({inspectedVehicle?.rawBreadcrumbs.length ?? 0} pts)
          </span>
          <span className="trace-legend-item">
            <span className="legend-line legend-line-snapped" />
            Roads API ({snappedTrace?.snappedPoints.length ?? 0} pts)
          </span>
        </div>

        <div className="inspector-grid">
          <div className="stat-tile">
            <span className="stat-label">Raw Breadcrumbs</span>
            <span className="stat-value">
              {inspectedVehicle?.rawBreadcrumbs.length ?? 0}
            </span>
          </div>
          <div className="stat-tile">
            <span className="stat-label">Snapped Points</span>
            <span className="stat-value">
              {isSnapping ? '...' : snappedTrace?.snappedPoints.length ?? 0}
            </span>
          </div>
          <div className="stat-tile">
            <span className="stat-label">Road Segments</span>
            <span className="stat-value">
              {isSnapping ? '...' : snappedTrace?.roadSegmentPlaceIds.length ?? 0}
            </span>
          </div>
          <div className="stat-tile">
            <span className="stat-label">Mean Snap Offset</span>
            <span className="stat-value">
              {isSnapping
                ? '...'
                : snappedTrace?.meanSnapOffsetMeters != null
                  ? `${snappedTrace.meanSnapOffsetMeters.toFixed(1)} m`
                  : '—'}
            </span>
          </div>
        </div>

        {snapError && (
          <div className="inline-alert inline-alert-warn" role="status">
            Roads API unavailable: {snapError}
          </div>
        )}
        {snappedTrace?.warningMessage && !snapError && (
          <div className="inline-alert inline-alert-info" role="status">
            {snappedTrace.warningMessage}
          </div>
        )}
      </section>

      {/* Section 3: Multi-Stop Dispatch & Route Matrix */}
      <section className="sidebar-section" data-testid="dispatch-matrix-panel">
        <div className="section-header">
          <div className="section-title-row">
            <RouteIcon size={15} className="section-icon" />
            <h2>Multi-Stop Dispatch &amp; Matrix</h2>
          </div>
          <span className="section-pill">{selectedStopsCount} stops</span>
        </div>

        <div className="depot-row">
          <button
            type="button"
            className="depot-chip"
            onClick={() => onSelectHubOnMap(depot.id)}
          >
            <span className="hub-badge hub-badge-depot">D</span>
            <span className="hub-chip-text">
              <strong>{depot.name}</strong>
              <small>{depot.address}</small>
            </span>
          </button>
        </div>

        <div className="hub-selector-list">
          {isDiscoveringHubs ? (
            <div className="empty-state">Discovering Dallas logistics hubs via Places API...</div>
          ) : hubDiscoveryError ? (
            <div className="inline-alert inline-alert-warn">{hubDiscoveryError}</div>
          ) : (
            hubs.map((hub, idx) => (
              <div key={hub.id} className="hub-row">
                <label className="hub-checkbox-label">
                  <input
                    type="checkbox"
                    checked={hub.selectedForDispatch}
                    onChange={() => onToggleHubSelection(hub.id)}
                  />
                  <span className="hub-badge">
                    {hub.selectedForDispatch ? idx + 1 : '·'}
                  </span>
                  <span className="hub-info">
                    <span className="hub-name">{hub.name}</span>
                    <span className="hub-addr">{hub.address}</span>
                  </span>
                </label>
                <button
                  type="button"
                  className="icon-focus-btn"
                  title="Locate hub on map"
                  onClick={() => onSelectHubOnMap(hub.id)}
                >
                  <MapPin size={14} />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="dispatch-actions-bar">
          <label className="optimize-toggle-label">
            <input
              type="checkbox"
              data-testid="optimize-waypoints-toggle"
              checked={optimizeWaypoints}
              onChange={onToggleOptimizeWaypoints}
            />
            <span>Optimize Stop Order</span>
          </label>

          <button
            type="button"
            data-testid="calculate-dispatch-route-btn"
            className="primary-dispatch-btn"
            disabled={isComputingDispatch || selectedStopsCount === 0}
            onClick={onComputeDispatch}
          >
            {isComputingDispatch ? 'Computing...' : 'Compute Dispatch'}
          </button>
        </div>

        {dispatchError && (
          <div className="inline-alert inline-alert-warn" role="status">
            {dispatchError}
          </div>
        )}

        {dispatchRoute && (
          <div className="dispatch-summary-box">
            <div className="dispatch-totals">
              <div>
                <span className="stat-label">Corridor Distance</span>
                <div className="stat-value">
                  {formatDistance(dispatchRoute.totalDistanceMeters)}
                </div>
              </div>
              <div>
                <span className="stat-label">Traffic-Aware ETA</span>
                <div className="stat-value">
                  {formatDurationSeconds(dispatchRoute.totalDurationSeconds)}
                </div>
              </div>
            </div>

            <div className="stop-sequence-strip">
              {dispatchRoute.orderedStopNames.map((stopName, i) => (
                <span key={`${stopName}-${i}`} className="sequence-chip">
                  <span className="sequence-num">{i === 0 ? 'D' : i}</span>
                  <span className="sequence-name">{stopName}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {matrixEntries.length > 0 && (
          <div className="matrix-table-wrap">
            <table className="matrix-table">
              <thead>
                <tr>
                  <th>Drop-off Hub</th>
                  <th>Distance</th>
                  <th>Depot ETA</th>
                </tr>
              </thead>
              <tbody>
                {matrixEntries.map((entry) => (
                  <tr key={entry.destinationId}>
                    <td className="matrix-hub-cell">{entry.destinationName}</td>
                    <td>{formatShortMiles(entry.distanceMeters)}</td>
                    <td className="matrix-eta-cell">
                      {formatDurationSeconds(entry.durationSeconds)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </aside>
  );
}
