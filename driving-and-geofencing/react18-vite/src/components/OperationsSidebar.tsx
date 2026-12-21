import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  Layers,
  Lock,
  MapPin,
  MousePointer,
  Navigation,
  Pentagon,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type {
  ClockInRecord,
  GeofenceZone,
  OptimizedRouteSummary,
  OrderedAuditStop,
  TerraDrawMode,
  WorkerPreset,
} from '../types/geofencing';
import {
  formatCoordinates,
  formatDistance,
  formatDuration,
} from '../utils/formatters';

interface OperationsSidebarProps {
  presets: WorkerPreset[];
  selectedPresetId: string;
  onSelectPreset: (presetId: string) => void;
  workerPosition: google.maps.LatLngLiteral;
  isInsideGeofence: boolean;
  matchedZone: GeofenceZone | null;
  workerAddress: string;
  isGeocoding: boolean;
  geocodeError: string | null;
  clockInRecord: ClockInRecord | null;
  onClockIn: () => void;
  geofences: GeofenceZone[];
  drawnCount: number;
  drawMode: TerraDrawMode;
  onChangeDrawMode: (mode: TerraDrawMode) => void;
  onClearDrawn: () => void;
  onFocusZone: (zone: GeofenceZone) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onSearchSites: (q: string) => void;
  onOptimizeRoute: () => void;
  isSearching: boolean;
  isRouting: boolean;
  routerError: string | null;
  orderedStops: OrderedAuditStop[];
  routeSummary: OptimizedRouteSummary | null;
  selectedStopId: string | null;
  onSelectStop: (stopId: string) => void;
}

