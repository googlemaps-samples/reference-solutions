'use client';

import { useCallback, useRef, useState } from 'react';
import { Compass, Layers, MapPin, Scale, Search } from 'lucide-react';
import { LONDON_PRESETS } from '@/lib/constants';
import type { LatLngPoint, NeighborhoodPreset } from '@/types/neighborhood';

const LONDON_LOCATION_BIAS: google.maps.LatLngBoundsLiteral = {
  north: 51.62,
  south: 51.4,
  east: 0.05,
  west: -0.3,
};

const INCLUDED_REGION_CODES = ['gb'];

interface NeighborhoodHeaderProps {
  activePresetId: string;
  showRadiusCircle: boolean;
  compareCount: number;
  isComparisonOpen: boolean;
  isGeocoding: boolean;
  onSelectPreset: (preset: NeighborhoodPreset) => void;
  onAutocompleteSelect: (location: LatLngPoint, label: string) => void;
  onGeocodeAddress: (address: string) => void;
  onToggleRadiusCircle: () => void;
  onToggleComparison: () => void;
}

export function NeighborhoodHeader({
  activePresetId,
  showRadiusCircle,
  compareCount,
  isComparisonOpen,
  isGeocoding,
  onSelectPreset,
  onAutocompleteSelect,
  onGeocodeAddress,
  onToggleRadiusCircle,
  onToggleComparison,
}: NeighborhoodHeaderProps) {
  const autocompleteRef = useRef<google.maps.places.PlaceAutocompleteElement>(null);
  const [geocodeHint, setGeocodeHint] = useState<string | null>(null);

  const handlePlaceSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select']
    ) => {
      try {
        setGeocodeHint(null);
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'location', 'formattedAddress'],
        });
        const loc = place.location;
        if (!loc) return;
        const label =
          place.displayName || place.formattedAddress || 'Selected Location';
        onAutocompleteSelect({ lat: loc.lat(), lng: loc.lng() }, label);
      } catch (err) {
        console.error('Failed to resolve selected autocomplete place:', err);
      }
    },
    [onAutocompleteSelect]
  );

  const handleGeocodeClick = useCallback(() => {
    const rawValue = autocompleteRef.current?.value?.trim() ?? '';
    if (!rawValue) {
      setGeocodeHint('Enter a London address or postcode first');
      autocompleteRef.current?.focus();
      return;
    }
    setGeocodeHint(null);
    onGeocodeAddress(rawValue);
  }, [onGeocodeAddress]);

  const handlePresetChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const preset = LONDON_PRESETS.find((p) => p.id === e.target.value);
      if (preset) {
        onSelectPreset(preset);
      }
    },
    [onSelectPreset]
  );

  return (
    <header className="relative z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 shadow-2xs">
      {/* Brand */}
      <div className="flex shrink-0 items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-amber-400 shadow-xs">
          <Compass className="h-5 w-5" />
        </div>
        <div className="hidden sm:block">
          <h1 className="text-sm font-bold tracking-tight text-slate-900">
            London Local
          </h1>
          <p className="text-[11px] font-medium text-slate-500">
            Neighborhood Directory &amp; Spot Mapper
          </p>
        </div>
      </div>

      {/* Autocomplete + Geocode + Presets */}
      <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
        <div className="relative flex min-w-0 max-w-md flex-1 items-center gap-1.5">
          <div className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white shadow-2xs focus-within:border-slate-900">
            <gmp-place-autocomplete
              ref={autocompleteRef}
              id="neighborhood-autocomplete-input"
              data-testid="neighborhood-autocomplete-input"
              placeholder="Search London address or neighborhood..."
              requestedRegion="gb"
              includedRegionCodes={INCLUDED_REGION_CODES}
              locationBias={LONDON_LOCATION_BIAS}
              ongmp-select={handlePlaceSelect}
            />
          </div>
          <button
            type="button"
            id="address-geocode-button"
            data-testid="address-geocode-button"
            onClick={handleGeocodeClick}
            disabled={isGeocoding}
            title="Forward geocode typed address via /api/geocode"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-100 disabled:opacity-50"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden md:inline">
              {isGeocoding ? 'Locating...' : 'Geocode'}
            </span>
          </button>
          {geocodeHint && (
            <div className="absolute top-11 left-0 z-50 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900 shadow-sm">
              {geocodeHint}
            </div>
          )}
        </div>

        {/* Neighborhood Preset Select */}
        <div className="hidden items-center gap-1.5 md:flex">
          <MapPin className="h-4 w-4 text-slate-400" />
          <select
            id="neighborhood-preset-select"
            data-testid="neighborhood-preset-select"
            aria-label="Select Central London neighborhood preset"
            value={activePresetId}
            onChange={handlePresetChange}
            className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-2xs outline-none transition hover:border-slate-400 focus:border-slate-900"
          >
            {LONDON_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
            {activePresetId === 'custom' && (
              <option value="custom">Custom Location</option>
            )}
          </select>
        </div>
      </div>

      {/* Right Controls: 5km Radius Toggle + Comparison Toggle */}
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          id="radius-toggle-circle"
          data-testid="radius-toggle-circle"
          onClick={onToggleRadiusCircle}
          aria-pressed={showRadiusCircle}
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
            showRadiusCircle
              ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>5 km</span>
        </button>

        <button
          type="button"
          id="toggle-comparison-button"
          data-testid="toggle-comparison-button"
          onClick={onToggleComparison}
          aria-pressed={isComparisonOpen}
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
            isComparisonOpen
              ? 'border-slate-900 bg-slate-900 text-white'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Scale className="h-3.5 w-3.5" />
          <span>Compare</span>
          <span
            className={`ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold ${
              isComparisonOpen
                ? 'bg-amber-400 text-slate-900'
                : 'bg-slate-200 text-slate-800'
            }`}
          >
            {compareCount}
          </span>
        </button>
      </div>
    </header>
  );
}
