import { useMemo, useState } from 'react';
import {
  Activity,
  Clock,
  KeyRound,
  Layers,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Shuffle,
  Sparkles,
  Truck,
  Waypoints,
} from 'lucide-react';
import {
  CENTRAL_DEPOT,
  FALLBACK_CORRIDOR_ANCHORS,
  FLEET_VEHICLES,
} from '../data/fleetData';
import type { StatusFilter } from '../types/telematics';

export function UnconfiguredShell() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    FLEET_VEHICLES[0].id,
  );
  const [snapToRoadsEnabled, setSnapToRoadsEnabled] = useState<boolean>(true);
  const [optimizeWaypoints, setOptimizeWaypoints] = useState<boolean>(true);
  const [showTrafficLayer, setShowTrafficLayer] = useState<boolean>(false);

  const filteredVehicles = useMemo(() => {
    if (statusFilter === 'all') return FLEET_VEHICLES;
    return FLEET_VEHICLES.filter((v) => v.status === statusFilter);
  }, [statusFilter]);

  const selectedVehicle = useMemo(
    () =>
      FLEET_VEHICLES.find((v) => v.id === selectedVehicleId) ??
      FLEET_VEHICLES[0],
    [selectedVehicleId],
  );

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar-brand">
          <div className="brand-badge" aria-hidden="true">
            <Navigation size={17} strokeWidth={2.4} />
          </div>
          <div>
            <h1 className="brand-title">Dallas Fleet Telematics &amp; Dispatch</h1>
            <p className="brand-subtitle">
              Live Road-Snapped GPS &amp; Multi-Stop Corridor Routing
            </p>
          </div>
        </div>

        <div className="top-bar-controls">
          <div className="status-filters" role="group" aria-label="Fleet status filters">
            <button
              type="button"
              data-testid="status-filter-all"
              className={`filter-pill ${statusFilter === 'all' ? 'filter-pill--active' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              All <span className="pill-count">{FLEET_VEHICLES.length}</span>
            </button>
            <button
              type="button"
              data-testid="status-filter-en-route"
              className={`filter-pill filter-pill--en-route ${
                statusFilter === 'en-route' ? 'filter-pill--active' : ''
              }`}
              onClick={() => setStatusFilter('en-route')}
            >
              <span className="status-dot status-dot--en-route" />
              En Route
            </button>
            <button
              type="button"
              data-testid="status-filter-delayed"
              className={`filter-pill filter-pill--delayed ${
                statusFilter === 'delayed' ? 'filter-pill--active' : ''
              }`}
              onClick={() => setStatusFilter('delayed')}
            >
              <span className="status-dot status-dot--delayed" />
              Delayed
            </button>
            <button
              type="button"
              data-testid="status-filter-idle"
              className={`filter-pill filter-pill--idle ${
                statusFilter === 'idle' ? 'filter-pill--active' : ''
              }`}
              onClick={() => setStatusFilter('idle')}
            >
              <span className="status-dot status-dot--idle" />
              Idle
            </button>
          </div>

          <button
            type="button"
            data-testid="traffic-layer-toggle"
            aria-pressed={showTrafficLayer}
            className={`traffic-toggle ${showTrafficLayer ? 'traffic-toggle--on' : ''}`}
            onClick={() => setShowTrafficLayer((prev) => !prev)}
          >
            <Layers size={15} />
            Traffic
          </button>

          <div
            data-testid="place-autocomplete-container"
            className="autocomplete-wrap autocomplete-wrap--placeholder"
          >
            <input
              type="text"
              disabled
              placeholder="Configure API key for hub search..."
              aria-label="Place Autocomplete requires API key"
            />
          </div>
        </div>
      </header>

      <main className="workspace">
        <aside className="sidebar">
          <section className="panel-section">
            <div className="panel-header">
              <h2 className="panel-title">
                <Truck size={15} />
                Active Fleet ({filteredVehicles.length})
              </h2>
              <span className="panel-tag">Dallas Metro</span>
            </div>
            <div data-testid="fleet-vehicle-list" className="vehicle-list">
              {filteredVehicles.map((vehicle) => (
                <button
                  key={vehicle.id}
                  type="button"
                  className={`vehicle-card ${
                    vehicle.id === selectedVehicle.id ? 'vehicle-card--selected' : ''
                  }`}
                  onClick={() => setSelectedVehicleId(vehicle.id)}
                >
                  <div className="vehicle-card-top">
                    <div>
                      <span className="vehicle-callsign">{vehicle.callsign}</span>
                      <span className="vehicle-meta">
                        {vehicle.vehicleType} • {vehicle.driver}
                      </span>
                    </div>
                    <span className={`status-badge status-badge--${vehicle.status}`}>
                      {vehicle.status}
                    </span>
                  </div>
                  <div className="vehicle-card-metrics">
                    <span className="metric-item">
                      <Activity size={13} />
                      <strong>{vehicle.speedMph} mph</strong>
                    </span>
                    <span className="metric-item">
                      <MapPin size={13} />
                      {vehicle.nextStop}
                    </span>
                    <span className="metric-item metric-eta">
                      <Clock size={13} />
                      {vehicle.etaText}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section data-testid="raw-vs-snapped-panel" className="panel-section">
            <div className="panel-header">
              <h2 className="panel-title">
                <Waypoints size={15} />
                GPS Trace &amp; Roads API Snap
              </h2>
              <button
                type="button"
                data-testid="snap-to-roads-toggle"
                aria-pressed={snapToRoadsEnabled}
                className={`toggle-chip ${snapToRoadsEnabled ? 'toggle-chip--on' : ''}`}
                onClick={() => setSnapToRoadsEnabled((prev) => !prev)}
              >
                {snapToRoadsEnabled ? 'Snapped On' : 'Raw Only'}
              </button>
            </div>
            <div className="snap-summary-card">
              <p className="inline-notice inline-notice--warn">
                Add <code>VITE_GOOGLE_MAPS_API_KEY</code> to <code>.env.local</code> to
                enable live Roads API Snap to Roads.
              </p>
            </div>
          </section>

          <section data-testid="dispatch-matrix-panel" className="panel-section">
            <div className="panel-header">
              <h2 className="panel-title">
                <RouteIcon size={15} />
                Multi-Stop Dispatch &amp; Matrix
              </h2>
              <button
                type="button"
                data-testid="optimize-waypoints-toggle"
                aria-pressed={optimizeWaypoints}
                className={`toggle-chip ${optimizeWaypoints ? 'toggle-chip--on' : ''}`}
                onClick={() => setOptimizeWaypoints((prev) => !prev)}
              >
                <Shuffle size={12} />
                {optimizeWaypoints ? 'Optimize On' : 'Fixed Order'}
              </button>
            </div>
            <div className="hub-selector-list">
              <div className="hub-item hub-item--depot">
                <span className="hub-seq-badge hub-seq-badge--depot">D</span>
                <div className="hub-item-info">
                  <span className="hub-item-name">{CENTRAL_DEPOT.name}</span>
                  <span className="hub-item-addr">{CENTRAL_DEPOT.address}</span>
                </div>
              </div>
              {FALLBACK_CORRIDOR_ANCHORS.map((hub, idx) => (
                <div key={hub.id} className="hub-item">
                  <span className="hub-seq-badge">{idx + 1}</span>
                  <div className="hub-item-info">
                    <span className="hub-item-name">{hub.name}</span>
                    <span className="hub-item-addr">{hub.address}</span>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              data-testid="calculate-dispatch-route-btn"
              className="btn-dispatch"
              disabled
            >
              <Sparkles size={15} />
              Configure API Key to Compute Dispatch
            </button>
          </section>
        </aside>

        <section className="map-pane">
          <div data-testid="map-container" className="map-container map-container--setup">
            <div className="map-fallback-card">
              <KeyRound size={30} className="fallback-icon-key" />
              <h3>Google Maps Platform API Key Required</h3>
              <p className="fallback-message">
                Create a <code>.env.local</code> file in this project directory with{' '}
                <code>VITE_GOOGLE_MAPS_API_KEY=&lt;your_key&gt;</code> and restart Vite.
              </p>
              <p className="fallback-hint">
                Need a free zero-billing prototyping key? Visit{' '}
                <a
                  href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                  target="_blank"
                  rel="noreferrer"
                >
                  Google Maps Demo Key
                </a>{' '}
                (no credit card required).
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
