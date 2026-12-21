import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { AUSTIN_CENTER, SEED_SEARCH_QUERY } from '../data/austinSeedData';
import type {
  AuditSite,
  OptimizedRouteSummary,
  OrderedAuditStop,
} from '../types/geofencing';

interface UseAuditRouterResult {
  orderedStops: OrderedAuditStop[];
  routeSummary: OptimizedRouteSummary | null;
  isSearching: boolean;
  isRouting: boolean;
  routerError: string | null;
  searchSites: (query: string) => Promise<void>;
  optimizeFromOrigin: (origin: google.maps.LatLngLiteral) => Promise<void>;
}

export function useAuditRouter(
  initialOrigin: google.maps.LatLngLiteral,
): UseAuditRouterResult {
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');

  const [rawSites, setRawSites] = useState<AuditSite[]>([]);
  const [orderedStops, setOrderedStops] = useState<OrderedAuditStop[]>([]);
  const [routeSummary, setRouteSummary] = useState<OptimizedRouteSummary | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [isRouting, setIsRouting] = useState<boolean>(false);
  const [routerError, setRouterError] = useState<string | null>(null);

  const initialBootKeyRef = useRef<string | null>(null);
  const inFlightBootRef = useRef<{
    key: string;
    promise: Promise<void>;
  } | null>(null);
  const initialOriginRef = useRef<google.maps.LatLngLiteral>(initialOrigin);

  const computeRouteForSites = useCallback(
    async (
      sites: AuditSite[],
      origin: google.maps.LatLngLiteral,
    ): Promise<void> => {
      if (!routesLib || sites.length === 0) {
        setOrderedStops(
          sites.map((site, index) => ({ ...site, order: index + 1 })),
        );
        setRouteSummary(null);
        return;
      }

      setIsRouting(true);
      setRouterError(null);

      try {
        const request: google.maps.routes.ComputeRoutesRequest = {
          origin,
          destination: origin,
          intermediates: sites.map((site) => ({
            location: site.location,
          })),
          travelMode: 'DRIVING',
          optimizeWaypointOrder: true,
          routingPreference: 'TRAFFIC_AWARE',
          fields: [
            'path',
            'distanceMeters',
            'durationMillis',
            'legs',
            'optimizedIntermediateWaypointIndices',
          ],
          internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
        };

        const { routes } = await routesLib.Route.computeRoutes(request);
        const primaryRoute = routes?.[0];

        if (!primaryRoute) {
          setOrderedStops(
            sites.map((site, index) => ({ ...site, order: index + 1 })),
          );
          setRouteSummary(null);
          setRouterError('No driving route returned for these Austin stops.');
          return;
        }

        const optimizedIndices =
          primaryRoute.optimizedIntermediateWaypointIndices &&
          primaryRoute.optimizedIntermediateWaypointIndices.length === sites.length
            ? primaryRoute.optimizedIntermediateWaypointIndices
            : sites.map((_, idx) => idx);

        const legs = primaryRoute.legs ?? [];
        const nextOrderedStops: OrderedAuditStop[] = optimizedIndices.map(
          (originalIdx, sequenceIdx) => {
            const site = sites[originalIdx];
            const leg = legs[sequenceIdx];
            return {
              ...site,
              order: sequenceIdx + 1,
              legDistanceMeters: leg?.distanceMeters,
              legDurationMillis: leg?.durationMillis,
            };
          },
        );

        const path: google.maps.LatLngLiteral[] = (primaryRoute.path ?? []).map(
          (point) => ({
            lat: point.lat,
            lng: point.lng,
          }),
        );

        setOrderedStops(nextOrderedStops);
        setRouteSummary({
          totalDistanceMeters: primaryRoute.distanceMeters ?? 0,
          totalDurationMillis: primaryRoute.durationMillis ?? 0,
          stopCount: nextOrderedStops.length,
          path,
          optimizedOrderIndices: optimizedIndices,
        });
      } catch {
        setOrderedStops(
          sites.map((site, index) => ({ ...site, order: index + 1 })),
        );
        setRouteSummary(null);
        setRouterError(
          'Unable to compute optimized route. Check that Routes API is enabled on your API key.',
        );
      } finally {
        setIsRouting(false);
      }
    },
    [routesLib],
  );

  const runPlaceSearch = useCallback(
    async (query: string): Promise<AuditSite[]> => {
      if (!placesLib) return [];

      const trimmed = query.trim() || SEED_SEARCH_QUERY;
      const { places } = await placesLib.Place.searchByText({
        textQuery: trimmed,
        fields: [
          'id',
          'displayName',
          'formattedAddress',
          'location',
          'primaryTypeDisplayName',
        ],
        locationBias: {
          center: AUSTIN_CENTER,
          radius: 12000,
        },
        maxResultCount: 5,
        language: 'en-US',
        region: 'us',
      });

      const mapped: AuditSite[] = [];
      for (const place of places ?? []) {
        if (!place.location) continue;
        mapped.push({
          id: place.id,
          displayName: place.displayName ?? 'Austin Audit Site',
          formattedAddress: place.formattedAddress ?? 'Austin, TX',
          primaryTypeDisplayName: place.primaryTypeDisplayName ?? undefined,
          location: {
            lat: place.location.lat(),
            lng: place.location.lng(),
          },
        });
      }

      return mapped;
    },
    [placesLib],
  );

  const searchSites = useCallback(
    async (query: string): Promise<void> => {
      if (!placesLib) return;
      setIsSearching(true);
      setRouterError(null);

      try {
        const discovered = await runPlaceSearch(query);
        setRawSites(discovered);
        if (discovered.length === 0) {
          setOrderedStops([]);
          setRouteSummary(null);
          setRouterError('No Austin sites matched that search query.');
          return;
        }
        await computeRouteForSites(discovered, initialOriginRef.current);
      } catch {
        setRouterError(
          'Unable to search Austin audit sites. Verify Places API (New) access on your API key.',
        );
      } finally {
        setIsSearching(false);
      }
    },
    [placesLib, runPlaceSearch, computeRouteForSites],
  );

  const optimizeFromOrigin = useCallback(
    async (origin: google.maps.LatLngLiteral): Promise<void> => {
      initialOriginRef.current = origin;
      if (rawSites.length === 0) {
        return;
      }
      await computeRouteForSites(rawSites, origin);
    },
    [rawSites, computeRouteForSites],
  );

  useEffect(() => {
    if (!placesLib || !routesLib) {
      return;
    }

    const bootKey = SEED_SEARCH_QUERY;
    if (initialBootKeyRef.current === bootKey) {
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    setRouterError(null);

    const runInitialBoot = async (): Promise<void> => {
      if (inFlightBootRef.current?.key === bootKey) {
        return inFlightBootRef.current.promise;
      }

      const promise = (async () => {
        const discovered = await runPlaceSearch(SEED_SEARCH_QUERY);
        setRawSites(discovered);
        if (discovered.length > 0) {
          await computeRouteForSites(discovered, initialOriginRef.current);
        }
      })();

      inFlightBootRef.current = { key: bootKey, promise };
      return promise;
    };

    runInitialBoot()
      .then(() => {
        if (!cancelled) {
          initialBootKeyRef.current = bootKey;
          setIsSearching(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          initialBootKeyRef.current = bootKey;
          setIsSearching(false);
          setRouterError(
            'Unable to load Austin retail audit sites. Verify Places API (New) and Routes API.',
          );
        }
      })
      .finally(() => {
        if (inFlightBootRef.current?.key === bootKey) {
          inFlightBootRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, routesLib, runPlaceSearch, computeRouteForSites]);

  return {
    orderedStops,
    routeSummary,
    isSearching,
    isRouting,
    routerError,
    searchSites,
    optimizeFromOrigin,
  };
}
