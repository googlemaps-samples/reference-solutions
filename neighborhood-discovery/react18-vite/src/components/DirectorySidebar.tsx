import { useState } from 'react';
import {
  Clock,
  GitCompare,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  CATEGORY_META,
  CORE_CATEGORIES,
  formatPriceLevel,
} from '../constants/neighborhoods';
import type { CommunitySpot, DiscoveredPlace, PlaceCategory } from '../types/places';

interface DirectorySidebarProps {
  activeNeighborhoodLabel: string;
  searchModeLabel: string;
  selectedCategory: PlaceCategory;
  onSelectCategory: (category: PlaceCategory) => void;
  places: DiscoveredPlace[];
  allPlacesCountByCategory: Record<PlaceCategory, number>;
  selectedPlaceId: string | null;
  comparisonIds: string[];
  communitySpots: CommunitySpot[];
  selectedSpotId: string | null;
  isLoading: boolean;
  error: string | null;
  onSelectPlace: (place: DiscoveredPlace) => void;
  onToggleCompare: (place: DiscoveredPlace) => void;
  onSelectCommunitySpot: (spot: CommunitySpot) => void;
  onRunTextSearch: (query: string) => void;
  onResetNearby: () => void;
}

export function DirectorySidebar({
  activeNeighborhoodLabel,
  searchModeLabel,
  selectedCategory,
  onSelectCategory,
  places,
  allPlacesCountByCategory,
  selectedPlaceId,
  comparisonIds,
  communitySpots,
  selectedSpotId,
  isLoading,
  error,
  onSelectPlace,
  onToggleCompare,
  onSelectCommunitySpot,
  onRunTextSearch,
  onResetNearby,
}: DirectorySidebarProps) {
  const [textQuery, setTextQuery] = useState<string>('');

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onRunTextSearch(textQuery);
  };

  return (
    <aside className="directory-sidebar" aria-label="Neighborhood Directory">
      <div className="sidebar-controls">
        <form className="text-search-form" onSubmit={handleSearchSubmit}>
          <input
            type="text"
            className="text-search-input"
            value={textQuery}
            onChange={(e) => setTextQuery(e.target.value)}
            placeholder="Filter by keyword (e.g. brunch, modern art)…"
            aria-label="Search places by keyword within 5km"
          />
          <button
            type="submit"
            className="btn-icon-search"
            aria-label="Run Places Text Search"
            title="Search places within 5 km"
          >
            <Search size={15} />
          </button>
          {searchModeLabel.startsWith('Text search:') && (
            <button
              type="button"
              className="btn-reset-nearby"
              onClick={() => {
                setTextQuery('');
                onResetNearby();
              }}
              title="Reset to 5 km Nearby Search"
            >
              <RefreshCw size={14} />
            </button>
          )}
        </form>

        <div className="category-chips" role="tablist" aria-label="Place Categories">
          <button
            type="button"
            id="category-filter-all"
            role="tab"
            aria-selected={selectedCategory === 'all'}
            className={`category-chip ${selectedCategory === 'all' ? 'active' : ''}`}
            onClick={() => onSelectCategory('all')}
          >
            <span>All</span>
            <span className="chip-count">{allPlacesCountByCategory.all}</span>
          </button>

          {CORE_CATEGORIES.map((categoryId) => {
            const meta = CATEGORY_META[categoryId];
            const isActive = selectedCategory === categoryId;
            return (
              <button
                key={categoryId}
                type="button"
                id={`category-filter-${categoryId}`}
                role="tab"
                aria-selected={isActive}
                className={`category-chip ${isActive ? 'active' : ''}`}
                style={
                  isActive
                    ? { backgroundColor: meta.color, borderColor: meta.color, color: '#ffffff' }
                    : undefined
                }
                onClick={() => onSelectCategory(categoryId)}
              >
                <span
                  className="chip-dot"
                  style={{ backgroundColor: isActive ? '#ffffff' : meta.color }}
                />
                <span>{meta.pluralLabel}</span>
                <span className="chip-count">{allPlacesCountByCategory[categoryId]}</span>
              </button>
            );
          })}
        </div>

        <div className="sidebar-status-bar">
          <span className="status-location">
            <MapPin size={13} />
            <span>{activeNeighborhoodLabel}</span>
          </span>
          <span className="status-meta">
            {isLoading ? 'Loading places…' : `${places.length} spots · 5 km`}
          </span>
        </div>
      </div>

      <div id="places-results-list" className="places-results-list">
        {error && (
          <div className="sidebar-error-banner" role="alert">
            <p>{error}</p>
            <button type="button" className="btn-secondary-sm" onClick={onResetNearby}>
              Retry search
            </button>
          </div>
        )}

        {isLoading && places.length === 0 && (
          <div className="sidebar-loading">
            <div className="spinner" />
            <p>Discovering restaurants, cafes, museums & parks across London…</p>
          </div>
        )}

        {!isLoading && !error && places.length === 0 && (
          <div className="sidebar-empty">
            <p>No places matched this filter within 5 km.</p>
            <button type="button" className="btn-secondary-sm" onClick={() => onSelectCategory('all')}>
              Show all categories
            </button>
          </div>
        )}

        {places.map((place) => {
          const meta = CATEGORY_META[place.category];
          const isSelected = place.id === selectedPlaceId;
          const isCompared = comparisonIds.includes(place.id);
          const compareDisabled = !isCompared && comparisonIds.length >= 3;

          return (
            <article
              key={place.id}
              className={`place-card ${isSelected ? 'selected' : ''}`}
              onClick={() => onSelectPlace(place)}
            >
              <div className="place-card-top">
                <span
                  className="place-category-badge"
                  style={{ backgroundColor: `${meta.color}18`, color: meta.color }}
                >
                  {place.primaryTypeDisplayName || meta.label}
                </span>
                {typeof place.rating === 'number' && (
                  <span className="place-rating-pill">
                    <Star size={12} fill="#f59e0b" color="#f59e0b" />
                    <strong>{place.rating.toFixed(1)}</strong>
                    {typeof place.userRatingCount === 'number' && (
                      <span className="rating-count">({place.userRatingCount.toLocaleString()})</span>
                    )}
                  </span>
                )}
              </div>

              <h3 className="place-card-title">{place.displayName}</h3>
              <p className="place-card-address">{place.formattedAddress}</p>

              <div className="place-card-meta">
                <span className="price-tag">{formatPriceLevel(place.priceLevel)}</span>
                {place.todayHours && (
                  <span className="hours-snippet">
                    <Clock size={12} />
                    <span>{place.todayHours}</span>
                  </span>
                )}
              </div>

              <div className="place-card-actions" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="btn-card-inspect"
                  onClick={() => onSelectPlace(place)}
                >
                  Inspect details
                </button>
                <button
                  type="button"
                  className={`btn-card-compare ${isCompared ? 'active' : ''}`}
                  disabled={compareDisabled}
                  onClick={() => onToggleCompare(place)}
                  title={
                    compareDisabled
                      ? 'Up to 3 places can be compared at once'
                      : isCompared
                        ? 'Remove from comparison'
                        : 'Add to comparison'
                  }
                >
                  <GitCompare size={13} />
                  <span>{isCompared ? 'Comparing' : 'Compare'}</span>
                </button>
              </div>
            </article>
          );
        })}

        {communitySpots.length > 0 && (
          <section className="community-spots-section" aria-label="Pinned Community Spots">
            <div className="community-section-header">
              <Sparkles size={14} />
              <h4>Session Community Spots ({communitySpots.length})</h4>
            </div>
            {communitySpots.map((spot) => {
              const isSelected = spot.id === selectedSpotId;
              return (
                <button
                  key={spot.id}
                  type="button"
                  className={`community-spot-item ${isSelected ? 'selected' : ''}`}
                  onClick={() => onSelectCommunitySpot(spot)}
                >
                  <div className="community-spot-title-row">
                    <strong>{spot.name}</strong>
                    <span className="community-badge">{CATEGORY_META[spot.category].label}</span>
                  </div>
                  <span className="community-spot-address">{spot.address}</span>
                  {spot.note && <span className="community-spot-note">{spot.note}</span>}
                </button>
              );
            })}
          </section>
        )}
      </div>
    </aside>
  );
}
