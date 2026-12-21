import { CheckCircle2, Lock, MapPin, Navigation, ShieldCheck } from 'lucide-react';
import type { OptimizedRouteSummary } from '../types/geofencing';
import { formatDistance, formatDuration } from '../utils/formatters';

interface HeaderBarProps {
  activeGeofenceCount: number;
  isInsideGeofence: boolean;
  matchedZoneName: string | null;
  routeSummary: OptimizedRouteSummary | null;
}

export function HeaderBar({
  activeGeofenceCount,
  isInsideGeofence,
  matchedZoneName,
  routeSummary,
}: HeaderBarProps) {
  return (
    <header className="app-header">
      <div className="header-brand">
        <span className="header-icon" aria-hidden="true">
          <ShieldCheck size={18} />
        </span>
        <div className="header-title-group">
          <h1 className="header-title">
            Field Workforce Geofenced Attendance &amp; Site Audit Router
          </h1>
          <span className="district-badge">
            <MapPin size={12} />
            Austin Ops District
          </span>
        </div>
      </div>

      <div className="header-metrics">
        <span className="header-pill" title="Active site geofence polygons">
          Zones: {activeGeofenceCount}
        </span>

        <span
          className={`header-pill ${isInsideGeofence ? 'pill-success' : 'pill-locked'}`}
          title={matchedZoneName ?? 'Worker outside active geofences'}
        >
          {isInsideGeofence ? <CheckCircle2 size={13} /> : <Lock size={13} />}
          {isInsideGeofence ? 'Clock-In Eligible' : 'Clock-In Locked'}
        </span>

        <span className="header-pill" title="Optimized audit route totals">
          <Navigation size={13} />
          {routeSummary
            ? `${formatDuration(routeSummary.totalDurationMillis)} · ${formatDistance(routeSummary.totalDistanceMeters)}`
            : 'Route pending'}
        </span>
      </div>
    </header>
  );
}
