import React, { useEffect, useRef } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { SelectedPlace } from '../types/route';
import { ATTRIBUTION_IDS, DENVER_BOULDER_BOUNDS } from '../services/routeService';

interface PlaceAutocompleteFieldProps {
  id: string;
  label: string;
  badge: string;
  badgeTone: 'origin' | 'destination';
  placeholder: string;
  selectedPlace: SelectedPlace | null;
  onPlaceSelect: (place: SelectedPlace) => void;
  onError?: (message: string) => void;
}

export const PlaceAutocompleteField: React.FC<PlaceAutocompleteFieldProps> = ({
  id,
  label,
  badge,
  badgeTone,
  placeholder,
  selectedPlace,
  onPlaceSelect,
  onError,
}) => {
  const placesLib = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const elementRef = useRef<google.maps.places.PlaceAutocompleteElement | null>(
    null
  );
  const onSelectRef = useRef(onPlaceSelect);
  const onErrorRef = useRef(onError);
  const selectedPlaceRef = useRef(selectedPlace);

  onSelectRef.current = onPlaceSelect;
  onErrorRef.current = onError;
  selectedPlaceRef.current = selectedPlace;

  useEffect(() => {
    const container = containerRef.current;
    if (!placesLib || !container) return;

    const autocomplete = new placesLib.PlaceAutocompleteElement({
      placeholder,
      locationBias: DENVER_BOULDER_BOUNDS,
      includedRegionCodes: ['us'],
      internalUsageAttributionIds: ATTRIBUTION_IDS,
      requestedLanguage: 'en',
      requestedRegion: 'us',
    });

    autocomplete.setAttribute('aria-label', label);
    if (selectedPlaceRef.current?.displayName) {
      autocomplete.value = selectedPlaceRef.current.displayName;
    }

    const handleSelect = async (
      event: google.maps.places.PlacePredictionSelectEvent
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
        });
        if (!place.location) {
          onErrorRef.current?.(
            'Selected place does not include coordinates. Please pick another location.'
          );
          return;
        }
        onSelectRef.current({
          id: place.id,
          displayName:
            place.displayName ||
            event.placePrediction.text?.text ||
            'Selected place',
          formattedAddress:
            place.formattedAddress ||
            event.placePrediction.text?.text ||
            '',
          location: {
            lat: place.location.lat(),
            lng: place.location.lng(),
          },
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to fetch place details.';
        onErrorRef.current?.(message);
      }
    };

    autocomplete.addEventListener('gmp-select', handleSelect);
    container.replaceChildren(autocomplete);
    elementRef.current = autocomplete;

    return () => {
      autocomplete.removeEventListener('gmp-select', handleSelect);
      container.replaceChildren();
      elementRef.current = null;
    };
  }, [placesLib, label, placeholder]);

  useEffect(() => {
    const el = elementRef.current;
    if (!el || !selectedPlace) return;
    if (el.value !== selectedPlace.displayName) {
      el.value = selectedPlace.displayName;
    }
  }, [selectedPlace?.id, selectedPlace?.displayName]);

  return (
    <div className="place-field">
      <div className="place-field__header">
        <span className={`place-badge place-badge--${badgeTone}`}>{badge}</span>
        <span className="place-field__label">{label}</span>
      </div>
      <div
        id={id}
        data-testid={id}
        ref={containerRef}
        className="place-field__autocomplete-host"
      />
      {selectedPlace && (
        <div className="place-field__subtext" title={selectedPlace.formattedAddress}>
          {selectedPlace.formattedAddress}
        </div>
      )}
    </div>
  );
};
