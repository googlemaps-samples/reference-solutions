import React, { useEffect, useRef } from 'react';
import { Building2, RotateCcw } from 'lucide-react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import type { FilterState, PropertyType } from '../types/realEstate';

interface SearchFilterBarProps {
  filters: FilterState;
  onFiltersChange: (next: FilterState) => void;
  resultsCount: number;
  hasDrawnPolygon: boolean;
  searchedLocationLabel: string | null;
  onLocationSelected: (label: string | null) => void;
  onResetAll: () => void;
}

const PROPERTY_TYPES: Array<PropertyType | 'All'> = [
  'All',
  'Single Family',
  'Condo',
  'Townhouse',
  'Multi-Family',
];

export const SearchFilterBar: React.FC<SearchFilterBarProps> = ({
  filters,
  onFiltersChange,
  resultsCount,
  hasDrawnPolygon,
  searchedLocationLabel,
  onLocationSelected,
  onResetAll,
}) => {
  const map = useMap('main-map');
  const placesLibrary = useMapsLibrary('places');
  const autocompleteContainerRef = useRef<HTMLDivElement>(null);
  const onLocationSelectedRef = useRef(onLocationSelected);
  onLocationSelectedRef.current = onLocationSelected;

  useEffect(() => {
    const container = autocompleteContainerRef.current;
    if (!placesLibrary || !container) return;

    const autocomplete = new placesLibrary.PlaceAutocompleteElement({
      placeholder: 'Search SF neighborhood or address…',
      includedRegionCodes: ['us'],
      locationBias: {
        center: { lat: 37.7749, lng: -122.4194 },
        radius: 25000,
      },
      internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
    });

    autocomplete.className = 'gmp-autocomplete-host';
    container.replaceChildren(autocomplete);

    const handleSelect = async (event: Event) => {
      const selectEvent = event as google.maps.places.PlacePredictionSelectEvent;
      if (!selectEvent.placePrediction) return;

      try {
        const place = selectEvent.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
        });

        const label = place.displayName || place.formattedAddress || 'Selected area';
        onLocationSelectedRef.current(label);

        if (map) {
          if (place.viewport) {
            map.fitBounds(place.viewport);
          } else if (place.location) {
            map.panTo(place.location);
            map.setZoom(14);
          }
        }
      } catch (err) {
        console.error('Failed to resolve selected location:', err);
      }
    };

    autocomplete.addEventListener('gmp-select', handleSelect);

    return () => {
      autocomplete.removeEventListener('gmp-select', handleSelect);
      container.replaceChildren();
    };
  }, [placesLibrary, map]);

  const hasActiveFilters =
    filters.maxPrice !== null ||
    filters.minBeds > 0 ||
    filters.propertyType !== 'All' ||
    hasDrawnPolygon ||
    searchedLocationLabel !== null;

  return (
    <header className="top-bar">
      <div className="brand-block">
        <div className="brand-icon" aria-hidden="true">
          <Building2 size={18} strokeWidth={2.2} />
        </div>
        <div className="brand-text">
          <span className="brand-name">Bayview Estates</span>
          <span className="brand-subtitle">San Francisco · Parcel &amp; Commute</span>
        </div>
      </div>

      <div className="search-controls-row">
        <div
          id="location-search-input"
          data-testid="location-search-input"
          ref={autocompleteContainerRef}
          className="location-autocomplete-slot"
          aria-label="Search San Francisco neighborhood or address"
        />

        <div className="filter-group">
          <label className="sr-only" htmlFor="filter-max-price">
            Max Price
          </label>
          <select
            id="filter-max-price"
            data-testid="filter-max-price"
            className="filter-select"
            value={filters.maxPrice === null ? '' : String(filters.maxPrice)}
            onChange={(e) =>
              onFiltersChange({
                ...filters,
                maxPrice: e.target.value ? Number(e.target.value) : null,
              })
            }
          >
            <option value="">Any Price</option>
            <option value="1200000">Up to $1.2M</option>
            <option value="1800000">Up to $1.8M</option>
            <option value="2500000">Up to $2.5M</option>
            <option value="3500000">Up to $3.5M</option>
            <option value="5000000">Up to $5.0M</option>
          </select>

          <label className="sr-only" htmlFor="filter-min-beds">
            Minimum Beds
          </label>
          <select
            id="filter-min-beds"
            data-testid="filter-min-beds"
            className="filter-select"
            value={String(filters.minBeds)}
            onChange={(e) =>
              onFiltersChange({
                ...filters,
                minBeds: Number(e.target.value),
              })
            }
          >
            <option value="0">Any Beds</option>
            <option value="1">1+ Beds</option>
            <option value="2">2+ Beds</option>
            <option value="3">3+ Beds</option>
            <option value="4">4+ Beds</option>
          </select>

          <label className="sr-only" htmlFor="filter-property-type">
            Property Type
          </label>
          <select
            id="filter-property-type"
            data-testid="filter-property-type"
            className="filter-select"
            value={filters.propertyType}
            onChange={(e) =>
              onFiltersChange({
                ...filters,
                propertyType: e.target.value as PropertyType | 'All',
              })
            }
          >
            {PROPERTY_TYPES.map((type) => (
              <option key={type} value={type}>
                {type === 'All' ? 'All Types' : type}
              </option>
            ))}
          </select>
        </div>

        <div className="results-meta">
          <span
            id="results-count"
            data-testid="results-count"
            className="results-badge"
          >
            {resultsCount} {resultsCount === 1 ? 'home' : 'homes'}
          </span>

          {hasActiveFilters && (
            <button
              type="button"
              className="reset-filters-btn"
              onClick={onResetAll}
              title="Reset all filters and map area"
            >
              <RotateCcw size={13} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
