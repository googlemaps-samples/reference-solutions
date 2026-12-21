'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import type { PlaceSummary } from '@/types/route';

const DENVER_BOULDER_BIAS: google.maps.LatLngBoundsLiteral = {
  south: 39.62,
  west: -105.45,
  north: 40.15,
  east: -104.82,
};

const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];

interface PlaceSearchInputProps {
  inputId: string;
  label: string;
  badgeText: string;
  badgeVariant: 'origin' | 'destination';
  placeholder: string;
  selectedPlace: PlaceSummary | null;
  resolving?: boolean;
  onPlaceSelect: (place: PlaceSummary) => void;
}

export function PlaceSearchInput({
  inputId,
  label,
  badgeText,
  badgeVariant,
  placeholder,
  selectedPlace,
  resolving = false,
  onPlaceSelect,
}: PlaceSearchInputProps) {
  useMapsLibrary('places');
  const autocompleteRef = useRef<google.maps.places.PlaceAutocompleteElement>(null);

  useEffect(() => {
    const el = autocompleteRef.current;
    if (!el || !selectedPlace) return;
    el.value = selectedPlace.displayName;
  }, [selectedPlace]);

  const handleSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
        });

        const loc = place.location;
        if (!loc) return;

        onPlaceSelect({
          id: place.id ?? `${loc.lat()},${loc.lng()}`,
          displayName: place.displayName ?? place.formattedAddress ?? 'Selected Place',
          formattedAddress: place.formattedAddress ?? '',
          location: {
            lat: loc.lat(),
            lng: loc.lng(),
          },
        });
      } catch (err) {
        console.error('Failed to fetch selected place details:', err);
      }
    },
    [onPlaceSelect],
  );

  return (
    <div className="place-field">
      <div className="place-field-header">
        <span className={`waypoint-dot waypoint-dot--${badgeVariant}`}>
          {badgeText}
        </span>
        <span className="place-field-label">{label}</span>
        {resolving && <span className="place-resolving-tag">Resolving…</span>}
      </div>

      <div className="autocomplete-shell">
        <gmp-place-autocomplete
          ref={autocompleteRef}
          id={inputId}
          placeholder={placeholder}
          locationBias={DENVER_BOULDER_BIAS}
          internalUsageAttributionIds={ATTRIBUTION_IDS}
          style={{ colorScheme: 'light', width: '100%' }}
          ongmp-select={handleSelect}
        />
      </div>

      {selectedPlace?.formattedAddress && (
        <p className="place-address-chip" title={selectedPlace.formattedAddress}>
          {selectedPlace.formattedAddress}
        </p>
      )}
    </div>
  );
}
