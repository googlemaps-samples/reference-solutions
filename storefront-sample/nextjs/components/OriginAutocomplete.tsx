'use client';

import { useCallback, useEffect, useRef } from 'react';
import {
  ATTRIBUTION_IDS,
  DEFAULT_CLINIC_COORDS,
  DEFAULT_ORIGIN,
  type OriginLocation,
} from '@/lib/clinic';

const SF_LOCATION_BIAS: google.maps.CircleLiteral = {
  center: DEFAULT_CLINIC_COORDS,
  radius: 15000,
};

const AUTOCOMPLETE_STYLE = {
  colorScheme: 'light',
  width: '100%',
} as const;

interface OriginAutocompleteProps {
  onOriginSelect: (origin: OriginLocation) => void;
}

export function OriginAutocomplete({ onOriginSelect }: OriginAutocompleteProps) {
  const autocompleteRef =
    useRef<google.maps.places.PlaceAutocompleteElement>(null);
  const seededRef = useRef(false);

  useEffect(() => {
    const el = autocompleteRef.current;
    if (!el || seededRef.current) return;
    el.value = DEFAULT_ORIGIN.label;
    seededRef.current = true;
  }, []);

  const handleSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'location', 'formattedAddress'],
        });

        const loc = place.location;
        if (!loc) return;

        const label =
          place.formattedAddress ||
          place.displayName ||
          'Selected San Francisco Origin';

        onOriginSelect({
          label,
          lat: loc.lat(),
          lng: loc.lng(),
        });
      } catch (err) {
        console.error('Failed to resolve selected origin place:', err);
      }
    },
    [onOriginSelect],
  );

  return (
    <div className="autocomplete-shell">
      <gmp-place-autocomplete
        ref={autocompleteRef}
        placeholder="Search San Francisco starting address..."
        locationBias={SF_LOCATION_BIAS}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={AUTOCOMPLETE_STYLE}
        ongmp-select={handleSelect}
      />
    </div>
  );
}
