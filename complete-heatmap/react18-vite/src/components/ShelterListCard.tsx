import { Building2, Navigation, Search, Star } from 'lucide-react';
import { PlaceSearchWidget } from './PlaceSearchWidget';
import type { EmergencyShelter } from '../types/hazard';

interface ShelterListCardProps {
  shelters: EmergencyShelter[];
  selectedShelterId: string | null;
  searchQuery: string;
  onSearchQueryChange: (val: string) => void;
  onSearchSubmit: () => void;
  onSelectShelterAndRoute: (shelter: EmergencyShelter) => void;
  onAutocompletePlaceSelected: (shelter: EmergencyShelter) => void;
  loadingShelters: boolean;
  placesError: string | null;
  hasMapsKey: boolean;
}

export function ShelterListCard({
  shelters,
  selectedShelterId,
  searchQuery,
  onSearchQueryChange,
  onSearchSubmit,
  onSelectShelterAndRoute,
  onAutocompletePlaceSelected,
  loadingShelters,
  placesError,
  hasMapsKey,
}: ShelterListCardProps) {
  return (
    <section className="sidebar-card" aria-labelledby="shelter-card-heading">
      <div className="card-header-row">
        <div>
          <span className="card-eyebrow">C · Places API (New)</span>
          <h2 id="shelter-card-heading" className="card-title">
            Nearby Emergency Shelters
          </h2>
        </div>
        <span className="count-chip">{shelters.length} found</span>
      </div>

      {hasMapsKey && (
        <div className="autocomplete-wrap">
          <span className="field-label">Quick Jump (Place Autocomplete)</span>
          <PlaceSearchWidget onPlaceSelected={onAutocompletePlaceSelected} />
        </div>
      )}

      <form
        className="shelter-search-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSearchSubmit();
        }}
      >
        <div className="search-input-box">
          <Search size={14} className="search-icon" />
          <input
            id="shelter-search-input"
            data-testid="shelter-search-input"
            type="text"
            className="civic-input"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search Miami hospitals or community centers..."
            aria-label="Search nearby shelters"
          />
        </div>
        <button type="submit" className="secondary-btn" disabled={loadingShelters || !hasMapsKey}>
          Search
        </button>
      </form>

      {placesError && <p className="inline-error-text">{placesError}</p>}

      <div id="shelter-list" data-testid="shelter-list" className="shelter-list">
        {loadingShelters && shelters.length === 0 ? (
          <div className="empty-prompt-box">
            <Building2 size={16} />
            <p>Querying Places API (New) for Miami hospitals &amp; community centers...</p>
          </div>
        ) : shelters.length === 0 ? (
          <div className="empty-prompt-box">
            <Building2 size={16} />
            <p>No emergency facilities loaded yet. Try searching Miami hospitals or centers.</p>
          </div>
        ) : (
          shelters.map((shelter) => {
            const isSelected = shelter.id === selectedShelterId;
            return (
              <article
                key={shelter.id}
                className={`shelter-item ${isSelected ? 'is-selected' : ''}`}
              >
                <div className="shelter-item-top">
                  <span
                    className={`category-pill ${
                      shelter.category === 'Hospital' ? 'is-hospital' : 'is-center'
                    }`}
                  >
                    {shelter.category}
                  </span>
                  {shelter.rating !== null && (
                    <span className="rating-pill">
                      <Star size={11} fill="currentColor" />
                      {shelter.rating.toFixed(1)}
                      {shelter.userRatingCount !== null ? ` (${shelter.userRatingCount})` : ''}
                    </span>
                  )}
                </div>

                <h3 className="shelter-name">{shelter.name}</h3>
                <p className="shelter-address">{shelter.formattedAddress}</p>

                <div className="shelter-item-footer">
                  <span className="status-text">
                    {shelter.businessStatus === 'OPERATIONAL'
                      ? 'Operational'
                      : shelter.businessStatus ?? 'Listed Facility'}
                  </span>
                  <button
                    type="button"
                    className="route-here-btn"
                    onClick={() => onSelectShelterAndRoute(shelter)}
                  >
                    <Navigation size={12} />
                    <span>{isSelected ? 'Re-Route' : 'Route Here'}</span>
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
