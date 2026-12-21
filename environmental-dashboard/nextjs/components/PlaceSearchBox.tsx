'use client';

import { useCallback, type CSSProperties } from 'react';
import type { SelectedLocation } from '@/lib/types/environmental';

const AUTOCOMPLETE_STYLE: CSSProperties = {
  colorScheme: 'light',
  width: '100%',
};

interface PlaceSearchBoxProps {
  onSelectLocation: (location: SelectedLocation) => void;
}

export function PlaceSearchBox({ onSelectLocation }: PlaceSearchBoxProps) {
  const handleSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const prediction = event.placePrediction;
        if (!prediction) return;

        const place = prediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
        });

        const loc = place.location;
        if (!loc) return;

        const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
        const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

        onSelectLocation({
          name: place.displayName || place.formattedAddress || 'Selected Place',
          formattedAddress:
            place.formattedAddress || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          lat,
          lng,
          placeId: place.id,
          source: 'autocomplete',
        });
      } catch (error) {
        console.error('Failed to resolve selected place details:', error);
      }
    },
    [onSelectLocation],
  );

  return (
    <gmp-place-autocomplete
      placeholder="Search any address, city, or building..."
      style={AUTOCOMPLETE_STYLE}
      ongmp-select={handleSelect}
    />
  );
}
