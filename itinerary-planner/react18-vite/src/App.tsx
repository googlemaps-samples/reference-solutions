import { useCallback, useEffect, useRef, useState } from 'react';
import { APIProvider, useApiIsLoaded } from '@vis.gl/react-google-maps';
import { ItinerarySidebar } from './components/ItinerarySidebar';
import { MapWorkspace } from './components/MapWorkspace';
import { TopHeader } from './components/TopHeader';
import { DESTINATION_PRESETS } from './data/presets';
import {
  searchPlacesForCategory,
  serializePlace
} from './services/placesService';
import { computeDayRoute } from './services/routesService';
import { fetchDestinationTimezone } from './services/timezoneService';
import type {
  ActiveDestination,
  DayId,
  DayRouteResult,
  DestinationPreset,
  DiscoveryCategory,
  PlaceItem,
  TimeZoneInfo,
  TravelModeOption
} from './types/itinerary';

const DEFAULT_PRESET = DESTINATION_PRESETS[0]; // Tokyo

function presetToDestination(preset: DestinationPreset): ActiveDestination {
  return {
    name: preset.name,
    subtitle: preset.country,
    center: preset.center,
    zoom: preset.zoom,
    viewport: null,
    utcOffsetMinutes: preset.fallbackUtcOffsetMinutes,
    fallbackTimeZoneId: preset.fallbackTimeZoneId,
    fallbackTimeZoneName: preset.fallbackTimeZoneName
  };
}

interface PlannerShellProps {
  hasApiKey: boolean;
}

