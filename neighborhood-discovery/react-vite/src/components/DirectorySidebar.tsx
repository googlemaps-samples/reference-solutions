import { useState, type FormEvent } from 'react';
import {
  Clock,
  Eye,
  GitCompareArrows,
  Loader2,
  MapPin,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_META, ORDERED_CATEGORIES } from '../constants/london';
import type {
  CategoryFilter,
  CommunitySpot,
  NormalizedPlace,
} from '../types/neighborhood';
import {
  formatDistanceFromCenter,
  formatPriceLevel,
} from '../utils/placesFormat';

interface DirectorySidebarProps {
  places: NormalizedPlace[];
  allLoadedCount: number;
  categoryCounts: Record<CategoryFilter, number>;
  activeCategory: CategoryFilter;
  activeNeighborhoodLabel: string;
  searchCenter: google.maps.LatLngLiteral;
  selectedPlaceId: string | null;
  compareIds: string[];
  communitySpots: CommunitySpot[];
  isLoadingPlaces: boolean;
  placesError: string | null;
  activeTextQuery: string;
  onSelectCategory: (category: CategoryFilter) => void;
  onSearchTextInRadius: (query: string) => Promise<void>;
  onClearTextSearch: () => void;
  onInspectPlace: (placeId: string) => void;
  onToggleCompare: (placeId: string) => void;
  onFocusCommunitySpot: (spot: CommunitySpot) => void;
  onRemoveCommunitySpot: (spotId: string) => void;
}

