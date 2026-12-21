import { useEffect, useRef } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { EmergencyShelter } from '../types/hazard';

interface PlaceSearchWidgetProps {
  onPlaceSelected: (shelter: EmergencyShelter) => void;
}

/**
 * Imperatively mounts Google Maps PlaceAutocompleteElement via useRef + useEffect
 * to avoid React 18 JSX custom-element prop stringification and bind gmp-select cleanly.
 */
export function PlaceSearchWidget({ onPlaceSelected }: PlaceSearchWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const placesLib = useMapsLibrary('places');
  const callbackRef = useRef(onPlaceSelected);
  callbackRef.current = onPlaceSelected;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !placesLib) return;

    const autocomplete = new placesLib.PlaceAutocompleteElement({
      includedRegionCodes: ['us'],
      locationBias: {
        north: 25.88,
        south: 25.68,
        east: -80.11,
        west: -80.32,
      },
    });
    autocomplete.id = 'gmp-shelter-autocomplete';
    autocomplete.style.width = '100%';

    const handleSelect = async (event: Event) => {
      const selectEvent = event as google.maps.places.PlacePredictionSelectEvent;
      const prediction = selectEvent.placePrediction;
      if (!prediction) return;

      try {
        const place = prediction.toPlace();
        await place.fetchFields({
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'types',
            'rating',
            'userRatingCount',
            'businessStatus',
          ],
        });

        if (!place.location) return;
        const types = place.types ?? [];
        const category = types.includes('hospital')
          ? 'Hospital'
          : types.includes('community_center')
            ? 'Community Center'
            : 'Emergency Hub';

        callbackRef.current({
          id: place.id ?? `place-${Date.now()}`,
          name: place.displayName ?? 'Selected Miami Facility',
          formattedAddress: place.formattedAddress ?? 'Miami, FL',
          location: {
            lat: place.location.lat(),
            lng: place.location.lng(),
          },
          types,
          category,
          rating: place.rating ?? null,
          userRatingCount: place.userRatingCount ?? null,
          businessStatus: place.businessStatus ?? null,
        });
      } catch {
        // Ignore transient selection cancellation
      }
    };

    autocomplete.addEventListener('gmp-select', handleSelect);
    container.replaceChildren(autocomplete);

    return () => {
      autocomplete.removeEventListener('gmp-select', handleSelect);
      container.replaceChildren();
    };
  }, [placesLib]);

  return (
    <div
      ref={containerRef}
      className="place-autocomplete-host"
      aria-label="Search Miami hospitals, shelters, or landmarks"
    />
  );
}
