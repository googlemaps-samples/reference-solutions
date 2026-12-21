import { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type {
  BranchLocation,
  LatLngPoint,
  RouteMetrics,
  TravelModeKey
} from '../types/locator';
import {
  formatDistanceMeters,
  formatDurationMillis,
  toSdkTravelMode
} from '../utils/branchClassifier';

interface UseRouteMatrixResult {
  metricsByBranchId: Record<string, RouteMetrics>;
  isComputing: boolean;
  error: string | null;
  sourceLabel: 'RouteMatrix' | 'ComputeRoutes' | 'GeodesicFallback' | null;
}

function estimateFallbackSpeedMetersPerSec(mode: TravelModeKey): number {
  switch (mode) {
    case 'WALK':
      return 1.35;
    case 'TRANSIT':
      return 5.5;
    case 'DRIVE':
    default:
      return 7.5;
  }
}

export function useRouteMatrix(
  origin: LatLngPoint,
  branches: BranchLocation[],
  travelMode: TravelModeKey
): UseRouteMatrixResult {
  const routesLib = useMapsLibrary('routes');
  const geometryLib = useMapsLibrary('geometry');
  const coreLib = useMapsLibrary('core');

  const [metricsByBranchId, setMetricsByBranchId] = useState<
    Record<string, RouteMetrics>
  >({});
  const [isComputing, setIsComputing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceLabel, setSourceLabel] = useState<
    'RouteMatrix' | 'ComputeRoutes' | 'GeodesicFallback' | null
  >(null);

  const branchesRef = useRef<BranchLocation[]>(branches);
  branchesRef.current = branches;

  const inFlightRef = useRef<{
    key: string;
    promise: Promise<{
      metrics: Record<string, RouteMetrics>;
      source: 'RouteMatrix' | 'ComputeRoutes' | 'GeodesicFallback';
      warning: string | null;
    }>;
  } | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const branchIdsKey = branches.map((b) => b.id).join(',');
  const originLat = origin.lat;
  const originLng = origin.lng;

  useEffect(() => {
    if (!routesLib || !coreLib || branchesRef.current.length === 0) {
      return;
    }

    const requestKey = `${originLat.toFixed(5)},${originLng.toFixed(5)}|${travelMode}|${branchIdsKey}`;
    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    setIsComputing(true);
    setError(null);

    const computeAll = async (): Promise<{
      metrics: Record<string, RouteMetrics>;
      source: 'RouteMatrix' | 'ComputeRoutes' | 'GeodesicFallback';
      warning: string | null;
    }> => {
      const currentBranches = branchesRef.current;
      const sdkTravelMode = toSdkTravelMode(travelMode);
      const originPoint = { lat: originLat, lng: originLng };

      // Precompute geodesic distance for sorting fallback candidates if needed
      const geodesicByBranchId: Record<string, number> = {};
      for (const b of currentBranches) {
        if (geometryLib?.spherical) {
          geodesicByBranchId[b.id] =
            geometryLib.spherical.computeDistanceBetween(
              originPoint,
              b.location
            );
        } else {
          const dLat = (b.location.lat - originLat) * 111320;
          const dLng =
            (b.location.lng - originLng) *
            111320 *
            Math.cos((originLat * Math.PI) / 180);
          geodesicByBranchId[b.id] = Math.hypot(dLat, dLng);
        }
      }

      // Primary path: Routes API RouteMatrix.computeRouteMatrix
      try {
        const matrixRequest: google.maps.routes.ComputeRouteMatrixRequest = {
          origins: [originPoint],
          destinations: currentBranches.map((b) => b.location),
          travelMode: sdkTravelMode,
          units: coreLib.UnitSystem.IMPERIAL,
          fields: [
            'distanceMeters',
            'durationMillis',
            'condition',
            'localizedValues'
          ],
          internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
        };

        const { matrix } =
          await routesLib.RouteMatrix.computeRouteMatrix(matrixRequest);
        const row = matrix.rows?.[0];
        const nextMetrics: Record<string, RouteMetrics> = {};

        if (row?.items) {
          row.items.forEach((item, index) => {
            const branch = currentBranches[index];
            if (!branch) {
              return;
            }
            if (
              item.condition === 'ROUTE_EXISTS' &&
              typeof item.distanceMeters === 'number' &&
              typeof item.durationMillis === 'number'
            ) {
              nextMetrics[branch.id] = {
                branchId: branch.id,
                distanceMeters: item.distanceMeters,
                durationMillis: item.durationMillis,
                distanceText:
                  item.localizedValues?.distance ??
                  formatDistanceMeters(item.distanceMeters),
                durationText:
                  item.localizedValues?.duration ??
                  formatDurationMillis(item.durationMillis),
                source: 'matrix'
              };
            }
          });
        }

        if (Object.keys(nextMetrics).length > 0) {
          return {
            metrics: nextMetrics,
            source: 'RouteMatrix',
            warning: null
          };
        }
      } catch (matrixErr) {
        // Fall through to Route.computeRoutes fallback (e.g., if running with Maps Demo Key)
        console.info(
          'RouteMatrix unavailable, falling back to batched Route.computeRoutes:',
          matrixErr
        );
      }

      // Secondary path: Batched Route.computeRoutes for top 10 closest candidates
      const sortedByGeodesic = [...currentBranches].sort(
        (a, b) => geodesicByBranchId[a.id] - geodesicByBranchId[b.id]
      );
      const topCandidates = sortedByGeodesic.slice(0, 10);
      const nextMetrics: Record<string, RouteMetrics> = {};
      let routeSucceededCount = 0;

      const settledRoutes = await Promise.allSettled(
        topCandidates.map(async (branch) => {
          const { routes } = await routesLib.Route.computeRoutes({
            origin: originPoint,
            destination: branch.location,
            travelMode: sdkTravelMode,
            units: coreLib.UnitSystem.IMPERIAL,
            fields: ['distanceMeters', 'durationMillis', 'localizedValues'],
            internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
          });
          return { branch, route: routes?.[0] };
        })
      );

      for (const outcome of settledRoutes) {
        if (outcome.status === 'fulfilled' && outcome.value.route) {
          const { branch, route } = outcome.value;
          const dist = route.distanceMeters;
          const dur = route.durationMillis;
          if (typeof dist === 'number' && typeof dur === 'number') {
            routeSucceededCount += 1;
            nextMetrics[branch.id] = {
              branchId: branch.id,
              distanceMeters: dist,
              durationMillis: dur,
              distanceText:
                route.localizedValues?.distance ?? formatDistanceMeters(dist),
              durationText:
                route.localizedValues?.duration ?? formatDurationMillis(dur),
              source: 'routes'
            };
          }
        }
      }

      // Fill any unqueried outer branches with geodesic estimates so sorting remains stable
      const speed = estimateFallbackSpeedMetersPerSec(travelMode);
      for (const branch of currentBranches) {
        if (!nextMetrics[branch.id]) {
          const straightMeters = geodesicByBranchId[branch.id] ?? 1000;
          const estRoadMeters = Math.round(straightMeters * 1.25);
          const estMillis = Math.round((estRoadMeters / speed) * 1000);
          nextMetrics[branch.id] = {
            branchId: branch.id,
            distanceMeters: estRoadMeters,
            durationMillis: estMillis,
            distanceText: `~${formatDistanceMeters(estRoadMeters)}`,
            durationText: `~${formatDurationMillis(estMillis)}`,
            source: 'estimate'
          };
        }
      }

      if (routeSucceededCount > 0) {
        return {
          metrics: nextMetrics,
          source: 'ComputeRoutes',
          warning: null
        };
      }

      return {
        metrics: nextMetrics,
        source: 'GeodesicFallback',
        warning:
          'Routes API unavailable for this key; showing straight-line estimates.'
      };
    };

    let activePromise: Promise<{
      metrics: Record<string, RouteMetrics>;
      source: 'RouteMatrix' | 'ComputeRoutes' | 'GeodesicFallback';
      warning: string | null;
    }>;

    if (inFlightRef.current && inFlightRef.current.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      activePromise = computeAll();
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ metrics, source, warning }) => {
        if (cancelled) {
          return;
        }
        lastFetchedKeyRef.current = requestKey;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        setMetricsByBranchId(metrics);
        setSourceLabel(source);
        setError(warning);
        setIsComputing(false);
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return;
        }
        lastFetchedKeyRef.current = requestKey;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        setIsComputing(false);
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to compute travel matrix.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, geometryLib, coreLib, originLat, originLng, travelMode, branchIdsKey]);

  return { metricsByBranchId, isComputing, error, sourceLabel };
}
