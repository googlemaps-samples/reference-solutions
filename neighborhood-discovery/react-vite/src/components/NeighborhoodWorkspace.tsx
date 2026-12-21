import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import {
  ATTRIBUTION_IDS,
  DETAIL_FIELDS,
  DISCOVERY_FIELDS,
  INITIAL_CENTER,
  INITIAL_ZOOM,
  NEIGHBORHOOD_PRESETS,
  ORDERED_CATEGORIES,
  SEARCH_RADIUS_METERS,
} from '../constants/london';
import type {
  CategoryFilter,
  CommunitySpot,
  InspectorState,
  NormalizedPlace,
} from '../types/neighborhood';
import { normalizePlace } from '../utils/placesFormat';
import { ComparisonPanel } from './ComparisonPanel';
import { DirectorySidebar } from './DirectorySidebar';
import { HeaderBar } from './HeaderBar';
import { InspectorDrawer } from './InspectorDrawer';
import { NeighborhoodMap, type CameraFocusTarget } from './NeighborhoodMap';

export function NeighborhoodWorkspace() {
  const placesLib = useMapsLibrary('places');
  const geocodingLib = useMapsLibrary('geocoding');

  const [activePresetId, setActivePresetId] = useState<string>(
    NEIGHBORHOOD_PRESETS[0].id,
  );
  const [activeNeighborhoodLabel, setActiveNeighborhoodLabel] = useState<string>(
    NEIGHBORHOOD_PRESETS[0].label,
  );
  const [searchCenter, setSearchCenter] =
    useState<google.maps.LatLngLiteral>(INITIAL_CENTER);
  const [focusTarget, setFocusTarget] = useState<CameraFocusTarget | null>(null);
  const focusSeqRef = useRef(0);

  const [places, setPlaces] = useState<NormalizedPlace[]>([]);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [activeTextQuery, setActiveTextQuery] = useState<string>('');
  const [isLoadingPlaces, setIsLoadingPlaces] = useState<boolean>(true);
  const [placesError, setPlacesError] = useState<string | null>(null);

  const [showRadiusCircle, setShowRadiusCircle] = useState<boolean>(true);
  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);

  const [inspector, setInspector] = useState<InspectorState>({ mode: 'closed' });
  const [isLoadingDetails, setIsLoadingDetails] = useState<boolean>(false);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isComparisonOpen, setIsComparisonOpen] = useState<boolean>(false);
  const [communitySpots, setCommunitySpots] = useState<CommunitySpot[]>([]);

  const nearbyInFlightRef = useRef<
    Map<string, Promise<NormalizedPlace[]>>
  >(new Map());
  const detailsInFlightRef = useRef<Set<string>>(new Set());

  const bumpCameraFocus = useCallback(
    (position: google.maps.LatLngLiteral, zoom?: number) => {
      focusSeqRef.current += 1;
      setFocusTarget({ position, zoom, seq: focusSeqRef.current });
    },
    [],
  );

  const runNearbyDiscovery = useCallback(
    async (lat: number, lng: number) => {
      const cacheKey = `${lat.toFixed(5)},${lng.toFixed(5)}`;
      let pending = nearbyInFlightRef.current.get(cacheKey);
      if (!pending) {
        pending = (async () => {
          const settled = await Promise.allSettled(
            ORDERED_CATEGORIES.map(async (cat) => {
              const { places: rawPlaces } = await placesLib.Place.searchNearby({
                fields: DISCOVERY_FIELDS,
                locationRestriction: {
                  center: { lat, lng },
                  radius: SEARCH_RADIUS_METERS,
                },
                includedPrimaryTypes: [cat],
                maxResultCount: 7,
                language: 'en-GB',
                internalUsageAttributionIds: ATTRIBUTION_IDS,
              });
              return rawPlaces
                .map((p) => normalizePlace(p, cat, false))
                .filter((p): p is NormalizedPlace => p !== null);
            }),
          );

          const merged: NormalizedPlace[] = [];
          const seen = new Set<string>();
          let succeededCount = 0;
          let firstError: unknown = null;

          for (const outcome of settled) {
            if (outcome.status === 'fulfilled') {
              succeededCount += 1;
              for (const item of outcome.value) {
                if (!seen.has(item.id)) {
                  seen.add(item.id);
                  merged.push(item);
                }
              }
            } else if (!firstError) {
              firstError = outcome.reason;
            }
          }

          if (succeededCount === 0 && firstError) {
            throw firstError;
          }

          merged.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
          return merged;
        })();

        nearbyInFlightRef.current.set(cacheKey, pending);
      }

      setIsLoadingPlaces(true);
      setPlacesError(null);
      try {
        const discovered = await pending;
        setPlaces(discovered);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to fetch nearby places from Places API (New).';
        setPlacesError(msg);
      } finally {
        nearbyInFlightRef.current.delete(cacheKey);
        setIsLoadingPlaces(false);
      }
    },
    [placesLib],
  );

  const centerLat = searchCenter.lat;
  const centerLng = searchCenter.lng;

  useEffect(() => {
    if (activeTextQuery) {
      return;
    }
    void runNearbyDiscovery(centerLat, centerLng);
  }, [centerLat, centerLng, activeTextQuery, runNearbyDiscovery]);

  const enrichPlaceDetails = useCallback(
    async (placeId: string) => {
      if (detailsInFlightRef.current.has(placeId)) return;
      const existing = places.find((p) => p.id === placeId);
      if (!existing || existing.detailsLoaded) return;

      detailsInFlightRef.current.add(placeId);
      setIsLoadingDetails(true);
      try {
        await existing.placeInstance.fetchFields({
          fields: DETAIL_FIELDS,
        });
        const enriched = normalizePlace(
          existing.placeInstance,
          existing.category,
          true,
        );
        if (enriched) {
          setPlaces((prev) =>
            prev.map((item) => (item.id === placeId ? enriched : item)),
          );
        }
      } catch (err) {
        console.error('Place.fetchFields error:', err);
      } finally {
        detailsInFlightRef.current.delete(placeId);
        setIsLoadingDetails(false);
      }
    },
    [places],
  );

  const handleInspectPlace = useCallback(
    (placeId: string) => {
      setInspector({ mode: 'place', placeId });
      const target = places.find((p) => p.id === placeId);
      if (target) {
        bumpCameraFocus(target.position);
      }
      void enrichPlaceDetails(placeId);
    },
    [bumpCameraFocus, enrichPlaceDetails, places],
  );

  const handleToggleCompare = useCallback(
    (placeId: string) => {
      setCompareIds((prev) => {
        if (prev.includes(placeId)) {
          return prev.filter((id) => id !== placeId);
        }
        if (prev.length >= 3) {
          return prev;
        }
        const next = [...prev, placeId];
        if (next.length >= 1) {
          setIsComparisonOpen(true);
        }
        return next;
      });
      void enrichPlaceDetails(placeId);
    },
    [enrichPlaceDetails],
  );

  const handleSearchTextInRadius = useCallback(
    async (query: string) => {
      setActiveTextQuery(query);
      setIsLoadingPlaces(true);
      setPlacesError(null);
      try {
        const { places: rawPlaces } = await placesLib.Place.searchByText({
          textQuery: query,
          fields: DISCOVERY_FIELDS,
          locationBias: {
            center: searchCenter,
            radius: SEARCH_RADIUS_METERS,
          },
          maxResultCount: 16,
          language: 'en-GB',
          region: 'gb',
          internalUsageAttributionIds: ATTRIBUTION_IDS,
        });
        const normalized = rawPlaces
          .map((p) => normalizePlace(p, undefined, false))
          .filter((p): p is NormalizedPlace => p !== null);
        setPlaces(normalized);
        setActiveCategory('all');
      } catch (err) {
        setPlacesError(
          err instanceof Error
            ? err.message
            : 'Text search failed. Please verify your API key and Places API (New).',
        );
      } finally {
        setIsLoadingPlaces(false);
      }
    },
    [placesLib, searchCenter],
  );

  const handleClearTextSearch = useCallback(() => {
    setActiveTextQuery('');
  }, []);

  const moveNeighborhoodCenter = useCallback(
    (
      center: google.maps.LatLngLiteral,
      label: string,
      presetId = 'custom',
      zoom = INITIAL_ZOOM,
    ) => {
      setActivePresetId(presetId);
      setActiveNeighborhoodLabel(label);
      setActiveTextQuery('');
      setActiveCategory('all');
      setSearchCenter(center);
      bumpCameraFocus(center, zoom);
    },
    [bumpCameraFocus],
  );

  const handleSelectAutocompletePlace = useCallback(
    (place: google.maps.places.Place) => {
      const loc = place.location;
      if (!loc) return;
      const center = { lat: loc.lat(), lng: loc.lng() };
      const label =
        place.displayName ||
        place.formattedAddress?.split(',')[0] ||
        'Selected Location';
      moveNeighborhoodCenter(center, label, 'custom', 14);
    },
    [moveNeighborhoodCenter],
  );

  const handleGeocodeAddress = useCallback(
    async (addressQuery: string) => {
      setIsGeocoding(true);
      setPlacesError(null);
      try {
        const geocoder = new geocodingLib.Geocoder();
        const response = await geocoder.geocode({
          address: addressQuery,
          region: 'GB',
        });
        const first = response.results?.[0];
        if (!first?.geometry?.location) {
          setPlacesError(`No geocoding match found for "${addressQuery}".`);
          return;
        }
        const center = {
          lat: first.geometry.location.lat(),
          lng: first.geometry.location.lng(),
        };
        const label =
          first.formatted_address?.split(',')[0] || addressQuery;
        moveNeighborhoodCenter(center, label, 'custom', 14);
      } catch (err) {
        setPlacesError(
          err instanceof Error
            ? err.message
            : 'Geocoding failed. Check Geocoding API enablement.',
        );
      } finally {
        setIsGeocoding(false);
      }
    },
    [geocodingLib, moveNeighborhoodCenter],
  );

  const handleSelectPreset = useCallback(
    (presetId: string) => {
      const preset = NEIGHBORHOOD_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      moveNeighborhoodCenter(
        { lat: preset.center.lat, lng: preset.center.lng },
        preset.label,
        preset.id,
        INITIAL_ZOOM,
      );
    },
    [moveNeighborhoodCenter],
  );

  const handleMapClick = useCallback(
    async (position: google.maps.LatLngLiteral) => {
      setInspector({
        mode: 'reverse-geocode',
        loading: true,
        error: null,
        result: null,
        pendingPosition: position,
      });

      try {
        const geocoder = new geocodingLib.Geocoder();
        const response = await geocoder.geocode({ location: position });
        const best = response.results?.[0];
        if (!best) {
          setInspector({
            mode: 'reverse-geocode',
            loading: false,
            error: 'No street address returned for this coordinate.',
            result: null,
            pendingPosition: position,
          });
          return;
        }

        const components = best.address_components ?? [];
        const neighborhoodComp = components.find(
          (c) =>
            c.types.includes('neighborhood') ||
            c.types.includes('sublocality') ||
            c.types.includes('postal_town'),
        );
        const postalComp = components.find((c) =>
          c.types.includes('postal_code'),
        );

        setInspector({
          mode: 'reverse-geocode',
          loading: false,
          error: null,
          pendingPosition: position,
          result: {
            position,
            formattedAddress: best.formatted_address,
            placeId: best.place_id ?? null,
            neighborhood: neighborhoodComp?.long_name ?? null,
            postalCode: postalComp?.long_name ?? null,
            plusCode:
              best.plus_code?.compound_code ??
              best.plus_code?.global_code ??
              null,
          },
        });
      } catch (err) {
        setInspector({
          mode: 'reverse-geocode',
          loading: false,
          error:
            err instanceof Error
              ? err.message
              : 'Reverse geocoding failed for the clicked location.',
          result: null,
          pendingPosition: position,
        });
      }
    },
    [geocodingLib],
  );

  const handleSaveCommunitySpot = useCallback(
    (payload: {
      name: string;
      note: string;
      category: string;
      position: google.maps.LatLngLiteral;
      formattedAddress: string;
    }) => {
      const spot: CommunitySpot = {
        id: `spot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: payload.name,
        note: payload.note,
        category: payload.category,
        position: payload.position,
        formattedAddress: payload.formattedAddress,
        createdAt: new Date().toISOString(),
      };
      setCommunitySpots((prev) => [spot, ...prev]);
      setInspector({ mode: 'closed' });
      bumpCameraFocus(spot.position, 15);
    },
    [bumpCameraFocus],
  );

  const handleFocusCommunitySpot = useCallback(
    (spot: CommunitySpot) => {
      bumpCameraFocus(spot.position, 15);
      setInspector({
        mode: 'reverse-geocode',
        loading: false,
        error: null,
        pendingPosition: spot.position,
        result: {
          position: spot.position,
          formattedAddress: spot.formattedAddress,
          placeId: null,
          neighborhood: spot.name,
          postalCode: null,
          plusCode: null,
        },
      });
    },
    [bumpCameraFocus],
  );

  const handleRemoveCommunitySpot = useCallback((spotId: string) => {
    setCommunitySpots((prev) => prev.filter((s) => s.id !== spotId));
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: places.length,
      restaurant: 0,
      cafe: 0,
      museum: 0,
      park: 0,
    };
    for (const p of places) {
      counts[p.category] += 1;
    }
    return counts;
  }, [places]);

  const visiblePlaces = useMemo(() => {
    if (activeCategory === 'all') return places;
    return places.filter((p) => p.category === activeCategory);
  }, [activeCategory, places]);

  const inspectedPlace = useMemo(() => {
    if (inspector.mode !== 'place') return null;
    return places.find((p) => p.id === inspector.placeId) ?? null;
  }, [inspector, places]);

  const comparedPlaces = useMemo(
    () =>
      compareIds
        .map((id) => places.find((p) => p.id === id))
        .filter((p): p is NormalizedPlace => Boolean(p)),
    [compareIds, places],
  );

  const reverseGeocodePosition =
    inspector.mode === 'reverse-geocode' ? inspector.pendingPosition : null;

  return (
    <div className="app-shell">
      <HeaderBar
        activePresetId={activePresetId}
        activeNeighborhoodLabel={activeNeighborhoodLabel}
        showRadiusCircle={showRadiusCircle}
        compareCount={compareIds.length}
        isComparisonOpen={isComparisonOpen}
        isGeocoding={isGeocoding}
        onSelectAutocompletePlace={handleSelectAutocompletePlace}
        onGeocodeAddress={handleGeocodeAddress}
        onSelectPreset={handleSelectPreset}
        onToggleRadiusCircle={() => setShowRadiusCircle((v) => !v)}
        onToggleComparison={() => setIsComparisonOpen((v) => !v)}
      />

      <main className="workspace">
        <DirectorySidebar
          places={visiblePlaces}
          allLoadedCount={places.length}
          categoryCounts={categoryCounts}
          activeCategory={activeCategory}
          activeNeighborhoodLabel={activeNeighborhoodLabel}
          searchCenter={searchCenter}
          selectedPlaceId={
            inspector.mode === 'place' ? inspector.placeId : null
          }
          compareIds={compareIds}
          communitySpots={communitySpots}
          isLoadingPlaces={isLoadingPlaces}
          placesError={placesError}
          activeTextQuery={activeTextQuery}
          onSelectCategory={setActiveCategory}
          onSearchTextInRadius={handleSearchTextInRadius}
          onClearTextSearch={handleClearTextSearch}
          onInspectPlace={handleInspectPlace}
          onToggleCompare={handleToggleCompare}
          onFocusCommunitySpot={handleFocusCommunitySpot}
          onRemoveCommunitySpot={handleRemoveCommunitySpot}
        />

        <section className="map-stage" aria-label="Interactive Map & Comparison Stage">
          <div className="map-stage__canvas">
            <NeighborhoodMap
              searchCenter={searchCenter}
              focusTarget={focusTarget}
              places={visiblePlaces}
              selectedPlaceId={
                inspector.mode === 'place' ? inspector.placeId : null
              }
              compareIds={compareIds}
              communitySpots={communitySpots}
              reverseGeocodePosition={reverseGeocodePosition}
              showRadiusCircle={showRadiusCircle}
              onSelectPlace={handleInspectPlace}
              onSelectCommunitySpot={handleFocusCommunitySpot}
              onMapClick={handleMapClick}
            />

            <InspectorDrawer
              inspector={inspector}
              place={inspectedPlace}
              isLoadingDetails={isLoadingDetails}
              isCompared={
                inspectedPlace ? compareIds.includes(inspectedPlace.id) : false
              }
              compareFull={compareIds.length >= 3}
              searchCenter={searchCenter}
              onClose={() => setInspector({ mode: 'closed' })}
              onToggleCompare={handleToggleCompare}
              onSaveCommunitySpot={handleSaveCommunitySpot}
              onSearchFromCoordinates={(center, label) => {
                moveNeighborhoodCenter(center, label, 'custom', 14);
                setInspector({ mode: 'closed' });
              }}
            />
          </div>

          <ComparisonPanel
            isOpen={isComparisonOpen}
            places={comparedPlaces}
            searchCenter={searchCenter}
            onClose={() => setIsComparisonOpen(false)}
            onInspectPlace={handleInspectPlace}
            onRemovePlace={(id) =>
              setCompareIds((prev) => prev.filter((item) => item !== id))
            }
            onClearAll={() => setCompareIds([])}
          />
        </section>
      </main>
    </div>
  );
}
