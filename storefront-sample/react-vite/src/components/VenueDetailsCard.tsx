import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Globe,
  MapPin,
  Phone,
  Star,
} from 'lucide-react';
import type { ClinicDetails } from '../types';

interface VenueDetailsCardProps {
  clinic: ClinicDetails | null;
  loading: boolean;
  error: string | null;
  hasApiKey: boolean;
}

function renderStars(rating: number) {
  const filledCount = Math.round(rating);
  return Array.from({ length: 5 }, (_, idx) => (
    <Star
      key={idx}
      size={13}
      className={idx < filledCount ? 'star-filled' : 'star-empty'}
      fill={idx < filledCount ? 'currentColor' : 'none'}
    />
  ));
}

export function VenueDetailsCard({
  clinic,
  loading,
  error,
  hasApiKey,
}: VenueDetailsCardProps) {
  const [hoursExpanded, setHoursExpanded] = useState(false);

  return (
    <section className="panel-card" data-testid="venue-details-panel">
      <div className="panel-card-header">
        <div>
          <span className="eyebrow">Google Places Storefront</span>
          <h2 className="panel-title">Clinic Profile &amp; Patient Reviews</h2>
        </div>
        {clinic?.googleMapsURI && (
          <a
            href={clinic.googleMapsURI}
            target="_blank"
            rel="noopener noreferrer"
            className="maps-link-pill"
          >
            <span>Google Maps</span>
            <ExternalLink size={12} />
          </a>
        )}
      </div>

      {!hasApiKey && (
        <div className="notice-box">
          Add <code>VITE_GOOGLE_MAPS_API_KEY</code> to <code>.env.local</code> to load live
          business details, photos, opening hours, and reviews from Google Places API (New).
        </div>
      )}

      {hasApiKey && loading && (
        <div className="loading-skeleton" aria-busy="true">
          <div className="skeleton-line wide" />
          <div className="skeleton-line medium" />
          <div className="skeleton-grid">
            <div className="skeleton-photo" />
            <div className="skeleton-photo" />
          </div>
          <div className="skeleton-line" />
        </div>
      )}

      {hasApiKey && !loading && error && (
        <div className="error-inline" role="alert">
          Unable to load live clinic details: {error}
        </div>
      )}

      {clinic && (
        <div className="venue-body">
          <div className="venue-summary-block">
            <div className="venue-name-row">
              <h3>{clinic.name}</h3>
              {clinic.businessStatus === 'OPERATIONAL' && (
                <span className="verified-pill">Verified Active</span>
              )}
            </div>

            <div className="rating-row">
              {clinic.rating !== null ? (
                <>
                  <span className="rating-score">{clinic.rating.toFixed(1)}</span>
                  <span className="stars-row" aria-label={`Rated ${clinic.rating} out of 5`}>
                    {renderStars(clinic.rating)}
                  </span>
                  {clinic.userRatingCount !== null && (
                    <span className="review-count">
                      ({clinic.userRatingCount.toLocaleString()} Google reviews)
                    </span>
                  )}
                </>
              ) : (
                <span className="review-count">Rating unavailable</span>
              )}
            </div>

            <div className="venue-facts">
              <div className="fact-row">
                <MapPin size={15} className="fact-icon" />
                <span>{clinic.address}</span>
              </div>

              <div className="fact-row">
                <Clock size={15} className="fact-icon" />
                <div className="hours-summary">
                  <span
                    className={
                      clinic.isOpenNow === true
                        ? 'hours-status-open'
                        : clinic.isOpenNow === false
                          ? 'hours-status-closed'
                          : ''
                    }
                  >
                    {clinic.openStatusLabel}
                  </span>
                  {clinic.todayHours && (
                    <span className="today-hours"> · {clinic.todayHours}</span>
                  )}
                </div>
                {clinic.weekdayDescriptions.length > 0 && (
                  <button
                    type="button"
                    className="hours-toggle-btn"
                    onClick={() => setHoursExpanded((prev) => !prev)}
                    aria-expanded={hoursExpanded}
                  >
                    <span>{hoursExpanded ? 'Hide' : 'Weekly'}</span>
                    {hoursExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                )}
              </div>

              {hoursExpanded && clinic.weekdayDescriptions.length > 0 && (
                <ul className="weekly-hours-list">
                  {clinic.weekdayDescriptions.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}

              {clinic.nationalPhoneNumber && (
                <div className="fact-row">
                  <Phone size={15} className="fact-icon" />
                  <a href={`tel:${clinic.nationalPhoneNumber}`} className="fact-link">
                    {clinic.nationalPhoneNumber}
                  </a>
                </div>
              )}

              {clinic.websiteURI && (
                <div className="fact-row">
                  <Globe size={15} className="fact-icon" />
                  <a
                    href={clinic.websiteURI}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fact-link"
                  >
                    {clinic.websiteURI.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                  </a>
                </div>
              )}
            </div>
          </div>

          {clinic.photos.length > 0 && (
            <div className="photo-strip" aria-label="Clinic photos from Google Places">
              {clinic.photos.map((photo, index) => (
                <figure key={`${photo.url}-${index}`} className="photo-card">
                  <img
                    src={photo.url}
                    alt={`${clinic.name} photo ${index + 1}`}
                    loading="lazy"
                  />
                  {photo.authorName && (
                    <figcaption className="photo-attribution">
                      Photo by{' '}
                      {photo.authorUri ? (
                        <a
                          href={photo.authorUri}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {photo.authorName}
                        </a>
                      ) : (
                        <span>{photo.authorName}</span>
                      )}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          )}

          <div className="reviews-section">
            <div className="reviews-header">
              <h4>Recent Google Reviews</h4>
              <span className="places-attribution">Powered by Google Places</span>
            </div>

            {clinic.reviews.length > 0 ? (
              <ul className="reviews-list" data-testid="venue-reviews-list">
                {clinic.reviews.slice(0, 4).map((review, idx) => (
                  <li key={`${review.authorName}-${idx}`} className="review-item">
                    <div className="review-top">
                      <div className="review-author">
                        {review.authorPhotoUri ? (
                          <img
                            src={review.authorPhotoUri}
                            alt={review.authorName}
                            className="reviewer-avatar"
                            loading="lazy"
                          />
                        ) : (
                          <span className="reviewer-initial" aria-hidden="true">
                            {review.authorName.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <div>
                          {review.authorUri ? (
                            <a
                              href={review.authorUri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="reviewer-name"
                            >
                              {review.authorName}
                            </a>
                          ) : (
                            <span className="reviewer-name">{review.authorName}</span>
                          )}
                          {review.relativeTime && (
                            <span className="review-time">{review.relativeTime}</span>
                          )}
                        </div>
                      </div>
                      {review.rating !== null && (
                        <div className="review-stars" aria-label={`${review.rating} stars`}>
                          {renderStars(review.rating)}
                        </div>
                      )}
                    </div>
                    {review.text && <p className="review-text">{review.text}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty-copy" data-testid="venue-reviews-list">
                No recent text reviews returned for this listing.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
