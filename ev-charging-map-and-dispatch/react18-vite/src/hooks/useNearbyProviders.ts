import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type {
  DispatchProvider,
  LatLngLiteral,
  ProviderCategory,
  RadiusKm,
} from '../types/dispatch';
import {
  classifyProviderCategory,
  estimateUrbanDurationMillis,
  evaluateOpeningStatus,
  formatDistanceMeters,
  formatDurationMillis,
  haversineMeters,
  serializeLocationKey,
  summarizeConnectors,
} from '../utils/dispatchHelpers';

interface NearbyProvidersResult {
  providers: DispatchProvider[];
  isLoading: boolean;
  error: string | null;
  etaNote: string | null;
  retry: () => void;
}

const PLACE_FIELDS = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'rating',
  'userRatingCount',
  'primaryType',
  'types',
  'regularOpeningHours',
  'evChargeOptions',
  'nationalPhoneNumber',
  'googleMapsURI',
];

function mapPlaceToProvider(
  place: google.maps.places.Place,
  origin: LatLngLiteral,
  fallbackCategory: ProviderCategory
): DispatchProvider | null {
  if (!place.location || !place.id) {
    return null;
  }

  const location: LatLngLiteral = {
    lat: place.location.lat(),
    lng: place.location.lng(),
  };

  const category = classifyProviderCategory(
    place.primaryType,
    place.types,
    fallbackCategory
  );
  const opening = evaluateOpeningStatus(place.regularOpeningHours);
  const connectorSummary = summarizeConnectors(place.evChargeOptions);
  const straightLineMeters = haversineMeters(origin, location);

  return {
    id: place.id,
    displayName: place.displayName ?? 'Service Location',
    formattedAddress: place.formattedAddress ?? 'Seattle, WA',
    location,
    category,
    rating: place.rating ?? null,
    userRatingCount: place.userRatingCount ?? null,
    primaryType: place.primaryType ?? null,
    types: place.types ?? [],
    weekdayDescriptions: opening.weekdayDescriptions,
    openStatusText: opening.statusText,
    isOpenNow: opening.isOpenNow,
    connectorCount: connectorSummary.connectorCount,
    maxChargeRateKw: connectorSummary.maxChargeRateKw,
    availableConnectors: connectorSummary.availableConnectors,
    connectors: connectorSummary.connectors,
    nationalPhoneNumber: place.nationalPhoneNumber ?? null,
    googleMapsURI: place.googleMapsURI ?? null,
    straightLineMeters,
    distanceMeters: null,
    durationMillis: null,
    distanceText: null,
    durationText: null,
    etaSource: 'estimated',
  };
}

