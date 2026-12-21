import React from 'react';
import { Columns2, Eye, Map as MapIcon, Phone, Radar, Stethoscope } from 'lucide-react';
import type { VenueDetails, ViewMode } from '../types/storefront';

interface ClinicHeaderProps {
  venue: VenueDetails | null;
  isLoadingVenue: boolean;
  showCoverage: boolean;
  onToggleCoverage: () => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
}

export const ClinicHeader: React.FC<ClinicHeaderProps> = ({
  venue,
  isLoadingVenue,
  showCoverage,
  onToggleCoverage,
  viewMode,
  onChangeViewMode,
}) => {
  const statusClass =
    venue?.openNow === true
      ? 'status-pill status-pill--open'
      : venue?.openNow === false
        ? 'status-pill status-pill--closed'
        : 'status-pill status-pill--neutral';

  const statusText = isLoadingVenue
    ? 'Checking live hours...'
    : venue?.openNowLabel ?? 'San Francisco Dental Clinic';

  const isStreetViewActive = viewMode !== 'map';

  return (
    <header className="clinic-header" data-testid="clinic-header">
      <div className="clinic-brand">
        <div className="brand-emblem" aria-hidden="true">
          <Stethoscope size={20} />
        </div>
        <div className="brand-meta">
          <div className="brand-title-row">
            <h1 className="brand-title">
              {venue?.displayName ?? '450 Sutter Dental'}
            </h1>
            <span className={statusClass}>{statusText}</span>
          </div>
          <p className="brand-subtitle">
            {venue?.formattedAddress ?? '450 Sutter St, San Francisco, CA'}
            {venue?.nationalPhoneNumber ? (
              <>
                {' · '}
                <Phone size={11} style={{ verticalAlign: '-1px' }} />{' '}
                {venue.nationalPhoneNumber}
              </>
            ) : null}
          </p>
        </div>
      </div>

      <div className="header-controls">
        <button
          type="button"
          data-testid="coverage-overlay-toggle"
          aria-pressed={showCoverage}
          className={`header-btn ${showCoverage ? 'header-btn--active' : ''}`}
          onClick={onToggleCoverage}
        >
          <Radar size={15} />
          <span>Home Visit 3.5 km</span>
        </button>

        <button
          type="button"
          data-testid="street-view-toggle"
          aria-pressed={isStreetViewActive}
          className={`header-btn ${isStreetViewActive ? 'header-btn--active' : ''}`}
          onClick={() => onChangeViewMode(viewMode === 'map' ? 'split' : 'map')}
        >
          <Eye size={15} />
          <span>{isStreetViewActive ? 'Hide Street View' : 'Street View Entrance'}</span>
        </button>

        <div className="view-mode-group" role="group" aria-label="Map view mode">
          <button
            type="button"
            className={`view-mode-tab ${viewMode === 'map' ? 'view-mode-tab--active' : ''}`}
            onClick={() => onChangeViewMode('map')}
          >
            <MapIcon size={13} />
            <span>Map</span>
          </button>
          <button
            type="button"
            className={`view-mode-tab ${viewMode === 'split' ? 'view-mode-tab--active' : ''}`}
            onClick={() => onChangeViewMode('split')}
          >
            <Columns2 size={13} />
            <span>Split</span>
          </button>
          <button
            type="button"
            className={`view-mode-tab ${viewMode === 'street-view' ? 'view-mode-tab--active' : ''}`}
            onClick={() => onChangeViewMode('street-view')}
          >
            <Eye size={13} />
            <span>Panorama</span>
          </button>
        </div>
      </div>
    </header>
  );
};
