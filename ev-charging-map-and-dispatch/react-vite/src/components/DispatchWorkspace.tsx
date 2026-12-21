import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibraries } from '@googlemaps/react';
import {
  ATTRIBUTION_IDS,
  DEFAULT_RADIUS_KM,
  INITIAL_CENTER,
  type RadiusKm,
} from '../constants/mapsConfig';
import type {
  ActiveRouteInfo,
  CategoryFilter,
  ProviderCategory,
  ProviderItem,
  RouteStepItem,
} from '../types/dispatch';
import {
  evaluateOpenStatusFromHours,
  formatCoordinates,
  formatDistanceMeters,
  formatDurationMillis,
  formatManeuverLabel,
  haversineDistanceMeters,
  summarizeEvChargeOptions,
  toLatLngLiteral,
} from '../utils/mapsHelpers';
import { DispatchHeader } from './DispatchHeader';
import { DispatchSidebar } from './DispatchSidebar';
import { DispatchMap } from './DispatchMap';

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

function classifyPlaceCategory(place: google.maps.places.Place): ProviderCategory {
  if (
    place.primaryType === 'electric_vehicle_charging_station' ||
    place.types?.includes('electric_vehicle_charging_station')
  ) {
    return 'ev_charging';
  }
  return 'auto_repair';
}

function mapPlaceToProvider(
  place: google.maps.places.Place,
  origin: google.maps.LatLngLiteral,
): ProviderItem | null {
  const location = toLatLngLiteral(place.location);
  if (!location || !place.id) return null;
  const category = classifyPlaceCategory(place);
  return {
    id: place.id,
    name: place.displayName ?? 'Unnamed Service Provider',
    address: place.formattedAddress ?? 'Seattle, WA',
    location,
    category,
    primaryType: place.primaryType ?? null,
    rating: typeof place.rating === 'number' ? place.rating : null,
    userRatingCount:
      typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
    phoneNumber: place.nationalPhoneNumber ?? null,
    googleMapsUri: place.googleMapsURI ?? null,
    openStatus: evaluateOpenStatusFromHours(place.regularOpeningHours, category),
    evSummary:
      category === 'ev_charging'
        ? summarizeEvChargeOptions(place.evChargeOptions)
        : null,
    distanceMeters: null,
    durationMillis: null,
    straightLineMeters: haversineDistanceMeters(origin, location),
    placeRef: place,
  };
}

