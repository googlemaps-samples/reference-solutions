import { useCallback, type CSSProperties } from 'react';
import { ATTRIBUTION_IDS } from '../constants/maps';
import type { LocationSelection } from '../types/environmental';

interface PlaceSearchBoxProps {
  onSelectLocation: (location: LocationSelection) => void;
}

const AUTOCOMPLETE_STYLE: CSSProperties = {
  colorScheme: 'light',
  width: '100%',
};

export function PlaceSearchBox({ onSelectLocation }: PlaceSearchBoxProps) {
  const handlePlaceSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'location', 'formattedAddress'],
        });
        if (!place.location) return;

        const lat = place.location.lat();
        const lng = place.location.lng();
        onSelectLocation({
          lat,
          lng,
          name: place.displayName ?? 'Selected Location',
          address: place.formattedAddress ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          source: 'search',
        });
      } catch (err) {
        console.warn('Unable to resolve selected place:', err);
      }
    },
    [onSelectLocation],
  );

  return (
    <div data-testid="places-autocomplete-container" className="places-autocomplete-container">
      <gmp-place-autocomplete
        placeholder="Search any address, building, or city..."
        style={AUTOCOMPLETE_STYLE}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        ongmp-select={handlePlaceSelect}
      />
    </div>
  );
}