export function DirectorySidebar({
  places,
  allLoadedCount,
  categoryCounts,
  activeCategory,
  activeNeighborhoodLabel,
  searchCenter,
  selectedPlaceId,
  compareIds,
  communitySpots,
  isLoadingPlaces,
  placesError,
  activeTextQuery,
  onSelectCategory,
  onSearchTextInRadius,
  onClearTextSearch,
  onInspectPlace,
  onToggleCompare,
  onFocusCommunitySpot,
  onRemoveCommunitySpot,
}: DirectorySidebarProps) {
  const [keywordInput, setKeywordInput] = useState(activeTextQuery);

  const handleKeywordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = keywordInput.trim();
    if (!trimmed) {
      onClearTextSearch();
      return;
    }
    await onSearchTextInRadius(trimmed);
  };

  const handleClearKeyword = () => {
    setKeywordInput('');
    onClearTextSearch();
  };

  return (
    <aside className="directory-sidebar" aria-label="Neighborhood Directory">
      <div className="sidebar-controls">
        <form className="keyword-search-form" onSubmit={handleKeywordSubmit}>
          <div className="keyword-input-wrap">
            <Search size={14} className="keyword-input-icon" aria-hidden="true" />
            <input
              type="text"
              className="keyword-input"
              placeholder={`Search spots near ${activeNeighborhoodLabel}...`}
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              aria-label="Filter spots by keyword within 5 km"
            />
            {(keywordInput || activeTextQuery) && (
              <button
                type="button"
                className="keyword-clear-btn"
                onClick={handleClearKeyword}
                aria-label="Clear keyword search"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <button type="submit" className="btn btn-secondary btn-sm">
            Search
          </button>
        </form>

        <div className="category-chips" role="tablist" aria-label="Place categories">
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'all'}
            className={`category-chip ${activeCategory === 'all' ? 'is-active' : ''}`}
            data-testid="category-filter-all"
            onClick={() => onSelectCategory('all')}
          >
            <span>All</span>
            <span className="chip-count">{allLoadedCount}</span>
          </button>

          {ORDERED_CATEGORIES.map((cat) => {
            const meta = CATEGORY_META[cat];
            const isActive = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`category-chip ${isActive ? 'is-active' : ''}`}
                data-testid={`category-filter-${cat}`}
                onClick={() => onSelectCategory(cat)}
              >
                <span
                  className="chip-dot"
                  style={{ backgroundColor: meta.color }}
                  aria-hidden="true"
                />
                <span>{meta.label}</span>
                <span className="chip-count">{categoryCounts[cat]}</span>
              </button>
            );
          })}
        </div>

        <div className="sidebar-status-bar">
          <div className="status-text">
            {isLoadingPlaces ? (
              <span className="status-loading">
                <Loader2 size={13} className="spin" />
                Searching within 5 km of {activeNeighborhoodLabel}...
              </span>
            ) : activeTextQuery ? (
              <span>
                <strong>{places.length}</strong> results for &ldquo;{activeTextQuery}&rdquo;
              </span>
            ) : (
              <span>
                <strong>{places.length}</strong> live places within 5 km of{' '}
                <strong>{activeNeighborhoodLabel}</strong>
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="directory-scroll-region" data-testid="places-results-list">
        {placesError && (
          <div className="inline-alert inline-alert--error" role="alert">
            {placesError}
          </div>
        )}

        {!isLoadingPlaces && places.length === 0 && !placesError && (
          <div className="empty-state">
            <p className="empty-state__title">No matching spots in this filter</p>
            <p className="empty-state__desc">
              Try switching to <strong>All</strong> categories, clearing your keyword
              search, or picking another London neighborhood above.
            </p>
          </div>
        )}

        <div className="places-cards">
          {places.map((place) => {
            const meta = CATEGORY_META[place.category];
            const price = formatPriceLevel(place.priceLevel);
            const isSelected = selectedPlaceId === place.id;
            const isCompared = compareIds.includes(place.id);
            const compareFull = !isCompared && compareIds.length >= 3;
            const distanceLabel = formatDistanceFromCenter(
              searchCenter,
              place.position,
            );

            return (
              <article
                key={place.id}
                className={`place-card ${isSelected ? 'is-selected' : ''} ${
                  isCompared ? 'is-compared' : ''
                }`}
              >
                <div className="place-card__top">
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
                  <span className="distance-pill">{distanceLabel}</span>
                </div>

                <h3 className="place-card__title">
                  <button
                    type="button"
                    className="place-card__title-btn"
                    onClick={() => onInspectPlace(place.id)}
                  >
                    {place.displayName}
                  </button>
                </h3>

                <div className="place-card__metrics">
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
                    <span className="muted-meta">No ratings yet</span>
                  )}

                  {price && (
                    <span className="price-pill" title={price.label}>
                      {price.symbol}
                    </span>
                  )}
                </div>

                {place.todayHours && (
                  <p className="place-card__hours">
                    <Clock size={12} aria-hidden="true" />
                    <span>Today: {place.todayHours}</span>
                  </p>
                )}

                <p className="place-card__address">{place.formattedAddress}</p>

                <div className="place-card__actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onInspectPlace(place.id)}
                  >
                    <Eye size={13} />
                    <span>Inspect</span>
                  </button>

                  <button
                    type="button"
                    className={`btn btn-sm ${
                      isCompared ? 'btn-compare-active' : 'btn-outline'
                    }`}
                    disabled={compareFull}
                    onClick={() => onToggleCompare(place.id)}
                    title={
                      compareFull
                        ? 'Maximum of 3 places can be compared at once'
                        : isCompared
                          ? 'Remove from comparison'
                          : 'Add to side-by-side comparison'
                    }
                  >
                    <GitCompareArrows size={13} />
                    <span>{isCompared ? 'Comparing' : 'Compare'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <section className="community-spots-section" aria-label="Community Spots">
          <div className="community-spots-header">
            <h4>
              <MapPin size={14} />
              <span>Community Spots ({communitySpots.length})</span>
            </h4>
            <span className="community-spots-hint">Session-pinned</span>
          </div>

          {communitySpots.length === 0 ? (
            <p className="community-spots-empty">
              Click anywhere on the map to reverse-geocode a street address and pin a
              new community spot.
            </p>
          ) : (
            <ul className="community-spots-list">
              {communitySpots.map((spot) => (
                <li key={spot.id} className="community-spot-item">
                  <button
                    type="button"
                    className="community-spot-focus"
                    onClick={() => onFocusCommunitySpot(spot)}
                  >
                    <div className="community-spot-name">
                      <strong>{spot.name}</strong>
                      <span className="community-spot-cat">{spot.category}</span>
                    </div>
                    <p className="community-spot-addr">{spot.formattedAddress}</p>
                    {spot.note && <p className="community-spot-note">{spot.note}</p>}
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn--danger"
                    onClick={() => onRemoveCommunitySpot(spot.id)}
                    aria-label={`Remove ${spot.name}`}
                    title="Remove pinned spot"
                  >
                    <Trash2 size={13} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </aside>
  );
}
