import { Compass, Clock, Route as RouteIcon, Mountain, AlertCircle } from 'lucide-react';
import { MODE_META } from '../constants/maps';
import type {
  ComputedRouteOption,
  ElevationProfileSummary,
  TravelModeKey,
} from '../types/routing';
import { formatElevationMeters } from '../utils/formatters';

interface HeaderBarProps {
  activeMode: TravelModeKey;
  selectedRoute: ComputedRouteOption | null;
  elevationProfile: ElevationProfileSummary | null;
}

export function HeaderBar({
  activeMode,
  selectedRoute,
  elevationProfile,
}: HeaderBarProps) {
  const modeMeta = MODE_META[activeMode];

  return (
    <header className="app-header">
      <div className="header-brand">
        <div className="brand-mark" aria-hidden="true">
          <Compass size={20} />
        </div>
        <div className="brand-copy">
          <div className="brand-title-row">
            <h1 className="brand-title">Front Range Route &amp; Trail Comparator</h1>
            <span className="corridor-badge">Denver ↔ Boulder</span>
          </div>
          <p className="brand-subtitle">
            Multi-modal commute &amp; terrain elevation analysis
          </p>
        </div>
      </div>

      <div className="header-kpis">
        {modeMeta.isBetaPath && (
          <div
            className="beta-advisory-pill"
            role="status"
            title="Walking and bicycling directions are in beta. Verify trail conditions, bike lanes, and sidewalk access."
          >
            <AlertCircle size={14} />
            <span>
              {modeMeta.label} paths are Beta — verify trail &amp; street access
            </span>
          </div>
        )}

        <div className="kpi-pill" title="Active route estimated travel time">
          <Clock size={14} />
          <span className="kpi-label">ETA</span>
          <strong className="kpi-value">
            {selectedRoute ? selectedRoute.durationText : '—'}
          </strong>
        </div>

        <div className="kpi-pill" title="Active route total distance">
          <RouteIcon size={14} />
          <span className="kpi-label">Distance</span>
          <strong className="kpi-value">
            {selectedRoute ? selectedRoute.distanceText : '—'}
          </strong>
        </div>

        <div
          className="kpi-pill kpi-pill-elev"
          title="Cumulative elevation gain along active cycling or walking route"
        >
          <Mountain size={14} />
          <span className="kpi-label">Climb</span>
          <strong className="kpi-value">
            {modeMeta.supportsElevation && elevationProfile
              ? `+${formatElevationMeters(elevationProfile.totalGainMeters)}`
              : 'Cycle/Walk'}
          </strong>
        </div>
      </div>
    </header>
  );
}
