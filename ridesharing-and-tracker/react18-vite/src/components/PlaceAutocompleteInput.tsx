import { useEffect, useRef } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { ResolvedPlace } from '../types/rideshare';
import { LA_CENTER } from '../utils/faresAndEco';

interface PlaceAutocompleteInputProps {
  testId: string;
  label: string;
  placeholder: string;
  selectedPlace: ResolvedPlace | null;
  seedValue: string;
  accentColor: string;
  onPlaceSelect: (place: ResolvedPlace) => void;
  onSelectionError?: (message: string) => void;
}

export function PlaceAutocompleteInput({
  testId,
  label,
  placeholder,
  selectedPlace,
  seedValue,
  accentColor,
  onPlaceSelect,
  onSelectionError,
}: PlaceAutocompleteInputProps) {
  const placesLib = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const elementRef = useRef<google.maps.places.PlaceAutocompleteElement | null>(null);
  const onSelectRef = useRef(onPlaceSelect);
  const onErrorRef = useRef(onSelectionError);

  onSelectRef.current = onPlaceSelect;
  onErrorRef.current = onSelectionError;

  useEffect(() => {
    const container = containerRef.current;
    if (!placesLib || !container) return;

    const autocompleteEl = new placesLib.PlaceAutocompleteElement({
      includedRegionCodes: ['us'],
      locationBias: {
        center: LA_CENTER,
        radius: 35000,
      },
      placeholder,
      noInputIcon: true,
    });

    autocompleteEl.className = 'gmp-autocomplete-element';
    autocompleteEl.value = selectedPlace?.displayName ?? seedValue;

    const handleSelect = async (event: google.maps.places.PlacePredictionSelectEvent) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
        });

        if (!place.location) {
          onErrorRef.current?.('Selected place has no geographic coordinates.');
          return;
        }

        const resolved: ResolvedPlace = {
          id: place.id,
          displayName: place.displayName ?? place.formattedAddress ?? 'Selected Location',
          formattedAddress: place.formattedAddress ?? place.displayName ?? '',
          location: {
            lat: place.location.lat(),
            lng: place.location.lng(),
          },
        };

        autocompleteEl.value = resolved.displayName;
        onSelectRef.current(resolved);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to fetch selected place details.';
        onErrorRef.current?.(message);
      }
    };

    const listener = (ev: google.maps.places.PlacePredictionSelectEvent) => {
      void handleSelect(ev);
    };

    autocompleteEl.addEventListener('gmp-select', listener);
    container.replaceChildren(autocompleteEl);
    elementRef.current = autocompleteEl;

    return () => {
      autocompleteEl.removeEventListener('gmp-select', listener);
      if (container.contains(autocompleteEl)) {
        container.removeChild(autocompleteEl);
      }
      elementRef.current = null;
    };
  }, [placesLib, placeholder]);

  useEffect(() => {
    const el = elementRef.current;
    if (!el) return;
    const targetValue = selectedPlace?.displayName ?? seedValue;
    if (targetValue && el.value !== targetValue) {
      el.value = targetValue;
    }
  }, [selectedPlace, seedValue]);

  return (
    <div className="location-field">
      <div className="location-field-header">
        <span className="location-dot" style={{ backgroundColor: accentColor }} aria-hidden="true" />
        <span className="location-label">{label}</span>
      </div>
      <div
        ref={containerRef}
        data-testid={testId}
        className="autocomplete-host"
        aria-label={label}
      />
      {selectedPlace && (
        <div className="location-address-caption" title={selectedPlace.formattedAddress}>
          {selectedPlace.formattedAddress}
        </div>
      )}
    </div>
  );
}
