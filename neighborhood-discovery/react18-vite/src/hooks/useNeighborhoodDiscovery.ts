import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  ATTRIBUTION_ID,
  CORE_CATEGORIES,
  SEARCH_RADIUS_METERS,
} from '../constants/neighborhoods';
import type { CorePlaceCategory, DiscoveredPlace, LatLngPoint, PlaceCategory } from '../types/places';
import {
  DETAIL_PLACE_FIELDS,
  mapSdkPlaceToDiscoveredPlace,
  SEARCH_PLACE_FIELDS,
} from '../utils/placeMapper';

interface UseNeighborhoodDiscoveryResult {
  places: DiscoveredPlace[];
  isLoading: boolean;
  isLoadingDetails: boolean;
  error: string | null;
  searchModeLabel: string;
  loadPlaceDetails: (placeId: string) => Promise<DiscoveredPlace | null>;
  runTextSearch: (query: string, category: PlaceCategory) => Promise<void>;
  retryNearbySearch: () => void;
}

export function useNeighborhoodDiscovery(
  center: LatLngPoint,
): UseNeighborhoodDiscoveryResult {
  const placesLibrary = useMapsLibrary('places');

  const [placesById, setPlacesById] = useState<Record<string, DiscoveredPlace>>({});
  const [orderedIds, setOrderedIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [searchModeLabel, setSearchModeLabel] = useState<string>('Nearby 5 km discovery');
  const [retryCounter, setRetryCounter] = useState<number>(0);

  const inFlightRef = useRef<{
    key: string;
    promise: Promise<{
      byId: Record<string, DiscoveredPlace>;
      ids: string[];
    }>;
  } | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const detailInFlightRef = useRef<
    Record<string, Promise<DiscoveredPlace | null> | undefined>
  >({});

  const centerLat = center.lat;
  const centerLng = center.lng;

  useEffect(() => {
    if (!placesLibrary) return;

    const requestKey = `${centerLat.toFixed(5)},${centerLng.toFixed(5)}#${retryCounter}`;
    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);
    setSearchModeLabel('Nearby 5 km discovery');

    const executeSearch = async () => {
      const searchCenter = { lat: centerLat, lng: centerLng };
      const results = await Promise.allSettled(
        CORE_CATEGORIES.map((category) =>
          placesLibrary.Place.searchNearby({
            fields: SEARCH_PLACE_FIELDS,
            locationRestriction: {
              center: searchCenter,
              radius: SEARCH_RADIUS_METERS,
            },
            includedPrimaryTypes: [category],
            maxResultCount: 6,
            rankPreference: placesLibrary.SearchNearbyRankPreference.POPULARITY,
            internalUsageAttributionIds: [ATTRIBUTION_ID],
          }),
        ),
      );

      const byId: Record<string, DiscoveredPlace> = {};
      const ids: string[] = [];
      let anySucceeded = false;
      let firstFailureMessage: string | null = null;

      results.forEach((outcome, index) => {
        const fallbackCategory: CorePlaceCategory = CORE_CATEGORIES[index];
        if (outcome.status === 'fulfilled') {
          anySucceeded = true;
          for (const sdkPlace of outcome.value.places) {
            const mapped = mapSdkPlaceToDiscoveredPlace(sdkPlace, {
              fallbackCategory,
              detailsLoaded: false,
            });
            if (mapped && !byId[mapped.id]) {
              byId[mapped.id] = mapped;
              ids.push(mapped.id);
            }
          }
        } else if (!firstFailureMessage) {
          firstFailureMessage =
            outcome.reason instanceof Error
              ? outcome.reason.message
              : 'Unable to fetch nearby places.';
        }
      });

      if (!anySucceeded && firstFailureMessage) {
        throw new Error(firstFailureMessage);
      }

      return { byId, ids };
    };

    let activePromise: Promise<{
      byId: Record<string, DiscoveredPlace>;
      ids: string[];
    }>;

    if (inFlightRef.current && inFlightRef.current.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      activePromise = executeSearch();
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ byId, ids }) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        setPlacesById((prev) => {
          const merged: Record<string, DiscoveredPlace> = {};
          for (const id of ids) {
            const existing = prev[id];
            merged[id] = existing?.detailsLoaded ? existing : byId[id];
          }
          return merged;
        });
        setOrderedIds(ids);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load nearby places from Places API (New).',
        );
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [placesLibrary, centerLat, centerLng, retryCounter]);

  const loadPlaceDetails = useCallback(
    async (placeId: string): Promise<DiscoveredPlace | null> => {
      if (!placesLibrary || !placeId) return null;

      const cached = placesById[placeId];
      if (cached?.detailsLoaded) {
        return cached;
      }

      const existingPromise = detailInFlightRef.current[placeId];
      if (existingPromise) {
        return existingPromise;
      }

      setIsLoadingDetails(true);
      const promise = (async () => {
        try {
          const sdkPlace = new placesLibrary.Place({ id: placeId });
          await sdkPlace.fetchFields({ fields: DETAIL_PLACE_FIELDS });
          const mapped = mapSdkPlaceToDiscoveredPlace(sdkPlace, {
            fallbackCategory: cached?.category,
            detailsLoaded: true,
          });
          if (mapped) {
            setPlacesById((prev) => ({
              ...prev,
              [mapped.id]: mapped,
            }));
            return mapped;
          }
          return cached ?? null;
        } catch (err: unknown) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to fetch full place details.',
          );
          return cached ?? null;
        } finally {
          delete detailInFlightRef.current[placeId];
          setIsLoadingDetails(false);
        }
      })();

      detailInFlightRef.current[placeId] = promise;
      return promise;
    },
    [placesLibrary, placesById],
  );

  const runTextSearch = useCallback(
    async (query: string, category: PlaceCategory) => {
      if (!placesLibrary) return;
      const trimmed = query.trim();
      if (!trimmed) {
        setRetryCounter((c) => c + 1);
        return;
      }

      setIsLoading(true);
      setError(null);
      setSearchModeLabel(`Text search: "${trimmed}"`);

      try {
        const request: google.maps.places.SearchByTextRequest = {
          textQuery: trimmed,
          fields: SEARCH_PLACE_FIELDS,
          locationBias: {
            center: { lat: centerLat, lng: centerLng },
            radius: SEARCH_RADIUS_METERS,
          },
          maxResultCount: 16,
          language: 'en',
          region: 'gb',
          internalUsageAttributionIds: [ATTRIBUTION_ID],
        };

        if (category !== 'all') {
          request.includedType = category;
          request.useStrictTypeFiltering = true;
        }

        const { places } = await placesLibrary.Place.searchByText(request);
        const byId: Record<string, DiscoveredPlace> = {};
        const ids: string[] = [];

        for (const sdkPlace of places) {
          const mapped = mapSdkPlaceToDiscoveredPlace(sdkPlace, {
            fallbackCategory: category === 'all' ? undefined : category,
            detailsLoaded: false,
          });
          if (mapped && !byId[mapped.id]) {
            byId[mapped.id] = mapped;
            ids.push(mapped.id);
          }
        }

        setPlacesById((prev) => {
          const merged: Record<string, DiscoveredPlace> = {};
          for (const id of ids) {
            merged[id] = prev[id]?.detailsLoaded ? prev[id] : byId[id];
          }
          return merged;
        });
        setOrderedIds(ids);
      } catch (err: unknown) {
        setError(
          err instanceof Error
            ? err.message
            : 'Text search failed. Please verify Places API (New) access.',
        );
      } finally {
        setIsLoading(false);
      }
    },
    [placesLibrary, centerLat, centerLng],
  );

  const retryNearbySearch = useCallback(() => {
    setRetryCounter((c) => c + 1);
  }, []);

  const places = orderedIds
    .map((id) => placesById[id])
    .filter((item): item is DiscoveredPlace => Boolean(item));

  return {
    places,
    isLoading,
    isLoadingDetails,
    error,
    searchModeLabel,
    loadPlaceDetails,
    runTextSearch,
    retryNearbySearch,
  };
}
