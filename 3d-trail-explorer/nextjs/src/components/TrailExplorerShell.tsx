'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { MapsLibraryLoader, type LibraryName } from '@googlemaps/react';
import {
  Compass,
  ExternalLink,
  Layers,
  MapPin,
  Mountain,
  Navigation,
  Pause,
  Play,
  Search,
  Sparkles,
  Star,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { MapsErrorBoundary } from '@/components/MapsErrorBoundary';
import { Map3DCanvas, type PopoverInfo } from '@/components/Map3DCanvas';
import { ElevationProfileChart } from '@/components/ElevationProfileChart';
import { PlaceAutocompleteWidget } from '@/components/PlaceAutocompleteWidget';
import {
  buildElevationProfile,
  CHAPTER_STOPS,
  INITIAL_CAMERA_VIEW,
  INITIAL_MAP_CENTER,
  SEED_SEARCH_QUERY,
  TRAIL_SAMPLING_PATH,
} from '@/lib/trail-data';
import type {
  AutocompletePrediction,
  CameraTelemetry,
  ChapterStop,
  ElevationSample,
  PlaceSummary,
  TrailMetrics,
} from '@/types/trail';

const MAP_LIBRARIES: LibraryName[] = ['maps3d', 'marker', 'places', 'elevation'];

interface TrailExplorerShellProps {
  hasApiKey: boolean;
}

interface RawSearchApiPlace {
  id?: string;
  displayName?: { text?: string } | string;
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
}

interface RawAutocompleteSuggestion {
  placePrediction?: {
    placeId?: string;
    text?: { text?: string };
    structuredFormat?: {
      mainText?: { text?: string };
      secondaryText?: { text?: string };
    };
  };
}

export function TrailExplorerShell({ hasApiKey }: TrailExplorerShellProps) {
  const mapRef = useRef<google.maps.maps3d.Map3DElement | null>(null);
  const elevationInitRef = useRef(false);
  const seedInitRef = useRef(false);

  const [mapMode, setMapMode] = useState<'SATELLITE' | 'HYBRID'>('SATELLITE');
  const [activeChapterId, setActiveChapterId] =
    useState<ChapterStop['id'] | null>('overview');
  const [isAutoPlay, setIsAutoPlay] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(true);

  const [telemetry, setTelemetry] = useState<CameraTelemetry>({
    heading: INITIAL_CAMERA_VIEW.heading,
    tilt: INITIAL_CAMERA_VIEW.tilt,
    range: INITIAL_CAMERA_VIEW.range,
    lat: INITIAL_MAP_CENTER.lat,
    lng: INITIAL_MAP_CENTER.lng,
  });

  // Elevation profile state
  const [samples, setSamples] = useState<ElevationSample[]>([]);
  const [metrics, setMetrics] = useState<TrailMetrics | null>(null);
  const [elevationLoading, setElevationLoading] = useState(false);
  const [elevationError, setElevationError] = useState<string | null>(null);
  const [chapterElevations, setChapterElevations] = useState<
    Record<string, number>
  >({});
  const [hoveredSample, setHoveredSample] = useState<ElevationSample | null>(
    null
  );
  const [selectedSampleIndex, setSelectedSampleIndex] = useState<number | null>(
    null
  );

  // Places search & active card state
  const [searchInput, setSearchInput] = useState('');
  const [predictions, setPredictions] = useState<AutocompletePrediction[]>([]);
  const [showPredictions, setShowPredictions] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchedPlace, setSearchedPlace] = useState<PlaceSummary | null>(null);
  const [activePlace, setActivePlace] = useState<PlaceSummary | null>(null);
  const [popoverDismissed, setPopoverDismissed] = useState(false);
  const [mapRuntimeError, setMapRuntimeError] = useState<string | null>(null);

  const flyCameraToPreset = useCallback(
    (
      center: { lat: number; lng: number; altitude: number },
      range: number,
      tilt: number,
      heading: number,
      durationMillis = 1800
    ) => {
      // Sync telemetry display immediately as target baseline; live map events refine during flight.
      setTelemetry({
        heading,
        tilt,
        range,
        lat: center.lat,
        lng: center.lng,
      });

      const mapEl = mapRef.current;
      if (mapEl && typeof mapEl.flyCameraTo === 'function') {
        try {
          mapEl.flyCameraTo({
            endCamera: { center, range, tilt, heading },
            durationMillis,
          });
        } catch {
          // Graceful no-op when WebGL2/3D tiles are unavailable in headless software contexts
        }
      }
    },
    []
  );

  const fetchPointElevation = useCallback(
    async (lat: number, lng: number): Promise<number | null> => {
      if (!hasApiKey) return null;
      try {
        const res = await fetch('/api/elevation/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ locations: [{ lat, lng }] }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            results?: Array<{ elevation?: number }>;
          };
          const elev = data.results?.[0]?.elevation;
          if (typeof elev === 'number' && Number.isFinite(elev)) {
            return elev;
          }
        }
      } catch {
        // Fallback below
      }

      if (typeof window !== 'undefined' && window.google?.maps?.importLibrary) {
        try {
          const { ElevationService } = (await window.google.maps.importLibrary(
            'elevation'
          )) as google.maps.ElevationLibrary;
          const service = new ElevationService();
          const response = await service.getElevationForLocations({
            locations: [{ lat, lng }],
          });
          const elev = response.results?.[0]?.elevation;
          if (typeof elev === 'number' && Number.isFinite(elev)) {
            return elev;
          }
        } catch {
          return null;
        }
      }
      return null;
    },
    [hasApiKey]
  );

  const loadTrailElevationProfile = useCallback(async () => {
    if (!hasApiKey) return;
    setElevationLoading(true);
    setElevationError(null);

    let loaded = false;
    try {
      const res = await fetch('/api/elevation/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: TRAIL_SAMPLING_PATH, samples: 48 }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          samples?: ElevationSample[];
          metrics?: TrailMetrics;
        };
        if (Array.isArray(data.samples) && data.metrics) {
          setSamples(data.samples);
          setMetrics(data.metrics);
          loaded = true;
        }
      }
    } catch {
      // Fallback to Maps JS ElevationService
    }

    if (!loaded && typeof window !== 'undefined' && window.google?.maps?.importLibrary) {
      try {
        const { ElevationService } = (await window.google.maps.importLibrary(
          'elevation'
        )) as google.maps.ElevationLibrary;
        const service = new ElevationService();
        const pathRes = await service.getElevationAlongPath({
          path: TRAIL_SAMPLING_PATH,
          samples: 48,
        });
        const rawPoints = (pathRes.results ?? [])
          .filter((item) => item.location !== null)
          .map((item) => ({
            elevation: item.elevation,
            location: {
              lat: item.location!.lat(),
              lng: item.location!.lng(),
            },
            resolution: item.resolution ?? null,
          }));
        if (rawPoints.length > 0) {
          const profile = buildElevationProfile(rawPoints);
          setSamples(profile.samples);
          setMetrics(profile.metrics);
          loaded = true;
        }
      } catch (err) {
        setElevationError(
          err instanceof Error
            ? err.message
            : 'Unable to fetch trail elevation data.'
        );
      }
    } else if (!loaded) {
      setElevationError(
        'Elevation API unavailable. Ensure Elevation API is enabled on your API key.'
      );
    }

    // Fetch discrete elevations for the 5 chapter viewpoints
    try {
      const locRes = await fetch('/api/elevation/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locations: CHAPTER_STOPS.map((stop) => ({
            lat: stop.markerPosition.lat,
            lng: stop.markerPosition.lng,
          })),
        }),
      });
      if (locRes.ok) {
        const locData = (await locRes.json()) as {
          results?: Array<{ elevation?: number }>;
        };
        if (Array.isArray(locData.results)) {
          const map: Record<string, number> = {};
          CHAPTER_STOPS.forEach((stop, index) => {
            const val = locData.results?.[index]?.elevation;
            if (typeof val === 'number' && Number.isFinite(val)) {
              map[stop.id] = val;
            }
          });
          setChapterElevations(map);
        }
      }
    } catch {
      // Optional enrichment; chapter cards still display terrain context
    }

    setElevationLoading(false);
  }, [hasApiKey]);

  const performPlaceSearch = useCallback(
    async (query: string, flyToResult: boolean) => {
      const trimmed = query.trim();
      if (!trimmed || !hasApiKey) return;

      setSearchLoading(true);
      setSearchError(null);
      setShowPredictions(false);

      let found: PlaceSummary | null = null;

      try {
        const res = await fetch('/api/places/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ textQuery: trimmed, pageSize: 1 }),
        });

        if (res.ok) {
          const data = (await res.json()) as { places?: RawSearchApiPlace[] };
          const first = data.places?.[0];
          if (
            first?.location &&
            typeof first.location.latitude === 'number' &&
            typeof first.location.longitude === 'number'
          ) {
            const displayName =
              typeof first.displayName === 'string'
                ? first.displayName
                : first.displayName?.text ?? trimmed;
            found = {
              id: first.id ?? '',
              displayName,
              formattedAddress: first.formattedAddress ?? '',
              location: {
                lat: first.location.latitude,
                lng: first.location.longitude,
              },
              rating: typeof first.rating === 'number' ? first.rating : null,
              userRatingCount:
                typeof first.userRatingCount === 'number'
                  ? first.userRatingCount
                  : null,
              googleMapsUri: first.googleMapsUri ?? null,
              elevationMeters: null,
              source: 'search',
            };
          }
        }
      } catch {
        // Fallback to Places JS SDK below
      }

      if (!found && typeof window !== 'undefined' && window.google?.maps?.importLibrary) {
        try {
          const { Place } = (await window.google.maps.importLibrary(
            'places'
          )) as google.maps.PlacesLibrary;
          const { places } = await Place.searchByText({
            textQuery: trimmed,
            fields: [
              'id',
              'displayName',
              'formattedAddress',
              'location',
              'rating',
              'userRatingCount',
              'googleMapsURI',
            ],
            maxResultCount: 1,
            locationBias: {
              center: { lat: 38.9542, lng: -120.1103 },
              radius: 35000,
            },
          });
          const first = places?.[0];
          if (first?.location) {
            found = {
              id: first.id ?? '',
              displayName: first.displayName ?? trimmed,
              formattedAddress: first.formattedAddress ?? '',
              location: {
                lat: first.location.lat(),
                lng: first.location.lng(),
              },
              rating: typeof first.rating === 'number' ? first.rating : null,
              userRatingCount:
                typeof first.userRatingCount === 'number'
                  ? first.userRatingCount
                  : null,
              googleMapsUri: first.googleMapsURI ?? null,
              elevationMeters: null,
              source: 'search',
            };
          }
        } catch (err) {
          setSearchError(
            err instanceof Error ? err.message : 'Places search failed.'
          );
        }
      }

      if (found) {
        const elev = await fetchPointElevation(
          found.location.lat,
          found.location.lng
        );
        const enriched: PlaceSummary = { ...found, elevationMeters: elev };
        setActivePlace(enriched);

        if (flyToResult) {
          setIsAutoPlay(false);
          setActiveChapterId(null);
          setSearchedPlace(enriched);
          setPopoverDismissed(false);
          flyCameraToPreset(
            {
              lat: enriched.location.lat,
              lng: enriched.location.lng,
              altitude: Math.max(elev ?? 1920, 1890),
            },
            1450,
            64,
            35,
            1800
          );
        }
      } else if (!searchError) {
        setSearchError(`No Lake Tahoe landmark matched "${trimmed}".`);
      }

      setSearchLoading(false);
    },
    [fetchPointElevation, flyCameraToPreset, hasApiKey, searchError]
  );

  // Initialize Elevation Profile once
  useEffect(() => {
    if (!hasApiKey || elevationInitRef.current) return;
    elevationInitRef.current = true;
    void loadTrailElevationProfile();
  }, [hasApiKey, loadTrailElevationProfile]);

  // Initialize Seed Search ("Emerald Bay State Park, Lake Tahoe") once
  useEffect(() => {
    if (!hasApiKey || seedInitRef.current) return;
    seedInitRef.current = true;
    void performPlaceSearch(SEED_SEARCH_QUERY, false);
  }, [hasApiKey, performPlaceSearch]);

  // Debounced BFF Places Autocomplete suggestions
  useEffect(() => {
    if (!hasApiKey) return;
    const trimmed = searchInput.trim();
    if (trimmed.length < 2) {
      setPredictions([]);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/places/autocomplete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ input: trimmed }),
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          suggestions?: RawAutocompleteSuggestion[];
        };
        const parsed: AutocompletePrediction[] = (data.suggestions ?? [])
          .map((item) => {
            const pred = item.placePrediction;
            if (!pred?.placeId || !pred.text?.text) return null;
            return {
              placeId: pred.placeId,
              text: pred.text.text,
              mainText: pred.structuredFormat?.mainText?.text ?? pred.text.text,
              secondaryText: pred.structuredFormat?.secondaryText?.text ?? '',
            };
          })
          .filter((p): p is AutocompletePrediction => p !== null);
        setPredictions(parsed);
      } catch {
        // Ignore aborts
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [hasApiKey, searchInput]);

  const handleSelectChapter = useCallback(
    (chapter: ChapterStop, preserveAutoPlay = false) => {
      if (!preserveAutoPlay) {
        setIsAutoPlay(false);
      }
      setActiveChapterId(chapter.id);
      setPopoverDismissed(false);
      flyCameraToPreset(
        chapter.camera.center,
        chapter.camera.range,
        chapter.camera.tilt,
        chapter.camera.heading,
        chapter.camera.durationMillis ?? 1800
      );
    },
    [flyCameraToPreset]
  );

  // Auto-play guided camera tour timer
  useEffect(() => {
    if (!isAutoPlay) return;
    const interval = window.setInterval(() => {
      setActiveChapterId((prevId) => {
        const currentIndex = CHAPTER_STOPS.findIndex((c) => c.id === prevId);
        const nextIndex =
          currentIndex >= 0 ? (currentIndex + 1) % CHAPTER_STOPS.length : 0;
        const nextChapter = CHAPTER_STOPS[nextIndex];
        flyCameraToPreset(
          nextChapter.camera.center,
          nextChapter.camera.range,
          nextChapter.camera.tilt,
          nextChapter.camera.heading,
          nextChapter.camera.durationMillis ?? 2000
        );
        setPopoverDismissed(false);
        return nextChapter.id;
      });
    }, 5200);

    return () => window.clearInterval(interval);
  }, [isAutoPlay, flyCameraToPreset]);

  const handleAutocompleteWidgetPlace = useCallback(
    async (place: PlaceSummary) => {
      setIsAutoPlay(false);
      setActiveChapterId(null);
      setSearchError(null);
      const elev = await fetchPointElevation(
        place.location.lat,
        place.location.lng
      );
      const enriched: PlaceSummary = { ...place, elevationMeters: elev };
      setSearchedPlace(enriched);
      setActivePlace(enriched);
      setPopoverDismissed(false);
      flyCameraToPreset(
        {
          lat: enriched.location.lat,
          lng: enriched.location.lng,
          altitude: Math.max(elev ?? 1920, 1890),
        },
        1450,
        64,
        35,
        1800
      );
    },
    [fetchPointElevation, flyCameraToPreset]
  );

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    void performPlaceSearch(searchInput, true);
  };

  const handlePredictionClick = (prediction: AutocompletePrediction) => {
    setSearchInput(prediction.text);
    setShowPredictions(false);
    void performPlaceSearch(prediction.text, true);
  };

  const handleSelectElevationSample = useCallback(
    (sample: ElevationSample) => {
      setIsAutoPlay(false);
      setSelectedSampleIndex(sample.index);
      flyCameraToPreset(
        {
          lat: sample.lat,
          lng: sample.lng,
          altitude: Math.max(sample.elevationMeters, 1890),
        },
        950,
        68,
        42,
        1400
      );
    },
    [flyCameraToPreset]
  );

  const handleFocusSearchedMarker = useCallback(
    (place: PlaceSummary) => {
      setActiveChapterId(null);
      setActivePlace(place);
      setPopoverDismissed(false);
      flyCameraToPreset(
        {
          lat: place.location.lat,
          lng: place.location.lng,
          altitude: Math.max(place.elevationMeters ?? 1920, 1890),
        },
        1350,
        64,
        35,
        1500
      );
    },
    [flyCameraToPreset]
  );

  const activeChapter = useMemo(
    () => CHAPTER_STOPS.find((c) => c.id === activeChapterId) ?? null,
    [activeChapterId]
  );

  const popoverInfo = useMemo<PopoverInfo | null>(() => {
    if (popoverDismissed) return null;
    if (activeChapter) {
      const elev = chapterElevations[activeChapter.id];
      return {
        title: activeChapter.title,
        subtitle: activeChapter.terrainZone,
        elevationText:
          typeof elev === 'number'
            ? `Elevation: ${Math.round(elev)} m (${Math.round(elev * 3.28084)} ft)`
            : null,
        anchor: activeChapter.markerPosition,
      };
    }
    if (searchedPlace) {
      return {
        title: searchedPlace.displayName,
        subtitle: searchedPlace.formattedAddress || 'Lake Tahoe Landmark',
        elevationText:
          searchedPlace.elevationMeters !== null
            ? `Elevation: ${Math.round(searchedPlace.elevationMeters)} m (${Math.round(
                searchedPlace.elevationMeters * 3.28084
              )} ft)`
            : null,
        anchor: {
          lat: searchedPlace.location.lat,
          lng: searchedPlace.location.lng,
          altitude: 36,
        },
      };
    }
    return null;
  }, [activeChapter, chapterElevations, popoverDismissed, searchedPlace]);

  const activeScrubSample =
    hoveredSample ??
    (selectedSampleIndex !== null ? samples[selectedSampleIndex] ?? null : null);

  return (
    <div className="explorer-shell" data-testid="trail-explorer-app">
      {/* Top Floating Glassmorphic Header */}
      <header className="top-header">
        <div className="brand-block">
          <div className="brand-icon-wrap" aria-hidden="true">
            <Mountain size={18} />
          </div>
          <div>
            <h1 className="brand-title">Lake Tahoe 3D Trail Explorer</h1>
            <p className="brand-subtitle">
              Emerald Bay Photorealistic Terrain &amp; Elevation Tour
            </p>
          </div>
        </div>

        {/* Landmark Search Controls */}
        <div className="search-cluster">
          <form className="search-form" onSubmit={handleSearchSubmit}>
            <div className="search-input-wrap">
              <Search size={15} className="search-icon" aria-hidden="true" />
              <input
                type="text"
                data-testid="landmark-search-input"
                className="search-input"
                placeholder="Fly to Lake Tahoe landmark (e.g. Vikingsholm, Eagle Rock)..."
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setShowPredictions(true);
                }}
                onFocus={() => setShowPredictions(true)}
                aria-label="Search Lake Tahoe landmark"
              />
              {showPredictions && predictions.length > 0 ? (
                <ul className="autocomplete-dropdown" role="listbox">
                  {predictions.map((pred) => (
                    <li key={pred.placeId}>
                      <button
                        type="button"
                        className="autocomplete-item"
                        onClick={() => handlePredictionClick(pred)}
                      >
                        <MapPin size={13} className="accent-sky" />
                        <span>
                          <strong>{pred.mainText}</strong>
                          {pred.secondaryText ? (
                            <small> {pred.secondaryText}</small>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <button
              type="submit"
              data-testid="landmark-search-submit"
              className="search-submit-btn"
              disabled={searchLoading || !hasApiKey}
            >
              {searchLoading ? 'Searching...' : 'Fly To'}
            </button>
          </form>

          {hasApiKey ? (
            <MapsErrorBoundary>
              <MapsLibraryLoader
                libraries={MAP_LIBRARIES}
                fallback={
                  <div className="places-widget-skeleton">
                    Loading Places...
                  </div>
                }
              >
                <PlaceAutocompleteWidget
                  onPlaceSelected={handleAutocompleteWidgetPlace}
                  onError={setSearchError}
                />
              </MapsLibraryLoader>
            </MapsErrorBoundary>
          ) : null}
        </div>

        {/* Camera Telemetry & 3D Mode Controls */}
        <div className="header-actions">
          <button
            type="button"
            className="mode-toggle-btn"
            onClick={() =>
              setMapMode((m) => (m === 'SATELLITE' ? 'HYBRID' : 'SATELLITE'))
            }
            title="Toggle Satellite / Hybrid 3D Labels"
          >
            <Layers size={14} />
            <span>{mapMode === 'SATELLITE' ? 'Satellite' : 'Hybrid'}</span>
          </button>

          <div
            className="telemetry-badge"
            data-testid="camera-telemetry-badge"
            title="Live 3D Camera Telemetry"
          >
            <Compass size={14} className="accent-sky" />
            <span>
              HDG {Math.round(((telemetry.heading % 360) + 360) % 360)}° · TILT{' '}
              {Math.round(telemetry.tilt)}° · {(telemetry.range / 1000).toFixed(2)}{' '}
              km
            </span>
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="workspace-split">
        {/* Left Control & Telemetry Sidebar */}
        <aside
          className={`sidebar-panel ${mobileDrawerOpen ? 'drawer-open' : 'drawer-collapsed'}`}
          aria-label="Trail Tour and Elevation Controls"
        >
          <button
            type="button"
            className="mobile-drawer-handle"
            onClick={() => setMobileDrawerOpen((open) => !open)}
            aria-expanded={mobileDrawerOpen}
          >
            <span>Trail Controls &amp; Elevation Profile</span>
            {mobileDrawerOpen ? (
              <ChevronDown size={16} />
            ) : (
              <ChevronUp size={16} />
            )}
          </button>

          <div className="sidebar-scroll-content">
            {/* 1. Guided Chapter Tour */}
            <section
              className="panel-section"
              data-testid="chapter-tour-panel"
              aria-label="Guided Chapter Camera Tour"
            >
              <div className="section-header-row">
                <div className="section-title-group">
                  <Navigation size={15} className="accent-sky" />
                  <h2 className="section-title">Guided Camera Tour</h2>
                </div>
                <button
                  type="button"
                  data-testid="tour-autoplay-toggle"
                  className={`autoplay-btn ${isAutoPlay ? 'active' : ''}`}
                  onClick={() => setIsAutoPlay((prev) => !prev)}
                  aria-pressed={isAutoPlay}
                >
                  {isAutoPlay ? <Pause size={12} /> : <Play size={12} />}
                  <span>{isAutoPlay ? 'Pause Tour' : 'Auto-Play'}</span>
                </button>
              </div>

              <div className="chapter-list">
                {CHAPTER_STOPS.map((chapter) => {
                  const isActive = activeChapterId === chapter.id;
                  const elev = chapterElevations[chapter.id];
                  return (
                    <button
                      key={chapter.id}
                      type="button"
                      data-testid={chapter.testId}
                      className={`chapter-btn ${isActive ? 'active' : ''}`}
                      onClick={() => handleSelectChapter(chapter)}
                      aria-pressed={isActive}
                    >
                      <span className="chapter-num">{chapter.glyphText}</span>
                      <span className="chapter-meta">
                        <span className="chapter-name">{chapter.title}</span>
                        <span className="chapter-sub">
                          {chapter.terrainZone}
                          {typeof elev === 'number'
                            ? ` · ${Math.round(elev)} m`
                            : ''}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Active Viewpoint / Searched Landmark Detail Card */}
            <section
              className="panel-section"
              data-testid="selected-viewpoint-card"
              aria-label="Active Viewpoint or Landmark Details"
            >
              <div className="section-header-row">
                <div className="section-title-group">
                  <Sparkles size={15} className="accent-amber" />
                  <h2 className="section-title">
                    {activeChapter ? 'Active Viewpoint' : 'Searched Landmark'}
                  </h2>
                </div>
                <span className="section-chip">
                  {activeChapter ? '3D Chapter' : 'Places API (New)'}
                </span>
              </div>

              {searchError ? (
                <div className="inline-error-box" role="alert">
                  <p>{searchError}</p>
                </div>
              ) : null}

              {activeChapter ? (
                <div className="viewpoint-card-body">
                  <h3 className="viewpoint-title">{activeChapter.title}</h3>
                  <p className="viewpoint-desc">{activeChapter.summary}</p>
                  <div className="viewpoint-pills">
                    <span className="data-pill">
                      Heading {activeChapter.camera.heading}°
                    </span>
                    <span className="data-pill">
                      Tilt {activeChapter.camera.tilt}°
                    </span>
                    {typeof chapterElevations[activeChapter.id] === 'number' ? (
                      <span className="data-pill accent">
                        {Math.round(chapterElevations[activeChapter.id])} m asl
                      </span>
                    ) : null}
                  </div>

                  {activePlace ? (
                    <div className="seed-place-callout">
                      <div className="seed-place-top">
                        <MapPin size={13} className="accent-sky" />
                        <strong>{activePlace.displayName}</strong>
                        {activePlace.rating !== null ? (
                          <span className="rating-pill">
                            <Star size={11} fill="currentColor" />
                            {activePlace.rating.toFixed(1)}
                            {activePlace.userRatingCount !== null
                              ? ` (${activePlace.userRatingCount.toLocaleString()})`
                              : ''}
                          </span>
                        ) : null}
                      </div>
                      {activePlace.formattedAddress ? (
                        <p className="seed-place-addr">
                          {activePlace.formattedAddress}
                        </p>
                      ) : null}
                      {activePlace.googleMapsUri ? (
                        <a
                          href={activePlace.googleMapsUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="maps-ext-link"
                        >
                          Open in Google Maps <ExternalLink size={11} />
                        </a>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : activePlace ? (
                <div className="viewpoint-card-body">
                  <div className="seed-place-top">
                    <h3 className="viewpoint-title">{activePlace.displayName}</h3>
                    {activePlace.rating !== null ? (
                      <span className="rating-pill">
                        <Star size={11} fill="currentColor" />
                        {activePlace.rating.toFixed(1)}
                        {activePlace.userRatingCount !== null
                          ? ` (${activePlace.userRatingCount.toLocaleString()})`
                          : ''}
                      </span>
                    ) : null}
                  </div>
                  {activePlace.formattedAddress ? (
                    <p className="viewpoint-desc">
                      {activePlace.formattedAddress}
                    </p>
                  ) : null}
                  <div className="viewpoint-pills">
                    <span className="data-pill">
                      {activePlace.location.lat.toFixed(4)},{' '}
                      {activePlace.location.lng.toFixed(4)}
                    </span>
                    {activePlace.elevationMeters !== null ? (
                      <span className="data-pill accent">
                        {Math.round(activePlace.elevationMeters)} m (
                        {Math.round(activePlace.elevationMeters * 3.28084)} ft)
                      </span>
                    ) : null}
                  </div>
                  {activePlace.googleMapsUri ? (
                    <a
                      href={activePlace.googleMapsUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="maps-ext-link"
                    >
                      Open in Google Maps <ExternalLink size={12} />
                    </a>
                  ) : null}
                </div>
              ) : (
                <p className="muted-copy small">
                  Select a trail chapter or search any Lake Tahoe landmark to
                  inspect live Places &amp; Elevation details.
                </p>
              )}
            </section>

            {/* 3. Live Elevation Profile Chart */}
            <ElevationProfileChart
              samples={samples}
              metrics={metrics}
              loading={elevationLoading}
              error={elevationError}
              activeSampleIndex={selectedSampleIndex}
              onHoverSample={setHoveredSample}
              onSelectSample={handleSelectElevationSample}
              onRetry={() => void loadTrailElevationProfile()}
            />
          </div>
        </aside>

        {/* Right / Main 3D Terrain Viewport */}
        <section
          className="map-canvas-area"
          data-testid="map-3d-container"
          aria-label="Photorealistic 3D Lake Tahoe Trail Map"
        >
          {hasApiKey ? (
            <MapsErrorBoundary>
              <MapsLibraryLoader
                libraries={MAP_LIBRARIES}
                fallback={
                  <div className="map-fallback-state">
                    <div className="map-fallback-card">
                      <Mountain size={28} className="accent-red" />
                      <h2>Loading Photorealistic 3D Terrain...</h2>
                      <p className="muted-copy">
                        Streaming Google Maps 3D Tiles for Emerald Bay, Lake
                        Tahoe.
                      </p>
                    </div>
                  </div>
                }
              >
                <Map3DCanvas
                  mapRef={mapRef}
                  mapMode={mapMode}
                  activeChapterId={activeChapterId}
                  searchedPlace={searchedPlace}
                  scrubSample={activeScrubSample}
                  popoverInfo={popoverInfo}
                  onSelectChapter={(chapter) => handleSelectChapter(chapter)}
                  onSelectSearchedPlace={handleFocusSearchedMarker}
                  onDismissPopover={() => setPopoverDismissed(true)}
                  onTelemetryChange={setTelemetry}
                  onMapError={setMapRuntimeError}
                />
              </MapsLibraryLoader>
            </MapsErrorBoundary>
          ) : (
            <div className="map-fallback-state">
              <div className="map-fallback-card">
                <Mountain size={30} className="accent-red" />
                <h2>Google Maps API Key Required</h2>
                <p className="muted-copy">
                  Set <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in{' '}
                  <code>.env.local</code> and restart the server to render
                  Photorealistic 3D Tiles, Places search, and Elevation data.
                </p>
                <a
                  href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="primary-btn"
                >
                  Get a Free Maps Demo Key <ExternalLink size={14} />
                </a>
              </div>
            </div>
          )}

          {mapRuntimeError ? (
            <div className="map-toast-banner" role="status">
              <span>{mapRuntimeError}</span>
              <button
                type="button"
                className="toast-dismiss-btn"
                onClick={() => setMapRuntimeError(null)}
              >
                Dismiss
              </button>
            </div>
          ) : null}

          {/* Trail Legend Overlay Pill */}
          <div className="map-legend-pill">
            <span className="legend-red-line" />
            <span>Emerald Bay 3D Trail · RGB(255, 0, 0)</span>
          </div>
        </section>
      </main>
    </div>
  );
}
