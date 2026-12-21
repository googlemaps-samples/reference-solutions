import { CheckCircle2, Clock, Route as RouteIcon, ShieldCheck, TriangleAlert } from 'lucide-react';
import type { EvacuationRouteState } from '../types/hazard';

interface RouteSummaryCardProps {
  route: EvacuationRouteState | null;
  avoidFlood: boolean;
  onToggleAvoidFlood: () => void;
}

function formatDistance(meters: number): string {
  const km = meters / 1000;
  const miles = meters / 1609.34;
  return `${km.toFixed(1)} km (${miles.toFixed(1)} mi)`;
}

function formatDuration(millis: number): string {
  const mins = Math.max(1, Math.round(millis / 60000));
  return `${mins} min`;
}

export function RouteSummaryCard({
  route,
  avoidFlood,
  onToggleAvoidFlood,
}: RouteSummaryCardProps) {
  return (
    <section
      id="route-summary-card"
      data-testid="route-summary-card"
      className="sidebar-card"
      aria-labelledby="route-card-heading"
    >
      <div className="card-header-row">
        <div>
          <span className="card-eyebrow">B · Evacuation Corridor</span>
          <h2 id="route-card-heading" className="card-title">
            Safe Shelter Route Summary
          </h2>
        </div>

        <label className="toggle-switch-label" htmlFor="avoid-flood-toggle">
          <input
            id="avoid-flood-toggle"
            data-testid="avoid-flood-toggle"
            type="checkbox"
            checked={avoidFlood}
            onChange={onToggleAvoidFlood}
          />
          <span>Avoid Flood</span>
        </label>
      </div>

      {!route ? (
        <div className="empty-prompt-box">
          <RouteIcon size={16} />
          <p>
            Click <strong>Find Safe Shelter</strong> or select a shelter below to compute a
            flood-zone-aware evacuation route.
          </p>
        </div>
      ) : route.loading ? (
        <div className="route-loading-state">
          Calculating evacuation corridor via Routes API &amp; checking flood-zone polygons...
        </div>
      ) : route.error ? (
        <div className="route-error-box">
          <TriangleAlert size={15} />
          <span>{route.error}</span>
        </div>
      ) : (
        <div className="route-details-stack">
          <div className="route-destination-row">
            <span className="route-dest-label">Destination Shelter</span>
            <strong className="route-dest-name">{route.shelterName}</strong>
          </div>

          <div className="route-kpis">
            <div className="route-kpi">
              <Clock size={14} />
              <div>
                <span className="kpi-label">Est. Drive</span>
                <strong className="kpi-val">{formatDuration(route.durationMillis)}</strong>
              </div>
            </div>

            <div className="route-kpi">
              <RouteIcon size={14} />
              <div>
                <span className="kpi-label">Distance</span>
                <strong className="kpi-val">{formatDistance(route.distanceMeters)}</strong>
              </div>
            </div>
          </div>

          {route.avoidedFloodZones ? (
            <div className="bypass-badge is-safe">
              <ShieldCheck size={15} />
              <div>
                <strong>Flood-Polygon Bypass Verified</strong>
                <span>
                  {route.bypassWaypointUsed
                    ? 'Detoured via safe inland perimeter waypoint outside all active flood zones.'
                    : 'Direct corridor avoids all active flood-hazard polygons.'}
                </span>
              </div>
            </div>
          ) : (
            <div className="bypass-badge is-warning">
              <TriangleAlert size={15} />
              <div>
                <strong>Flood Zone Intersection Detected</strong>
                <span>
                  Route crosses: {route.intersectedZoneNames.join(', ')}. Enable Avoid Flood or
                  pick an inland shelter.
                </span>
              </div>
            </div>
          )}

          {route.bypassWaypointUsed && route.avoidedFloodZones && (
            <div className="bypass-waypoint-chip">
              <CheckCircle2 size={13} />
              <span>
                Via perimeter ({route.bypassWaypointUsed.lat.toFixed(4)},{' '}
                {route.bypassWaypointUsed.lng.toFixed(4)})
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
