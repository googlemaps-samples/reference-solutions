import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import {
  DESTINATION_PRESETS,
  INITIAL_TOKYO_CENTER,
  INITIAL_ZOOM,
} from '../constants/maps';
import { discoverPlacesByCategory } from '../services/placesService';
import { computeDayRoute } from '../services/routesService';
import { fetchDestinationTimeZone } from '../services/timezoneService';
import type {
  ComputedDayRoute,
  DestinationPreset,
  DiscoveryCategory,
  ItineraryDayId,
  PlaceCardItem,
  TimeZoneInfo,
  TravelModeChoice,
} from '../types/itinerary';
import { DiscoveryPanel } from './DiscoveryPanel';
import { HeaderBar } from './HeaderBar';
import { ItineraryPanel } from './ItineraryPanel';
import { MapWorkspace } from './MapWorkspace';
import { StreetViewPanel } from './StreetViewPanel';

const DEFAULT_TIMEZONE: TimeZoneInfo = {
  timeZoneId: 'Asia/Tokyo',
  timeZoneName: 'Japan Standard Time',
  rawOffset: 32400,
  dstOffset: 0,
  totalOffsetMinutes: 540,
  source: 'place-utc-offset',
};

type CategoryCache = Partial<Record<DiscoveryCategory, PlaceCardItem[]>>;