export function DispatchWorkspace() {
  const [placesLib, routesLib, geocodingLib, coreLib] = useMapsLibraries([
    'places',
    'routes',
    'geocoding',
    'core',
  ]);

  const [driverPosition, setDriverPosition] =
    useState<google.maps.LatLngLiteral>(INITIAL_CENTER);
  const [driverAddress, setDriverAddress] = useState<string>(
    'Downtown Seattle, WA',
  );
  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);

  const [radiusKm, setRadiusKm] = useState<RadiusKm>(DEFAULT_RADIUS_KM);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  const [allProviders, setAllProviders] = useState<ProviderItem[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(
    null,
  );
  const [activeRoute, setActiveRoute] = useState<ActiveRouteInfo | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [isRouting, setIsRouting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mapCenterGetterRef = useRef<() => google.maps.LatLngLiteral | null>(
    () => null,
  );
  const skipNextReverseGeocodeKeyRef = useRef<string | null>(null);
  const geocodeSeqRef = useRef<number>(0);
  const inFlightSearchRef = useRef<Map<string, Promise<ProviderItem[]>>>(
    new Map(),
  );
  const failedSearchKeysRef = useRef<Set<string>>(new Set());

  const registerMapCenterGetter = useCallback(
    (getter: () => google.maps.LatLngLiteral | null) => {
      mapCenterGetterRef.current = getter;
    },
    [],
  );

  const driverKey = `${driverPosition.lat.toFixed(5)},${driverPosition.lng.toFixed(5)}`;

  // Reverse geocode driver location when driverPosition changes
  useEffect(() => {
    if (skipNextReverseGeocodeKeyRef.current === driverKey) {
      skipNextReverseGeocodeKeyRef.current = null;
      return;
    }

    const seq = ++geocodeSeqRef.current;
    setIsGeocoding(true);

    const geocoder = new geocodingLib.Geocoder();
    geocoder
      .geocode({ location: driverPosition })
      .then((response) => {
        if (seq !== geocodeSeqRef.current) return;
        const first = response.results?.[0];
        if (first?.formatted_address) {
          setDriverAddress(first.formatted_address);
        } else {
          setDriverAddress(`Pinned (${formatCoordinates(driverPosition)})`);
        }
      })
      .catch((err) => {
        if (seq !== geocodeSeqRef.current) return;
        console.warn('Reverse geocoding failed:', err);
        setDriverAddress(`Pinned (${formatCoordinates(driverPosition)})`);
      })
      .finally(() => {
        if (seq === geocodeSeqRef.current) {
          setIsGeocoding(false);
        }
      });
  }, [driverKey, driverPosition, geocodingLib]);

  // Discover nearby EV stations & auto repair providers, then rank by live driving ETA via RouteMatrix
  useEffect(() => {
    const searchKey = `${driverKey}|${radiusKm}`;
    if (failedSearchKeysRef.current.has(searchKey)) {
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    setErrorMessage(null);

    const runSearch = (): Promise<ProviderItem[]> => {
      const existing = inFlightSearchRef.current.get(searchKey);
      if (existing) return existing;

      const promise = (async () => {
        const radiusMeters = radiusKm * 1000;
        const evPromise = placesLib.Place.searchNearby({
          fields: PLACE_FIELDS,
          locationRestriction: {
            center: driverPosition,
            radius: radiusMeters,
          },
          includedPrimaryTypes: ['electric_vehicle_charging_station'],
          maxResultCount: 10,
          rankPreference: placesLib.SearchNearbyRankPreference.DISTANCE,
        });

        const repairPromise = placesLib.Place.searchNearby({
          fields: PLACE_FIELDS,
          locationRestriction: {
            center: driverPosition,
            radius: radiusMeters,
          },
          includedPrimaryTypes: ['car_repair'],
          maxResultCount: 10,
          rankPreference: placesLib.SearchNearbyRankPreference.DISTANCE,
        });

        const [evSettled, repairSettled] = await Promise.allSettled([
          evPromise,
          repairPromise,
        ]);

        const rawPlaces: google.maps.places.Place[] = [];
        if (evSettled.status === 'fulfilled') {
          rawPlaces.push(...(evSettled.value.places ?? []));
        }
        if (repairSettled.status === 'fulfilled') {
          rawPlaces.push(...(repairSettled.value.places ?? []));
        }

        // Text search fallback if both nearby queries returned zero places
        if (rawPlaces.length === 0) {
          const [evText, repairText] = await Promise.allSettled([
            placesLib.Place.searchByText({
              fields: PLACE_FIELDS,
              textQuery: 'EV fast charging station',
              locationBias: {
                center: driverPosition,
                radius: radiusMeters,
              },
              maxResultCount: 8,
            }),
            placesLib.Place.searchByText({
              fields: PLACE_FIELDS,
              textQuery: 'auto repair roadside mechanic',
              locationBias: {
                center: driverPosition,
                radius: radiusMeters,
              },
              maxResultCount: 8,
            }),
          ]);
          if (evText.status === 'fulfilled') {
            rawPlaces.push(...(evText.value.places ?? []));
          }
          if (repairText.status === 'fulfilled') {
            rawPlaces.push(...(repairText.value.places ?? []));
          }
        }

        const deduped = new Map<string, ProviderItem>();
        for (const place of rawPlaces) {
          const item = mapPlaceToProvider(place, driverPosition);
          if (!item) continue;
          if (!deduped.has(item.id)) {
            deduped.set(item.id, item);
          }
        }

        const items = Array.from(deduped.values());
        if (items.length === 0) {
          return [];
        }

        // Rank by live driving ETA using Routes API RouteMatrix
        try {
          const { matrix } = await routesLib.RouteMatrix.computeRouteMatrix({
            origins: [driverPosition],
            destinations: items.map((item) => item.location),
            travelMode: 'DRIVING',
            routingPreference: 'TRAFFIC_AWARE',
            units: coreLib.UnitSystem.METRIC,
            fields: ['distanceMeters', 'durationMillis', 'condition'],
            internalUsageAttributionIds: ATTRIBUTION_IDS,
          });

          const rowItems = matrix?.rows?.[0]?.items ?? [];
          for (let i = 0; i < items.length; i += 1) {
            const cell = rowItems[i];
            if (cell && cell.condition === 'ROUTE_EXISTS') {
              items[i].distanceMeters =
                typeof cell.distanceMeters === 'number'
                  ? cell.distanceMeters
                  : null;
              items[i].durationMillis =
                typeof cell.durationMillis === 'number' &&
                Number.isFinite(cell.durationMillis)
                  ? cell.durationMillis
                  : null;
            }
          }
        } catch (matrixErr) {
          console.warn(
            'RouteMatrix ETA ranking unavailable; falling back to straight-line distance:',
            matrixErr,
          );
        }

        items.sort((a, b) => {
          const etaA = a.durationMillis ?? Number.MAX_SAFE_INTEGER;
          const etaB = b.durationMillis ?? Number.MAX_SAFE_INTEGER;
          if (etaA !== etaB) return etaA - etaB;
          return a.straightLineMeters - b.straightLineMeters;
        });

        return items;
      })().finally(() => {
        inFlightSearchRef.current.delete(searchKey);
      });

      inFlightSearchRef.current.set(searchKey, promise);
      return promise;
    };

    runSearch()
      .then((items) => {
        if (cancelled) return;
        setAllProviders(items);
      })
      .catch((err) => {
        if (cancelled) return;
        failedSearchKeysRef.current.add(searchKey);
        console.error('Failed to search nearby providers:', err);
        setErrorMessage(
          'Unable to load nearby EV stations or auto repair providers. Check your API key and enabled APIs.',
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsSearching(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [coreLib, driverKey, driverPosition, placesLib, radiusKm, routesLib]);

  const filteredProviders = useMemo(() => {
    if (categoryFilter === 'all') return allProviders;
    return allProviders.filter((p) => p.category === categoryFilter);
  }, [allProviders, categoryFilter]);

  const handleDriverLocationChange = useCallback(
    (newPos: google.maps.LatLngLiteral, resolvedAddress?: string) => {
      const nextKey = `${newPos.lat.toFixed(5)},${newPos.lng.toFixed(5)}`;
      if (resolvedAddress) {
        skipNextReverseGeocodeKeyRef.current = nextKey;
        setDriverAddress(resolvedAddress);
        setIsGeocoding(false);
      } else {
        skipNextReverseGeocodeKeyRef.current = null;
      }
      setDriverPosition(newPos);
      setActiveRoute(null);
      setSelectedProviderId(null);
    },
    [],
  );

  const handleUseMapCenter = useCallback(() => {
    const center = mapCenterGetterRef.current();
    if (center) {
      handleDriverLocationChange(center);
    }
  }, [handleDriverLocationChange]);

  const handleSelectProvider = useCallback((provider: ProviderItem) => {
    setSelectedProviderId(provider.id);
  }, []);

  const handleClearRoute = useCallback(() => {
    setActiveRoute(null);
  }, []);

  const handleRouteToProvider = useCallback(
    async (provider: ProviderItem) => {
      setSelectedProviderId(provider.id);
      setIsRouting(true);
      setErrorMessage(null);

      try {
        const { routes } = await routesLib.Route.computeRoutes({
          origin: driverPosition,
          destination: provider.location,
          travelMode: 'DRIVING',
          routingPreference: 'TRAFFIC_AWARE',
          fields: [
            'path',
            'distanceMeters',
            'durationMillis',
            'legs',
            'viewport',
            'localizedValues',
          ],
          internalUsageAttributionIds: ATTRIBUTION_IDS,
        });

        const route = routes?.[0];
        if (!route) {
          setErrorMessage(
            `No drivable dispatch route was returned for ${provider.name}.`,
          );
          return;
        }

        const pathPoints: google.maps.LatLngLiteral[] = (route.path ?? [])
          .map((pt) => toLatLngLiteral(pt))
          .filter((pt): pt is google.maps.LatLngLiteral => pt !== null);

        const rawSteps = route.legs?.[0]?.steps ?? [];
        const steps: RouteStepItem[] = rawSteps.map((step, idx) => ({
          index: idx + 1,
          instructions:
            step.instructions || formatManeuverLabel(step.maneuver),
          maneuver: step.maneuver ?? null,
          distanceMeters: step.distanceMeters ?? 0,
          durationText:
            step.localizedValues?.staticDuration ??
            formatDurationMillis(step.staticDurationMillis),
        }));

        const distanceMeters =
          route.distanceMeters ??
          provider.distanceMeters ??
          provider.straightLineMeters;
        const durationMillis =
          route.durationMillis ?? provider.durationMillis ?? 0;

        setActiveRoute({
          providerId: provider.id,
          providerName: provider.name,
          providerCategory: provider.category,
          providerAddress: provider.address,
          googleMapsUri: provider.googleMapsUri,
          distanceMeters,
          durationMillis,
          distanceText:
            route.localizedValues?.distance ??
            formatDistanceMeters(distanceMeters),
          durationText:
            route.localizedValues?.duration ??
            formatDurationMillis(durationMillis),
          steps,
          path: pathPoints,
          viewport: route.viewport ?? null,
          routeInstance: route,
        });
      } catch (err) {
        console.error('Failed to compute dispatch route:', err);
        setErrorMessage(
          `Could not calculate driving route to ${provider.name}.`,
        );
      } finally {
        setIsRouting(false);
      }
    },
    [driverPosition, routesLib],
  );

  return (
    <div className="dispatch-shell">
      <DispatchHeader
        driverPosition={driverPosition}
        driverAddress={driverAddress}
        isGeocoding={isGeocoding}
        onSelectDriverLocation={handleDriverLocationChange}
        onUseMapCenter={handleUseMapCenter}
      />

      <main className="dispatch-workspace">
        <DispatchSidebar
          providers={filteredProviders}
          totalDiscovered={allProviders.length}
          categoryFilter={categoryFilter}
          radiusKm={radiusKm}
          selectedProviderId={selectedProviderId}
          activeRoute={activeRoute}
          isSearching={isSearching}
          isRouting={isRouting}
          errorMessage={errorMessage}
          onCategoryChange={setCategoryFilter}
          onRadiusChange={setRadiusKm}
          onSelectProvider={handleSelectProvider}
          onRouteToProvider={handleRouteToProvider}
          onClearRoute={handleClearRoute}
        />

        <DispatchMap
          driverPosition={driverPosition}
          radiusKm={radiusKm}
          providers={filteredProviders}
          selectedProviderId={selectedProviderId}
          activeRoute={activeRoute}
          onDriverLocationChange={handleDriverLocationChange}
          onSelectProvider={handleSelectProvider}
          onRouteToProvider={handleRouteToProvider}
          registerMapCenterGetter={registerMapCenterGetter}
        />
      </main>
    </div>
  );
}
