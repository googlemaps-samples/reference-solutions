import { AlertTriangle, CheckCircle2, Route as RouteIcon, ShieldCheck } from 'lucide-react';
import type { EvacuationRouteSummary } from '../types/hazard';
import { formatDistance, formatDuration } from '../utils/geometry';

interface RouteSummaryCardProps {
  routeSummary: EvacuationRouteSummary | null;
  routeLoading: boolean;
  routeError: string | null;
  avoidFloodZones: boolean;
  onToggleAvoidFloodZones: () => void;
}

export function RouteSummaryCard({
  routeSummary,
  routeLoading,
  routeError,
  avoidFloodZones,
  onToggleAvoidFloodZones,
}: RouteSummaryCardProps) {
  return (
    <section
      id="route-summary-card"
      data-testid="route-summary-card"
      className="sidebar-card"
      aria-label="Safe Shelter Evacuation Route Summary"
    >
      <div className="card-header">
        <div className="card-title-row">
          <RouteIcon size={16} className="card-icon accent-emerald" />
          <h2>Evacuation Route Summary</h2>
        </div>

        <label className="switch-label" htmlFor="avoid-flood-toggle">
          <input
            id="avoid-flood-toggle"
            data-testid="avoid-flood-toggle"
            type="checkbox"
            checked={avoidFloodZones}
            onChange={onToggleAvoidFloodZones}
          />
          <span>Avoid Flood Zones</span>
        </label>
      </div>

      {routeLoading ? (
        <div className="loading-inline">Computing safest evacuation route via Routes API...</div>
      ) : routeError ? (
        <div className="error-inline" role="alert">
          <AlertTriangle size={14} />
          <span>{routeError}</span>
        </div>
      ) : routeSummary ? (
        <div className="route-details">
          <div className="route-endpoints">
            <div className="endpoint-row">
              <span className="endpoint-tag origin">FROM</span>
              <span className="endpoint-text">{routeSummary.originLabel}</span>
            </div>
            <div className="endpoint-row">
              <span className="endpoint-tag dest">TO</span>
              <span className="endpoint-text">{routeSummary.shelter.name}</span>
            </div>
          </div>

          <div className="route-metrics">
            <div className="metric-box">
              <span className="metric-label">Est. Drive Time</span>
              <span className="metric-value">{formatDuration(routeSummary.durationMillis)}</span>
            </div>
            <div className="metric-box">
              <span className="metric-label">Route Distance</span>
              <span className="metric-value">{formatDistance(routeSummary.distanceMeters)}</span>
            </div>
          </div>

          {routeSummary.remainingFloodIntersections.length === 0 ? (
            <div className="bypass-badge safe">
              {routeSummary.detourApplied ? (
                <>
                  <ShieldCheck size={15} />
                  <span>
                    Flood Zone Bypassed ({routeSummary.intersectionsDetected.join(', ')})
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={15} />
                  <span>Verified Clear of Active Flood Zones</span>
                </>
              )}
            </div>
          ) : (
            <div className="bypass-badge warn">
              <AlertTriangle size={15} />
              <span>
                Crosses {routeSummary.remainingFloodIntersections.join(', ')}
                {!routeSummary.avoidFloodEnabled ? ' (Bypass toggle is OFF)' : ' — perimeter detour partially clipped'}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="empty-state-box">
          Click <strong>Find Safe Shelter</strong> or select <strong>Route Here</strong> on any nearby shelter below to compute an evacuation path.
        </div>
      )}
    </section>
  );
}
