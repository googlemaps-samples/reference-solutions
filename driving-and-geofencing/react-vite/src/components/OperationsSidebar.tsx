import type { FormEvent } from 'react';
import { AUSTIN_CENTER } from '../data/austinGeofences';
import type {
  AuditSite,
  CheckInRecord,
  GeofenceZone,
  OptimizedStop,
  RouteSummaryMetrics,
  TerraDrawMode,
  WorkerPreset,
} from '../types';

const AUTOCOMPLETE_BIAS = { center: AUSTIN_CENTER, radius: 20000 };
const AUTOCOMPLETE_REGIONS = ['us'];
const AUTOCOMPLETE_ATTRIBUTION = ['gmp_git_agentsamples_v1.0.0'];
const AUTOCOMPLETE_STYLE = { colorScheme: 'light' as const };

interface OperationsSidebarProps {
  presets: WorkerPreset[];
  selectedPresetId: string;
  onSelectPreset: (presetId: string) => void;
  workerPosition: google.maps.LatLngLiteral;
  activeZone: GeofenceZone | null;
  workerAddress: string;
  isGeocoding: boolean;
  geocodeError: string | null;
  lastCheckIn: CheckInRecord | null;
  onClockIn: () => void;
  drawMode: TerraDrawMode;
  onSetDrawMode: (mode: TerraDrawMode) => void;
  onClearDrawnZones: () => void;
  allZones: GeofenceZone[];
  drawnZoneCount: number;
  onFocusZone: (zone: GeofenceZone) => void;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  onSearchSites: (query: string) => void;
  isSearchingSites: boolean;
  placesError: string | null;
  discoveredSites: AuditSite[];
  onToggleSiteSelection: (siteId: string) => void;
  onAddPlaceFromAutocomplete: (
    event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
  ) => void;
  onOptimizeRoute: () => void;
  isComputingRoute: boolean;
  routeError: string | null;
  optimizedStops: OptimizedStop[];
  routeSummary: RouteSummaryMetrics | null;
  onFocusStop: (stop: OptimizedStop) => void;
}