export function useNearbyProviders(
  driverLocation: LatLngLiteral,
  radiusKm: RadiusKm
): NearbyProvidersResult {
  const placesLibrary = useMapsLibrary('places');
  const routesLibrary = useMapsLibrary('routes');

  const locationKey = serializeLocationKey(driverLocation);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const requestKey = `${locationKey}|${radiusKm}|${refreshNonce}`;

  const [providers, setProviders] = useState<DispatchProvider[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [etaNote, setEtaNote] = useState<string | null>(null);

  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<{ list: DispatchProvider[]; note: string | null }>;
  } | null>(null);

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setRefreshNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!placesLibrary || !routesLibrary) {
      return;
    }

    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    const runFetch = async (): Promise<{
      list: DispatchProvider[];
      note: string | null;
    }> => {
      if (inFlightRef.current && inFlightRef.current.key === requestKey) {
        return inFlightRef.current.promise;
      }

      const [latStr, lngStr] = locationKey.split(',');
      const origin: LatLngLiteral = {
        lat: Number(latStr),
        lng: Number(lngStr),
      };
      const radiusMeters = radiusKm * 1000;

      const promise = (async () => {
        const { Place, SearchNearbyRankPreference } = placesLibrary;
        const { RouteMatrix, Route } = routesLibrary;

        const [evRes, repairRes] = await Promise.all([
          Place.searchNearby({
            fields: PLACE_FIELDS,
            locationRestriction: { center: origin, radius: radiusMeters },
            includedTypes: ['electric_vehicle_charging_station'],
            maxResultCount: 10,
            rankPreference: SearchNearbyRankPreference.DISTANCE,
            internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
          }),
          Place.searchNearby({
            fields: PLACE_FIELDS,
            locationRestriction: { center: origin, radius: radiusMeters },
            includedTypes: ['car_repair'],
            maxResultCount: 10,
            rankPreference: SearchNearbyRankPreference.DISTANCE,
            internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
          }),
        ]);

        const byId: Record<string, DispatchProvider> = {};
        for (const place of evRes.places ?? []) {
          const mapped = mapPlaceToProvider(place, origin, 'ev_charging');
          if (mapped) {
            byId[mapped.id] = mapped;
          }
        }
        for (const place of repairRes.places ?? []) {
          const mapped = mapPlaceToProvider(place, origin, 'auto_repair');
          if (mapped && !byId[mapped.id]) {
            byId[mapped.id] = mapped;
          }
        }

        const merged = Object.values(byId).sort(
          (a, b) => a.straightLineMeters - b.straightLineMeters
        );

        if (merged.length === 0) {
          return { list: [], note: null };
        }

        let note: string | null = null;
        let enriched = merged;

        // Rank all discovered providers by live driving ETA via Routes API RouteMatrix
        try {
          const { matrix } = await RouteMatrix.computeRouteMatrix({
            origins: [origin],
            destinations: merged.map((p) => p.location),
            travelMode: 'DRIVING',
            routingPreference: 'TRAFFIC_AWARE',
            fields: [
              'condition',
              'distanceMeters',
              'durationMillis',
              'localizedValues',
            ],
          });

          const items = matrix.rows?.[0]?.items ?? [];
          enriched = merged.map((provider, idx) => {
            const item = items[idx];
            if (
              item &&
              item.condition === 'ROUTE_EXISTS' &&
              typeof item.durationMillis === 'number' &&
              Number.isFinite(item.durationMillis)
            ) {
              const dist = item.distanceMeters ?? provider.straightLineMeters;
              return {
                ...provider,
                distanceMeters: dist,
                durationMillis: item.durationMillis,
                distanceText:
                  item.localizedValues?.distance ?? formatDistanceMeters(dist),
                durationText:
                  item.localizedValues?.duration ??
                  formatDurationMillis(item.durationMillis),
                etaSource: 'matrix' as const,
              };
            }

            const estDuration = estimateUrbanDurationMillis(
              provider.straightLineMeters
            );
            return {
              ...provider,
              distanceMeters: provider.straightLineMeters,
              durationMillis: estDuration,
              distanceText: formatDistanceMeters(provider.straightLineMeters),
              durationText: formatDurationMillis(estDuration),
              etaSource: 'estimated' as const,
            };
          });
        } catch {
          // Graceful fallback (e.g. Maps Demo Key excludes computeRouteMatrix):
          // compute real driving ETAs via Route.computeRoutes for closest 6 candidates
          const topCandidates = merged.slice(0, 6);
          const routeResults = await Promise.all(
            topCandidates.map(async (provider) => {
              try {
                const { routes } = await Route.computeRoutes({
                  origin,
                  destination: provider.location,
                  travelMode: 'DRIVING',
                  routingPreference: 'TRAFFIC_AWARE',
                  fields: ['durationMillis', 'distanceMeters', 'localizedValues'],
                });
                const first = routes?.[0];
                if (
                  first &&
                  typeof first.durationMillis === 'number' &&
                  Number.isFinite(first.durationMillis)
                ) {
                  return {
                    id: provider.id,
                    distanceMeters:
                      first.distanceMeters ?? provider.straightLineMeters,
                    durationMillis: first.durationMillis,
                    distanceText:
                      first.localizedValues?.distance ??
                      formatDistanceMeters(
                        first.distanceMeters ?? provider.straightLineMeters
                      ),
                    durationText:
                      first.localizedValues?.duration ??
                      formatDurationMillis(first.durationMillis),
                  };
                }
              } catch {
                // Fall back to estimated urban driving time
              }
              return null;
            })
          );

          const routeById: Record<
            string,
            NonNullable<(typeof routeResults)[number]>
          > = {};
          for (const res of routeResults) {
            if (res) {
              routeById[res.id] = res;
            }
          }

          const anyRoutesSucceeded = Object.keys(routeById).length > 0;
          note = anyRoutesSucceeded
            ? 'Live driving ETA computed for nearest candidates.'
            : 'Showing estimated driving ETA based on road proximity.';

          enriched = merged.map((provider) => {
            const match = routeById[provider.id];
            if (match) {
              return {
                ...provider,
                distanceMeters: match.distanceMeters,
                durationMillis: match.durationMillis,
                distanceText: match.distanceText,
                durationText: match.durationText,
                etaSource: 'routes' as const,
              };
            }
            const estDuration = estimateUrbanDurationMillis(
              provider.straightLineMeters
            );
            return {
              ...provider,
              distanceMeters: provider.straightLineMeters,
              durationMillis: estDuration,
              distanceText: `~${formatDistanceMeters(provider.straightLineMeters)}`,
              durationText: `~${formatDurationMillis(estDuration)}`,
              etaSource: 'estimated' as const,
            };
          });
        }

        enriched.sort((a, b) => {
          const etaA = a.durationMillis ?? Number.MAX_SAFE_INTEGER;
          const etaB = b.durationMillis ?? Number.MAX_SAFE_INTEGER;
          if (etaA !== etaB) return etaA - etaB;
          return a.straightLineMeters - b.straightLineMeters;
        });

        return { list: enriched, note };
      })();

      inFlightRef.current = { key: requestKey, promise };
      return promise;
    };

    runFetch()
      .then(({ list, note }) => {
        if (!cancelled) {
          lastFetchedKeyRef.current = requestKey;
          setProviders(list);
          setEtaNote(note);
          setError(null);
          setIsLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          lastFetchedKeyRef.current = requestKey;
          const message =
            err instanceof Error
              ? err.message
              : 'Unable to load nearby EV stations and auto repair providers.';
          setError(message);
          setIsLoading(false);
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
  }, [placesLibrary, routesLibrary, requestKey, locationKey, radiusKm]);

  return { providers, isLoading, error, etaNote, retry };
}
