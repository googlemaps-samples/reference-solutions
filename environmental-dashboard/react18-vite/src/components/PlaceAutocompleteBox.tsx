import { useEffect, useRef } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import type { ActiveLocation } from '../types/environmental';

interface PlaceAutocompleteBoxProps {
  onPlaceSelected: (location: ActiveLocation, viewport?: google.maps.LatLngBounds | null) => void;
}

export function PlaceAutocompleteBox({ onPlaceSelected }: PlaceAutocompleteBoxProps) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onPlaceSelected);
  callbackRef.current = onPlaceSelected;

  useEffect(() => {
    const container = containerRef.current;
    if (!placesLib || !container) return;

    const autocomplete = new placesLib.PlaceAutocompleteElement();
    autocomplete.style.width = '100%';
    autocomplete.setAttribute('aria-label', 'Search any address or city');
    container.replaceChildren(autocomplete);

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

    const handleSelect = async (event: Event) => {
      const selectEvent = event as google.maps.places.PlacePredictionSelectEvent;
      if (!selectEvent.placePrediction) return;

      try {
        const place = selectEvent.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'viewport'],
        });

        if (!place.location) return;
        const lat = place.location.lat();
        const lng = place.location.lng();
        const name = place.displayName || place.formattedAddress || 'Selected Location';
        const formattedAddress = place.formattedAddress || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

        callbackRef.current(
          {
            name,
            formattedAddress,
            lat,
            lng,
            placeId: place.id,
            source: 'search',
          },
          place.viewport ?? null,
        );
      } catch (err) {
        console.error('Failed to fetch selected place details:', err);
      }
    };

    autocomplete.addEventListener('gmp-select', handleSelect);

    return () => {
      if (boundsListener) {
        google.maps.event.removeListener(boundsListener);
      }
      autocomplete.removeEventListener('gmp-select', handleSelect);
      container.replaceChildren();
    };
  }, [placesLib, map]);

  return (
    <div
      ref={containerRef}
      data-testid="places-autocomplete-container"
      className="autocomplete-host"
    />
  );
}
