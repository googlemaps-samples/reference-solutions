import { useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { GeofenceZone } from '../types/geofencing';

interface UseGeofenceAndGeocodingResult {
  matchedZone: GeofenceZone | null;
  isInsideGeofence: boolean;
  workerAddress: string;
  isGeocoding: boolean;
  geocodeError: string | null;
}

export function useGeofenceAndGeocoding(
  workerPosition: google.maps.LatLngLiteral,
  geofences: GeofenceZone[],
): UseGeofenceAndGeocodingResult {
  const mapsLib = useMapsLibrary('maps');
  const geometryLib = useMapsLibrary('geometry');
  const geocodingLib = useMapsLibrary('geocoding');

  const [workerAddress, setWorkerAddress] = useState<string>('Resolving street address...');
  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);

  const lastFetchedCoordKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<string>;
  } | null>(null);

  const matchedZone = useMemo<GeofenceZone | null>(() => {
    if (!mapsLib || !geometryLib) {
      return null;
    }

    for (const zone of geofences) {
      if (zone.paths.length < 3) continue;
      const polygon = new mapsLib.Polygon({ paths: zone.paths });
      if (geometryLib.poly.containsLocation(workerPosition, polygon)) {
        return zone;
      }
    }
    return null;
  }, [mapsLib, geometryLib, geofences, workerPosition]);

  const coordKey = `${workerPosition.lat.toFixed(6)},${workerPosition.lng.toFixed(6)}`;

  useEffect(() => {
    if (!geocodingLib) {
      return;
    }

    if (lastFetchedCoordKeyRef.current === coordKey) {
      return;
    }

    let cancelled = false;
    setIsGeocoding(true);
    setGeocodeError(null);

    const runGeocode = async (): Promise<string> => {
      if (inFlightRef.current && inFlightRef.current.key === coordKey) {
        return inFlightRef.current.promise;
      }

      const [latStr, lngStr] = coordKey.split(',');
      const location: google.maps.LatLngLiteral = {
        lat: Number(latStr),
        lng: Number(lngStr),
      };

      const geocoder = new geocodingLib.Geocoder();
      const promise = geocoder
        .geocode({ location })
        .then(({ results }) => {
          if (results && results.length > 0 && results[0].formatted_address) {
            return results[0].formatted_address;
          }
          return `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)} (Austin, TX)`;
        });

      inFlightRef.current = { key: coordKey, promise };
      return promise;
    };

    runGeocode()
      .then((address) => {
        if (cancelled) return;
        lastFetchedCoordKeyRef.current = coordKey;
        setWorkerAddress(address);
        setIsGeocoding(false);
      })
      .catch(() => {
        if (cancelled) return;
        lastFetchedCoordKeyRef.current = coordKey;
        setGeocodeError('Unable to reverse-geocode coordinates with the current API key.');
        setWorkerAddress(`Austin, TX (${coordKey})`);
        setIsGeocoding(false);
      })
      .finally(() => {
        if (inFlightRef.current?.key === coordKey) {
          inFlightRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [geocodingLib, coordKey]);

  return {
    matchedZone,
    isInsideGeofence: matchedZone !== null,
    workerAddress,
    isGeocoding,
    geocodeError,
  };
}
