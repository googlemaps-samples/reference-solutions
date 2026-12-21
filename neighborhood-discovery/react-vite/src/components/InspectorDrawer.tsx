import { useState, type FormEvent } from 'react';
import {
  Clock,
  ExternalLink,
  GitCompareArrows,
  Globe,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Pin,
  Star,
  X,
} from 'lucide-react';
import { CATEGORY_META } from '../constants/london';
import type {
  InspectorState,
  NormalizedPlace,
} from '../types/neighborhood';
import {
  formatDistanceFromCenter,
  formatPriceLevel,
  getTodayWeekdayIndex,
} from '../utils/placesFormat';

interface InspectorDrawerProps {
  inspector: InspectorState;
  place: NormalizedPlace | null;
  isLoadingDetails: boolean;
  isCompared: boolean;
  compareFull: boolean;
  searchCenter: google.maps.LatLngLiteral;
  onClose: () => void;
  onToggleCompare: (placeId: string) => void;
  onSaveCommunitySpot: (payload: {
    name: string;
    note: string;
    category: string;
    position: google.maps.LatLngLiteral;
    formattedAddress: string;
  }) => void;
  onSearchFromCoordinates: (
    center: google.maps.LatLngLiteral,
    label: string,
  ) => void;
}

export function InspectorDrawer({
  inspector,
  place,
  isLoadingDetails,
  isCompared,
  compareFull,
  searchCenter,
  onClose,
  onToggleCompare,
  onSaveCommunitySpot,
  onSearchFromCoordinates,
}: InspectorDrawerProps) {
  const [spotName, setSpotName] = useState('');
  const [spotNote, setSpotNote] = useState('');
  const [spotCategory, setSpotCategory] = useState('Local Gem');

  if (inspector.mode === 'closed') {
    return null;
  }

  if (inspector.mode === 'reverse-geocode') {
    const { loading, error, result, pendingPosition } = inspector;
    const coordsLabel = `${pendingPosition.lat.toFixed(5)}, ${pendingPosition.lng.toFixed(5)}`;

    const handleSubmitSpot = (e: FormEvent) => {
      e.preventDefault();
      const trimmedName = spotName.trim();
      if (!trimmedName) {
        return;
      }
      onSaveCommunitySpot({
        name: trimmedName,
        note: spotNote.trim(),
        category: spotCategory,
        position: result?.position ?? pendingPosition,
        formattedAddress: result?.formattedAddress ?? coordsLabel,
      });
      setSpotName('');
      setSpotNote('');
    };

    return (
      <aside
        className="inspector-drawer"
        data-testid="reverse-geocode-inspector"
        aria-label="Map Point Reverse Geocode Inspector"
      >
        <div className="drawer-header">
          <div className="drawer-header-badge">
            <MapPin size={15} />
            <span>Map Pin &amp; Reverse Geocode</span>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close inspector"
          >
            <X size={16} />
          </button>
        </div>

        <div className="drawer-body">
          {loading ? (
            <div className="drawer-loading">
              <Loader2 size={20} className="spin" />
              <span>Resolving street address for {coordsLabel}...</span>
            </div>
          ) : error ? (
            <div className="inline-alert inline-alert--error">{error}</div>
          ) : (
            <>
              <div className="geocode-card">
                <span className="geocode-card__eyebrow">Resolved Street Address</span>
                <h3 className="geocode-card__address">
                  {result?.formattedAddress ?? 'Address unavailable'}
                </h3>

                <dl className="geocode-meta-grid">
                  <div>
                    <dt>Coordinates</dt>
                    <dd className="mono-value">{coordsLabel}</dd>
                  </div>
                  {result?.neighborhood && (
                    <div>
                      <dt>Area / District</dt>
                      <dd>{result.neighborhood}</dd>
                    </div>
                  )}
                  {result?.postalCode && (
                    <div>
                      <dt>Postcode</dt>
                      <dd>{result.postalCode}</dd>
                    </div>
                  )}
                  {result?.plusCode && (
                    <div>
                      <dt>Plus Code</dt>
                      <dd className="mono-value">{result.plusCode}</dd>
                    </div>
                  )}
                </dl>

                <button
                  type="button"
                  className="btn btn-secondary btn-full"
                  onClick={() =>
                    onSearchFromCoordinates(
                      result?.position ?? pendingPosition,
                      result?.neighborhood ??
                        result?.formattedAddress?.split(',')[0] ??
                        'Selected Location',
                    )
                  }
                >
                  <Navigation size={14} />
                  <span>Discover places within 5 km of this point</span>
                </button>
              </div>

              <form className="community-spot-form" onSubmit={handleSubmitSpot}>
                <h4>
                  <Pin size={14} />
                  <span>Pin a Community Spot Here</span>
                </h4>
                <p className="form-help">
                  Save a local landmark, hidden courtyard, or meetup point for this
                  browser session.
                </p>

                <label className="field-label">
                  <span>Spot Name *</span>
                  <input
                    type="text"
                    required
                    className="text-input"
                    data-testid="community-spot-name-input"
                    placeholder="e.g., Neal's Yard Quiet Bench"
                    value={spotName}
                    onChange={(e) => setSpotName(e.target.value)}
                  />
                </label>

                <label className="field-label">
                  <span>Category Tag</span>
                  <select
                    className="text-input"
                    value={spotCategory}
                    onChange={(e) => setSpotCategory(e.target.value)}
                  >
                    <option value="Local Gem">Local Gem</option>
                    <option value="Scenic View">Scenic View</option>
                    <option value="Work-Friendly">Work-Friendly</option>
                    <option value="Community Space">Community Space</option>
                  </select>
                </label>

                <label className="field-label">
                  <span>Notes / Tip</span>
                  <textarea
                    rows={3}
                    className="text-input"
                    data-testid="community-spot-note-input"
                    placeholder="Why is this spot worth visiting?"
                    value={spotNote}
                    onChange={(e) => setSpotNote(e.target.value)}
                  />
                </label>

                <button
                  type="submit"
                  className="btn btn-primary btn-full"
                  data-testid="save-community-spot-button"
                  disabled={!spotName.trim()}
                >
                  <Pin size={14} />
                  <span>Save Community Spot</span>
                </button>
              </form>
            </>
          )}
        </div>
      </aside>
    );
  }

  if (!place) {
    return null;
  }

  const meta = CATEGORY_META[place.category];
  const price = formatPriceLevel(place.priceLevel);
  const todayIdx = getTodayWeekdayIndex();
  const distanceLabel = formatDistanceFromCenter(searchCenter, place.position);

  return (
    <aside
      className="inspector-drawer"
      data-testid="place-details-drawer"
      aria-label={`Details for ${place.displayName}`}
    >
      <div className="drawer-header">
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
          className="icon-btn"
          onClick={onClose}
          aria-label="Close details drawer"
        >
          <X size={16} />
        </button>
      </div>

      <div className="drawer-body">
        {place.photoUrl && (
          <div className="drawer-photo-wrap">
            <img
              src={place.photoUrl}
              alt={place.displayName}
              className="drawer-photo"
              loading="lazy"
            />
            {place.photoAttribution && (
              <span className="drawer-photo-credit">
                Photo: {place.photoAttribution}
              </span>
            )}
          </div>
        )}

        <div className="drawer-title-block">
          <h2 className="drawer-place-title">{place.displayName}</h2>
          <p className="drawer-place-address">{place.formattedAddress}</p>
        </div>

        <div className="drawer-stats-row">
          {place.rating !== null && (
            <div className="drawer-stat">
              <Star size={14} fill="#F59E0B" stroke="#F59E0B" />
              <strong>{place.rating.toFixed(1)}</strong>
              {place.userRatingCount !== null && (
                <span>({place.userRatingCount.toLocaleString()} reviews)</span>
              )}
            </div>
          )}

          {price && (
            <div className="drawer-stat">
              <strong>{price.symbol}</strong>
              <span>{price.label}</span>
            </div>
          )}

          <div className="drawer-stat">
            <span>{distanceLabel} away</span>
          </div>
        </div>

        {place.editorialSummary && (
          <p className="drawer-editorial">{place.editorialSummary}</p>
        )}

        <div className="drawer-action-bar">
          <button
            type="button"
            className={`btn ${
              isCompared ? 'btn-compare-active' : 'btn-primary'
            } btn-full`}
            data-testid="drawer-compare-button"
            disabled={!isCompared && compareFull}
            onClick={() => onToggleCompare(place.id)}
          >
            <GitCompareArrows size={15} />
            <span>
              {isCompared
                ? 'In Side-by-Side Comparison'
                : compareFull
                  ? 'Comparison Full (3/3)'
                  : 'Add to Comparison'}
            </span>
          </button>
        </div>

        {isLoadingDetails && !place.detailsLoaded && (
          <div className="drawer-loading-inline">
            <Loader2 size={14} className="spin" />
            <span>Fetching live opening hours, contact &amp; reviews...</span>
          </div>
        )}

        <div className="drawer-links-list">
          {place.internationalPhoneNumber && (
            <a
              href={`tel:${place.internationalPhoneNumber}`}
              className="drawer-info-row"
            >
              <Phone size={14} />
              <span>{place.internationalPhoneNumber}</span>
            </a>
          )}
          {place.websiteURI && (
            <a
              href={place.websiteURI}
              target="_blank"
              rel="noopener noreferrer"
              className="drawer-info-row"
            >
              <Globe size={14} />
              <span>Official Website</span>
              <ExternalLink size={12} className="ml-auto" />
            </a>
          )}
          {place.googleMapsURI && (
            <a
              href={place.googleMapsURI}
              target="_blank"
              rel="noopener noreferrer"
              className="drawer-info-row"
            >
              <MapPin size={14} />
              <span>View on Google Maps</span>
              <ExternalLink size={12} className="ml-auto" />
            </a>
          )}
        </div>

        {place.weekdayDescriptions.length > 0 && (
          <section className="drawer-section">
            <h3 className="drawer-section-title">
              <Clock size={14} />
              <span>Weekly Opening Hours</span>
            </h3>
            <ul className="hours-list">
              {place.weekdayDescriptions.map((line, idx) => (
                <li
                  key={line}
                  className={`hours-list__item ${
                    idx === todayIdx ? 'is-today' : ''
                  }`}
                >
                  {line}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="drawer-section">
          <h3 className="drawer-section-title">
            <Star size={14} />
            <span>Customer Reviews</span>
          </h3>

          {place.reviews.length === 0 ? (
            <p className="muted-meta">
              {isLoadingDetails
                ? 'Loading reviews...'
                : 'No written reviews returned for this place.'}
            </p>
          ) : (
            <div className="reviews-stack">
              {place.reviews.map((rev) => (
                <article key={rev.id} className="review-card">
                  <div className="review-card__header">
                    <strong>{rev.authorName}</strong>
                    <div className="review-card__meta">
                      {rev.rating !== null && (
                        <span className="review-stars">
                          <Star size={11} fill="#F59E0B" stroke="#F59E0B" />
                          {rev.rating.toFixed(1)}
                        </span>
                      )}
                      {rev.relativeTime && <span>{rev.relativeTime}</span>}
                    </div>
                  </div>
                  {rev.text && <p className="review-card__text">{rev.text}</p>}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
