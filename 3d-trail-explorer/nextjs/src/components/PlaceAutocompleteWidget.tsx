'use client';

import { useCallback } from 'react';
import { ATTRIBUTION_IDS } from '@/lib/trail-data';
import type { PlaceSummary } from '@/types/trail';

interface PlaceAutocompleteWidgetProps {
  onPlaceSelected: (place: PlaceSummary) => void;
  onError?: (message: string) => void;
}

const TAHOE_LOCATION_BIAS: google.maps.places.LocationBias = {
  center: { lat: 38.9542, lng: -120.1103 },
  radius: 35000,
};

export function PlaceAutocompleteWidget({
  onPlaceSelected,
  onError,
}: PlaceAutocompleteWidgetProps) {
  const handleSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select']
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'rating',
            'userRatingCount',
            'googleMapsURI',
          ],
        });

        if (!place.location) {
          onError?.('Selected place has no geographic coordinates.');
          return;
        }

        onPlaceSelected({
          id: place.id ?? '',
          displayName: place.displayName ?? 'Selected Landmark',
          formattedAddress: place.formattedAddress ?? '',
          location: {
            lat: place.location.lat(),
            lng: place.location.lng(),
          },
          rating: typeof place.rating === 'number' ? place.rating : null,
          userRatingCount:
            typeof place.userRatingCount === 'number'
              ? place.userRatingCount
              : null,
          googleMapsUri: place.googleMapsURI ?? null,
          elevationMeters: null,
          source: 'autocomplete',
        });
      } catch (err) {
        onError?.(
          err instanceof Error
            ? err.message
            : 'Unable to fetch selected place details.'
        );
      }
    },
    [onPlaceSelected, onError]
  );

  return (
    <div className="places-widget-wrap" title="Google Places Autocomplete">
      <gmp-place-autocomplete
        placeholder="Places quick-jump..."
        locationBias={TAHOE_LOCATION_BIAS}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={{ colorScheme: 'dark' }}
        ongmp-select={handleSelect}
      />
    </div>
  );
}
