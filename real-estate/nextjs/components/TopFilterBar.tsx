'use client';

import { useCallback, useRef } from 'react';
import { Building2, RotateCcw } from 'lucide-react';
import type { PlaceSearchResult, PropertyType } from '@/types/real-estate';

const REGION_CODES = ['us'];
const SF_LOCATION_BIAS: google.maps.CircleLiteral = {
  center: { lat: 37.7749, lng: -122.4194 },
  radius: 25000,
};
const AUTOCOMPLETE_STYLE = { colorScheme: 'light' as const };
const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];

interface TopFilterBarProps {
  mapsReady: boolean;
  maxPrice: string;
  minBeds: string;
  propertyType: 'ALL' | PropertyType;
  resultsCount: number;
  totalCount: number;
  hasAreaFilter: boolean;
  onMaxPriceChange: (value: string) => void;
  onMinBedsChange: (value: string) => void;
  onPropertyTypeChange: (value: 'ALL' | PropertyType) => void;
  onLocationPicked: (place: PlaceSearchResult) => void;
  onResetAll: () => void;
}

export function TopFilterBar({
  mapsReady,
  maxPrice,
  minBeds,
  propertyType,
  resultsCount,
  totalCount,
  hasAreaFilter,
  onMaxPriceChange,
  onMinBedsChange,
  onPropertyTypeChange,
  onLocationPicked,
  onResetAll,
}: TopFilterBarProps) {
  const autocompleteRef = useRef<google.maps.places.PlaceAutocompleteElement>(null);

  const handlePlaceSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select']
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'viewport'],
        });
        if (!place.location) return;

        const sw = place.viewport?.getSouthWest();
        const ne = place.viewport?.getNorthEast();

        onLocationPicked({
          id: place.id ?? 'selected-location',
          displayName: place.displayName || place.formattedAddress || 'San Francisco',
          formattedAddress: place.formattedAddress || '',
          location: {
            lat: place.location.lat(),
            lng: place.location.lng(),
          },
          viewport:
            sw && ne
              ? {
                  low: { lat: sw.lat(), lng: sw.lng() },
                  high: { lat: ne.lat(), lng: ne.lng() },
                }
              : undefined,
        });
      } catch {
        // Ignore transient place fetch cancellation
      }
    },
    [onLocationPicked]
  );

  const hasActiveFilters =
    maxPrice !== 'ALL' || minBeds !== '0' || propertyType !== 'ALL' || hasAreaFilter;

  return (
    <header className="top-bar">
      <div className="brand-block">
        <div className="brand-icon" aria-hidden="true">
          <Building2 size={18} />
        </div>
        <div>
          <div className="brand-title">BayParcel Explorer</div>
          <div className="brand-subtitle">San Francisco Real Estate</div>
        </div>
      </div>

      <div className="search-autocomplete-wrap">
        {mapsReady ? (
          <gmp-place-autocomplete
            ref={autocompleteRef}
            id="location-search-input"
            data-testid="location-search-input"
            placeholder="Search SF neighborhood or address..."
            includedRegionCodes={REGION_CODES}
            locationBias={SF_LOCATION_BIAS}
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            style={AUTOCOMPLETE_STYLE}
            ongmp-select={handlePlaceSelect}
          />
        ) : (
          <input
            id="location-search-input"
            data-testid="location-search-input"
            className="fallback-input"
            type="text"
            placeholder="Search SF neighborhood or address..."
            aria-label="Search San Francisco location"
          />
        )}
      </div>

      <div className="filters-group">
        <select
          id="filter-max-price"
          data-testid="filter-max-price"
          className="filter-select"
          aria-label="Maximum Price"
          value={maxPrice}
          onChange={(e) => onMaxPriceChange(e.target.value)}
        >
          <option value="ALL">Any Price</option>
          <option value="1500000">Up to $1.5M</option>
          <option value="2000000">Up to $2.0M</option>
          <option value="2500000">Up to $2.5M</option>
          <option value="3000000">Up to $3.0M</option>
          <option value="4000000">Up to $4.0M</option>
        </select>

        <select
          id="filter-min-beds"
          data-testid="filter-min-beds"
          className="filter-select"
          aria-label="Minimum Bedrooms"
          value={minBeds}
          onChange={(e) => onMinBedsChange(e.target.value)}
        >
          <option value="0">Any Beds</option>
          <option value="1">1+ Beds</option>
          <option value="2">2+ Beds</option>
          <option value="3">3+ Beds</option>
          <option value="4">4+ Beds</option>
        </select>

        <select
          id="filter-property-type"
          data-testid="filter-property-type"
          className="filter-select"
          aria-label="Property Type"
          value={propertyType}
          onChange={(e) => onPropertyTypeChange(e.target.value as 'ALL' | PropertyType)}
        >
          <option value="ALL">All Types</option>
          <option value="Single Family">Single Family</option>
          <option value="Victorian">Victorian</option>
          <option value="Townhouse">Townhouse</option>
          <option value="Condo">Condo</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            className="text-action-btn"
            onClick={onResetAll}
            title="Reset all filters and drawn area"
          >
            <RotateCcw size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Reset
          </button>
        )}
      </div>

      <div id="results-count" data-testid="results-count" className="results-badge">
        {resultsCount === totalCount
          ? `${resultsCount} SF Homes`
          : `${resultsCount} of ${totalCount} Homes`}
      </div>
    </header>
  );
}
