'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapsLibraryLoader } from '@googlemaps/react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import {
  INITIAL_CENTER,
  INITIAL_ZOOM,
  LONDON_PRESETS,
  MAPS_LIBRARIES,
  SEARCH_RADIUS_METERS,
} from '@/lib/constants';
import { ComparisonPanel } from '@/components/ComparisonPanel';
import { DirectorySidebar } from '@/components/DirectorySidebar';
import { MapsErrorBoundary } from '@/components/MapsErrorBoundary';
import { NeighborhoodHeader } from '@/components/NeighborhoodHeader';
import {
  type CameraCommand,
  NeighborhoodMap,
} from '@/components/NeighborhoodMap';
import { PlaceDetailsDrawer } from '@/components/PlaceDetailsDrawer';
import type {
  CommunitySpot,
  CoreCategory,
  GeocodeResult,
  LatLngPoint,
  NeighborhoodPreset,
  NormalizedPlace,
  PlaceCategory,
} from '@/types/neighborhood';

interface NeighborhoodDiscoveryAppProps {
  hasPublicApiKey: boolean;
}

export function NeighborhoodDiscoveryApp({
  hasPublicApiKey,
}: NeighborhoodDiscoveryAppProps) {
  const [activePresetId, setActivePresetId] = useState<string>(
    LONDON_PRESETS[0].id
  );
  const [activeNeighborhoodLabel, setActiveNeighborhoodLabel] = useState<string>(
    LONDON_PRESETS[0].name
  );
  const [searchCenter, setSearchCenter] = useState<LatLngPoint>(INITIAL_CENTER);
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const cameraSeqRef = useRef(0);

  const [places, setPlaces] = useState<NormalizedPlace[]>([]);
  const [activeCategory, setActiveCategory] = useState<PlaceCategory>('all');
  const [textQuery, setTextQuery] = useState<string>('');
  const [isLoadingPlaces, setIsLoadingPlaces] = useState<boolean>(false);
  const [placesError, setPlacesError] = useState<string | null>(null);

  const [showRadiusCircle, setShowRadiusCircle] = useState<boolean>(true);
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState<boolean>(true);

  const [selectedPlace, setSelectedPlace] = useState<NormalizedPlace | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState<boolean>(false);
  const detailsCacheRef = useRef<Map<string, NormalizedPlace>>(new Map());

  const [comparedPlaces, setComparedPlaces] = useState<NormalizedPlace[]>([]);
  const [isComparisonOpen, setIsComparisonOpen] = useState<boolean>(false);

  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);
  const [reverseGeocodeState, setReverseGeocodeState] = useState<{
    location: LatLngPoint;
    isLoading: boolean;
    result: GeocodeResult | null;
    error: string | null;
  } | null>(null);

  const [communitySpots, setCommunitySpots] = useState<CommunitySpot[]>([]);
  const [selectedCommunitySpot, setSelectedCommunitySpot] =
    useState<CommunitySpot | null>(null);

  const fetchedCategoriesForCenterRef = useRef<Set<string>>(new Set());
  const inFlightNearbyKeyRef = useRef<string | null>(null);

  const moveCamera = useCallback((center: LatLngPoint, zoom?: number) => {
    cameraSeqRef.current += 1;
    setCameraCommand({
      center,
      zoom,
      seq: cameraSeqRef.current,
    });
  }, []);

  const fetchNearby = useCallback(
    async (
      center: LatLngPoint,
      category: PlaceCategory,
      mergeResults = false
    ) => {
      const requestKey = `${center.lat.toFixed(4)},${center.lng.toFixed(4)}:${category}`;
      if (inFlightNearbyKeyRef.current === requestKey) {
        return;
      }
      inFlightNearbyKeyRef.current = requestKey;
      setIsLoadingPlaces(true);
      setPlacesError(null);

      try {
        const res = await fetch('/api/places/nearby', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lat: center.lat,
            lng: center.lng,
            radiusMeters: SEARCH_RADIUS_METERS,
            category,
          }),
        });
        const data = (await res.json()) as {
          places?: NormalizedPlace[];
          error?: string;
        };

        if (!res.ok) {
          setPlacesError(data.error ?? 'Failed to load nearby places.');
          if (!mergeResults) {
            setPlaces([]);
          }
          return;
        }

        const incoming = Array.isArray(data.places) ? data.places : [];
        fetchedCategoriesForCenterRef.current.add(requestKey);

        if (mergeResults) {
          setPlaces((prev) => {
            const byId = new Map<string, NormalizedPlace>();
            for (const p of prev) byId.set(p.id, p);
            for (const p of incoming) {
              const cached = detailsCacheRef.current.get(p.id);
              byId.set(p.id, cached ?? p);
            }
            return Array.from(byId.values());
          });
        } else {
          setPlaces(
            incoming.map((p) => detailsCacheRef.current.get(p.id) ?? p)
          );
        }
      } catch (err) {
        setPlacesError(
          err instanceof Error ? err.message : 'Network error loading places.'
        );
      } finally {
        if (inFlightNearbyKeyRef.current === requestKey) {
          inFlightNearbyKeyRef.current = null;
        }
        setIsLoadingPlaces(false);
      }
    },
    []
  );

  // Initial Central London seed load (runs once on mount)
  useEffect(() => {
    void fetchNearby(INITIAL_CENTER, 'all', false);
  }, [fetchNearby]);

  const handleSelectPreset = useCallback(
    (preset: NeighborhoodPreset) => {
      fetchedCategoriesForCenterRef.current.clear();
      setActivePresetId(preset.id);
      setActiveNeighborhoodLabel(preset.name);
      setSearchCenter(preset.center);
      setTextQuery('');
      setSelectedPlace(null);
      setSelectedCommunitySpot(null);
      setReverseGeocodeState(null);
      moveCamera(preset.center, preset.zoom);
      void fetchNearby(preset.center, 'all', false);
    },
    [fetchNearby, moveCamera]
  );

  const handleAutocompleteSelect = useCallback(
    (location: LatLngPoint, label: string) => {
      fetchedCategoriesForCenterRef.current.clear();
      setActivePresetId('custom');
      setActiveNeighborhoodLabel(label);
      setSearchCenter(location);
      setTextQuery('');
      setSelectedPlace(null);
      setSelectedCommunitySpot(null);
      setReverseGeocodeState(null);
      moveCamera(location, 14);
      void fetchNearby(location, activeCategory, false);
    },
    [activeCategory, fetchNearby, moveCamera]
  );

  const handleGeocodeAddress = useCallback(
    async (address: string) => {
      setIsGeocoding(true);
      setPlacesError(null);
      try {
        const res = await fetch(
          `/api/geocode?address=${encodeURIComponent(address)}`
        );
        const data = (await res.json()) as {
          results?: GeocodeResult[];
          error?: string;
        };

        if (!res.ok || !data.results || data.results.length === 0) {
          setPlacesError(
            data.error ?? `No London coordinates found for "${address}".`
          );
          return;
        }

        const top = data.results[0];
        fetchedCategoriesForCenterRef.current.clear();
        setActivePresetId('custom');
        setActiveNeighborhoodLabel(top.formatted_address);
        setSearchCenter(top.location);
        setTextQuery('');
        setSelectedPlace(null);
        setSelectedCommunitySpot(null);
        setReverseGeocodeState({
          location: top.location,
          isLoading: false,
          result: top,
          error: null,
        });
        moveCamera(top.location, 14);
        void fetchNearby(top.location, activeCategory, false);
      } catch (err) {
        setPlacesError(
          err instanceof Error ? err.message : 'Geocoding request failed.'
        );
      } finally {
        setIsGeocoding(false);
      }
    },
    [activeCategory, fetchNearby, moveCamera]
  );

  const handleCategoryChange = useCallback(
    (category: PlaceCategory) => {
      setActiveCategory(category);
      if (textQuery) return;
      if (category !== 'all') {
        const key = `${searchCenter.lat.toFixed(4)},${searchCenter.lng.toFixed(4)}:${category}`;
        if (!fetchedCategoriesForCenterRef.current.has(key)) {
          void fetchNearby(searchCenter, category, true);
        }
      }
    },
    [fetchNearby, searchCenter, textQuery]
  );

  const handleTextSearch = useCallback(
    async (query: string) => {
      setTextQuery(query);
      setIsLoadingPlaces(true);
      setPlacesError(null);
      try {
        const res = await fetch('/api/places/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query,
            lat: searchCenter.lat,
            lng: searchCenter.lng,
            radiusMeters: SEARCH_RADIUS_METERS,
            category: activeCategory,
          }),
        });
        const data = (await res.json()) as {
          places?: NormalizedPlace[];
          error?: string;
        };
        if (!res.ok) {
          setPlacesError(data.error ?? 'Text search failed.');
          return;
        }
        setPlaces(Array.isArray(data.places) ? data.places : []);
      } catch (err) {
        setPlacesError(
          err instanceof Error ? err.message : 'Text search failed.'
        );
      } finally {
        setIsLoadingPlaces(false);
      }
    },
    [activeCategory, searchCenter.lat, searchCenter.lng]
  );

  const handleClearTextSearch = useCallback(() => {
    setTextQuery('');
    void fetchNearby(searchCenter, 'all', false);
  }, [fetchNearby, searchCenter]);

  const handleSelectPlace = useCallback(
    async (place: NormalizedPlace) => {
      setReverseGeocodeState(null);
      setSelectedCommunitySpot(null);

      const cached = detailsCacheRef.current.get(place.id);
      setSelectedPlace(cached ?? place);
      moveCamera(place.location);

      if (cached?.detailsLoaded) {
        return;
      }

      setIsLoadingDetails(true);
      try {
        const res = await fetch(
          `/api/places/details?placeId=${encodeURIComponent(place.id)}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { place?: NormalizedPlace };
        if (data.place) {
          const enriched: NormalizedPlace = {
            ...data.place,
            category: place.category,
          };
          detailsCacheRef.current.set(place.id, enriched);
          setSelectedPlace((curr) => (curr?.id === place.id ? enriched : curr));
          setPlaces((prev) =>
            prev.map((p) => (p.id === place.id ? enriched : p))
          );
          setComparedPlaces((prev) =>
            prev.map((p) => (p.id === place.id ? enriched : p))
          );
        }
      } catch {
        // Keep initial place summary visible if details network call fails
      } finally {
        setIsLoadingDetails(false);
      }
    },
    [moveCamera]
  );

  const handleToggleCompare = useCallback((place: NormalizedPlace) => {
    setComparedPlaces((prev) => {
      const exists = prev.some((p) => p.id === place.id);
      if (exists) {
        return prev.filter((p) => p.id !== place.id);
      }
      if (prev.length >= 3) {
        return prev;
      }
      const enriched = detailsCacheRef.current.get(place.id) ?? place;
      return [...prev, enriched];
    });
  }, []);

  const handleMapClick = useCallback(async (location: LatLngPoint) => {
    setSelectedPlace(null);
    setSelectedCommunitySpot(null);
    setReverseGeocodeState({
      location,
      isLoading: true,
      result: null,
      error: null,
    });

    try {
      const res = await fetch(
        `/api/geocode?lat=${encodeURIComponent(location.lat)}&lng=${encodeURIComponent(location.lng)}`
      );
      const data = (await res.json()) as {
        results?: GeocodeResult[];
        error?: string;
      };
      if (!res.ok) {
        setReverseGeocodeState({
          location,
          isLoading: false,
          result: null,
          error: data.error ?? 'Reverse geocoding failed.',
        });
        return;
      }
      setReverseGeocodeState({
        location,
        isLoading: false,
        result: data.results?.[0] ?? null,
        error: null,
      });
    } catch (err) {
      setReverseGeocodeState({
        location,
        isLoading: false,
        result: null,
        error: err instanceof Error ? err.message : 'Reverse geocoding failed.',
      });
    }
  }, []);

  const handleSaveCommunitySpot = useCallback(
    (input: {
      name: string;
      note: string;
      category: CoreCategory;
      address: string;
      location: LatLngPoint;
    }) => {
      const newSpot: CommunitySpot = {
        id: `spot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: input.name,
        note: input.note,
        category: input.category,
        address: input.address,
        location: input.location,
        createdAt: new Date().toISOString(),
      };
      setCommunitySpots((prev) => [newSpot, ...prev]);
      setReverseGeocodeState(null);
      setSelectedCommunitySpot(newSpot);
    },
    []
  );

  const handleSelectCommunitySpot = useCallback(
    (spot: CommunitySpot) => {
      setSelectedPlace(null);
      setReverseGeocodeState(null);
      setSelectedCommunitySpot(spot);
      moveCamera(spot.location, 15);
    },
    [moveCamera]
  );

  const handleDeleteCommunitySpot = useCallback((spotId: string) => {
    setCommunitySpots((prev) => prev.filter((s) => s.id !== spotId));
    setSelectedCommunitySpot((curr) => (curr?.id === spotId ? null : curr));
  }, []);

  const visiblePlaces = useMemo(() => {
    if (activeCategory === 'all') return places;
    return places.filter((p) => p.category === activeCategory);
  }, [activeCategory, places]);

  const comparedIds = useMemo(
    () => comparedPlaces.map((p) => p.id),
    [comparedPlaces]
  );

  const isSelectedCompared = selectedPlace
    ? comparedIds.includes(selectedPlace.id)
    : false;

  const closeDrawer = useCallback(() => {
    setSelectedPlace(null);
    setSelectedCommunitySpot(null);
    setReverseGeocodeState(null);
  }, []);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-50">
      <MapsErrorBoundary>
        <MapsLibraryLoader
          libraries={MAPS_LIBRARIES}
          fallback={
            <div className="flex h-screen w-screen flex-col">
              <div className="h-16 shrink-0 border-b border-slate-200 bg-white px-4 flex items-center">
                <span className="text-sm font-bold text-slate-900">
                  London Local — Loading Google Maps...
                </span>
              </div>
              <div className="flex flex-1 items-center justify-center bg-slate-100 text-xs font-medium text-slate-500">
                Initializing Maps JavaScript API &amp; Central London directory...
              </div>
            </div>
          }
        >
          {!hasPublicApiKey && (
            <div
              role="status"
              className="shrink-0 border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950"
            >
              <strong>API Key Missing:</strong> Set{' '}
              <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in{' '}
              <code>.env.local</code> to enable live Central London Places,
              Maps, and Geocoding.
            </div>
          )}

          <NeighborhoodHeader
            activePresetId={activePresetId}
            showRadiusCircle={showRadiusCircle}
            compareCount={comparedPlaces.length}
            isComparisonOpen={isComparisonOpen}
            isGeocoding={isGeocoding}
            onSelectPreset={handleSelectPreset}
            onAutocompleteSelect={handleAutocompleteSelect}
            onGeocodeAddress={handleGeocodeAddress}
            onToggleRadiusCircle={() => setShowRadiusCircle((v) => !v)}
            onToggleComparison={() => setIsComparisonOpen((v) => !v)}
          />

          <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
            {/* Sidebar (desktop always visible, mobile toggleable) */}
            <div
              className={`${
                isSidebarOpenMobile ? 'flex h-[45%] lg:h-full' : 'hidden lg:flex lg:h-full'
              } min-h-0 shrink-0 overflow-hidden`}
            >
              <DirectorySidebar
                places={visiblePlaces}
                communitySpots={communitySpots}
                activeCategory={activeCategory}
                activeNeighborhoodLabel={activeNeighborhoodLabel}
                searchCenter={searchCenter}
                selectedPlaceId={selectedPlace?.id ?? null}
                selectedSpotId={selectedCommunitySpot?.id ?? null}
                comparedIds={comparedIds}
                isLoading={isLoadingPlaces}
                errorMessage={placesError}
                textQuery={textQuery}
                onCategoryChange={handleCategoryChange}
                onTextSearch={handleTextSearch}
                onClearTextSearch={handleClearTextSearch}
                onSelectPlace={handleSelectPlace}
                onToggleCompare={handleToggleCompare}
                onSelectCommunitySpot={handleSelectCommunitySpot}
                onDeleteCommunitySpot={handleDeleteCommunitySpot}
              />
            </div>

            {/* Interactive Map Pane */}
            <div className="relative min-h-[360px] min-w-0 flex-1 overflow-hidden">
              {/* Mobile Sidebar Toggle */}
              <button
                type="button"
                onClick={() => setIsSidebarOpenMobile((v) => !v)}
                className="absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-slate-800 shadow-md lg:hidden"
              >
                {isSidebarOpenMobile ? (
                  <>
                    <PanelLeftClose className="h-3.5 w-3.5" />
                    Hide List
                  </>
                ) : (
                  <>
                    <PanelLeftOpen className="h-3.5 w-3.5" />
                    Show List ({visiblePlaces.length})
                  </>
                )}
              </button>

              <NeighborhoodMap
                places={visiblePlaces}
                communitySpots={communitySpots}
                selectedPlaceId={selectedPlace?.id ?? null}
                selectedSpotId={selectedCommunitySpot?.id ?? null}
                comparedIds={comparedIds}
                searchCenter={searchCenter}
                showRadiusCircle={showRadiusCircle}
                inspectorLocation={reverseGeocodeState?.location ?? null}
                inspectorAddress={
                  reverseGeocodeState?.result?.formatted_address ?? ''
                }
                cameraCommand={cameraCommand}
                onSelectPlace={handleSelectPlace}
                onSelectCommunitySpot={handleSelectCommunitySpot}
                onMapClick={handleMapClick}
              />

              <PlaceDetailsDrawer
                selectedPlace={selectedPlace}
                isLoadingDetails={isLoadingDetails}
                isCompared={isSelectedCompared}
                compareFull={comparedIds.length >= 3}
                reverseGeocodeState={reverseGeocodeState}
                selectedCommunitySpot={selectedCommunitySpot}
                onClose={closeDrawer}
                onToggleCompare={handleToggleCompare}
                onSaveCommunitySpot={handleSaveCommunitySpot}
              />

              <ComparisonPanel
                places={comparedPlaces}
                isOpen={isComparisonOpen}
                onClose={() => setIsComparisonOpen(false)}
                onRemovePlace={(id) =>
                  setComparedPlaces((prev) => prev.filter((p) => p.id !== id))
                }
                onClearAll={() => setComparedPlaces([])}
                onInspectPlace={handleSelectPlace}
              />
            </div>
          </main>
        </MapsLibraryLoader>
      </MapsErrorBoundary>
    </div>
  );
}