export function OperationsSidebar({
  presets,
  selectedPresetId,
  onSelectPreset,
  workerPosition,
  isInsideGeofence,
  matchedZone,
  workerAddress,
  isGeocoding,
  geocodeError,
  clockInRecord,
  onClockIn,
  geofences,
  drawnCount,
  drawMode,
  onChangeDrawMode,
  onClearDrawn,
  onFocusZone,
  searchQuery,
  onSearchQueryChange,
  onSearchSites,
  onOptimizeRoute,
  isSearching,
  isRouting,
  routerError,
  orderedStops,
  routeSummary,
  selectedStopId,
  onSelectStop,
}: OperationsSidebarProps) {
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!searchQuery.trim()) {
      setLocalError('Enter an Austin site query to search.');
      return;
    }
    setLocalError(null);
    onSearchSites(searchQuery);
  };

  return (
    <aside className="operations-sidebar" aria-label="Operations Controls">
      {/* Card 1: Worker GPS & Geofenced Attendance */}
      <section className="ops-card">
        <div className="ops-card-header">
          <h2 className="ops-card-title">
            <UserCheck size={16} />
            Worker GPS &amp; Geofenced Attendance
          </h2>
          <span className="ops-card-tag">Live Check</span>
        </div>

        <div>
          <label className="field-label" htmlFor="worker-preset-select">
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
          </select>
        </div>

        <div className="status-row">
          <span
            id="geofence-status-badge"
            className={`status-badge ${isInsideGeofence ? 'inside' : 'outside'}`}
          >
            {isInsideGeofence ? <CheckCircle2 size={14} /> : <MapPin size={14} />}
            {isInsideGeofence && matchedZone
              ? `Inside: ${matchedZone.name}`
              : 'Outside Active Geofences'}
          </span>

          <span
            id="verified-clockin-badge"
            className={`status-badge ${isInsideGeofence ? 'inside' : 'locked'}`}
          >
            {isInsideGeofence ? <CheckCircle2 size={14} /> : <Lock size={14} />}
            {isInsideGeofence ? 'Verified Clock-In Ready' : 'Clock-In Locked'}
          </span>
        </div>

        <div className="address-box">
          <span className="address-caption">Reverse-Geocoded Street Address</span>
          <span id="worker-address" className="address-value">
            {isGeocoding ? 'Resolving address...' : workerAddress}
          </span>
          <span className="coords-mono">
            GPS: {formatCoordinates(workerPosition)}
          </span>
          {geocodeError && <span className="inline-notice">{geocodeError}</span>}
        </div>

        <button
          id="clockin-action-btn"
          type="button"
          className="btn btn-primary"
          disabled={!isInsideGeofence}
          onClick={onClockIn}
        >
          <Clock size={15} />
          {isInsideGeofence
            ? `Record Verified Clock-In (${matchedZone?.siteCode ?? 'SITE'})`
            : 'Clock-In Locked (Move Inside Geofence)'}
        </button>

        {clockInRecord && (
          <div className="clockin-log" role="status">
            <strong>Verified Check-In:</strong> {clockInRecord.zoneName} at{' '}
            {clockInRecord.timestamp} ({clockInRecord.address})
          </div>
        )}
      </section>

      {/* Card 2: Geofence Zones & Terra Draw Controls */}
      <section className="ops-card">
        <div className="ops-card-header">
          <h2 className="ops-card-title">
            <Layers size={16} />
            Geofence Zones &amp; Terra Draw
          </h2>
          <span className="ops-card-tag">{geofences.length} active</span>
        </div>

        <div className="btn-group">
          <button
            type="button"
            className={`btn btn-secondary btn-sm ${drawMode === 'polygon' ? 'active' : ''}`}
            onClick={() =>
              onChangeDrawMode(drawMode === 'polygon' ? 'static' : 'polygon')
            }
          >
            <Pentagon size={13} />
            Draw Polygon
          </button>
          <button
            type="button"
            className={`btn btn-secondary btn-sm ${drawMode === 'select' ? 'active' : ''}`}
            onClick={() =>
              onChangeDrawMode(drawMode === 'select' ? 'static' : 'select')
            }
          >
            <MousePointer size={13} />
            Select / Edit
          </button>
          <button
            type="button"
            className="btn btn-danger-ghost btn-sm"
            disabled={drawnCount === 0}
            onClick={onClearDrawn}
          >
            <Trash2 size={13} />
            Clear Drawn ({drawnCount})
          </button>
        </div>

        <div id="geofence-list" className="geofence-list">
          {geofences.map((zone) => {
            const isMatched = matchedZone?.id === zone.id;
            return (
              <div
                key={zone.id}
                className={`zone-item ${isMatched ? 'zone-active' : ''}`}
                onClick={() => onFocusZone(zone)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onFocusZone(zone);
                  }
                }}
              >
                <div className="zone-meta">
                  <span
                    className="zone-swatch"
                    style={{ backgroundColor: zone.color }}
                  />
                  <div className="zone-text">
                    <span className="zone-name">{zone.name}</span>
                    <span className="zone-sub">
                      {zone.siteCode} ·{' '}
                      {zone.source === 'pre-seeded'
                        ? 'Pre-seeded Zone'
                        : 'Supervisor Drawn'}
                    </span>
                  </div>
                </div>
                {isMatched && (
                  <span className="status-badge inside">Worker Inside</span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Card 3: Multi-Stop Audit Router */}
      <section className="ops-card">
        <div className="ops-card-header">
          <h2 className="ops-card-title">
            <Navigation size={16} />
            Multi-Stop Audit Router
          </h2>
          <span className="ops-card-tag">Routes API</span>
        </div>

        <form className="search-row" onSubmit={handleSearchSubmit}>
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
            className="btn btn-blue btn-sm"
            disabled={isSearching}
          >
            <Search size={14} />
            {isSearching ? 'Searching' : 'Search'}
          </button>
        </form>

        <button
          id="optimize-route-btn"
          type="button"
          className="btn btn-primary btn-sm"
          disabled={isRouting || isSearching || orderedStops.length === 0}
          onClick={onOptimizeRoute}
        >
          <Navigation size={14} />
          {isRouting
            ? 'Optimizing Stop Order...'
            : 'Optimize Multi-Stop Driving Route'}
        </button>

        <div id="route-summary" className="route-summary-box">
          <span>
            {routeSummary
              ? `${routeSummary.stopCount} Audit Stops Optimized`
              : 'No active route'}
          </span>
          <span>
            {routeSummary
              ? `${formatDuration(routeSummary.totalDurationMillis)} · ${formatDistance(routeSummary.totalDistanceMeters)}`
              : '--'}
          </span>
        </div>

        {(localError || routerError) && (
          <div className="inline-notice">{localError ?? routerError}</div>
        )}

        <div id="audit-stops-list" className="audit-stops-list">
          {orderedStops.map((stop) => (
            <div
              key={stop.id}
              className={`stop-item ${selectedStopId === stop.id ? 'selected' : ''}`}
              onClick={() => onSelectStop(stop.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectStop(stop.id);
                }
              }}
            >
              <span className="stop-number">{stop.order}</span>
              <div className="stop-details">
                <span className="stop-name">{stop.displayName}</span>
                <span className="stop-address">{stop.formattedAddress}</span>
                {(stop.legDistanceMeters != null ||
                  stop.legDurationMillis != null) && (
                  <span className="stop-leg-meta">
                    Leg {stop.order}: {formatDuration(stop.legDurationMillis)} ·{' '}
                    {formatDistance(stop.legDistanceMeters)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </aside>
  );
}
