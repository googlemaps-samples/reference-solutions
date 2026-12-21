import { useEffect, useRef } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { DALLAS_CENTER } from '../data/dallasFleetData';
import type { LogisticsHub } from '../types/logistics';

interface PlaceAutocompleteInputProps {
  onHubSelected: (hub: LogisticsHub) => void;
}

export function PlaceAutocompleteInput({
  onHubSelected,
}: PlaceAutocompleteInputProps) {
  const placesLibrary = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onHubSelectedRef = useRef(onHubSelected);
  onHubSelectedRef.current = onHubSelected;

  useEffect(() => {
    const container = containerRef.current;
    if (!placesLibrary || !container) return;

    const autocomplete = new placesLibrary.PlaceAutocompleteElement();
    autocomplete.locationBias = {
      center: DALLAS_CENTER,
      radius: 40000,
    };
    autocomplete.includedRegionCodes = ['us'];
    container.replaceChildren(autocomplete);

    const handleSelect = (rawEvent: Event) => {
      const event = rawEvent as google.maps.places.PlacePredictionSelectEvent;
      if (!event.placePrediction) return;

      const place = event.placePrediction.toPlace();
      void place
        .fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
        })
        .then(() => {
          if (!place.location) return;
          const placeId = place.id || `${Date.now()}`;
          onHubSelectedRef.current({
            id: `hub-${placeId}`,
            placeId,
            name: place.displayName || 'Custom Dallas Hub',
            address: place.formattedAddress || 'Dallas, TX',
            location: {
              lat: place.location.lat(),
              lng: place.location.lng(),
            },
            selectedForDispatch: true,
            source: 'autocomplete',
          });
        })
        .catch((err: unknown) => {
          console.warn('PlaceAutocomplete fetchFields failed:', err);
        });
    };

    autocomplete.addEventListener('gmp-select', handleSelect);

    return () => {
      autocomplete.removeEventListener('gmp-select', handleSelect);
      container.replaceChildren();
    };
  }, [placesLibrary]);

  return (
    <div
      className="autocomplete-shell"
      data-testid="place-autocomplete-container"
      aria-label="Search Dallas logistics hub or address"
    >
      <div ref={containerRef} className="autocomplete-host" />
    </div>
  );
}
