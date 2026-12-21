import { useEffect, useRef } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import type { LatLngLiteral } from '../types/dispatch';
import { SEATTLE_CENTER } from '../utils/dispatchHelpers';

interface PlaceAutocompleteControlProps {
  onPlaceSelected: (place: {
    location: LatLngLiteral;
    address: string;
    viewport?: google.maps.LatLngBounds | null;
  }) => void;
}

export function PlaceAutocompleteControl({
  onPlaceSelected,
}: PlaceAutocompleteControlProps) {
  const map = useMap();
  const placesLibrary = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement>(null);
  const onPlaceSelectedRef = useRef(onPlaceSelected);
  onPlaceSelectedRef.current = onPlaceSelected;

  useEffect(() => {
    const container = containerRef.current;
    if (!placesLibrary || !container) {
      return;
    }

    const autocomplete = new placesLibrary.PlaceAutocompleteElement({
      locationBias: { center: SEATTLE_CENTER, radius: 30000 },
      includedRegionCodes: ['us'],
      internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
    });
    autocomplete.setAttribute(
      'placeholder',
      'Search Seattle breakdown address or landmark...'
    );
    autocomplete.className = 'gmp-autocomplete-element';

    container.replaceChildren(autocomplete);

    const handleSelect = (rawEvent: Event) => {
      const event = rawEvent as google.maps.places.PlacePredictionSelectEvent;
      if (!event.placePrediction) {
        return;
      }
      const place = event.placePrediction.toPlace();
      void place
        .fetchFields({
          fields: ['location', 'viewport', 'displayName', 'formattedAddress'],
        })
        .then(() => {
          if (!place.location) {
            return;
          }
          const location: LatLngLiteral = {
            lat: place.location.lat(),
            lng: place.location.lng(),
          };
          const address =
            place.formattedAddress ?? place.displayName ?? 'Selected Location';
          onPlaceSelectedRef.current({
            location,
            address,
            viewport: place.viewport ?? null,
          });
        })
        .catch(() => {
          // Ignore cancelled or failed field fetch without noisy console errors
        });
    };

    autocomplete.addEventListener('gmp-select', handleSelect);

    let boundsListener: google.maps.MapsEventListener | null = null;
    if (map) {
      const syncBias = () => {
        const bounds = map.getBounds();
        if (bounds) {
          autocomplete.locationBias = bounds.toJSON();
        }
      };
      syncBias();
      boundsListener = map.addListener('bounds_changed', syncBias);
    }

    return () => {
      if (boundsListener) {
        google.maps.event.removeListener(boundsListener);
      }
      autocomplete.removeEventListener('gmp-select', handleSelect);
      container.replaceChildren();
    };
  }, [map, placesLibrary]);

  return (
    <div
      id="autocomplete-container"
      data-testid="autocomplete-container"
      ref={containerRef}
      className="autocomplete-host"
    />
  );
}