function PlannerShell({ hasApiKey }: PlannerShellProps) {
  const apiIsLoaded = useApiIsLoaded();
  const sdkReady = hasApiKey && apiIsLoaded;

  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    DEFAULT_PRESET.id
  );
  const [destination, setDestination] = useState<ActiveDestination>(() =>
    presetToDestination(DEFAULT_PRESET)
  );
  const [timezoneInfo, setTimezoneInfo] = useState<TimeZoneInfo>({
    timeZoneId: DEFAULT_PRESET.fallbackTimeZoneId,
    timeZoneName: DEFAULT_PRESET.fallbackTimeZoneName,
    rawOffsetSeconds: DEFAULT_PRESET.fallbackUtcOffsetMinutes * 60,
    dstOffsetSeconds: 0,
    totalOffsetMinutes: DEFAULT_PRESET.fallbackUtcOffsetMinutes,
    source: 'preset-fallback'
  });

  const [activeDay, setActiveDay] = useState<DayId>(1);
  const [itinerary, setItinerary] = useState<Record<DayId, PlaceItem[]>>({
    1: [],
    2: []
  });
  const [travelMode, setTravelMode] = useState<TravelModeOption>('DRIVE');
  const [isOptimizing, setIsOptimizing] = useState<boolean>(false);

  const [discoveryCategory, setDiscoveryCategory] =
    useState<DiscoveryCategory>('attractions');
  const [discoveryResults, setDiscoveryResults] = useState<PlaceItem[]>([]);
  const [isLoadingDiscovery, setIsLoadingDiscovery] = useState<boolean>(false);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);

  const [routeResult, setRouteResult] = useState<DayRouteResult | null>(null);
  const [isComputingRoute, setIsComputingRoute] = useState<boolean>(false);

  const [selectedPlace, setSelectedPlace] = useState<PlaceItem | null>(null);
  const [infoWindowPlace, setInfoWindowPlace] = useState<PlaceItem | null>(
    null
  );

  // Caches & StrictMode-safe in-flight guards
  const placesCacheRef = useRef<Record<string, PlaceItem[]>>({});
  const seedInFlightRef = useRef<{
    key: string;
    promise: Promise<{ attractions: PlaceItem[]; hotels: PlaceItem[] }>;
  } | null>(null);
  const lastSeedKeyRef = useRef<string>('');

  const discoveryInFlightRef = useRef<{
    key: string;
    promise: Promise<PlaceItem[]>;
  } | null>(null);
  const lastDiscoveryKeyRef = useRef<string>('');

  const routeInFlightRef = useRef<{
    key: string;
    promise: Promise<DayRouteResult>;
  } | null>(null);
  const lastRouteKeyRef = useRef<string>('');

  const destinationKey = `${destination.name}:${destination.center.lat.toFixed(4)},${destination.center.lng.toFixed(4)}`;

  // 1. Fetch Time Zone info whenever destination changes
  useEffect(() => {
    let cancelled = false;
    fetchDestinationTimezone(destination.center, {
      placeUtcOffsetMinutes: destination.utcOffsetMinutes,
      fallbackTimeZoneId: destination.fallbackTimeZoneId,
      fallbackTimeZoneName: destination.fallbackTimeZoneName
    }).then((info) => {
      if (!cancelled) {
        setTimezoneInfo(info);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    destinationKey,
    destination.center,
    destination.utcOffsetMinutes,
    destination.fallbackTimeZoneId,
    destination.fallbackTimeZoneName
  ]);

  // 2. Seed Day 1 & Day 2 itineraries from live Places API (New) when destination loads/changes
  useEffect(() => {
    if (!sdkReady) {
      return;
    }
    if (lastSeedKeyRef.current === destinationKey) {
      return;
    }

    let cancelled = false;
    setIsLoadingDiscovery(true);
    setDiscoveryError(null);

    const attrKey = `${destinationKey}:attractions`;
    const hotelKey = `${destinationKey}:hotels`;

    let sharedPromise: Promise<{
      attractions: PlaceItem[];
      hotels: PlaceItem[];
    }>;

    if (seedInFlightRef.current?.key === destinationKey) {
      sharedPromise = seedInFlightRef.current.promise;
    } else {
      sharedPromise = Promise.all([
        placesCacheRef.current[attrKey]
          ? Promise.resolve(placesCacheRef.current[attrKey])
          : searchPlacesForCategory(
              'attractions',
              destination.name,
              destination.center
            ),
        placesCacheRef.current[hotelKey]
          ? Promise.resolve(placesCacheRef.current[hotelKey])
          : searchPlacesForCategory(
              'hotels',
              destination.name,
              destination.center
            ).catch(() => [] as PlaceItem[])
      ]).then(([attractions, hotels]) => {
        placesCacheRef.current[attrKey] = attractions;
        if (hotels.length > 0) {
          placesCacheRef.current[hotelKey] = hotels;
        }
        return { attractions, hotels };
      });
      seedInFlightRef.current = { key: destinationKey, promise: sharedPromise };
    }

    sharedPromise
      .then(({ attractions, hotels }) => {
        if (cancelled) return;
        lastSeedKeyRef.current = destinationKey;

        const day1Seeds = attractions.slice(0, 3);
        const day2Candidates = [
          ...attractions.slice(3, 5),
          ...(hotels.length > 0 ? [hotels[0]] : attractions.slice(5, 6))
        ];

        // Avoid duplicate IDs within Day 2
        const day2Unique: PlaceItem[] = [];
        const seenDay2: Record<string, boolean> = {};
        for (const item of day2Candidates) {
          if (!seenDay2[item.id]) {
            seenDay2[item.id] = true;
            day2Unique.push(item);
          }
        }

        setItinerary({
          1: day1Seeds,
          2: day2Unique
        });
        setSelectedPlace(day1Seeds[0] ?? hotels[0] ?? null);
        setInfoWindowPlace(null);

        if (discoveryCategory === 'attractions') {
          lastDiscoveryKeyRef.current = attrKey;
          setDiscoveryResults(attractions);
          setIsLoadingDiscovery(false);
        } else if (discoveryCategory === 'hotels' && hotels.length > 0) {
          lastDiscoveryKeyRef.current = hotelKey;
          setDiscoveryResults(hotels);
          setIsLoadingDiscovery(false);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        lastSeedKeyRef.current = destinationKey;
        setIsLoadingDiscovery(false);
        setDiscoveryError(
          err instanceof Error
            ? err.message
            : 'Unable to load Places API (New) results.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [sdkReady, destinationKey, destination.name, destination.center, discoveryCategory]);

  // 3. Load discovery list whenever category or destination changes
  useEffect(() => {
    if (!sdkReady) {
      return;
    }

    const cacheKey = `${destinationKey}:${discoveryCategory}`;
    const cached = placesCacheRef.current[cacheKey];
    if (cached) {
      lastDiscoveryKeyRef.current = cacheKey;
      setDiscoveryResults(cached);
      setIsLoadingDiscovery(false);
      setDiscoveryError(null);
      return;
    }

    // If seeding is currently fetching attractions/hotels for this destination, let seed populate it
    if (
      seedInFlightRef.current?.key === destinationKey &&
      lastSeedKeyRef.current !== destinationKey &&
      (discoveryCategory === 'attractions' || discoveryCategory === 'hotels')
    ) {
      return;
    }

    if (lastDiscoveryKeyRef.current === cacheKey) {
      return;
    }

    let cancelled = false;
    setIsLoadingDiscovery(true);
    setDiscoveryError(null);

    let sharedPromise: Promise<PlaceItem[]>;
    if (discoveryInFlightRef.current?.key === cacheKey) {
      sharedPromise = discoveryInFlightRef.current.promise;
    } else {
      sharedPromise = searchPlacesForCategory(
        discoveryCategory,
        destination.name,
        destination.center
      ).then((results) => {
        placesCacheRef.current[cacheKey] = results;
        return results;
      });
      discoveryInFlightRef.current = { key: cacheKey, promise: sharedPromise };
    }

    sharedPromise
      .then((results) => {
        if (cancelled) return;
        lastDiscoveryKeyRef.current = cacheKey;
        setDiscoveryResults(results);
        setIsLoadingDiscovery(false);
      })
      .catch((err) => {
        if (cancelled) return;
        lastDiscoveryKeyRef.current = cacheKey;
        setIsLoadingDiscovery(false);
        setDiscoveryError(
          err instanceof Error
            ? err.message
            : 'Failed to load places for this category.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [sdkReady, destinationKey, discoveryCategory, destination.name, destination.center]);

  // 4. Compute multi-stop route for the active itinerary day
  const activeStops = itinerary[activeDay];
  const stopIdsKey = activeStops.map((s) => s.id).join(',');
  const routeKey = `${activeDay}|${travelMode}|${stopIdsKey}`;

  useEffect(() => {
    if (!sdkReady) {
      return;
    }

    if (activeStops.length < 2) {
      lastRouteKeyRef.current = routeKey;
      setRouteResult(null);
      setIsComputingRoute(false);
      return;
    }

    if (lastRouteKeyRef.current === routeKey) {
      return;
    }

    let cancelled = false;
    setIsComputingRoute(true);

    let sharedPromise: Promise<DayRouteResult>;
    if (routeInFlightRef.current?.key === routeKey) {
      sharedPromise = routeInFlightRef.current.promise;
    } else {
      sharedPromise = computeDayRoute(activeStops, travelMode, false);
      routeInFlightRef.current = { key: routeKey, promise: sharedPromise };
    }

    sharedPromise
      .then((result) => {
        if (cancelled) return;
        lastRouteKeyRef.current = routeKey;
        setRouteResult(result);
        setIsComputingRoute(false);
      })
      .catch((err) => {
        if (cancelled) return;
        lastRouteKeyRef.current = routeKey;
        setRouteResult({
          path: [],
          totalDistanceMeters: 0,
          totalDurationMillis: 0,
          distanceText: '—',
          durationText: '—',
          legs: [],
          error:
            err instanceof Error
              ? err.message
              : 'Could not compute route for these stops.'
        });
        setIsComputingRoute(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sdkReady, routeKey, activeStops, travelMode]);

  const handleSelectPreset = useCallback((preset: DestinationPreset) => {
    setSelectedPresetId(preset.id);
    setDestination(presetToDestination(preset));
    setActiveDay(1);
    setInfoWindowPlace(null);
  }, []);

  const handleSelectAutocompletePlace = useCallback(
    (place: google.maps.places.Place) => {
      const serialized = serializePlace(place);
      if (!serialized) {
        return;
      }
      setSelectedPresetId('custom');
      setDestination({
        name: serialized.displayName,
        subtitle: serialized.formattedAddress,
        center: serialized.location,
        zoom: 13,
        viewport: place.viewport ?? null,
        utcOffsetMinutes: serialized.utcOffsetMinutes
      });
      setSelectedPlace(serialized);
      setActiveDay(1);
      setInfoWindowPlace(null);
    },
    []
  );

  const handleAddStop = useCallback((day: DayId, place: PlaceItem) => {
    setItinerary((prev) => {
      if (prev[day].some((s) => s.id === place.id)) {
        return prev;
      }
      return {
        ...prev,
        [day]: [...prev[day], place]
      };
    });
    setActiveDay(day);
    setSelectedPlace(place);
  }, []);

  const handleRemoveStop = useCallback((day: DayId, placeId: string) => {
    setItinerary((prev) => ({
      ...prev,
      [day]: prev[day].filter((s) => s.id !== placeId)
    }));
  }, []);

  const handleMoveStop = useCallback(
    (day: DayId, index: number, direction: -1 | 1) => {
      setItinerary((prev) => {
        const list = [...prev[day]];
        const target = index + direction;
        if (target < 0 || target >= list.length) {
          return prev;
        }
        const [moved] = list.splice(index, 1);
        list.splice(target, 0, moved);
        return { ...prev, [day]: list };
      });
    },
    []
  );

  const handleOptimizeOrder = useCallback(async () => {
    const stops = itinerary[activeDay];
    if (!sdkReady || stops.length < 3 || isOptimizing) {
      return;
    }
    setIsOptimizing(true);
    try {
      const optMode: TravelModeOption =
        travelMode === 'TRANSIT' ? 'WALK' : travelMode;
      const result = await computeDayRoute(stops, optMode, true);
      const indices = result.optimizedIntermediateIndices;
      if (indices && indices.length === stops.length - 2) {
        const reordered = [
          stops[0],
          ...indices.map((i) => stops[i + 1]),
          stops[stops.length - 1]
        ];
        setItinerary((prev) => ({
          ...prev,
          [activeDay]: reordered
        }));
      }
    } catch {
      // Leave current order intact if optimization fails
    } finally {
      setIsOptimizing(false);
    }
  }, [sdkReady, itinerary, activeDay, travelMode, isOptimizing]);

  const handleInspectPlace = useCallback((place: PlaceItem) => {
    setSelectedPlace(place);
    setInfoWindowPlace(place);
  }, []);

  return (
    <div className="app-shell">
      <TopHeader
        destination={destination}
        selectedPresetId={selectedPresetId}
        timezoneInfo={timezoneInfo}
        hasApiKey={hasApiKey}
        onSelectPreset={handleSelectPreset}
        onSelectAutocompletePlace={handleSelectAutocompletePlace}
      />

      <div className="main-workspace">
        <ItinerarySidebar
          destination={destination}
          activeDay={activeDay}
          onChangeDay={(day) => {
            setActiveDay(day);
            setInfoWindowPlace(null);
            if (itinerary[day][0]) {
              setSelectedPlace(itinerary[day][0]);
            }
          }}
          itinerary={itinerary}
          travelMode={travelMode}
          onChangeTravelMode={setTravelMode}
          onOptimizeOrder={() => void handleOptimizeOrder()}
          isOptimizing={isOptimizing}
          isComputingRoute={isComputingRoute}
          routeResult={routeResult}
          onMoveStop={handleMoveStop}
          onRemoveStop={handleRemoveStop}
          onAddStop={handleAddStop}
          onInspectPlace={handleInspectPlace}
          selectedPlaceId={selectedPlace?.id ?? null}
          discoveryCategory={discoveryCategory}
          onChangeDiscoveryCategory={setDiscoveryCategory}
          discoveryResults={discoveryResults}
          isLoadingDiscovery={isLoadingDiscovery}
          discoveryError={discoveryError}
        />

        <MapWorkspace
          hasApiKey={hasApiKey}
          destination={destination}
          activeDay={activeDay}
          activeDayStops={activeStops}
          discoveryResults={discoveryResults}
          routeResult={routeResult}
          selectedPlace={selectedPlace}
          infoWindowPlace={infoWindowPlace}
          onSelectMarker={(place) => {
            setSelectedPlace(place);
            setInfoWindowPlace(place);
          }}
          onCloseInfoWindow={() => setInfoWindowPlace(null)}
          onInspectStreetView={(place) => setSelectedPlace(place)}
          onAddStop={handleAddStop}
        />
      </div>
    </div>
  );
}

export function App() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? '';
  const hasApiKey = Boolean(
    apiKey && apiKey !== 'your_google_maps_api_key_here'
  );

  if (!hasApiKey) {
    return <PlannerShell hasApiKey={false} />;
  }

  return (
    <APIProvider
      apiKey={apiKey}
      language="en"
      region="US"
      libraries={['places', 'marker', 'routes', 'streetView', 'core', 'geometry']}
    >
      <PlannerShell hasApiKey={true} />
    </APIProvider>
  );
}

export default App;
