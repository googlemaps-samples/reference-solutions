import { useEffect, useRef, useState } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import type {
  ActiveRouteInfo,
  BranchLocation,
  LatLngPoint,
  TravelModeKey
} from '../types/locator';
import {
  BRANCH_TYPE_META,
  formatDistanceMeters,
  formatDurationMillis,
  toSdkTravelMode
} from '../utils/branchClassifier';

interface UseActiveRouteResult {
  activeRoute: ActiveRouteInfo | null;
  isRouting: boolean;
  routeError: string | null;
}

export function useActiveRoute(
  origin: LatLngPoint,
  selectedBranch: BranchLocation | null,
  travelMode: TravelModeKey
): UseActiveRouteResult {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const coreLib = useMapsLibrary('core');

  const [activeRoute, setActiveRoute] = useState<ActiveRouteInfo | null>(null);
  const [isRouting, setIsRouting] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<{
      routeObj: google.maps.routes.Route | null;
      info: ActiveRouteInfo | null;
    }>;
  } | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const clearPolylines = () => {
    for (const poly of polylinesRef.current) {
      poly.setMap(null);
    }
    polylinesRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearPolylines();
    };
  }, []);

  const originLat = origin.lat;
  const originLng = origin.lng;
  const branchId = selectedBranch?.id ?? '';
  const destLat = selectedBranch?.location.lat ?? 0;
  const destLng = selectedBranch?.location.lng ?? 0;
  const branchType = selectedBranch?.branchType ?? 'flagship';

  useEffect(() => {
    if (!branchId) {
      clearPolylines();
      setActiveRoute(null);
      setRouteError(null);
      setIsRouting(false);
      lastFetchedKeyRef.current = null;
      return;
    }

    if (!map || !routesLib || !coreLib) {
      return;
    }

    const requestKey = `${originLat.toFixed(5)},${originLng.toFixed(5)}->${branchId}:${destLat.toFixed(5)},${destLng.toFixed(5)}|${travelMode}`;
    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    setIsRouting(true);
    setRouteError(null);

    const fetchRoute = async () => {
      const originPoint = { lat: originLat, lng: originLng };
      const destPoint = { lat: destLat, lng: destLng };
      const sdkMode = toSdkTravelMode(travelMode);

      const { routes } = await routesLib.Route.computeRoutes({
        origin: originPoint,
        destination: destPoint,
        travelMode: sdkMode,
        units: coreLib.UnitSystem.IMPERIAL,
        fields: [
          'path',
          'legs',
          'distanceMeters',
          'durationMillis',
          'localizedValues',
          'warnings'
        ],
        internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
      });

      const primary = routes?.[0] ?? null;
      if (!primary) {
        return { routeObj: null, info: null };
      }

      const dist = primary.distanceMeters ?? 0;
      const dur = primary.durationMillis ?? 0;

      const info: ActiveRouteInfo = {
        branchId,
        travelMode,
        distanceMeters: dist,
        durationMillis: dur,
        distanceText:
          primary.localizedValues?.distance ?? formatDistanceMeters(dist),
        durationText:
          primary.localizedValues?.duration ?? formatDurationMillis(dur),
        warnings: primary.warnings ?? []
      };

      return { routeObj: primary, info };
    };

    let activePromise: Promise<{
      routeObj: google.maps.routes.Route | null;
      info: ActiveRouteInfo | null;
    }>;

    if (inFlightRef.current && inFlightRef.current.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      activePromise = fetchRoute();
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routeObj, info }) => {
        if (cancelled) {
          return;
        }
        lastFetchedKeyRef.current = requestKey;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }

        clearPolylines();

        if (!routeObj || !info) {
          setActiveRoute(null);
          setRouteError('No route found for this travel mode.');
          setIsRouting(false);
          return;
        }

        const accentColor = BRANCH_TYPE_META[branchType].color;
        const createdPolylines = routeObj.createPolylines({
          polylineOptions: {
            strokeColor: accentColor,
            strokeOpacity: 0.92,
            strokeWeight: 6,
            zIndex: 50
          }
        });

        for (const poly of createdPolylines) {
          poly.setMap(map);
        }
        polylinesRef.current = createdPolylines;

        const bounds = new coreLib.LatLngBounds();
        bounds.extend({ lat: originLat, lng: originLng });
        bounds.extend({ lat: destLat, lng: destLng });
        if (routeObj.path && routeObj.path.length > 0) {
          for (const pt of routeObj.path) {
            bounds.extend(pt);
          }
        }
        map.fitBounds(bounds, { top: 72, right: 72, bottom: 72, left: 72 });

        setActiveRoute(info);
        setIsRouting(false);
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return;
        }
        lastFetchedKeyRef.current = requestKey;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        clearPolylines();
        setActiveRoute(null);
        setIsRouting(false);
        setRouteError(
          err instanceof Error
            ? err.message
            : 'Unable to calculate route polyline.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [
    map,
    routesLib,
    coreLib,
    originLat,
    originLng,
    branchId,
    destLat,
    destLng,
    branchType,
    travelMode
  ]);

  return { activeRoute, isRouting, routeError };
}
