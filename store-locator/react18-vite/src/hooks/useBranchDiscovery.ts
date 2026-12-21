import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { BranchLocation, BranchType } from '../types/locator';
import { mapPlaceToBranch, NYC_CENTER } from '../utils/branchClassifier';

interface SeedQueryConfig {
  hint: BranchType;
  textQuery: string;
  includedType?: string;
}

const NYC_BRANCH_QUERIES: SeedQueryConfig[] = [
  {
    hint: 'flagship',
    textQuery: 'flagship retail department store in Manhattan New York'
  },
  {
    hint: 'kiosk',
    textQuery: 'espresso coffee kiosk cafe in Manhattan New York',
    includedType: 'cafe'
  },
  {
    hint: 'atm',
    textQuery: '24 hour ATM bank branch in Manhattan New York',
    includedType: 'atm'
  }
];

const PLACE_SEARCH_FIELDS = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'types',
  'primaryType',
  'rating',
  'userRatingCount',
  'regularOpeningHours',
  'businessStatus'
];

interface UseBranchDiscoveryResult {
  branches: BranchLocation[];
  isLoading: boolean;
  error: string | null;
  retry: () => void;
}

export function useBranchDiscovery(): UseBranchDiscoveryResult {
  const placesLib = useMapsLibrary('places');
  const [branches, setBranches] = useState<BranchLocation[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshCounter, setRefreshCounter] = useState<number>(0);

  const inFlightRef = useRef<{
    key: string;
    promise: Promise<BranchLocation[]>;
  } | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    inFlightRef.current = null;
    setRefreshCounter((c) => c + 1);
  }, []);

  useEffect(() => {
    if (!placesLib) {
      return;
    }

    const requestKey = `nyc-branches:${refreshCounter}`;
    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    const runDiscovery = async (): Promise<BranchLocation[]> => {
      const results = await Promise.allSettled(
        NYC_BRANCH_QUERIES.map(async (cfg) => {
          const request: google.maps.places.SearchByTextRequest = {
            textQuery: cfg.textQuery,
            fields: PLACE_SEARCH_FIELDS,
            locationBias: {
              center: NYC_CENTER,
              radius: 7500
            },
            maxResultCount: 12,
            language: 'en-US',
            region: 'us',
            internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
            ...(cfg.includedType ? { includedType: cfg.includedType } : {})
          };
          const { places } = await placesLib.Place.searchByText(request);
          return { hint: cfg.hint, places: places ?? [] };
        })
      );

      const seenById: Record<string, BranchLocation> = {};
      let anySucceeded = false;
      let firstFailureMessage: string | null = null;

      for (const outcome of results) {
        if (outcome.status === 'fulfilled') {
          anySucceeded = true;
          for (const place of outcome.value.places) {
            const mapped = mapPlaceToBranch(place, outcome.value.hint);
            if (mapped && !seenById[mapped.id]) {
              seenById[mapped.id] = mapped;
            }
          }
        } else if (!firstFailureMessage) {
          firstFailureMessage =
            outcome.reason instanceof Error
              ? outcome.reason.message
              : 'Failed to load NYC branch locations.';
        }
      }

      const merged = Object.values(seenById);
      if (!anySucceeded && firstFailureMessage) {
        throw new Error(firstFailureMessage);
      }
      return merged;
    };

    let activePromise: Promise<BranchLocation[]>;
    if (inFlightRef.current && inFlightRef.current.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      activePromise = runDiscovery();
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then((discovered) => {
        if (cancelled) {
          return;
        }
        lastFetchedKeyRef.current = requestKey;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        setBranches(discovered);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return;
        }
        lastFetchedKeyRef.current = requestKey;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to fetch NYC branches from Places API (New).'
        );
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, refreshCounter]);

  return { branches, isLoading, error, retry };
}