export function PlannerWorkspace() {
  const { Place } = useMapsLibrary('places');
  const { Route } = useMapsLibrary('routes');

  const [activeDestination, setActiveDestination] = useState<DestinationPreset>(
    DESTINATION_PRESETS[0],
  );
  const [activeDay, setActiveDay] = useState<ItineraryDayId>('day1');
  const [activeCategory, setActiveCategory] = useState<DiscoveryCategory>('attractions');
  const [travelMode, setTravelMode] = useState<TravelModeChoice>('DRIVE');

  const [discoveryByCategory, setDiscoveryByCategory] = useState<CategoryCache>({});
  const [isLoadingDiscovery, setIsLoadingDiscovery] = useState<boolean>(true);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);

  const [dayStops, setDayStops] = useState<Record<ItineraryDayId, PlaceCardItem[]>>({
    day1: [],
    day2: [],
  });

  const [routesByDay, setRoutesByDay] = useState<
    Record<ItineraryDayId, ComputedDayRoute | null>
  >({
    day1: null,
    day2: null,
  });
  const [isComputingRoute, setIsComputingRoute] = useState<boolean>(false);

  const [selectedPlace, setSelectedPlace] = useState<PlaceCardItem | null>(null);
  const [innerMap, setInnerMap] = useState<google.maps.Map | null>(null);
  const [timeZoneInfo, setTimeZoneInfo] = useState<TimeZoneInfo>(DEFAULT_TIMEZONE);

  const activeSeedRequestRef = useRef<number>(0);
  const activeRouteRequestRef = useRef<number>(0);
  const skipNextRouteEffectRef = useRef<boolean>(false);

  const loadDestinationSeed = useCallback(
    async (
      dest: DestinationPreset,
      options?: { anchorPlace?: PlaceCardItem },
    ) => {
      const reqId = ++activeSeedRequestRef.current;
      setIsLoadingDiscovery(true);
      setDiscoveryError(null);
      setDiscoveryByCategory({});
      setRoutesByDay({ day1: null, day2: null });

      try {
        const [attractions, restaurants, hotels] = await Promise.all([
          discoverPlacesByCategory(Place, {
            cityName: dest.name,
            center: dest.center,
            category: 'attractions',
            maxResultCount: 10,
          }),
          discoverPlacesByCategory(Place, {
            cityName: dest.name,
            center: dest.center,
            category: 'restaurants',
            maxResultCount: 8,
          }),
          discoverPlacesByCategory(Place, {
            cityName: dest.name,
            center: dest.center,
            category: 'hotels',
            maxResultCount: 8,
          }),
        ]);

        if (activeSeedRequestRef.current !== reqId) return;

        setDiscoveryByCategory({
          attractions,
          restaurants,
          hotels,
        });

        const day1Seed: PlaceCardItem[] = [];
        const day2Seed: PlaceCardItem[] = [];

        if (options?.anchorPlace) {
          day1Seed.push(options.anchorPlace);
        }

        for (const item of attractions) {
          if (day1Seed.some((s) => s.id === item.id)) continue;
          if (day1Seed.length < 3) {
            day1Seed.push(item);
          } else if (day2Seed.length < 2) {
            day2Seed.push(item);
          }
        }

        if (restaurants[0] && !day1Seed.some((s) => s.id === restaurants[0].id)) {
          day1Seed.push(restaurants[0]);
        }
        if (restaurants[1] && !day2Seed.some((s) => s.id === restaurants[1].id)) {
          day2Seed.push(restaurants[1]);
        }
        if (hotels[0] && !day2Seed.some((s) => s.id === hotels[0].id)) {
          day2Seed.push(hotels[0]);
        }

        setDayStops({
          day1: day1Seed,
          day2: day2Seed,
        });

        const initialSelected = day1Seed[0] ?? attractions[0] ?? hotels[0] ?? null;
        setSelectedPlace(initialSelected);

        const fallbackOffset =
          options?.anchorPlace?.utcOffsetMinutes ??
          attractions[0]?.utcOffsetMinutes ??
          hotels[0]?.utcOffsetMinutes ??
          null;

        const tz = await fetchDestinationTimeZone({
          location: dest.center,
          fallbackUtcOffsetMinutes: fallbackOffset,
          cityLabel: dest.name,
        });

        if (activeSeedRequestRef.current === reqId) {
          setTimeZoneInfo(tz);
        }
      } catch (err) {
        if (activeSeedRequestRef.current !== reqId) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to load Places API (New) results for this destination.';
        setDiscoveryError(message);
      } finally {
        if (activeSeedRequestRef.current === reqId) {
          setIsLoadingDiscovery(false);
        }
      }
    },
    [Place],
  );

  // Pre-seed Tokyo on initial mount
  useEffect(() => {
    void loadDestinationSeed(DESTINATION_PRESETS[0]);
  }, [loadDestinationSeed]);

  // Fetch category results if switching to an uncached tab
  const handleChangeCategory = useCallback(
    async (category: DiscoveryCategory) => {
      setActiveCategory(category);
      if (discoveryByCategory[category]) return;

      setIsLoadingDiscovery(true);
      setDiscoveryError(null);
      try {
        const items = await discoverPlacesByCategory(Place, {
          cityName: activeDestination.name,
          center: activeDestination.center,
          category,
          maxResultCount: 10,
        });
        setDiscoveryByCategory((prev) => ({
          ...prev,
          [category]: items,
        }));
      } catch (err) {
        setDiscoveryError(
          err instanceof Error ? err.message : 'Unable to fetch places for category.',
        );
      } finally {
        setIsLoadingDiscovery(false);
      }
    },
    [Place, activeDestination.center, activeDestination.name, discoveryByCategory],
  );

  // Recompute route automatically when active day's stops or travelMode change
  const activeStops = dayStops[activeDay];
  const routeDepsKey = `${activeDestination.id}:${activeDay}:${travelMode}:${activeStops
    .map((s) => s.id)
    .join(',')}`;

  useEffect(() => {
    if (skipNextRouteEffectRef.current) {
      skipNextRouteEffectRef.current = false;
      return;
    }

    const reqId = ++activeRouteRequestRef.current;

    if (activeStops.length < 2) {
      setRoutesByDay((prev) => ({
        ...prev,
        [activeDay]: null,
      }));
      setIsComputingRoute(false);
      return;
    }

    setIsComputingRoute(true);
    computeDayRoute(Route, {
      dayId: activeDay,
      stops: activeStops,
      travelMode,
      optimize: false,
    })
      .then(({ routeResult }) => {
        if (activeRouteRequestRef.current !== reqId) return;
        setRoutesByDay((prev) => ({
          ...prev,
          [activeDay]: routeResult,
        }));
      })
      .catch((err) => {
        if (activeRouteRequestRef.current !== reqId) return;
        const message =
          err instanceof Error ? err.message : 'Route computation failed.';
        setRoutesByDay((prev) => ({
          ...prev,
          [activeDay]: {
            dayId: activeDay,
            travelMode,
            distanceMeters: 0,
            durationMillis: 0,
            legs: [],
            path: [],
            routes: [],
            isOptimized: false,
            error: message,
          },
        }));
      })
      .finally(() => {
        if (activeRouteRequestRef.current === reqId) {
          setIsComputingRoute(false);
        }
      });
  }, [routeDepsKey, Route, activeDay, activeStops, travelMode]);

  const handleOptimizeOrder = useCallback(async () => {
    const stopsToOptimize = dayStops[activeDay];
    if (stopsToOptimize.length < 3 || travelMode === 'TRANSIT') return;

    const reqId = ++activeRouteRequestRef.current;
    setIsComputingRoute(true);

    try {
      const { routeResult, reorderedStops } = await computeDayRoute(Route, {
        dayId: activeDay,
        stops: stopsToOptimize,
        travelMode,
        optimize: true,
      });

      if (activeRouteRequestRef.current !== reqId) return;

      if (reorderedStops) {
        skipNextRouteEffectRef.current = true;
        setDayStops((prev) => ({
          ...prev,
          [activeDay]: reorderedStops,
        }));
      }

      setRoutesByDay((prev) => ({
        ...prev,
        [activeDay]: routeResult,
      }));
    } catch (err) {
      if (activeRouteRequestRef.current !== reqId) return;
      const message =
        err instanceof Error ? err.message : 'Waypoint optimization failed.';
      setRoutesByDay((prev) => ({
        ...prev,
        [activeDay]: {
          dayId: activeDay,
          travelMode,
          distanceMeters: 0,
          durationMillis: 0,
          legs: [],
          path: [],
          routes: [],
          isOptimized: false,
          error: message,
        },
      }));
    } finally {
      if (activeRouteRequestRef.current === reqId) {
        setIsComputingRoute(false);
      }
    }
  }, [Route, activeDay, dayStops, travelMode]);

  const handleSelectPreset = useCallback(
    (preset: DestinationPreset) => {
      setActiveDestination(preset);
      setActiveDay('day1');
      setActiveCategory('attractions');
      void loadDestinationSeed(preset);
    },
    [loadDestinationSeed],
  );

  const handleSelectPlaceDestination = useCallback(
    (placeItem: PlaceCardItem) => {
      const customDest: DestinationPreset = {
        id: `place-${placeItem.id}`,
        name: placeItem.displayName,
        countryLabel: placeItem.formattedAddress || placeItem.displayName,
        center: placeItem.location ?? INITIAL_TOKYO_CENTER,
        zoom: INITIAL_ZOOM,
      };
      setActiveDestination(customDest);
      setActiveDay('day1');
      setActiveCategory('attractions');
      void loadDestinationSeed(customDest, { anchorPlace: placeItem });
    },
    [loadDestinationSeed],
  );

  const handleAddStopToDay = useCallback(
    (targetDay: ItineraryDayId, place: PlaceCardItem) => {
      setDayStops((prev) => {
        const current = prev[targetDay];
        if (current.some((item) => item.id === place.id)) {
          return prev;
        }
        return {
          ...prev,
          [targetDay]: [...current, place],
        };
      });
      setActiveDay(targetDay);
      setSelectedPlace(place);
    },
    [],
  );

  const handleMoveStop = useCallback(
    (dayId: ItineraryDayId, index: number, direction: -1 | 1) => {
      setDayStops((prev) => {
        const list = [...prev[dayId]];
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= list.length) return prev;
        const [moved] = list.splice(index, 1);
        list.splice(targetIndex, 0, moved);
        return {
          ...prev,
          [dayId]: list,
        };
      });
    },
    [],
  );

  const handleTransferStop = useCallback(
    (fromDay: ItineraryDayId, stopId: string) => {
      const toDay: ItineraryDayId = fromDay === 'day1' ? 'day2' : 'day1';
      setDayStops((prev) => {
        const stopObj = prev[fromDay].find((s) => s.id === stopId);
        if (!stopObj) return prev;
        const nextFrom = prev[fromDay].filter((s) => s.id !== stopId);
        const alreadyInDest = prev[toDay].some((s) => s.id === stopId);
        const nextTo = alreadyInDest ? prev[toDay] : [...prev[toDay], stopObj];
        return {
          ...prev,
          [fromDay]: nextFrom,
          [toDay]: nextTo,
        };
      });
    },
    [],
  );

  const handleRemoveStop = useCallback((dayId: ItineraryDayId, stopId: string) => {
    setDayStops((prev) => ({
      ...prev,
      [dayId]: prev[dayId].filter((s) => s.id !== stopId),
    }));
  }, []);

  const currentCategoryResults = discoveryByCategory[activeCategory] ?? [];

  return (
    <div className="app-shell">
      <HeaderBar
        activeDestination={activeDestination}
        timeZoneInfo={timeZoneInfo}
        isLoadingDestination={isLoadingDiscovery}
        onSelectPreset={handleSelectPreset}
        onSelectPlaceDestination={handleSelectPlaceDestination}
      />

      <main className="workspace-split">
        <aside className="sidebar-pane">
          <ItineraryPanel
            activeDay={activeDay}
            dayStops={dayStops}
            travelMode={travelMode}
            activeRoute={routesByDay[activeDay]}
            isComputingRoute={isComputingRoute}
            selectedPlaceId={selectedPlace?.id ?? null}
            onChangeDay={setActiveDay}
            onChangeTravelMode={setTravelMode}
            onOptimizeOrder={handleOptimizeOrder}
            onSelectStop={setSelectedPlace}
            onMoveStop={handleMoveStop}
            onTransferStop={handleTransferStop}
            onRemoveStop={handleRemoveStop}
          />

          <DiscoveryPanel
            activeCategory={activeCategory}
            results={currentCategoryResults}
            isLoading={isLoadingDiscovery && currentCategoryResults.length === 0}
            error={discoveryError}
            dayStops={dayStops}
            selectedPlaceId={selectedPlace?.id ?? null}
            onChangeCategory={handleChangeCategory}
            onAddStopToDay={handleAddStopToDay}
            onInspectPlace={setSelectedPlace}
          />
        </aside>

        <section className="right-pane" aria-label="Interactive Map and Street View">
          <MapWorkspace
            destination={activeDestination}
            activeDay={activeDay}
            stops={activeStops}
            activeRoute={routesByDay[activeDay]}
            selectedPlace={selectedPlace}
            onSelectPlace={setSelectedPlace}
            onInnerMapReady={setInnerMap}
          />
          <StreetViewPanel selectedPlace={selectedPlace} innerMap={innerMap} />
        </section>
      </main>
    </div>
  );
}
