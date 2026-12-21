import { useCallback, useRef, useState } from 'react';
import {
  Compass,
  GitCompareArrows,
  LocateFixed,
  MapPinned,
  Search,
} from 'lucide-react';
import {
  ATTRIBUTION_IDS,
  LONDON_LOCATION_BIAS,
  NEIGHBORHOOD_PRESETS,
  UK_REGION_CODES,
} from '../constants/london';

interface HeaderBarProps {
  activePresetId: string;
  activeNeighborhoodLabel: string;
  showRadiusCircle: boolean;
  compareCount: number;
  isComparisonOpen: boolean;
  isGeocoding: boolean;
  onSelectAutocompletePlace: (place: google.maps.places.Place) => void;
  onGeocodeAddress: (addressQuery: string) => Promise<void>;
  onSelectPreset: (presetId: string) => void;
  onToggleRadiusCircle: () => void;
  onToggleComparison: () => void;
}

export function HeaderBar({
  activePresetId,
  activeNeighborhoodLabel,
  showRadiusCircle,
  compareCount,
  isComparisonOpen,
  isGeocoding,
  onSelectAutocompletePlace,
  onGeocodeAddress,
  onSelectPreset,
  onToggleRadiusCircle,
  onToggleComparison,
}: HeaderBarProps) {
  const autocompleteRef =
    useRef<google.maps.places.PlaceAutocompleteElement | null>(null);
  const [fallbackAddress, setFallbackAddress] = useState('');

  const handleAutocompleteSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'location', 'formattedAddress'],
        });
        onSelectAutocompletePlace(place);
      } catch (err) {
        console.error('Autocomplete selection failed:', err);
      }
    },
    [onSelectAutocompletePlace],
  );

  const handleGeocodeClick = useCallback(async () => {
    const widgetValue = autocompleteRef.current?.value?.trim() ?? '';
    const query =
      widgetValue || fallbackAddress.trim() || `${activeNeighborhoodLabel}, London, UK`;
    await onGeocodeAddress(query);
  }, [activeNeighborhoodLabel, fallbackAddress, onGeocodeAddress]);

  return (
    <header className="top-header">
      <div className="brand-block">
        <div className="brand-emblem" aria-hidden="true">
          <Compass size={20} strokeWidth={2.2} />
        </div>
        <div className="brand-copy">
          <h1 className="brand-title">London Spot Mapper</h1>
          <span className="brand-subtitle">
            Hyperlocal Directory &amp; Spot Comparison
          </span>
        </div>
      </div>

      <div className="header-search-cluster">
        <div className="autocomplete-shell">
          <gmp-place-autocomplete
            ref={autocompleteRef}
            id="neighborhood-autocomplete-input"
            data-testid="neighborhood-autocomplete-input"
            placeholder="Search London address or neighborhood..."
            includedRegionCodes={UK_REGION_CODES}
            locationBias={LONDON_LOCATION_BIAS}
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            style={{ colorScheme: 'light' }}
            ongmp-select={handleAutocompleteSelect}
            onInput={(e) => {
              const target =
                e.currentTarget as google.maps.places.PlaceAutocompleteElement;
              setFallbackAddress(target.value ?? '');
            }}
          />
        </div>

        <button
          type="button"
          className="btn btn-geocode"
          data-testid="address-geocode-button"
          onClick={handleGeocodeClick}
          disabled={isGeocoding}
          title="Geocode entered address or active neighborhood"
        >
          <Search size={14} />
          <span>{isGeocoding ? 'Locating...' : 'Geocode'}</span>
        </button>

        <div className="preset-select-wrap">
          <MapPinned size={14} className="preset-select-icon" aria-hidden="true" />
          <select
            aria-label="Central London neighborhood preset"
            className="preset-select"
            data-testid="neighborhood-preset-select"
            value={activePresetId}
            onChange={(e) => onSelectPreset(e.target.value)}
          >
            {NEIGHBORHOOD_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
            {activePresetId === 'custom' && (
              <option value="custom">{activeNeighborhoodLabel}</option>
            )}
          </select>
        </div>
      </div>

      <div className="header-actions">
        <button
          type="button"
          className={`btn btn-pill ${showRadiusCircle ? 'is-active' : ''}`}
          data-testid="radius-toggle-circle"
          onClick={onToggleRadiusCircle}
          aria-pressed={showRadiusCircle}
          title="Toggle 5 km search radius circle on map"
        >
          <LocateFixed size={14} />
          <span>5 km Radius</span>
        </button>

        <button
          type="button"
          className={`btn btn-compare-toggle ${
            isComparisonOpen ? 'is-open' : ''
          }`}
          data-testid="toggle-comparison-button"
          onClick={onToggleComparison}
          aria-expanded={isComparisonOpen}
        >
          <GitCompareArrows size={15} />
          <span>Compare ({compareCount}/3)</span>
        </button>
      </div>
    </header>
  );
}