export function OperationsSidebar({
  presets,
  selectedPresetId,
  onSelectPreset,
  workerPosition,
  activeZone,
  workerAddress,
  isGeocoding,
  geocodeError,
  lastCheckIn,
  onClockIn,
  drawMode,
  onSetDrawMode,
  onClearDrawnZones,
  allZones,
  drawnZoneCount,
  onFocusZone,
  searchQuery,
  onSearchQueryChange,
  onSearchSites,
  isSearchingSites,
  placesError,
  discoveredSites,
  onToggleSiteSelection,
  onAddPlaceFromAutocomplete,
  onOptimizeRoute,
  isComputingRoute,
  routeError,
  optimizedStops,
  routeSummary,
  onFocusStop,
}: OperationsSidebarProps) {
  const isInsideGeofence = activeZone !== null;
  const selectedSiteCount = discoveredSites.filter((s) => s.selected).length;

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearchSites(searchQuery);
  };

  return (
    <aside className="sidebar" aria-label="Field Operations Controls">
      {/* Card 1: Worker GPS & Geofenced Attendance */}
      <section className="card" aria-labelledby="attendance-card-title">
        <div className="card-header">
          <div>
            <h2 id="attendance-card-title" className="card-title">
              Worker GPS &amp; Geofenced Attendance
            </h2>
            <p className="card-subtitle">
              Simulate field GPS or click the map in Pan mode to test entry/exit
            </p>
          </div>
          <span
            id="verified-clockin-badge"
            className={`status-pill ${
              isInsideGeofence ? 'status-pill--verified' : 'status-pill--locked'
            }`}
          >
            {isInsideGeofence ? 'Verified Clock-In Ready' : 'Clock-In Locked'}
          </span>
        </div>

        <div className="field-group">
          <label htmlFor="worker-preset-select" className="field-label">
            Simulated Worker GPS Position
          </label>
          <select
            id="worker-preset-select"
            className="select-input"
            value={selectedPresetId}
            onChange={(e) => onSelectPreset(e.target.value)}
          >
            {presets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
            {selectedPresetId === 'custom' && (
              <option value="custom">
                Custom Map Coordinate ({workerPosition.lat.toFixed(4)},{' '}
                {workerPosition.lng.toFixed(4)})
              </option>
            )}
          </select>
        </div>

        <div className="telemetry-grid">
          <div className="telemetry-row">
            <span className="telemetry-label">Geofence Status</span>
            <span
              id="geofence-status-badge"
              className={`badge ${
                isInsideGeofence ? 'badge--success' : 'badge--warning'
              }`}
            >
              {isInsideGeofence
                ? `INSIDE · ${activeZone.name}`
                : 'OUTSIDE ALL GEOFENCES'}
            </span>
          </div>

          <div className="telemetry-row telemetry-row--stacked">
            <span className="telemetry-label">
              Reverse-Geocoded Street Address
            </span>
            <span id="worker-address" className="address-value">
              {isGeocoding
                ? 'Resolving Austin street address...'
                : geocodeError
                  ? geocodeError
                  : workerAddress}
            </span>
            <span className="coord-meta">
              {workerPosition.lat.toFixed(5)}, {workerPosition.lng.toFixed(5)}
            </span>
          </div>
        </div>

        <button
          id="clockin-action-btn"
          type="button"
          className={`btn btn-full ${
            isInsideGeofence ? 'btn-emerald' : 'btn-disabled'
          }`}
          disabled={!isInsideGeofence}
          onClick={onClockIn}
        >
          {isInsideGeofence
            ? `Record Verified Clock-In (${activeZone.name})`
            : 'Clock-In Locked — Move Worker Inside Geofence'}
        </button>

        {lastCheckIn && (
          <div className="checkin-confirmation" role="status">
            <strong>Verified Check-In Logged</strong> at {lastCheckIn.timestamp}
            <div className="checkin-meta">
              {lastCheckIn.zoneName} · {lastCheckIn.address}
            </div>
          </div>
        )}
      </section>

      {/* Card 2: Geofence Zones & Terra Draw Controls */}
      <section className="card" aria-labelledby="geofence-card-title">
        <div className="card-header">
          <div>
            <h2 id="geofence-card-title" className="card-title">
              Geofence Zones &amp; Terra Draw
            </h2>
            <p className="card-subtitle">
              Draw or edit custom polygon attendance boundaries
            </p>
          </div>
          <span className="count-chip">{allZones.length} zones</span>
        </div>

        <div className="button-row" role="group" aria-label="Geofence drawing actions">
          <button
            type="button"
            className={`btn btn-sm ${
              drawMode === 'polygon' ? 'btn-primary' : 'btn-outline'
            }`}
            onClick={() => onSetDrawMode(drawMode === 'polygon' ? 'static' : 'polygon')}
          >
            {drawMode === 'polygon' ? 'Drawing Polygon...' : 'Draw Polygon'}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${
              drawMode === 'select' ? 'btn-primary' : 'btn-outline'
            }`}
            onClick={() => onSetDrawMode(drawMode === 'select' ? 'static' : 'select')}
          >
            {drawMode === 'select' ? 'Editing Active' : 'Select / Edit'}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-danger"
            disabled={drawnZoneCount === 0}
            onClick={onClearDrawnZones}
          >
            Clear Drawn ({drawnZoneCount})
          </button>
        </div>

        <ul id="geofence-list" className="zone-list">
          {allZones.map((zone) => {
            const isWorkerInside = activeZone?.id === zone.id;
            return (
              <li key={zone.id}>
                <button
                  type="button"
                  className={`zone-item ${
                    isWorkerInside ? 'zone-item--active' : ''
                  }`}
                  onClick={() => onFocusZone(zone)}
                >
                  <span
                    className="zone-swatch"
                    style={{ backgroundColor: zone.strokeColor }}
                    aria-hidden="true"
                  />
                  <span className="zone-info">
                    <span className="zone-name">{zone.name}</span>
                    <span className="zone-meta">
                      {zone.district} ·{' '}
                      {zone.source === 'seeded'
                        ? 'Pre-seeded'
                        : 'Supervisor Drawn'}
                    </span>
                  </span>
                  {isWorkerInside && (
                    <span className="zone-active-tag">Worker Inside</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Card 3: Multi-Stop Audit Router */}
      <section className="card" aria-labelledby="router-card-title">
        <div className="card-header">
          <div>
            <h2 id="router-card-title" className="card-title">
              Multi-Stop Audit Router
            </h2>
            <p className="card-subtitle">
              Live Places Text Search + Routes API waypoint optimization
            </p>
          </div>
        </div>

        <form className="search-form" onSubmit={handleSearchSubmit}>
          <input
            id="site-search-input"
            type="text"
            className="text-input"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search Austin audit sites..."
            aria-label="Search Austin audit sites"
          />
          <button
            id="site-search-btn"
            type="submit"
            className="btn btn-sm btn-outline"
            disabled={isSearchingSites}
          >
            {isSearchingSites ? 'Searching...' : 'Search'}
          </button>
        </form>

        <div className="autocomplete-wrap">
          <gmp-place-autocomplete
            placeholder="Quick-add Austin store via Place Autocomplete..."
            locationBias={AUTOCOMPLETE_BIAS}
            includedRegionCodes={AUTOCOMPLETE_REGIONS}
            internalUsageAttributionIds={AUTOCOMPLETE_ATTRIBUTION}
            style={AUTOCOMPLETE_STYLE}
            ongmp-select={onAddPlaceFromAutocomplete}
          />
        </div>

        {placesError && (
          <div className="inline-alert" role="alert">
            {placesError}
          </div>
        )}

        <div className="router-actions">
          <span className="selection-count">
            {selectedSiteCount} of {discoveredSites.length} sites selected
          </span>
          <button
            id="optimize-route-btn"
            type="button"
            className="btn btn-sm btn-primary"
            disabled={isComputingRoute || selectedSiteCount === 0}
            onClick={onOptimizeRoute}
          >
            {isComputingRoute ? 'Optimizing...' : 'Optimize Route'}
          </button>
        </div>

        {routeError && (
          <div className="inline-alert" role="alert">
            {routeError}
          </div>
        )}

        <div id="route-summary" className="route-summary-box">
          {routeSummary ? (
            <>
              <div className="route-metric">
                <span className="route-metric-label">Total Distance</span>
                <span className="route-metric-value">
                  {routeSummary.distanceLabel}
                </span>
              </div>
              <div className="route-metric">
                <span className="route-metric-label">Drive ETA</span>
                <span className="route-metric-value">
                  {routeSummary.durationLabel}
                </span>
              </div>
              <div className="route-metric">
                <span className="route-metric-label">Audit Stops</span>
                <span className="route-metric-value">
                  {routeSummary.stopCount}
                </span>
              </div>
            </>
          ) : (
            <div className="route-summary-empty">
              {isComputingRoute
                ? 'Computing optimal Austin driving route...'
                : 'Select at least 1 audit site and click Optimize Route.'}
            </div>
          )}
        </div>

        <div className="stops-section">
          <h3 className="section-mini-title">
            {optimizedStops.length > 0
              ? 'Optimized Visit Sequence'
              : 'Discovered Audit Candidates'}
          </h3>

          <ol id="audit-stops-list" className="stops-list">
            {optimizedStops.length > 0
              ? optimizedStops.map((stop) => (
                  <li key={stop.site.id} className="stop-item">
                    <button
                      type="button"
                      className="stop-item-btn"
                      onClick={() => onFocusStop(stop)}
                    >
                      <span className="stop-number">{stop.order}</span>
                      <span className="stop-details">
                        <span className="stop-name">{stop.site.name}</span>
                        <span className="stop-address">
                          {stop.site.formattedAddress}
                        </span>
                        <span className="stop-leg">
                          {stop.site.primaryType} · Leg {stop.legDistanceText} (
                          {stop.legDurationText})
                        </span>
                      </span>
                    </button>
                    <label className="stop-toggle" title="Include in route">
                      <input
                        type="checkbox"
                        checked={stop.site.selected}
                        onChange={() => onToggleSiteSelection(stop.site.id)}
                      />
                    </label>
                  </li>
                ))
              : discoveredSites.map((site, idx) => (
                  <li key={site.id} className="stop-item">
                    <div className="stop-item-btn">
                      <span className="stop-number stop-number--muted">
                        {idx + 1}
                      </span>
                      <span className="stop-details">
                        <span className="stop-name">{site.name}</span>
                        <span className="stop-address">
                          {site.formattedAddress}
                        </span>
                        <span className="stop-leg">{site.primaryType}</span>
                      </span>
                    </div>
                    <label className="stop-toggle" title="Include in route">
                      <input
                        type="checkbox"
                        checked={site.selected}
                        onChange={() => onToggleSiteSelection(site.id)}
                      />
                    </label>
                  </li>
                ))}
          </ol>
        </div>
      </section>
    </aside>
  );
}
