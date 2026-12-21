import { useCallback, useRef } from 'react';
import { Building2, RotateCcw } from 'lucide-react';
import { ATTRIBUTION_IDS, INITIAL_CENTER } from '../constants/maps';
import type { FilterState, PropertyType } from '../types/realEstate';

const SF_LOCATION_BIAS: google.maps.CircleLiteral = {
  center: INITIAL_CENTER,
  radius: 15000,
};

const INCLUDED_REGIONS: string[] = ['us'];

const PROPERTY_TYPES: Array<PropertyType | 'All'> = [
  'All',
  'Single Family',
  'Condo',
  'Townhouse',
  'Multi-Family',
];

export interface LocationSelection {
  name: string;
  location: google.maps.LatLngLiteral;
  viewport: google.maps.LatLngBoundsLiteral | null;
}

interface TopFilterBarProps {
  filters: FilterState;
  onFiltersChange: (next: FilterState) => void;
  totalCount: number;
  filteredCount: number;
  hasPolygonFilter: boolean;
  activeLocationLabel: string | null;
  onLocationSelected: (selection: LocationSelection) => void;
  onResetAll: () => void;
  mapsReady: boolean;
}

export function TopFilterBar({
  filters,
  onFiltersChange,
  totalCount,
  filteredCount,
  hasPolygonFilter,
  activeLocationLabel,
  onLocationSelected,
  onResetAll,
  mapsReady,
}: TopFilterBarProps) {
  const autocompleteRef = useRef<google.maps.places.PlaceAutocompleteElement | null>(
    null,
  );

  const handlePlaceSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
        });
        if (!place.location) return;
        const location = {
          lat: place.location.lat(),
          lng: place.location.lng(),
        };
        const viewport = place.viewport ? place.viewport.toJSON() : null;
        onLocationSelected({
          name:
            place.displayName ??
            place.formattedAddress ??
            'San Francisco location',
          location,
          viewport,
        });
      } catch (err) {
        console.error('Failed to resolve selected autocomplete place:', err);
      }
    },
    [onLocationSelected],
  );

  const handleReset = useCallback(() => {
    if (autocompleteRef.current) {
      autocompleteRef.current.value = '';
    }
    onResetAll();
  }, [onResetAll]);

  const hasActiveFilter =
    filters.maxPrice !== null ||
    filters.minBeds > 0 ||
    filters.propertyType !== 'All' ||
    hasPolygonFilter ||
    activeLocationLabel !== null;

  return (
    <header className="top-filter-bar">
      <div className="brand-group">
        <div className="brand-mark" aria-hidden="true">
          <Building2 size={18} />
        </div>
        <div className="brand-copy">
          <span className="brand-name">BayEstate</span>
          <span className="brand-sub">SF Parcel &amp; Commute</span>
        </div>
      </div>

      <div className="autocomplete-wrap">
        {mapsReady ? (
          <gmp-place-autocomplete
            ref={autocompleteRef}
            data-testid="location-search-input"
            placeholder="Search SF neighborhood or address..."
            includedRegionCodes={INCLUDED_REGIONS}
            locationBias={SF_LOCATION_BIAS}
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            style={{ colorScheme: 'light' }}
            ongmp-select={handlePlaceSelect}
          />
        ) : (
          <input
            data-testid="location-search-input"
            type="text"
            className="fallback-search-input"
            placeholder="Search SF neighborhood or address..."
            disabled
            aria-label="Location search"
          />
        )}
      </div>

      <div className="filter-controls">
        <label className="filter-field">
          <span className="sr-only">Max Price</span>
          <select
            data-testid="filter-max-price"
            aria-label="Max Price"
            value={filters.maxPrice === null ? '' : String(filters.maxPrice)}
            onChange={(e) => {
              const val = e.target.value;
              onFiltersChange({
                ...filters,
                maxPrice: val === '' ? null : Number(val),
              });
            }}
          >
            <option value="">Any Price</option>
            <option value="1200000">Up to $1.2M</option>
            <option value="1800000">Up to $1.8M</option>
            <option value="2500000">Up to $2.5M</option>
            <option value="3200000">Up to $3.2M</option>
          </select>
        </label>

        <label className="filter-field">
          <span className="sr-only">Min Beds</span>
          <select
            data-testid="filter-min-beds"
            aria-label="Minimum Bedrooms"
            value={String(filters.minBeds)}
            onChange={(e) =>
              onFiltersChange({
                ...filters,
                minBeds: Number(e.target.value),
              })
            }
          >
            <option value="0">Any Beds</option>
            <option value="2">2+ Beds</option>
            <option value="3">3+ Beds</option>
            <option value="4">4+ Beds</option>
          </select>
        </label>

        <label className="filter-field">
          <span className="sr-only">Property Type</span>
          <select
            data-testid="filter-property-type"
            aria-label="Property Type"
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
        </label>
      </div>

      <div className="bar-status-group">
        <span
          data-testid="results-count"
          className="results-count-badge"
          title={
            hasPolygonFilter
              ? 'Filtered by drawn map area and criteria'
              : 'Matching San Francisco listings'
          }
        >
          {filteredCount === totalCount
            ? `${totalCount} homes`
            : `${filteredCount} of ${totalCount} homes`}
        </span>

        {hasActiveFilter && (
          <button
            type="button"
            className="btn-ghost-sm"
            onClick={handleReset}
            title="Reset all filters and map search area"
          >
            <RotateCcw size={13} />
            Reset
          </button>
        )}
      </div>
    </header>
  );
}
