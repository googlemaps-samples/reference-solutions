import { useState } from 'react';
import {
  Clock,
  ExternalLink,
  GitCompare,
  Globe,
  MapPin,
  Phone,
  PlusCircle,
  Star,
  X,
} from 'lucide-react';
import {
  CATEGORY_META,
  CORE_CATEGORIES,
  formatPriceLevel,
} from '../constants/neighborhoods';
import type {
  CommunitySpot,
  CorePlaceCategory,
  DiscoveredPlace,
  ReverseGeocodeInfo,
} from '../types/places';

interface PlaceDetailsDrawerProps {
  selectedPlace: DiscoveredPlace | null;
  isLoadingDetails: boolean;
  isCompared: boolean;
  canAddToCompare: boolean;
  reverseGeocodeInfo: ReverseGeocodeInfo | null;
  isReverseGeocoding: boolean;
  selectedCommunitySpot: CommunitySpot | null;
  onClosePlace: () => void;
  onCloseReverseGeocode: () => void;
  onCloseCommunitySpot: () => void;
  onToggleCompare: (place: DiscoveredPlace) => void;
  onSaveCommunitySpot: (spot: {
    name: string;
    note: string;
    category: CorePlaceCategory;
  }) => void;
}

export function PlaceDetailsDrawer({
  selectedPlace,
  isLoadingDetails,
  isCompared,
  canAddToCompare,
  reverseGeocodeInfo,
  isReverseGeocoding,
  selectedCommunitySpot,
  onClosePlace,
  onCloseReverseGeocode,
  onCloseCommunitySpot,
  onToggleCompare,
  onSaveCommunitySpot,
}: PlaceDetailsDrawerProps) {
  const [spotName, setSpotName] = useState<string>('');
  const [spotNote, setSpotNote] = useState<string>('');
  const [spotCategory, setSpotCategory] = useState<CorePlaceCategory>('cafe');
  const [showPinForm, setShowPinForm] = useState<boolean>(true);

  if (reverseGeocodeInfo || isReverseGeocoding) {
    const handleSpotSubmit = (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!spotName.trim()) return;
      onSaveCommunitySpot({
        name: spotName.trim(),
        note: spotNote.trim(),
        category: spotCategory,
      });
      setSpotName('');
      setSpotNote('');
    };

    return (
      <section
        id="reverse-geocode-inspector"
        className="floating-details-drawer"
        aria-label="Reverse Geocode Inspector"
      >
        <div className="drawer-header">
          <div>
            <span className="drawer-eyebrow">Map Click · Reverse Geocoding</span>
            <h2 className="drawer-title">Location Inspector</h2>
          </div>
          <button
            type="button"
            className="drawer-close-btn"
            onClick={onCloseReverseGeocode}
            aria-label="Close reverse geocode inspector"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {isReverseGeocoding && !reverseGeocodeInfo ? (
            <div className="drawer-loading">
              <div className="spinner" />
              <p>Looking up street address via Geocoding API…</p>
            </div>
          ) : reverseGeocodeInfo ? (
            <>
              <div className="geocode-card">
                <div className="geocode-address-row">
                  <MapPin size={16} className="accent-icon" />
                  <div>
                    <div className="geocode-label">Street Address</div>
                    <div className="geocode-value" data-testid="reverse-geocode-address">
                      {reverseGeocodeInfo.formattedAddress}
                    </div>
                  </div>
                </div>

                <div className="geocode-coords-grid">
                  <div>
                    <span className="geocode-label">Latitude</span>
                    <code className="coord-code">
                      {reverseGeocodeInfo.location.lat.toFixed(6)}
                    </code>
                  </div>
                  <div>
                    <span className="geocode-label">Longitude</span>
                    <code className="coord-code">
                      {reverseGeocodeInfo.location.lng.toFixed(6)}
                    </code>
                  </div>
                </div>

                {reverseGeocodeInfo.placeId && (
                  <div className="geocode-place-id">
                    <span className="geocode-label">Place ID</span>
                    <code className="place-id-code">{reverseGeocodeInfo.placeId}</code>
                  </div>
                )}
              </div>

              <div className="pin-spot-box">
                <div className="pin-spot-header">
                  <h3>Pin as Community Spot</h3>
                  <button
                    type="button"
                    id="pin-community-spot-button"
                    className="btn-secondary-sm"
                    onClick={() => setShowPinForm((prev) => !prev)}
                  >
                    <PlusCircle size={14} />
                    <span>{showPinForm ? 'Hide Form' : 'New Pin'}</span>
                  </button>
                </div>

                {showPinForm && (
                  <form className="community-spot-form" onSubmit={handleSpotSubmit}>
                    <label className="form-field">
                      <span>Spot Name</span>
                      <input
                        id="community-spot-name-input"
                        type="text"
                        required
                        value={spotName}
                        onChange={(e) => setSpotName(e.target.value)}
                        placeholder="e.g. Hidden Courtyard Bench"
                      />
                    </label>

                    <label className="form-field">
                      <span>Category</span>
                      <select
                        value={spotCategory}
                        onChange={(e) => setSpotCategory(e.target.value as CorePlaceCategory)}
                      >
                        {CORE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {CATEGORY_META[cat].label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="form-field">
                      <span>Community Note</span>
                      <textarea
                        id="community-spot-note-input"
                        rows={3}
                        value={spotNote}
                        onChange={(e) => setSpotNote(e.target.value)}
                        placeholder="Share tips, atmosphere, or local highlights…"
                      />
                    </label>

                    <button
                      type="submit"
                      id="save-community-spot-button"
                      className="btn-primary-full"
                      disabled={!spotName.trim()}
                    >
                      <PlusCircle size={15} />
                      <span>Save Community Spot</span>
                    </button>
                  </form>
                )}
              </div>
            </>
          ) : null}
        </div>
      </section>
    );
  }

  if (selectedCommunitySpot) {
    const meta = CATEGORY_META[selectedCommunitySpot.category];
    return (
      <section
        id="place-details-drawer"
        className="floating-details-drawer"
        aria-label="Community Spot Details"
      >
        <div className="drawer-header">
          <div>
            <span className="drawer-eyebrow" style={{ color: '#0f766e' }}>
              Pinned Community Spot · {meta.label}
            </span>
            <h2 className="drawer-title">{selectedCommunitySpot.name}</h2>
          </div>
          <button
            type="button"
            className="drawer-close-btn"
            onClick={onCloseCommunitySpot}
            aria-label="Close community spot details"
          >
            <X size={18} />
          </button>
        </div>
        <div className="drawer-body">
          <div className="geocode-card">
            <div className="geocode-label">Address</div>
            <div className="geocode-value">{selectedCommunitySpot.address}</div>
            <div className="geocode-coords-grid">
              <div>
                <span className="geocode-label">Latitude</span>
                <code className="coord-code">{selectedCommunitySpot.location.lat.toFixed(6)}</code>
              </div>
              <div>
                <span className="geocode-label">Longitude</span>
                <code className="coord-code">{selectedCommunitySpot.location.lng.toFixed(6)}</code>
              </div>
            </div>
          </div>
          {selectedCommunitySpot.note && (
            <div className="drawer-section">
              <h4>Community Note</h4>
              <p className="review-text">{selectedCommunitySpot.note}</p>
            </div>
          )}
        </div>
      </section>
    );
  }

  if (!selectedPlace) return null;

  const meta = CATEGORY_META[selectedPlace.category];
  const heroPhoto = selectedPlace.photos?.[0];

  return (
    <section
      id="place-details-drawer"
      className="floating-details-drawer"
      aria-label="Place Details Drawer"
    >
      <div className="drawer-header">
        <div>
          <span className="drawer-eyebrow" style={{ color: meta.color }}>
            {selectedPlace.primaryTypeDisplayName || meta.label}
          </span>
          <h2 className="drawer-title">{selectedPlace.displayName}</h2>
        </div>
        <button
          type="button"
          className="drawer-close-btn"
          onClick={onClosePlace}
          aria-label="Close place details drawer"
        >
          <X size={18} />
        </button>
      </div>

      <div className="drawer-body">
        {heroPhoto && (
          <figure className="drawer-photo-frame">
            <img
              src={heroPhoto.uri}
              alt={selectedPlace.displayName}
              className="drawer-photo"
              loading="lazy"
            />
            {heroPhoto.authorName && (
              <figcaption className="photo-attribution">
                Photo:{' '}
                {heroPhoto.authorUri ? (
                  <a href={heroPhoto.authorUri} target="_blank" rel="noopener noreferrer">
                    {heroPhoto.authorName}
                  </a>
                ) : (
                  heroPhoto.authorName
                )}
              </figcaption>
            )}
          </figure>
        )}

        <div className="drawer-metrics-row">
          {typeof selectedPlace.rating === 'number' ? (
            <div className="metric-box">
              <span className="metric-label">Rating</span>
              <span className="metric-value">
                <Star size={14} fill="#f59e0b" color="#f59e0b" />
                {selectedPlace.rating.toFixed(1)}
                {typeof selectedPlace.userRatingCount === 'number' && (
                  <small> ({selectedPlace.userRatingCount.toLocaleString()})</small>
                )}
              </span>
            </div>
          ) : (
            <div className="metric-box">
              <span className="metric-label">Rating</span>
              <span className="metric-value">No rating yet</span>
            </div>
          )}

          <div className="metric-box">
            <span className="metric-label">Price Level</span>
            <span className="metric-value">{formatPriceLevel(selectedPlace.priceLevel)}</span>
          </div>
        </div>

        <button
          type="button"
          id="drawer-compare-button"
          className={`btn-compare-drawer ${isCompared ? 'active' : ''}`}
          disabled={!isCompared && !canAddToCompare}
          onClick={() => onToggleCompare(selectedPlace)}
        >
          <GitCompare size={15} />
          <span>
            {isCompared
              ? 'Remove from Side-by-Side Comparison'
              : canAddToCompare
                ? 'Add to Side-by-Side Comparison'
                : 'Comparison Full (Max 3)'}
          </span>
        </button>

        <div className="drawer-section">
          <h4>Address & Contact</h4>
          <p className="detail-line">
            <MapPin size={14} />
            <span>{selectedPlace.formattedAddress}</span>
          </p>
          {selectedPlace.internationalPhoneNumber && (
            <p className="detail-line">
              <Phone size={14} />
              <span>{selectedPlace.internationalPhoneNumber}</span>
            </p>
          )}
          <div className="detail-links-row">
            {selectedPlace.websiteURI && (
              <a
                href={selectedPlace.websiteURI}
                target="_blank"
                rel="noopener noreferrer"
                className="detail-link-btn"
              >
                <Globe size={13} />
                <span>Website</span>
              </a>
            )}
            {selectedPlace.googleMapsURI && (
              <a
                href={selectedPlace.googleMapsURI}
                target="_blank"
                rel="noopener noreferrer"
                className="detail-link-btn"
              >
                <ExternalLink size={13} />
                <span>Open in Google Maps</span>
              </a>
            )}
          </div>
        </div>

        <div className="drawer-section">
          <h4>
            <Clock size={14} /> Opening Hours
          </h4>
          {isLoadingDetails && !selectedPlace.detailsLoaded ? (
            <p className="muted-copy">Loading live opening hours…</p>
          ) : selectedPlace.weekdayDescriptions &&
            selectedPlace.weekdayDescriptions.length > 0 ? (
            <ul className="hours-list">
              {selectedPlace.weekdayDescriptions.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : (
            <p className="muted-copy">Opening hours not listed for this location.</p>
          )}
        </div>

        <div className="drawer-section">
          <h4>Customer Reviews</h4>
          {isLoadingDetails && !selectedPlace.detailsLoaded ? (
            <div className="drawer-loading-inline">
              <div className="spinner-sm" />
              <span>Fetching live reviews from Places API (New)…</span>
            </div>
          ) : selectedPlace.reviews && selectedPlace.reviews.length > 0 ? (
            <div className="reviews-stack">
              {selectedPlace.reviews.map((review, index) => (
                <article key={`${review.authorName}-${index}`} className="review-card">
                  <div className="review-header">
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
                    <span className="review-stars">
                      <Star size={12} fill="#f59e0b" color="#f59e0b" />
                      {review.rating.toFixed(1)}
                    </span>
                  </div>
                  {review.relativePublishTimeDescription && (
                    <div className="review-time">{review.relativePublishTimeDescription}</div>
                  )}
                  {review.text && <p className="review-text">{review.text}</p>}
                </article>
              ))}
            </div>
          ) : (
            <p className="muted-copy">No public reviews returned for this place.</p>
          )}
        </div>
      </div>
    </section>
  );
}
