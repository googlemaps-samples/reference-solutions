import { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type { CivicHubPlace } from '../types/gis';

const SEED_QUERY = 'New York City civic transit hub';

interface CivicPlaceMarkersProps {
  places: CivicHubPlace[];
  selectedPlace: CivicHubPlace | null;
  jumpedPlace: CivicHubPlace | null;
  onPlacesLoaded: (places: CivicHubPlace[]) => void;
  onSelectPlace: (place: CivicHubPlace | null) => void;
  onStatusChange: (status: { loading: boolean; error?: string }) => void;
}

export function CivicPlaceMarkers({
  places,
  selectedPlace,
  jumpedPlace,
  onPlacesLoaded,
  onSelectPlace,
  onStatusChange,
}: CivicPlaceMarkersProps) {
  const map = useMap('nyc-gis-map');
  const placesLibrary = useMapsLibrary('places');

  const [activeMarkerEl, setActiveMarkerEl] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  const inFlightRef = useRef<{ done: boolean }>({ done: false });
  const onPlacesLoadedRef = useRef(onPlacesLoaded);
  onPlacesLoadedRef.current = onPlacesLoaded;
  const onStatusChangeRef = useRef(onStatusChange);
  onStatusChangeRef.current = onStatusChange;

  useEffect(() => {
    if (!map || !placesLibrary || inFlightRef.current.done) return;

    let cancelled = false;
    inFlightRef.current.done = true;
    onStatusChangeRef.current({ loading: true });

    const request: google.maps.places.SearchByTextRequest = {
      textQuery: SEED_QUERY,
      fields: ['id', 'displayName', 'formattedAddress', 'location', 'types'],
      locationBias: {
        north: 40.825,
        south: 40.678,
        east: -73.888,
        west: -74.022,
      },
      maxResultCount: 8,
      language: 'en-US',
      region: 'us',
    };

    void placesLibrary.Place.searchByText(request)
      .then(({ places: results }) => {
        if (cancelled) return;
        const mapped: CivicHubPlace[] = (results || [])
          .filter((p) => Boolean(p.location))
          .map((p) => ({
            id: p.id,
            displayName: p.displayName || 'Civic Hub',
            formattedAddress: p.formattedAddress || 'New York, NY',
            location: {
              lat: p.location!.lat(),
              lng: p.location!.lng(),
            },
            types: p.types || [],
          }));
        onPlacesLoadedRef.current(mapped);
        onStatusChangeRef.current({ loading: false });
      })
      .catch(() => {
        if (cancelled) return;
        onStatusChangeRef.current({
          loading: false,
          error:
            'Live Places API (New) lookup unavailable. Verify Places API (New) is enabled for your key.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [map, placesLibrary]);

  const markerRefs = useRef<
    Record<string, google.maps.marker.AdvancedMarkerElement | null>
  >({});

  useEffect(() => {
    if (!selectedPlace) {
      setActiveMarkerEl(null);
      return;
    }
    map?.panTo(selectedPlace.location);
    const el = markerRefs.current[selectedPlace.id] ?? null;
    if (el) {
      setActiveMarkerEl(el);
    }
  }, [map, selectedPlace]);

  const allMarkers = jumpedPlace
    ? [
        ...places.filter((p) => p.id !== jumpedPlace.id),
        jumpedPlace,
      ]
    : places;

  return (
    <>
      {allMarkers.map((place) => {
        const isJumped = jumpedPlace?.id === place.id;
        const isSelected = selectedPlace?.id === place.id;

        return (
          <AdvancedMarker
            key={place.id}
            ref={(el) => {
              markerRefs.current[place.id] = el;
            }}
            position={place.location}
            title={place.displayName}
            clickable
            onClick={() => {
              onSelectPlace(place);
              setActiveMarkerEl(markerRefs.current[place.id] ?? null);
              map?.panTo(place.location);
            }}
          >
            <Pin
              background={
                isJumped ? '#0284c7' : isSelected ? '#f97316' : '#0f172a'
              }
              borderColor="#ffffff"
              glyphColor="#ffffff"
              scale={isSelected || isJumped ? 1.15 : 0.92}
            />
          </AdvancedMarker>
        );
      })}

      {selectedPlace && activeMarkerEl && (
        <InfoWindow
          anchor={activeMarkerEl}
          onCloseClick={() => {
            onSelectPlace(null);
            setActiveMarkerEl(null);
          }}
        >
          <div className="map-infowindow">
            <div className="map-infowindow-title">
              {selectedPlace.displayName}
            </div>
            <div className="map-infowindow-addr">
              {selectedPlace.formattedAddress}
            </div>
            <div className="map-infowindow-coords">
              {selectedPlace.location.lat.toFixed(5)},{' '}
              {selectedPlace.location.lng.toFixed(5)}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}
