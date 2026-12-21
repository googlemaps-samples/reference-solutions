import { useMapsLibrary } from '@googlemaps/react';
import { MapPin, Search, X } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import type { OriginLocation } from '../types/locator';
import {
  INITIAL_MAP_CENTER,
  NYC_LOCATION_BIAS,
  NYC_ORIGIN_PRESETS,
} from '../types/locator';

interface OriginSearchBoxProps {
  origin: OriginLocation;
  onOriginChange: (nextOrigin: OriginLocation) => void;
}

interface PredictionItem {
  id: string;
  primaryText: string;
  secondaryText: string;
  fullText: string;
  prediction: google.maps.places.PlacePrediction;
}

export function OriginSearchBox({
  origin,
  onOriginChange,
}: OriginSearchBoxProps) {
  const { AutocompleteSuggestion, AutocompleteSessionToken } =
    useMapsLibrary('places');
  const { Geocoder } = useMapsLibrary('geocoding');

  const [query, setQuery] = useState<string>(origin.name);
  const [predictions, setPredictions] = useState<PredictionItem[]>([]);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [searchError, setSearchError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const requestSeqRef = useRef<number>(0);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setQuery(origin.name);
  }, [origin.name]);

  useEffect(() => {
    if (!sessionTokenRef.current) {
      sessionTokenRef.current = new AutocompleteSessionToken();
    }
  }, [AutocompleteSessionToken]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  const refreshSessionToken = useCallback(() => {
    sessionTokenRef.current = new AutocompleteSessionToken();
  }, [AutocompleteSessionToken]);

  const fetchSuggestions = useCallback(
    async (inputText: string) => {
      const trimmed = inputText.trim();
      if (trimmed.length < 2) {
        setPredictions([]);
        setIsOpen(false);
        return;
      }

      const seq = ++requestSeqRef.current;
      setIsSearching(true);
      setSearchError(null);

      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new AutocompleteSessionToken();
        }

        const { suggestions } =
          await AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: trimmed,
            sessionToken: sessionTokenRef.current,
            locationBias: NYC_LOCATION_BIAS,
            origin: INITIAL_MAP_CENTER,
            includedRegionCodes: ['us'],
            language: 'en-US',
            region: 'us',
          });

        if (seq !== requestSeqRef.current) {
          return;
        }

        const items: PredictionItem[] = [];
        for (const suggestion of suggestions) {
          const pp = suggestion.placePrediction;
          if (!pp) continue;
          const mainText = pp.mainText?.toString() ?? pp.text.toString();
          const secondary = pp.secondaryText?.toString() ?? '';
          items.push({
            id: pp.placeId,
            primaryText: mainText,
            secondaryText: secondary,
            fullText: pp.text.toString(),
            prediction: pp,
          });
        }

        setPredictions(items);
        setActiveIndex(-1);
        setIsOpen(items.length > 0);
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        console.warn('Autocomplete suggestion lookup failed:', err);
        setPredictions([]);
        setIsOpen(false);
      } finally {
        if (seq === requestSeqRef.current) {
          setIsSearching(false);
        }
      }
    },
    [AutocompleteSessionToken, AutocompleteSuggestion],
  );

  const handleInputChange = (value: string) => {
    setQuery(value);
    setSearchError(null);

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }

    if (value.trim().length < 2) {
      setPredictions([]);
      setIsOpen(false);
      return;
    }

    debounceTimerRef.current = window.setTimeout(() => {
      void fetchSuggestions(value);
    }, 200);
  };

  const handleSelectPrediction = useCallback(
    async (item: PredictionItem) => {
      setIsOpen(false);
      setIsSearching(true);
      setSearchError(null);

      try {
        const place = item.prediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        refreshSessionToken();

        if (!place.location) {
          throw new Error('Selected place has no coordinates.');
        }

        const nextOrigin: OriginLocation = {
          name: place.displayName ?? item.primaryText,
          address: place.formattedAddress ?? item.fullText,
          location: {
            lat: place.location.lat(),
            lng: place.location.lng(),
          },
        };
        setQuery(nextOrigin.name);
        setPredictions([]);
        onOriginChange(nextOrigin);
      } catch (err) {
        console.warn('Place.fetchFields failed, trying Geocoder fallback:', err);
        try {
          const geocoder = new Geocoder();
          const result = await geocoder.geocode({
            address: item.fullText,
            bounds: NYC_LOCATION_BIAS,
            componentRestrictions: { country: 'US' },
          });
          const match = result.results[0];
          if (match?.geometry?.location) {
            const nextOrigin: OriginLocation = {
              name: item.primaryText,
              address: match.formatted_address ?? item.fullText,
              location: {
                lat: match.geometry.location.lat(),
                lng: match.geometry.location.lng(),
              },
            };
            setQuery(nextOrigin.name);
            setPredictions([]);
            onOriginChange(nextOrigin);
            return;
          }
        } catch (geoErr) {
          console.error('Geocoder fallback also failed:', geoErr);
        }
        setSearchError('Could not resolve coordinates for that location.');
      } finally {
        setIsSearching(false);
      }
    },
    [Geocoder, onOriginChange, refreshSessionToken],
  );

  const handleGeocodeSubmit = useCallback(async () => {
    const trimmed = query.trim();
    if (!trimmed) return;

    setIsOpen(false);
    setIsSearching(true);
    setSearchError(null);

    try {
      const geocoder = new Geocoder();
      const response = await geocoder.geocode({
        address: trimmed.toLowerCase().includes('new york')
          ? trimmed
          : `${trimmed}, New York, NY`,
        bounds: NYC_LOCATION_BIAS,
        componentRestrictions: { country: 'US' },
      });
      const first = response.results[0];
      if (!first?.geometry?.location) {
        setSearchError('Location not found in NYC area.');
        return;
      }

      const nextOrigin: OriginLocation = {
        name: trimmed,
        address: first.formatted_address ?? trimmed,
        location: {
          lat: first.geometry.location.lat(),
          lng: first.geometry.location.lng(),
        },
      };
      setQuery(nextOrigin.name);
      setPredictions([]);
      onOriginChange(nextOrigin);
    } catch (err) {
      console.warn('Geocoder fallback failed:', err);
      setSearchError('Unable to find that NYC address.');
    } finally {
      setIsSearching(false);
    }
  }, [Geocoder, onOriginChange, query]);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      if (predictions.length > 0) {
        event.preventDefault();
        setIsOpen(true);
        setActiveIndex((prev) => (prev + 1) % predictions.length);
      }
    } else if (event.key === 'ArrowUp') {
      if (predictions.length > 0) {
        event.preventDefault();
        setIsOpen(true);
        setActiveIndex((prev) =>
          prev <= 0 ? predictions.length - 1 : prev - 1,
        );
      }
    } else if (event.key === 'Escape') {
      setIsOpen(false);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (isOpen && activeIndex >= 0 && predictions[activeIndex]) {
        void handleSelectPrediction(predictions[activeIndex]);
      } else {
        void handleGeocodeSubmit();
      }
    }
  };

  const handleClear = () => {
    setQuery('');
    setPredictions([]);
    setIsOpen(false);
    setSearchError(null);
  };

  return (
    <div className="origin-search-wrapper" ref={containerRef}>
      <div className="origin-input-group">
        <Search className="origin-search-icon" size={16} aria-hidden="true" />
        <input
          type="text"
          data-testid="origin-search-input"
          className="origin-search-input"
          placeholder="Search NYC starting address or landmark..."
          aria-label="Search NYC starting location"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          value={query}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => {
            if (predictions.length > 0) {
              setIsOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
        />
        {query && (
          <button
            type="button"
            className="origin-clear-btn"
            aria-label="Clear starting location"
            onClick={handleClear}
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="origin-presets" aria-label="Quick NYC starting origins">
        {NYC_ORIGIN_PRESETS.map((preset) => {
          const isCurrent = preset.name === origin.name;
          return (
            <button
              key={preset.name}
              type="button"
              className={`preset-chip ${isCurrent ? 'active' : ''}`}
              onClick={() => {
                setQuery(preset.name);
                setPredictions([]);
                setIsOpen(false);
                setSearchError(null);
                onOriginChange(preset);
              }}
            >
              {preset.name.split(' (')[0]}
            </button>
          );
        })}
      </div>

      {searchError && (
        <div className="origin-search-error" role="status">
          {searchError}
        </div>
      )}

      {isOpen && predictions.length > 0 && (
        <ul
          data-testid="autocomplete-dropdown"
          className="autocomplete-dropdown"
          role="listbox"
          aria-label="Starting location suggestions"
        >
          {predictions.map((item, idx) => (
            <li key={item.id} role="option" aria-selected={idx === activeIndex}>
              <button
                type="button"
                className={`autocomplete-item ${
                  idx === activeIndex ? 'active' : ''
                }`}
                onClick={() => void handleSelectPrediction(item)}
              >
                <MapPin
                  size={15}
                  className="autocomplete-item-icon"
                  aria-hidden="true"
                />
                <span className="autocomplete-item-text">
                  <span className="autocomplete-primary">
                    {item.primaryText}
                  </span>
                  {item.secondaryText && (
                    <span className="autocomplete-secondary">
                      {item.secondaryText}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {isSearching && (
        <span className="sr-only" aria-live="polite">
          Searching NYC locations...
        </span>
      )}
    </div>
  );
}
