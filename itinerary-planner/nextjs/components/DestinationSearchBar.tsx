'use client';

import { useCallback } from 'react';
import { MapsLibraryLoader } from '@googlemaps/react';
import { Search } from 'lucide-react';
import { ATTRIBUTION_IDS, MAPS_LIBRARIES } from '@/lib/constants';
import type { PlaceItem } from '@/lib/types';
import { MapsErrorBoundary } from './MapsErrorBoundary';

interface DestinationSearchBarProps {
  onSelectPlace: (place: PlaceItem) => void;
  hasApiKey: boolean;
}

const AUTOCOMPLETE_STYLE = {
  colorScheme: 'light' as const,
  width: '100%',
};

function AutocompleteWidget({ onSelectPlace }: { onSelectPlace: (place: PlaceItem) => void }) {
  const handleSelect = useCallback(
    async (event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select']) => {
      const place = event.placePrediction.toPlace();
      await place.fetchFields({
        fields: [
          'id',
          'displayName',
          'formattedAddress',
          'location',
          'rating',
          'userRatingCount',
          'regularOpeningHours',
          'photos',
          'primaryTypeDisplayName',
          'googleMapsURI',
          'utcOffsetMinutes',
        ],
      });

      const loc = place.location;
      if (!place.id || !loc) return;

      let photoUrl: string | null = null;
      try {
        if (place.photos?.[0]) {
          photoUrl = place.photos[0].getURI({ maxWidth: 560 });
        }
      } catch {
        photoUrl = null;
      }

      onSelectPlace({
        id: place.id,
        name: place.displayName || 'Selected Destination',
        address: place.formattedAddress || '',
        location: { lat: loc.lat(), lng: loc.lng() },
        rating: typeof place.rating === 'number' ? place.rating : null,
        userRatingCount: typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
        primaryType: place.primaryTypeDisplayName || 'Destination',
        priceLevel: place.priceLevel ? String(place.priceLevel) : null,
        weekdayDescriptions: place.regularOpeningHours?.weekdayDescriptions ?? [],
        photoUrl,
        googleMapsUri: place.googleMapsURI || null,
        utcOffsetMinutes:
          typeof place.utcOffsetMinutes === 'number' ? place.utcOffsetMinutes : null,
        category: 'destination',
      });
    },
    [onSelectPlace],
  );

  return (
    <div className="autocomplete-shell">
      <gmp-place-autocomplete
        data-testid="destination-search-input"
        placeholder="Search any city, hotel, or landmark..."
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={AUTOCOMPLETE_STYLE}
        ongmp-select={handleSelect}
      />
    </div>
  );
}

export function DestinationSearchBar({ onSelectPlace, hasApiKey }: DestinationSearchBarProps) {
  if (!hasApiKey) {
    return (
      <div className="autocomplete-fallback" data-testid="destination-search-input">
        <Search size={15} />
        <span>Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to enable Place Autocomplete</span>
      </div>
    );
  }

  return (
    <MapsErrorBoundary title="Place Autocomplete unavailable">
      <MapsLibraryLoader
        libraries={MAPS_LIBRARIES}
        fallback={
          <div className="autocomplete-fallback" data-testid="destination-search-input">
            <Search size={15} />
            <span>Loading destination search…</span>
          </div>
        }
      >
        <AutocompleteWidget onSelectPlace={onSelectPlace} />
      </MapsLibraryLoader>
    </MapsErrorBoundary>
  );
}
