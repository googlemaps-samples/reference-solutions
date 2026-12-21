import { ExternalLink, MapPin, Mountain, Star } from 'lucide-react';
import type { ActiveLocationDetails } from '../data/trailData';

interface SelectedViewpointCardProps {
  details: ActiveLocationDetails | null;
  isLoading: boolean;
}

export function SelectedViewpointCard({
  details,
  isLoading,
}: SelectedViewpointCardProps) {
  return (
    <section
      className="panel-card"
      data-testid="selected-viewpoint-card"
      aria-label="Selected Viewpoint Details"
    >
      <div className="viewpoint-header">
        <div>
          <h2 className="panel-title">
            <MapPin size={14} color="#f87171" aria-hidden="true" />
            <span>Active Waypoint &amp; Place Details</span>
          </h2>
        </div>
        {details && (
          <span
            className={`viewpoint-tag${details.source === 'search' ? ' searched' : ''}`}
          >
            {details.source === 'search' ? 'Searched Place' : 'Tour Stop'}
          </span>
        )}
      </div>

      {!details ? (
        <p className="viewpoint-address">
          {isLoading
            ? 'Loading live Places & Elevation details...'
            : 'Select a tour chapter or search a Lake Tahoe landmark to inspect live elevation and place details.'}
        </p>
      ) : (
        <>
          <h3 className="viewpoint-title">{details.displayName || details.title}</h3>
          {details.subtitle && (
            <p className="viewpoint-address">{details.subtitle}</p>
          )}
          {details.formattedAddress && (
            <p className="viewpoint-address">{details.formattedAddress}</p>
          )}

          <div className="viewpoint-stats-row">
            <span className="stat-pill">
              <Mountain size={12} color="#38bdf8" aria-hidden="true" />
              <span>
                {details.elevationMeters != null
                  ? `${Math.round(details.elevationMeters).toLocaleString()} m (${Math.round(
                      details.elevationMeters * 3.28084,
                    ).toLocaleString()} ft)`
                  : isLoading
                    ? 'Sampling elevation...'
                    : 'Elevation pending'}
              </span>
            </span>

            {typeof details.rating === 'number' && (
              <span className="stat-pill rating">
                <Star size={12} fill="#fbbf24" color="#fbbf24" aria-hidden="true" />
                <span>
                  {details.rating.toFixed(1)}
                  {typeof details.userRatingCount === 'number'
                    ? ` (${details.userRatingCount.toLocaleString()})`
                    : ''}
                </span>
              </span>
            )}

            <span className="stat-pill">
              <span>
                {details.lat.toFixed(4)}, {details.lng.toFixed(4)}
              </span>
            </span>
          </div>

          {details.googleMapsUri && (
            <a
              className="viewpoint-link"
              href={details.googleMapsUri}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>Open in Google Maps</span>
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          )}
        </>
      )}
    </section>
  );
}
