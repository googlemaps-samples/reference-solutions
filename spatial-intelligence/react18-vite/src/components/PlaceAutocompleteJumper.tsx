import { useEffect, useRef } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import type { CivicHubPlace } from '../types/gis';

interface PlaceAutocompleteJumperProps {
  onPlaceJump: (place: CivicHubPlace) => void;
}

export function PlaceAutocompleteJumper({
  onPlaceJump,
}: PlaceAutocompleteJumperProps) {
  const map = useMap('nyc-gis-map');
  const placesLibrary = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement>(null);
  const onPlaceJumpRef = useRef(onPlaceJump);
  onPlaceJumpRef.current = onPlaceJump;

  useEffect(() => {
    if (!map || !placesLibrary || !containerRef.current) return;

    const container = containerRef.current;
    container.replaceChildren();

    const autocomplete = new placesLibrary.PlaceAutocompleteElement({
      includedRegionCodes: ['us'],
    });
    autocomplete.setAttribute('aria-label', 'Jump to NYC place or address');
    container.appendChild(autocomplete);

    const syncBounds = () => {
      const bounds = map.getBounds();
      if (bounds) {
        autocomplete.locationBias = bounds.toJSON();
      }
    };

    syncBounds();
    const boundsListener = map.addListener('bounds_changed', syncBounds);

    const handleSelect = (event: Event) => {
      const selectEvent =
        event as google.maps.places.PlacePredictionSelectEvent;
      if (!selectEvent.placePrediction) return;

      const place = selectEvent.placePrediction.toPlace();
      void place
        .fetchFields({
          fields: [
            'id',
            'location',
            'viewport',
            'displayName',
            'formattedAddress',
            'types',
          ],
        })
        .then(() => {
          if (place.viewport) {
            map.fitBounds(place.viewport);
          } else if (place.location) {
            map.panTo(place.location);
            map.setZoom(14);
          }

          if (place.location) {
            onPlaceJumpRef.current({
              id: place.id || `jump-${Date.now()}`,
              displayName: place.displayName || 'Selected Location',
              formattedAddress: place.formattedAddress || 'New York, NY',
              location: {
                lat: place.location.lat(),
                lng: place.location.lng(),
              },
              types: place.types || [],
            });
          }
        })
        .catch(() => {
          // Gracefully ignore canceled or unauthorized field fetch
        });
    };

    autocomplete.addEventListener('gmp-select', handleSelect);

    return () => {
      google.maps.event.removeListener(boundsListener);
      autocomplete.removeEventListener('gmp-select', handleSelect);
      container.replaceChildren();
    };
  }, [map, placesLibrary]);

  return (
    <div
      ref={containerRef}
      className="autocomplete-host"
      title="Search NYC landmarks, substations, or street addresses"
    />
  );
}
