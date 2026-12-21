import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { LatLngPoint, RouteSummary, TravelModeKey } from '../types/storefront';
import { formatDistanceFallback, formatDurationFallback } from '../utils/openingHours';

interface UseDirectionsRouteParams {
  origin: LatLngPoint;
  destination: LatLngPoint;
  travelMode: TravelModeKey;
}

interface UseDirectionsRouteResult {
  routeSummary: RouteSummary | null;
  isComputing: boolean;
  error: string | null;
  retry: () => void;
}

export function useDirectionsRoute({
  origin,
  destination,
  travelMode,
}: UseDirectionsRouteParams): UseDirectionsRouteResult {
  const routesLibrary = useMapsLibrary('routes');
  const coreLibrary = useMapsLibrary('core');

  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [isComputing, setIsComputing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState<number>(0);

  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<RouteSummary | null>;
  } | null>(null);

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    inFlightRef.current = null;
    setRetryToken((prev) => prev + 1);
  }, []);

  const originLat = origin.lat;
  const originLng = origin.lng;
  const destLat = destination.lat;
  const destLng = destination.lng;

  useEffect(() => {
    if (!routesLibrary || !coreLibrary) {
      return;
    }

    const requestKey = `${originLat.toFixed(5)},${originLng.toFixed(5)}->${destLat.toFixed(5)},${destLng.toFixed(5)}|${travelMode}|${retryToken}`;
    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    setIsComputing(true);
    setError(null);

    const runCompute = async (): Promise<RouteSummary | null> => {
      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode,
        fields: [
          'path',
          'legs',
          'distanceMeters',
          'durationMillis',
          'localizedValues',
          'warnings',
        ],
        units: coreLibrary.UnitSystem.IMPERIAL,
        language: 'en-US',
        region: 'US',
      };

      if (travelMode === 'DRIVING') {
        request.routingPreference = 'TRAFFIC_AWARE';
      }

      const { routes } = await routesLibrary.Route.computeRoutes(request);
      const primaryRoute = routes?.[0];
      if (!primaryRoute) {
        return null;
      }

      const durationMillis = primaryRoute.durationMillis ?? null;
      const distanceMeters = primaryRoute.distanceMeters ?? null;
      const localized = primaryRoute.localizedValues;

      const durationText =
        localized?.duration ??
        localized?.staticDuration ??
        formatDurationFallback(durationMillis);
      const distanceText =
        localized?.distance ?? formatDistanceFallback(distanceMeters);

      return {
        travelMode,
        durationText,
        distanceText,
        durationMillis,
        distanceMeters,
        route: primaryRoute,
        warnings: primaryRoute.warnings ?? [],
      };
    };

    if (!inFlightRef.current || inFlightRef.current.key !== requestKey) {
      inFlightRef.current = {
        key: requestKey,
        promise: runCompute(),
      };
    }

    inFlightRef.current.promise
      .then((summary) => {
        if (cancelled) {
          return;
        }
        lastFetchedKeyRef.current = requestKey;
        if (!summary) {
          setRouteSummary(null);
          setError('No route found for the selected origin and travel mode.');
        } else {
          setRouteSummary(summary);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return;
        }
        lastFetchedKeyRef.current = requestKey;
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to compute route with Routes API.';
        setError(message);
      })
      .finally(() => {
        if (!cancelled) {
          setIsComputing(false);
        }
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routesLibrary, coreLibrary, originLat, originLng, destLat, destLng, travelMode, retryToken]);

  return { routeSummary, isComputing, error, retry };
}
