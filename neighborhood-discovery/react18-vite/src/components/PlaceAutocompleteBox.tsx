import { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Search } from 'lucide-react';
import { ATTRIBUTION_ID } from '../constants/neighborhoods';
import type { LatLngPoint } from '../types/places';

interface PlaceAutocompleteBoxProps {
  center: LatLngPoint;
  onSelectLocation: (payload: {
    label: string;
    address: string;
    location: LatLngPoint;
    viewport?: google.maps.LatLngBounds | null;
  }) => void;
  onGeocodeError: (message: string) => void;
}

export function PlaceAutocompleteBox({
  center,
  onSelectLocation,
  onGeocodeError,
}: PlaceAutocompleteBoxProps) {
  const placesLibrary = useMapsLibrary('places');
  const geocodingLibrary = useMapsLibrary('geocoding');
  const containerRef = useRef<HTMLDivElement>(null);
  const autocompleteRef = useRef<google.maps.places.PlaceAutocompleteElement | null>(null);
  const [manualAddress, setManualAddress] = useState<string>('');
  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);

  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  const onErrorRef = useRef(onGeocodeError);
  onErrorRef.current = onGeocodeError;

  const centerLat = center.lat;
  const centerLng = center.lng;

  useEffect(() => {
    const container = containerRef.current;
    if (!placesLibrary || !container) return;

    const autocomplete = new placesLibrary.PlaceAutocompleteElement({
      includedRegionCodes: ['gb'],
      locationBias: {
        center: { lat: centerLat, lng: centerLng },
        radius: 15000,
      },
      internalUsageAttributionIds: [ATTRIBUTION_ID],
    });

    autocomplete.setAttribute('aria-label', 'Search London address or neighborhood');
    autocomplete.id = 'neighborhood-autocomplete-input';
    autocomplete.className = 'gmp-autocomplete-host';
    autocompleteRef.current = autocomplete;

    container.replaceChildren(autocomplete);

    const handleSelect = (event: google.maps.places.PlacePredictionSelectEvent) => {
      const place = event.placePrediction.toPlace();
      void place
        .fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'viewport'],
        })
        .then(() => {
          if (!place.location) {
            onErrorRef.current('Selected prediction has no geographic coordinates.');
            return;
          }
          onSelectRef.current({
            label: place.displayName ?? place.formattedAddress ?? 'Selected Location',
            address: place.formattedAddress ?? place.displayName ?? '',
            location: {
              lat: place.location.lat(),
              lng: place.location.lng(),
            },
            viewport: place.viewport,
          });
        })
        .catch((err: unknown) => {
          onErrorRef.current(
            err instanceof Error
              ? err.message
              : 'Failed to retrieve selected place location.',
          );
        });
    };

    autocomplete.addEventListener('gmp-select', handleSelect);

    return () => {
      autocomplete.removeEventListener('gmp-select', handleSelect);
      autocompleteRef.current = null;
      container.replaceChildren();
    };
  }, [placesLibrary]);

  useEffect(() => {
    if (autocompleteRef.current) {
      autocompleteRef.current.locationBias = {
        center: { lat: centerLat, lng: centerLng },
        radius: 15000,
      };
    }
  }, [centerLat, centerLng]);

  const handleForwardGeocode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = manualAddress.trim();
    if (!query || !geocodingLibrary) return;

    setIsGeocoding(true);
    try {
      const geocoder = new geocodingLibrary.Geocoder();
      const { results } = await geocoder.geocode({
        address: query,
        region: 'GB',
      });
      const top = results[0];
      if (!top?.geometry?.location) {
        onErrorRef.current(`No geocoding match found for "${query}".`);
        return;
      }
      onSelectRef.current({
        label: query,
        address: top.formatted_address,
        location: {
          lat: top.geometry.location.lat(),
          lng: top.geometry.location.lng(),
        },
        viewport: top.geometry.viewport,
      });
    } catch (err: unknown) {
      onErrorRef.current(
        err instanceof Error ? err.message : 'Forward geocoding failed.',
      );
    } finally {
      setIsGeocoding(false);
    }
  };

  return (
    <div className="header-search-group">
      <div
        className="autocomplete-shell"
        ref={containerRef}
        data-testid="neighborhood-autocomplete-input"
      />
      <form className="geocode-form" onSubmit={(e) => void handleForwardGeocode(e)}>
        <input
          type="text"
          className="geocode-input"
          value={manualAddress}
          onChange={(e) => setManualAddress(e.target.value)}
          placeholder="Or geocode street / postcode (e.g. WC2E 8RF)"
          aria-label="Address or postcode to geocode"
        />
        <button
          type="submit"
          id="address-geocode-button"
          className="btn-secondary"
          disabled={isGeocoding || !manualAddress.trim() || !geocodingLibrary}
        >
          <Search size={15} />
          <span>{isGeocoding ? 'Locating…' : 'Geocode'}</span>
        </button>
      </form>
    </div>
  );
}
