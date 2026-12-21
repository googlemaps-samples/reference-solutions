import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type {
  ActiveDispatchRoute,
  DispatchProvider,
  LatLngLiteral,
  RouteStepItem,
} from '../types/dispatch';
import {
  formatDistanceMeters,
  formatDurationMillis,
  serializeLocationKey,
} from '../utils/dispatchHelpers';

interface UseDispatchRouteResult {
  activeRoute: ActiveDispatchRoute | null;
  isRouting: boolean;
  routeError: string | null;
  retryRoute: () => void;
}

export function useDispatchRoute(
  driverLocation: LatLngLiteral,
  selectedProvider: DispatchProvider | null
): UseDispatchRouteResult {
  const routesLibrary = useMapsLibrary('routes');
  const originKey = serializeLocationKey(driverLocation);
  const providerId = selectedProvider?.id ?? '';
  const destKey = selectedProvider
    ? serializeLocationKey(selectedProvider.location)
    : '';
  const [retryNonce, setRetryNonce] = useState(0);

  const requestKey = providerId
    ? `${originKey}->${providerId}@${destKey}|${retryNonce}`
    : '';

  const [activeRoute, setActiveRoute] = useState<ActiveDispatchRoute | null>(
    null
  );
  const [isRouting, setIsRouting] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const providerRef = useRef<DispatchProvider | null>(selectedProvider);
  providerRef.current = selectedProvider;

  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<ActiveDispatchRoute>;
  } | null>(null);

  const retryRoute = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setRetryNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!providerId) {
      lastFetchedKeyRef.current = null;
      setActiveRoute(null);
      setRouteError(null);
      setIsRouting(false);
      return;
    }

    if (!routesLibrary || !providerRef.current) {
      return;
    }

    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    setIsRouting(true);
    setRouteError(null);

    const targetProvider = providerRef.current;

    const runRoute = async (): Promise<ActiveDispatchRoute> => {
      if (inFlightRef.current && inFlightRef.current.key === requestKey) {
        return inFlightRef.current.promise;
      }

      const [latStr, lngStr] = originKey.split(',');
      const origin: LatLngLiteral = {
        lat: Number(latStr),
        lng: Number(lngStr),
      };

      const promise = routesLibrary.Route.computeRoutes({
        origin,
        destination: targetProvider.location,
        travelMode: 'DRIVING',
        routingPreference: 'TRAFFIC_AWARE',
        fields: [
          'durationMillis',
          'distanceMeters',
          'localizedValues',
          'path',
          'viewport',
          'legs',
        ],
      }).then(({ routes }) => {
        const route = routes?.[0];
        if (!route) {
          throw new Error('No drivable dispatch route found.');
        }

        const distanceMeters =
          route.distanceMeters ?? targetProvider.straightLineMeters;
        const durationMillis = route.durationMillis ?? 0;

        const leg = route.legs?.[0];
        const steps: RouteStepItem[] = (leg?.steps ?? [])
          .filter((step) => Boolean(step.instructions))
          .map((step) => ({
            instruction: step.instructions ?? 'Continue straight',
            maneuver: step.maneuver ?? null,
            distanceText:
              step.localizedValues?.distance ??
              formatDistanceMeters(step.distanceMeters),
            durationText: step.localizedValues?.staticDuration ?? null,
          }));

        return {
          providerId: targetProvider.id,
          providerName: targetProvider.displayName,
          category: targetProvider.category,
          distanceMeters,
          durationMillis,
          distanceText:
            route.localizedValues?.distance ??
            formatDistanceMeters(distanceMeters),
          durationText:
            route.localizedValues?.duration ??
            formatDurationMillis(durationMillis),
          steps,
          route,
        };
      });

      inFlightRef.current = { key: requestKey, promise };
      return promise;
    };

    runRoute()
      .then((computed) => {
        if (!cancelled) {
          lastFetchedKeyRef.current = requestKey;
          setActiveRoute(computed);
          setRouteError(null);
          setIsRouting(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          lastFetchedKeyRef.current = requestKey;
          const message =
            err instanceof Error
              ? err.message
              : 'Could not compute driving route.';
          setRouteError(message);
          setActiveRoute(null);
          setIsRouting(false);
        }
      })
      .finally(() => {
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routesLibrary, requestKey, originKey, providerId]);

  return { activeRoute, isRouting, routeError, retryRoute };
}
