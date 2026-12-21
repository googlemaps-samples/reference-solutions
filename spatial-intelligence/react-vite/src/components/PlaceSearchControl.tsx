import { useCallback } from 'react';
import type { CivicPlaceHub } from '../types/spatial';

const NYC_LOCATION_BIAS: google.maps.CircleLiteral = {
  center: { lat: 40.73061, lng: -73.98661 },
  radius: 25000,
};

const AUTOCOMPLETE_STYLE: React.CSSProperties = {
  colorScheme: 'dark',
  width: '100%',
};

const REGION_CODES = ['us'];

interface PlaceSearchControlProps {
  onSelectPlace: (
    place: CivicPlaceHub,
    viewport?: google.maps.LatLngBounds | null,
  ) => void;
}

export function PlaceSearchControl({ onSelectPlace }: PlaceSearchControlProps) {
  const handleSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const prediction = event.placePrediction;
        if (!prediction) return;
        const place = prediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'viewport', 'types'],
        });
        if (!place.location) return;
        const location = {
          lat: place.location.lat(),
          lng: place.location.lng(),
        };
        onSelectPlace(
          {
            id: place.id ?? `${location.lat},${location.lng}`,
            displayName: place.displayName ?? 'Selected NYC Location',
            formattedAddress: place.formattedAddress ?? 'New York, NY',
            location,
            types: place.types ?? [],
          },
          place.viewport,
        );
      } catch {
        // Gracefully ignore aborted/transient place lookup failures without polluting console
      }
    },
    [onSelectPlace],
  );

  return (
    <div className="header-autocomplete-wrap">
      <gmp-place-autocomplete
        placeholder="Jump to NYC address, station, or landmark..."
        locationBias={NYC_LOCATION_BIAS}
        includedRegionCodes={REGION_CODES}
        style={AUTOCOMPLETE_STYLE}
        ongmp-select={handleSelect}
      />
    </div>
  );
}
