import React from 'react';
import { ExternalLink, MapPin, Mountain, Star } from 'lucide-react';
import { metersToFeet } from '../data/tahoeTrail';
import type { SelectedLandmark } from '../types/trail';

interface SelectedViewpointCardProps {
  landmark: SelectedLandmark | null;
  isLoadingDetails: boolean;
}

export const SelectedViewpointCard: React.FC<SelectedViewpointCardProps> = ({
  landmark,
  isLoadingDetails
}) => {
  if (!landmark) {
    return (
      <section
        className="sidebar-section"
        data-testid="selected-viewpoint-card"
        aria-label="Selected Viewpoint Details"
      >
        <div className="viewpoint-card-empty">
          Select a chapter stop or search any Lake Tahoe landmark to inspect live
          Places &amp; Elevation details.
        </div>
      </section>
    );
  }

  const elevationMeters = landmark.elevationMeters;
  const sourceLabel =
    landmark.source === 'chapter'
      ? 'Trail Chapter'
      : landmark.source === 'place'
        ? 'Places Search'
        : 'Elevation Sample';

  return (
    <section
      className="sidebar-section"
      data-testid="selected-viewpoint-card"
      aria-label="Selected Viewpoint Details"
    >
      <div className="section-header-row">
        <span className="viewpoint-source-pill">{sourceLabel}</span>
        {isLoadingDetails && (
          <span className="loading-inline-pill">Syncing live API…</span>
        )}
      </div>

      <h3 className="viewpoint-title">{landmark.title}</h3>
      <p className="viewpoint-subtitle">{landmark.subtitle}</p>

      {landmark.description && (
        <p className="viewpoint-description">{landmark.description}</p>
      )}

      <div className="viewpoint-stats-grid">
        <div className="viewpoint-stat-box">
          <span className="stat-box-label">
            <Mountain size={12} /> Elevation
          </span>
          <span className="stat-box-value">
            {elevationMeters != null
              ? `${Math.round(elevationMeters).toLocaleString()} m`
              : '—'}
          </span>
          {elevationMeters != null && (
            <span className="stat-box-sub">
              {Math.round(metersToFeet(elevationMeters)).toLocaleString()} ft
            </span>
          )}
        </div>

        <div className="viewpoint-stat-box">
          <span className="stat-box-label">
            <MapPin size={12} /> Coordinates
          </span>
          <span className="stat-box-value">
            {landmark.location.lat.toFixed(4)}°
          </span>
          <span className="stat-box-sub">
            {landmark.location.lng.toFixed(4)}°
          </span>
        </div>
      </div>

      {landmark.formattedAddress && (
        <p className="viewpoint-address">{landmark.formattedAddress}</p>
      )}

      {(landmark.rating != null || landmark.googleMapsURI) && (
        <div className="viewpoint-footer-row">
          {landmark.rating != null ? (
            <span className="place-rating-badge">
              <Star size={12} fill="currentColor" />
              <span>{landmark.rating.toFixed(1)}</span>
              {landmark.userRatingCount != null && (
                <span className="rating-count">
                  ({landmark.userRatingCount.toLocaleString()})
                </span>
              )}
            </span>
          ) : (
            <span />
          )}

          {landmark.googleMapsURI && (
            <a
              href={landmark.googleMapsURI}
              target="_blank"
              rel="noopener noreferrer"
              className="google-maps-link"
            >
              <span>Open in Google Maps</span>
              <ExternalLink size={12} />
            </a>
          )}
        </div>
      )}
    </section>
  );
};
