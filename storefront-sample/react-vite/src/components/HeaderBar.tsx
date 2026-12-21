import {
  Compass,
  Eye,
  Map as MapIcon,
  MapPin,
  Phone,
  Radio,
  SplitSquareHorizontal,
} from 'lucide-react';
import type { ClinicDetails, ViewportMode } from '../types';

interface HeaderBarProps {
  clinic: ClinicDetails | null;
  showCoverageOverlay: boolean;
  onToggleCoverageOverlay: () => void;
  viewportMode: ViewportMode;
  onChangeViewportMode: (mode: ViewportMode) => void;
  onToggleStreetView: () => void;
  mapsReady: boolean;
}

export function HeaderBar({
  clinic,
  showCoverageOverlay,
  onToggleCoverageOverlay,
  viewportMode,
  onChangeViewportMode,
  onToggleStreetView,
  mapsReady,
}: HeaderBarProps) {
  const clinicName = clinic?.name ?? 'Sutter Dental Studio · San Francisco';
  const clinicAddress = clinic?.address ?? '450 Sutter St, San Francisco, CA';
  const openBadgeClass =
    clinic?.isOpenNow === true
      ? 'status-pill status-open'
      : clinic?.isOpenNow === false
        ? 'status-pill status-closed'
        : 'status-pill status-neutral';

  return (
    <header className="clinic-header" data-testid="clinic-header">
      <div className="header-brand">
        <div className="brand-mark" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 3C9.6 3 7.5 4.3 6.6 6.4C5.7 8.5 6 11.4 7 14.5C7.8 17 8.4 20.5 9.8 20.8C10.9 21 11.2 17.5 12 17.5C12.8 17.5 13.1 21 14.2 20.8C15.6 20.5 16.2 17 17 14.5C18 11.4 18.3 8.5 17.4 6.4C16.5 4.3 14.4 3 12 3Z"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <div className="brand-copy">
          <div className="brand-title-row">
            <h1>{clinicName}</h1>
            <span className={openBadgeClass}>
              <span className="status-dot" />
              {clinic ? clinic.openStatusLabel : 'San Francisco Clinic'}
            </span>
          </div>
          <div className="brand-meta">
            <span className="meta-item">
              <MapPin size={13} />
              <span>{clinicAddress}</span>
            </span>
            {clinic?.nationalPhoneNumber && (
              <span className="meta-item meta-phone">
                <Phone size={13} />
                <a href={`tel:${clinic.nationalPhoneNumber}`}>
                  {clinic.nationalPhoneNumber}
                </a>
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="header-controls">
        <button
          type="button"
          data-testid="coverage-overlay-toggle"
          className={`control-chip ${showCoverageOverlay ? 'is-active' : ''}`}
          onClick={onToggleCoverageOverlay}
          disabled={!mapsReady}
          aria-pressed={showCoverageOverlay}
          title="Toggle 3.5 km San Francisco home-visit service radius"
        >
          <Radio size={15} />
          <span>3.5 km Home-Visit Zone</span>
        </button>

        <button
          type="button"
          data-testid="street-view-toggle"
          className={`control-chip ${viewportMode !== 'map' ? 'is-active' : ''}`}
          onClick={onToggleStreetView}
          disabled={!mapsReady}
          aria-pressed={viewportMode !== 'map'}
          title="Toggle synchronized Street View building entrance preview"
        >
          <Compass size={15} />
          <span>{viewportMode === 'map' ? 'Entrance Street View' : 'Close Street View'}</span>
        </button>

        <div className="segmented-control" role="group" aria-label="Map viewport mode">
          <button
            type="button"
            className={`seg-btn ${viewportMode === 'map' ? 'is-active' : ''}`}
            onClick={() => onChangeViewportMode('map')}
            disabled={!mapsReady}
          >
            <MapIcon size={14} />
            <span>Map</span>
          </button>
          <button
            type="button"
            className={`seg-btn ${viewportMode === 'split' ? 'is-active' : ''}`}
            onClick={() => onChangeViewportMode('split')}
            disabled={!mapsReady}
          >
            <SplitSquareHorizontal size={14} />
            <span>Split</span>
          </button>
          <button
            type="button"
            className={`seg-btn ${viewportMode === 'streetview' ? 'is-active' : ''}`}
            onClick={() => onChangeViewportMode('streetview')}
            disabled={!mapsReady}
          >
            <Eye size={14} />
            <span>Street</span>
          </button>
        </div>
      </div>
    </header>
  );
}
