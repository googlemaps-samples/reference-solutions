import React, { useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Globe,
  Phone,
  Star,
} from 'lucide-react';
import type { VenueDetails } from '../types/storefront';

interface VenueDetailsPanelProps {
  venue: VenueDetails | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  hasApiKey: boolean;
}

export const VenueDetailsPanel: React.FC<VenueDetailsPanelProps> = ({
  venue,
  isLoading,
  error,
  onRetry,
  hasApiKey,
}) => {
  const [hoursExpanded, setHoursExpanded] = useState<boolean>(false);

  return (
    <section className="card" data-testid="venue-details-panel">
      <div className="card-header">
        <h2 className="card-title">
          <Building2 size={16} color="#0f766e" />
          <span>Clinic Storefront &amp; Reviews</span>
        </h2>
        {venue?.googleMapsURI ? (
          <a
            href={venue.googleMapsURI}
            target="_blank"
            rel="noopener noreferrer"
            className="venue-link"
          >
            <span>Google Maps</span>
            <ExternalLink size={12} />
          </a>
        ) : null}
      </div>

      {!hasApiKey ? (
        <div className="alert-banner">
          Configure <code>VITE_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code> to load live
          Google Places business details, photos, opening hours, and reviews.
        </div>
      ) : isLoading && !venue ? (
        <p className="venue-address">Loading live venue details from Places API (New)...</p>
      ) : error && !venue ? (
        <div className="alert-banner">
          <div>{error}</div>
          <button
            type="button"
            className="link-btn"
            style={{ marginTop: 6 }}
            onClick={onRetry}
          >
            Retry Google Places lookup
          </button>
        </div>
      ) : venue ? (
        <>
          {venue.photos.length > 0 ? (
            <div className="photo-strip">
              {venue.photos.map((photo, index) => {
                const primaryAttr = photo.authorAttributions[0];
                return (
                  <div className="photo-tile" key={`${photo.url}-${index}`}>
                    <img
                      src={photo.url}
                      alt={`${venue.displayName} photo ${index + 1}`}
                      loading="lazy"
                    />
                    {primaryAttr ? (
                      <div className="photo-attribution">
                        Photo:{' '}
                        {primaryAttr.uri ? (
                          <a
                            href={primaryAttr.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {primaryAttr.displayName}
                          </a>
                        ) : (
                          primaryAttr.displayName
                        )}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}

          <h3 className="venue-title">{venue.displayName}</h3>
          <p className="venue-address">{venue.formattedAddress}</p>

          <div className="rating-row">
            {venue.rating != null ? (
              <span className="rating-score">
                <Star size={15} className="star-icon" />
                <span>{venue.rating.toFixed(1)}</span>
              </span>
            ) : null}
            {venue.userRatingCount != null ? (
              <span className="rating-count">
                ({venue.userRatingCount.toLocaleString()} Google reviews)
              </span>
            ) : null}
            <span
              className={
                venue.openNow === true
                  ? 'status-pill status-pill--open'
                  : venue.openNow === false
                    ? 'status-pill status-pill--closed'
                    : 'status-pill status-pill--neutral'
              }
            >
              {venue.openNowLabel}
            </span>
          </div>

          <div className="venue-links">
            {venue.nationalPhoneNumber ? (
              <a href={`tel:${venue.nationalPhoneNumber}`} className="venue-link">
                <Phone size={12} />
                <span>{venue.nationalPhoneNumber}</span>
              </a>
            ) : null}
            {venue.websiteURI ? (
              <a
                href={venue.websiteURI}
                target="_blank"
                rel="noopener noreferrer"
                className="venue-link"
              >
                <Globe size={12} />
                <span>Clinic Website</span>
                <ExternalLink size={11} />
              </a>
            ) : null}
          </div>

          {venue.weekdayDescriptions.length > 0 ? (
            <div>
              <button
                type="button"
                className="hours-toggle"
                aria-expanded={hoursExpanded}
                onClick={() => setHoursExpanded((prev) => !prev)}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Clock size={14} />
                  <span>Weekly Opening Hours</span>
                </span>
                {hoursExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
              {hoursExpanded ? (
                <ul className="hours-list">
                  {venue.weekdayDescriptions.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <div className="reviews-section">
            <h4 className="reviews-heading">
              <span>Verified Google Reviews</span>
              <span style={{ fontSize: 11, fontWeight: 500, color: '#647982' }}>
                Places API (New)
              </span>
            </h4>

            <div className="reviews-list" data-testid="venue-reviews-list">
              {venue.reviews.length > 0 ? (
                venue.reviews.map((review) => (
                  <article className="review-item" key={review.id}>
                    <div className="review-meta">
                      {review.authorUri ? (
                        <a
                          href={review.authorUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="review-author"
                        >
                          {review.authorName}
                        </a>
                      ) : (
                        <span className="review-author">{review.authorName}</span>
                      )}
                      <span className="review-sub">
                        {review.rating != null ? (
                          <>
                            <Star size={11} className="star-icon" />
                            <span>{review.rating.toFixed(1)}</span>
                          </>
                        ) : null}
                        {review.relativePublishTimeDescription
                          ? `· ${review.relativePublishTimeDescription}`
                          : ''}
                      </span>
                    </div>
                    {review.text ? <p className="review-text">{review.text}</p> : null}
                  </article>
                ))
              ) : (
                <p className="review-text">No public reviews returned for this listing.</p>
              )}
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
};
