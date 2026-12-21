import { GitCompare, Star, Trash2, X } from 'lucide-react';
import { CATEGORY_META, formatPriceLevel } from '../constants/neighborhoods';
import type { DiscoveredPlace } from '../types/places';

interface ComparisonPanelProps {
  isOpen: boolean;
  places: DiscoveredPlace[];
  onClose: () => void;
  onRemovePlace: (placeId: string) => void;
  onSelectPlace: (place: DiscoveredPlace) => void;
}

export function ComparisonPanel({
  isOpen,
  places,
  onClose,
  onRemovePlace,
  onSelectPlace,
}: ComparisonPanelProps) {
  if (!isOpen) return null;

  return (
    <section
      id="comparison-panel"
      className="comparison-panel"
      aria-label="Side-by-Side Place Comparison"
    >
      <div className="comparison-header">
        <div className="comparison-title-group">
          <GitCompare size={16} />
          <h3>Side-by-Side Comparison ({places.length}/3)</h3>
        </div>
        <button
          type="button"
          className="drawer-close-btn"
          onClick={onClose}
          aria-label="Close comparison panel"
        >
          <X size={18} />
        </button>
      </div>

      {places.length === 0 ? (
        <div className="comparison-empty">
          Select <strong>Compare</strong> on up to 3 places from the directory or details drawer to
          compare ratings, price levels, opening hours, and reviews side by side.
        </div>
      ) : (
        <div className="comparison-grid">
          {places.map((place) => {
            const meta = CATEGORY_META[place.category];
            const topReview = place.reviews?.[0];
            return (
              <article key={place.id} className="comparison-card">
                <div className="comparison-card-head">
                  <div>
                    <span
                      className="place-category-badge"
                      style={{ backgroundColor: `${meta.color}18`, color: meta.color }}
                    >
                      {place.primaryTypeDisplayName || meta.label}
                    </span>
                    <h4
                      className="comparison-card-title"
                      onClick={() => onSelectPlace(place)}
                    >
                      {place.displayName}
                    </h4>
                  </div>
                  <button
                    type="button"
                    className="btn-remove-compare"
                    onClick={() => onRemovePlace(place.id)}
                    aria-label={`Remove ${place.displayName} from comparison`}
                    title="Remove from comparison"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <dl className="comparison-specs">
                  <div>
                    <dt>Rating</dt>
                    <dd>
                      {typeof place.rating === 'number' ? (
                        <span className="inline-rating">
                          <Star size={12} fill="#f59e0b" color="#f59e0b" />
                          <strong>{place.rating.toFixed(1)}</strong>
                          {typeof place.userRatingCount === 'number' && (
                            <span> ({place.userRatingCount.toLocaleString()} reviews)</span>
                          )}
                        </span>
                      ) : (
                        'N/A'
                      )}
                    </dd>
                  </div>

                  <div>
                    <dt>Price Level</dt>
                    <dd>{formatPriceLevel(place.priceLevel)}</dd>
                  </div>

                  <div>
                    <dt>Today’s Hours</dt>
                    <dd>{place.todayHours ?? 'Hours not listed'}</dd>
                  </div>

                  <div>
                    <dt>Address</dt>
                    <dd>{place.formattedAddress}</dd>
                  </div>

                  {topReview && (
                    <div>
                      <dt>Top Review</dt>
                      <dd className="comparison-review-excerpt">
                        “{topReview.text || 'Rated ' + topReview.rating + '/5'}” —{' '}
                        <span>{topReview.authorName}</span>
                      </dd>
                    </div>
                  )}
                </dl>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
