import React, { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Compass, Mountain, Search, SlidersHorizontal } from 'lucide-react';
import {
  INTERNAL_USAGE_ATTRIBUTION_ID,
  LAKE_TAHOE_BOUNDS
} from '../data/tahoeTrail';
import type { CameraTelemetry } from '../types/trail';

interface HeaderBarProps {
  hasApiKey: boolean;
  telemetry: CameraTelemetry;
  isSearching: boolean;
  searchError: string | null;
  onSearchTextSubmit: (query: string) => void;
  onAutocompletePlaceSelect: (place: google.maps.places.Place) => void;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  hasApiKey,
  telemetry,
  isSearching,
  searchError,
  onSearchTextSubmit,
  onAutocompletePlaceSelect,
  isSidebarOpen,
  onToggleSidebar
}) => {
  const [query, setQuery] = useState('');
  const autocompleteHostRef = useRef<HTMLDivElement | null>(null);
  const onAutocompleteSelectRef = useRef(onAutocompletePlaceSelect);
  onAutocompleteSelectRef.current = onAutocompletePlaceSelect;

  const placesLibrary = useMapsLibrary('places');

  // Imperatively mount PlaceAutocompleteElement in React 18 so object properties
  // (locationBias, internalUsageAttributionIds) and gmp-select bind directly to the DOM node.
  useEffect(() => {
    const container = autocompleteHostRef.current;
    if (!hasApiKey || !placesLibrary || !container) {
      return;
    }

    container.replaceChildren();

    const autocomplete = new placesLibrary.PlaceAutocompleteElement({
      locationBias: LAKE_TAHOE_BOUNDS,
      includedRegionCodes: ['us']
    });
    autocomplete.internalUsageAttributionIds = [INTERNAL_USAGE_ATTRIBUTION_ID];
    autocomplete.setAttribute('aria-label', 'Autocomplete Lake Tahoe landmarks');

    const handleSelect = (rawEvent: Event) => {
      const selectEvent =
        rawEvent as google.maps.places.PlacePredictionSelectEvent;
      if (!selectEvent.placePrediction) return;
      const place = selectEvent.placePrediction.toPlace();
      void place
        .fetchFields({
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'rating',
            'userRatingCount',
            'googleMapsURI',
            'editorialSummary',
            'regularOpeningHours'
          ]
        })
        .then(() => {
          onAutocompleteSelectRef.current(place);
        })
        .catch((err: unknown) => {
          console.error('Failed to fetch selected place fields:', err);
        });
    };

    autocomplete.addEventListener('gmp-select', handleSelect);
    container.appendChild(autocomplete);

    return () => {
      autocomplete.removeEventListener('gmp-select', handleSelect);
      container.replaceChildren();
    };
  }, [hasApiKey, placesLibrary]);

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    onSearchTextSubmit(trimmed);
  };

  return (
    <header className="explorer-header">
      <div className="header-brand">
        <button
          type="button"
          className="mobile-sidebar-toggle"
          onClick={onToggleSidebar}
          aria-expanded={isSidebarOpen}
          aria-label="Toggle trail sidebar"
        >
          <SlidersHorizontal size={16} />
        </button>
        <div className="brand-icon" aria-hidden="true">
          <Mountain size={18} />
        </div>
        <div className="brand-text">
          <h1>Lake Tahoe 3D Trail Explorer</h1>
          <span className="brand-subtitle">Emerald Bay Photorealistic 3D Tour</span>
        </div>
      </div>

      <div className="header-search-group">
        <form
          className="landmark-search-form"
          onSubmit={handleFormSubmit}
          role="search"
          aria-label="Search Lake Tahoe landmark"
        >
          <Search size={15} className="search-input-icon" aria-hidden="true" />
          <input
            type="text"
            data-testid="landmark-search-input"
            className="landmark-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Fly to landmark (e.g. Vikingsholm, Eagle Falls)..."
            aria-label="Search Lake Tahoe landmark"
          />
          <button
            type="submit"
            data-testid="landmark-search-submit"
            className="landmark-search-submit"
            disabled={isSearching || !query.trim()}
          >
            {isSearching ? 'Flying…' : 'Fly To'}
          </button>
        </form>

        {hasApiKey && (
          <div
            className="gmp-autocomplete-wrapper"
            title="Live Google Places Autocomplete"
          >
            <div ref={autocompleteHostRef} className="gmp-autocomplete-host" />
          </div>
        )}

        {searchError && (
          <span className="header-search-error" role="status">
            {searchError}
          </span>
        )}
      </div>

      <div
        className="camera-telemetry-badge"
        data-testid="camera-telemetry-badge"
        aria-label="Live 3D camera telemetry"
      >
        <Compass size={14} className="telemetry-icon" aria-hidden="true" />
        <div className="telemetry-item">
          <span className="telemetry-label">HDG</span>
          <span className="telemetry-value">{Math.round(telemetry.heading)}°</span>
        </div>
        <div className="telemetry-divider" />
        <div className="telemetry-item">
          <span className="telemetry-label">TILT</span>
          <span className="telemetry-value">{Math.round(telemetry.tilt)}°</span>
        </div>
        <div className="telemetry-divider" />
        <div className="telemetry-item">
          <span className="telemetry-label">RNG</span>
          <span className="telemetry-value">
            {Math.round(telemetry.range).toLocaleString()}m
          </span>
        </div>
      </div>
    </header>
  );
};
