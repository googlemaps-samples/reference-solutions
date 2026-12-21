import { ExternalLink, Eye, GitCompareArrows, Star, Trash2, X } from 'lucide-react';
import { CATEGORY_META } from '../constants/london';
import type { NormalizedPlace } from '../types/neighborhood';
import {
  formatDistanceFromCenter,
  formatPriceLevel,
} from '../utils/placesFormat';

interface ComparisonPanelProps {
  isOpen: boolean;
  places: NormalizedPlace[];
  searchCenter: google.maps.LatLngLiteral;
  onClose: () => void;
  onInspectPlace: (placeId: string) => void;
  onRemovePlace: (placeId: string) => void;
  onClearAll: () => void;
}

export function ComparisonPanel({
  isOpen,
  places,
  searchCenter,
  onClose,
  onInspectPlace,
  onRemovePlace,
  onClearAll,
}: ComparisonPanelProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <section
      className="comparison-panel"
      data-testid="comparison-panel"
      aria-label="Side-by-side place comparison"
    >
      <div className="comparison-panel__header">
        <div className="comparison-panel__title">
          <GitCompareArrows size={16} />
          <h3>Side-by-Side Comparison ({places.length}/3)</h3>
        </div>
        <div className="comparison-panel__actions">
          {places.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onClearAll}
            >
              Clear all
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close comparison panel"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {places.length === 0 ? (
        <div className="comparison-empty">
          Select <strong>Compare</strong> on up to 3 neighborhood places in the
          directory or details drawer to compare ratings, prices, opening hours, and
          reviews side by side.
        </div>
      ) : (
        <div className="comparison-grid">
          {places.map((place) => {
            const meta = CATEGORY_META[place.category];
            const price = formatPriceLevel(place.priceLevel);
            const distance = formatDistanceFromCenter(searchCenter, place.position);
            const topReview = place.reviews[0];

            return (
              <article key={place.id} className="compare-card">
                <div className="compare-card__head">
                  <span
                    className="category-badge"
                    style={{
                      color: meta.color,
                      backgroundColor: meta.bgTint,
                      borderColor: meta.borderColor,
                    }}
                  >
                    {place.primaryTypeLabel}
                  </span>
                  <button
                    type="button"
                    className="icon-btn icon-btn--danger"
                    onClick={() => onRemovePlace(place.id)}
                    aria-label={`Remove ${place.displayName} from comparison`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <h4 className="compare-card__name">{place.displayName}</h4>

                <dl className="compare-card__rows">
                  <div>
                    <dt>Rating</dt>
                    <dd>
                      {place.rating !== null ? (
                        <span className="rating-pill">
                          <Star size={12} fill="#F59E0B" stroke="#F59E0B" />
                          <strong>{place.rating.toFixed(1)}</strong>
                          {place.userRatingCount !== null && (
                            <span className="review-count">
                              ({place.userRatingCount.toLocaleString()})
                            </span>
                          )}
                        </span>
                      ) : (
                        '—'
                      )}
                    </dd>
                  </div>

                  <div>
                    <dt>Price</dt>
                    <dd>{price ? `${price.symbol} (${price.label})` : 'Not listed'}</dd>
                  </div>

                  <div>
                    <dt>Distance</dt>
                    <dd>{distance}</dd>
                  </div>

                  <div>
                    <dt>Today&apos;s Hours</dt>
                    <dd>{place.todayHours ?? 'See details'}</dd>
                  </div>

                  <div>
                    <dt>Address</dt>
                    <dd className="compare-card__address">{place.formattedAddress}</dd>
                  </div>

                  {topReview?.text && (
                    <div>
                      <dt>Latest Review</dt>
                      <dd className="compare-card__snippet">
                        &ldquo;{topReview.text.slice(0, 110)}
                        {topReview.text.length > 110 ? '…' : ''}&rdquo;
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="compare-card__footer">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onInspectPlace(place.id)}
                  >
                    <Eye size={13} />
                    <span>Full Details</span>
                  </button>
                  {place.googleMapsURI && (
                    <a
                      href={place.googleMapsURI}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-ghost btn-sm"
                    >
                      <span>Maps</span>
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
