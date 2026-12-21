import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type {
  AutocompletePredictionItem,
  LatLngPoint,
  OriginPoint
} from '../types/locator';
import { NYC_BIAS_BOUNDS } from '../utils/branchClassifier';

interface UseOriginAutocompleteResult {
  query: string;
  setQuery: (next: string) => void;
  predictions: AutocompletePredictionItem[];
  isSearching: boolean;
  isDropdownOpen: boolean;
  setIsDropdownOpen: (open: boolean) => void;
  error: string | null;
  selectPrediction: (item: AutocompletePredictionItem) => Promise<void>;
  submitManualAddress: (rawInput: string) => Promise<void>;
  clearSuggestions: () => void;
}

export function useOriginAutocomplete(
  currentOriginLocation: LatLngPoint,
  onOriginResolved: (origin: OriginPoint) => void
): UseOriginAutocompleteResult {
  const placesLib = useMapsLibrary('places');
  const geocodingLib = useMapsLibrary('geocoding');

  const [query, setQuery] = useState<string>('');
  const [predictions, setPredictions] = useState<AutocompletePredictionItem[]>(
    []
  );
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const requestSeqRef = useRef<number>(0);
  const lastFetchedQueryRef = useRef<string>('');
  const originLocationRef = useRef<LatLngPoint>(currentOriginLocation);
  originLocationRef.current = currentOriginLocation;

  const onOriginResolvedRef = useRef(onOriginResolved);
  onOriginResolvedRef.current = onOriginResolved;

  const ensureSessionToken = useCallback(() => {
    if (!placesLib) {
      return undefined;
    }
    if (!sessionTokenRef.current) {
      sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
    }
    return sessionTokenRef.current;
  }, [placesLib]);

  const clearSuggestions = useCallback(() => {
    setPredictions([]);
    setIsDropdownOpen(false);
  }, []);

  useEffect(() => {
    if (!placesLib) {
      return;
    }

    const trimmed = query.trim();
    if (trimmed.length < 2) {
      lastFetchedQueryRef.current = '';
      setPredictions([]);
      setIsDropdownOpen(false);
      setIsSearching(false);
      setError(null);
      return;
    }

    if (lastFetchedQueryRef.current === trimmed) {
      return;
    }

    let cancelled = false;
    const timerId = window.setTimeout(async () => {
      const seq = ++requestSeqRef.current;
      setIsSearching(true);
      setError(null);

      try {
        const token = ensureSessionToken();
        const request: google.maps.places.AutocompleteRequest = {
          input: trimmed,
          sessionToken: token,
          locationBias: NYC_BIAS_BOUNDS,
          origin: originLocationRef.current,
          includedRegionCodes: ['us'],
          language: 'en-US',
          region: 'us',
          internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
        };

        const { suggestions } =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions(
            request
          );

        if (cancelled || seq !== requestSeqRef.current) {
          return;
        }

        lastFetchedQueryRef.current = trimmed;
        const mapped: AutocompletePredictionItem[] = [];
        for (const suggestion of suggestions) {
          const pred = suggestion.placePrediction;
          if (!pred) {
            continue;
          }
          mapped.push({
            placeId: pred.placeId,
            mainText: pred.mainText?.text ?? pred.text.toString(),
            secondaryText: pred.secondaryText?.text ?? '',
            fullText: pred.text.toString(),
            prediction: pred
          });
        }

        setPredictions(mapped);
        setIsDropdownOpen(mapped.length > 0);
        setIsSearching(false);
      } catch (err: unknown) {
        if (cancelled || seq !== requestSeqRef.current) {
          return;
        }
        lastFetchedQueryRef.current = trimmed;
        setPredictions([]);
        setIsDropdownOpen(false);
        setIsSearching(false);
        setError(
          err instanceof Error
            ? err.message
            : 'Autocomplete suggestions unavailable.'
        );
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [placesLib, query, ensureSessionToken]);

  const selectPrediction = useCallback(
    async (item: AutocompletePredictionItem) => {
      setIsSearching(true);
      setError(null);
      try {
        const place = item.prediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location']
        });

        // Reset session token after concluding the session with fetchFields
        if (placesLib) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        } else {
          sessionTokenRef.current = null;
        }

        if (!place.location) {
          throw new Error('Selected place does not include coordinates.');
        }

        const resolved: OriginPoint = {
          name: place.displayName ?? item.mainText,
          address: place.formattedAddress ?? item.fullText,
          location: {
            lat: place.location.lat(),
            lng: place.location.lng()
          },
          placeId: place.id
        };

        lastFetchedQueryRef.current = resolved.name;
        setQuery(resolved.name);
        setPredictions([]);
        setIsDropdownOpen(false);
        setIsSearching(false);
        onOriginResolvedRef.current(resolved);
      } catch (err: unknown) {
        setIsSearching(false);
        setError(
          err instanceof Error
            ? err.message
            : 'Could not resolve selected location.'
        );
      }
    },
    [placesLib]
  );

  const submitManualAddress = useCallback(
    async (rawInput: string) => {
      const trimmed = rawInput.trim();
      if (!trimmed) {
        return;
      }

      if (predictions.length > 0) {
        await selectPrediction(predictions[0]);
        return;
      }

      if (!geocodingLib) {
        setError('Geocoding library is still loading.');
        return;
      }

      setIsSearching(true);
      setError(null);
      try {
        const geocoder = new geocodingLib.Geocoder();
        const searchAddress = /new york|ny|nyc|brooklyn|queens|manhattan|bronx/i.test(
          trimmed
        )
          ? trimmed
          : `${trimmed}, New York, NY`;

        const { results } = await geocoder.geocode({
          address: searchAddress,
          bounds: NYC_BIAS_BOUNDS,
          region: 'us'
        });

        const first = results?.[0];
        if (!first?.geometry?.location) {
          throw new Error('No matching NYC location found for that search.');
        }

        const resolved: OriginPoint = {
          name: trimmed,
          address: first.formatted_address ?? searchAddress,
          location: {
            lat: first.geometry.location.lat(),
            lng: first.geometry.location.lng()
          },
          placeId: first.place_id
        };

        lastFetchedQueryRef.current = trimmed;
        setPredictions([]);
        setIsDropdownOpen(false);
        setIsSearching(false);
        onOriginResolvedRef.current(resolved);
      } catch (err: unknown) {
        setIsSearching(false);
        setError(
          err instanceof Error ? err.message : 'Unable to geocode that address.'
        );
      }
    },
    [geocodingLib, predictions, selectPrediction]
  );

  return {
    query,
    setQuery,
    predictions,
    isSearching,
    isDropdownOpen,
    setIsDropdownOpen,
    error,
    selectPrediction,
    submitManualAddress,
    clearSuggestions
  };
}
