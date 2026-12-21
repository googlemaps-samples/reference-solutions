import { useCallback, useRef } from 'react';
import type { ResolvedPlace } from '../types/rideshare';

const LA_AUTOCOMPLETE_BIAS: google.maps.places.LocationBias = {
  south: 33.7037,
  west: -118.6682,
  north: 34.3373,
  east: -118.1553,
};

const INCLUDED_REGION_CODES = ['us'];

interface PlaceAutocompleteInputProps {
  testId: string;
  label: string;
  dotTone: 'pickup' | 'dropoff';
  selectedPlace: ResolvedPlace | null;
  placeholder: string;
  onPlaceSelected: (place: ResolvedPlace) => void;
}

export function PlaceAutocompleteInput({
  testId,
  label,
  dotTone,
  selectedPlace,
  placeholder,
  onPlaceSelected,
}: PlaceAutocompleteInputProps) {
  const onPlaceSelectedRef = useRef(onPlaceSelected);
  onPlaceSelectedRef.current = onPlaceSelected;

  const handleSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
        });
        if (!place.location) return;
        onPlaceSelectedRef.current({
          id: place.id ?? place.displayName ?? 'selected-place',
          displayName: place.displayName ?? place.formattedAddress ?? 'Selected Location',
          formattedAddress: place.formattedAddress ?? '',
          location: {
            lat: place.location.lat(),
            lng: place.location.lng(),
          },
        });
      } catch (err) {
        console.error('Failed to fetch selected place fields:', err);
      }
    },
    [],
  );

  return (
    <div className="autocomplete-field" data-testid={testId}>
      <div className="autocomplete-label-row">
        <span className={`loc-dot loc-dot-${dotTone}`} aria-hidden="true" />
        <span className="autocomplete-label">{label}</span>
        {selectedPlace && (
          <span className="autocomplete-active-chip" title={selectedPlace.formattedAddress}>
            {selectedPlace.displayName}
          </span>
        )}
      </div>

      <div className="autocomplete-widget-wrap">
        <gmp-place-autocomplete
          placeholder={selectedPlace?.displayName ?? placeholder}
          locationBias={LA_AUTOCOMPLETE_BIAS}
          includedRegionCodes={INCLUDED_REGION_CODES}
          style={{ colorScheme: 'light' }}
          ongmp-select={handleSelect}
        />
      </div>

      {selectedPlace?.formattedAddress && (
        <div className="autocomplete-address-hint">
          {selectedPlace.formattedAddress}
        </div>
      )}
    </div>
  );
}
