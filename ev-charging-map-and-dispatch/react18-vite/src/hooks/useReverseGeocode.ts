import { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { LatLngLiteral } from '../types/dispatch';
import { serializeLocationKey } from '../utils/dispatchHelpers';

interface ReverseGeocodeState {
  address: string;
  isGeocoding: boolean;
}

export function useReverseGeocode(location: LatLngLiteral): ReverseGeocodeState {
  const geocodingLibrary = useMapsLibrary('geocoding');
  const locationKey = serializeLocationKey(location);

  const [address, setAddress] = useState<string>(
    'Downtown Seattle, WA (47.6062, -122.3321)'
  );
  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);

  const geocoderRef = useRef<google.maps.Geocoder | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<string>;
  } | null>(null);

  useEffect(() => {
    if (!geocodingLibrary) {
      return;
    }
    if (!geocoderRef.current) {
      geocoderRef.current = new geocodingLibrary.Geocoder();
    }

    if (lastFetchedKeyRef.current === locationKey) {
      return;
    }

    let cancelled = false;
    setIsGeocoding(true);

    const run = async (): Promise<string> => {
      if (inFlightRef.current && inFlightRef.current.key === locationKey) {
        return inFlightRef.current.promise;
      }

      const targetLocation: LatLngLiteral = {
        lat: Number(locationKey.split(',')[0]),
        lng: Number(locationKey.split(',')[1]),
      };

      const promise = geocoderRef
        .current!.geocode({ location: targetLocation })
        .then(({ results }) => {
          const primary =
            results.find(
              (r) =>
                r.types.includes('street_address') ||
                r.types.includes('premise') ||
                r.types.includes('route')
            ) ?? results[0];
          return (
            primary?.formatted_address ??
            `${targetLocation.lat.toFixed(4)}, ${targetLocation.lng.toFixed(4)}`
          );
        });

      inFlightRef.current = { key: locationKey, promise };
      return promise;
    };

    run()
      .then((resolvedAddress) => {
        if (!cancelled) {
          lastFetchedKeyRef.current = locationKey;
          setAddress(resolvedAddress);
          setIsGeocoding(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          lastFetchedKeyRef.current = locationKey;
          setAddress(
            `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)} (Seattle, WA)`
          );
          setIsGeocoding(false);
        }
      })
      .finally(() => {
        if (inFlightRef.current?.key === locationKey) {
          inFlightRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [geocodingLibrary, locationKey, location.lat, location.lng]);

  return { address, isGeocoding };
}
