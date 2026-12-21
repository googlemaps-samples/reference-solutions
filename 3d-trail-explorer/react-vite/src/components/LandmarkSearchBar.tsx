import { useCallback, useState, type FormEvent } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import { Navigation, Search } from 'lucide-react';
import { ATTRIBUTION_IDS, TAHOE_LOCATION_BIAS } from '../data/trailData';

const AUTOCOMPLETE_STYLE = { colorScheme: 'dark' } as const;

export const PLACE_FIELDS = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'rating',
  'userRatingCount',
  'googleMapsURI',
] as const;

interface LandmarkSearchBarProps {
  onPlaceResolved: (place: google.maps.places.Place) => void;
  onSearchError: (message: string | null) => void;
}

export function LandmarkSearchBar({
  onPlaceResolved,
  onSearchError,
}: LandmarkSearchBarProps) {
  const { Place } = useMapsLibrary('places');
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  const handleAutocompleteSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      onSearchError(null);
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: [...PLACE_FIELDS],
        });
        if (!place.location) {
          onSearchError('Selected place has no geographic coordinates.');
          return;
        }
        setQuery(place.displayName ?? '');
        onPlaceResolved(place);
      } catch (err) {
        onSearchError(
          err instanceof Error ? err.message : 'Unable to fetch selected place details.',
        );
      }
    },
    [onPlaceResolved, onSearchError],
  );

  const handleTextSearchSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const trimmed = query.trim();
      if (!trimmed) {
        onSearchError('Enter a Lake Tahoe landmark or trailhead to search.');
        return;
      }

      onSearchError(null);
      setIsSearching(true);
      try {
        const { places } = await Place.searchByText({
          textQuery: trimmed,
          fields: [...PLACE_FIELDS],
          locationBias: TAHOE_LOCATION_BIAS,
          maxResultCount: 1,
        });

        const topPlace = places?.[0];
        if (!topPlace || !topPlace.location) {
          onSearchError(`No coordinates found for "${trimmed}". Try another Lake Tahoe landmark.`);
          return;
        }

        onPlaceResolved(topPlace);
      } catch (err) {
        onSearchError(
          err instanceof Error ? err.message : 'Places search failed. Check API key configuration.',
        );
      } finally {
        setIsSearching(false);
      }
    },
    [Place, onPlaceResolved, onSearchError, query],
  );

  return (
    <div className="search-cluster">
      <div className="autocomplete-slot">
        <gmp-place-autocomplete
          placeholder="Autocomplete Lake Tahoe landmark..."
          locationBias={TAHOE_LOCATION_BIAS}
          internalUsageAttributionIds={ATTRIBUTION_IDS}
          style={AUTOCOMPLETE_STYLE}
          ongmp-select={handleAutocompleteSelect}
        />
      </div>

      <form className="text-search-form" onSubmit={handleTextSearchSubmit}>
        <Search size={14} color="#94a3b8" aria-hidden="true" />
        <input
          type="text"
          className="text-search-input"
          data-testid="landmark-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search landmark (e.g. Vikingsholm)..."
          aria-label="Search Lake Tahoe landmark"
        />
        <button
          type="submit"
          className="text-search-submit"
          data-testid="landmark-search-submit"
          disabled={isSearching}
        >
          <Navigation size={12} aria-hidden="true" />
          <span>{isSearching ? 'Flying...' : 'Fly To'}</span>
        </button>
      </form>
    </div>
  );
}
