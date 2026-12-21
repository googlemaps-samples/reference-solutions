import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import { MapMode, type Map3DRef } from '@vis.gl/react-google-maps/3d';
import { ChapterTourPanel } from './components/ChapterTourPanel';
import { ElevationProfileChart } from './components/ElevationProfileChart';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HeaderBar } from './components/HeaderBar';
import { SelectedViewpointCard } from './components/SelectedViewpointCard';
import { TrailMap3D } from './components/TrailMap3D';
import {
  computePolylineDistanceMeters,
  computeTrailMetrics,
  INITIAL_CAMERA,
  INTERNAL_USAGE_ATTRIBUTION_ID,
  LAKE_TAHOE_BOUNDS,
  SEED_SEARCH_QUERY,
  TRAIL_CHAPTERS,
  TRAIL_WAYPOINTS
} from './data/tahoeTrail';
import type {
  CameraTelemetry,
  ChapterId,
  ElevationSample,
  SelectedLandmark,
  TrailChapter
} from './types/trail';

const API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
const HAS_API_KEY = Boolean(
  API_KEY && API_KEY !== 'your_google_maps_api_key_here'
);

const INITIAL_TELEMETRY: CameraTelemetry = {
  heading: INITIAL_CAMERA.heading,
  tilt: INITIAL_CAMERA.tilt,
  range: INITIAL_CAMERA.range,
  centerLat: INITIAL_CAMERA.center.lat,
  centerLng: INITIAL_CAMERA.center.lng
};

const INITIAL_LANDMARK: SelectedLandmark = {
  id: TRAIL_CHAPTERS[0].id,
  source: 'chapter',
  title: TRAIL_CHAPTERS[0].shortTitle,
  subtitle: TRAIL_CHAPTERS[0].badge,
  description: TRAIL_CHAPTERS[0].description,
  location: {
    lat: TRAIL_CHAPTERS[0].markerPosition.lat,
    lng: TRAIL_CHAPTERS[0].markerPosition.lng
  }
};

function TrailExplorerWorkspace({ hasApiKey }: { hasApiKey: boolean }) {
  const map3dRef = useRef<Map3DRef>(null);
  const placesLibrary = useMapsLibrary('places');
  const elevationLibrary = useMapsLibrary('elevation');

  const [mapMode, setMapMode] = useState<MapMode>(MapMode.HYBRID);
  const [activeChapterId, setActiveChapterId] = useState<ChapterId | null>(
    'overview'
  );
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [telemetry, setTelemetry] = useState<CameraTelemetry>(INITIAL_TELEMETRY);
  const [selectedLandmark, setSelectedLandmark] =
    useState<SelectedLandmark | null>(INITIAL_LANDMARK);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  const [elevationSamples, setElevationSamples] = useState<ElevationSample[]>([]);
  const [isElevationLoading, setIsElevationLoading] = useState(hasApiKey);
  const [elevationError, setElevationError] = useState<string | null>(null);
  const [hoveredSample, setHoveredSample] = useState<ElevationSample | null>(
    null
  );
  const [activeSampleIndex, setActiveSampleIndex] = useState<number | null>(
    null
  );

  // Refs to prevent duplicate requests and cache enriched chapters
  const elevationFetchedRef = useRef(false);
  const seedFetchedRef = useRef(false);
  const chapterEnrichCacheRef = useRef<Record<string, SelectedLandmark>>({});

  const trailMetrics = useMemo(
    () => computeTrailMetrics(elevationSamples, TRAIL_WAYPOINTS),
    [elevationSamples]
  );

  // Fetch Elevation API path profile once when elevation library loads
  useEffect(() => {
    if (!hasApiKey || !elevationLibrary || elevationFetchedRef.current) {
      return;
    }
    elevationFetchedRef.current = true;
    setIsElevationLoading(true);
    setElevationError(null);

    const elevator = new elevationLibrary.ElevationService();
    const totalDist = computePolylineDistanceMeters(TRAIL_WAYPOINTS);
    const sampleCount = 48;

    elevator
      .getElevationAlongPath({
        path: TRAIL_WAYPOINTS,
        samples: sampleCount
      })
      .then(({ results }) => {
        const mapped: ElevationSample[] = results.map((result, idx) => ({
          index: idx,
          lat: result.location?.lat() ?? TRAIL_WAYPOINTS[0].lat,
          lng: result.location?.lng() ?? TRAIL_WAYPOINTS[0].lng,
          elevationMeters: result.elevation,
          resolutionMeters: result.resolution,
          distanceMeters:
            results.length > 1 ? (idx / (results.length - 1)) * totalDist : 0
        }));
        setElevationSamples(mapped);
        setIsElevationLoading(false);
      })
      .catch((err: unknown) => {
        console.error('ElevationService.getElevationAlongPath failed:', err);
        setElevationError(
          'Unable to load Elevation API profile. Verify Elevation API is enabled for your key.'
        );
        setIsElevationLoading(false);
      });
  }, [hasApiKey, elevationLibrary]);

  const queryPointElevation = useCallback(
    async (lat: number, lng: number): Promise<number | null> => {
      if (!hasApiKey || !elevationLibrary) return null;
      try {
        const elevator = new elevationLibrary.ElevationService();
        const { results } = await elevator.getElevationForLocations({
          locations: [{ lat, lng }]
        });
        return results[0]?.elevation ?? null;
      } catch (err: unknown) {
        console.warn('ElevationService.getElevationForLocations failed:', err);
        return null;
      }
    },
    [hasApiKey, elevationLibrary]
  );

  const enrichChapterLandmark = useCallback(
    async (chapter: TrailChapter) => {
      const cached = chapterEnrichCacheRef.current[chapter.id];
      if (cached) {
        setSelectedLandmark(cached);
        return;
      }

      const baseLandmark: SelectedLandmark = {
        id: chapter.id,
        source: 'chapter',
        title: chapter.shortTitle,
        subtitle: chapter.badge,
        description: chapter.description,
        location: {
          lat: chapter.markerPosition.lat,
          lng: chapter.markerPosition.lng
        }
      };
      setSelectedLandmark(baseLandmark);

      if (!hasApiKey) return;
      setIsLoadingDetails(true);

      const elevationPromise = queryPointElevation(
        chapter.markerPosition.lat,
        chapter.markerPosition.lng
      );

      const placePromise = placesLibrary
        ? placesLibrary.Place.searchByText({
            textQuery: chapter.placeQuery,
            fields: [
              'id',
              'displayName',
              'formattedAddress',
              'location',
              'rating',
              'userRatingCount',
              'googleMapsURI',
              'editorialSummary'
            ],
            locationBias: LAKE_TAHOE_BOUNDS,
            internalUsageAttributionIds: [INTERNAL_USAGE_ATTRIBUTION_ID],
            maxResultCount: 1
          }).catch(() => ({ places: [] as google.maps.places.Place[] }))
        : Promise.resolve({ places: [] as google.maps.places.Place[] });

      const [elevationMeters, placeRes] = await Promise.all([
        elevationPromise,
        placePromise
      ]);

      const matchedPlace = placeRes.places[0];
      const enriched: SelectedLandmark = {
        ...baseLandmark,
        elevationMeters,
        placeId: matchedPlace?.id ?? null,
        formattedAddress: matchedPlace?.formattedAddress ?? null,
        rating: matchedPlace?.rating ?? null,
        userRatingCount: matchedPlace?.userRatingCount ?? null,
        googleMapsURI: matchedPlace?.googleMapsURI ?? null,
        description: matchedPlace?.editorialSummary || chapter.description
      };

      chapterEnrichCacheRef.current[chapter.id] = enriched;
      setSelectedLandmark((prev) =>
        prev?.id === chapter.id ? enriched : prev
      );
      setIsLoadingDetails(false);
    },
    [hasApiKey, placesLibrary, queryPointElevation]
  );

  // Initial seed search for Emerald Bay State Park, Lake Tahoe
  useEffect(() => {
    if (!hasApiKey || !placesLibrary || seedFetchedRef.current) {
      return;
    }
    seedFetchedRef.current = true;

    void (async () => {
      try {
        const { places } = await placesLibrary.Place.searchByText({
          textQuery: SEED_SEARCH_QUERY,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'rating',
            'userRatingCount',
            'googleMapsURI',
            'editorialSummary'
          ],
          locationBias: LAKE_TAHOE_BOUNDS,
          internalUsageAttributionIds: [INTERNAL_USAGE_ATTRIBUTION_ID],
          maxResultCount: 1
        });

        const seedPlace = places[0];
        const overviewChapter = TRAIL_CHAPTERS[0];
        const elev = await queryPointElevation(
          overviewChapter.markerPosition.lat,
          overviewChapter.markerPosition.lng
        );

        const enriched: SelectedLandmark = {
          id: overviewChapter.id,
          source: 'chapter',
          title: seedPlace?.displayName ?? overviewChapter.shortTitle,
          subtitle: overviewChapter.badge,
          description:
            seedPlace?.editorialSummary ?? overviewChapter.description,
          location: {
            lat:
              seedPlace?.location?.lat() ??
              overviewChapter.markerPosition.lat,
            lng:
              seedPlace?.location?.lng() ??
              overviewChapter.markerPosition.lng
          },
          elevationMeters: elev,
          placeId: seedPlace?.id ?? null,
          formattedAddress: seedPlace?.formattedAddress ?? null,
          rating: seedPlace?.rating ?? null,
          userRatingCount: seedPlace?.userRatingCount ?? null,
          googleMapsURI: seedPlace?.googleMapsURI ?? null
        };
        chapterEnrichCacheRef.current[overviewChapter.id] = enriched;
        setSelectedLandmark((prev) =>
          prev?.id === overviewChapter.id ? enriched : prev
        );
      } catch (err: unknown) {
        console.warn('Initial seed Places.searchByText failed:', err);
      }
    })();
  }, [hasApiKey, placesLibrary, queryPointElevation]);

  const flyCameraToTarget = useCallback(
    (
      center: { lat: number; lng: number; altitude: number },
      tilt: number,
      heading: number,
      range: number,
      altitudeMode:
        | 'ABSOLUTE'
        | 'RELATIVE_TO_GROUND'
        | 'CLAMP_TO_GROUND'
        | 'RELATIVE_TO_MESH' = 'RELATIVE_TO_GROUND',
      durationMillis = 2400
    ) => {
      setTelemetry({
        heading,
        tilt,
        range,
        centerLat: center.lat,
        centerLng: center.lng
      });
      map3dRef.current?.flyCameraTo({
        endCamera: {
          center,
          tilt,
          heading,
          range,
          altitudeMode
        },
        durationMillis
      });
    },
    []
  );

  const handleSelectChapter = useCallback(
    (chapter: TrailChapter, fromAutoPlay = false) => {
      if (!fromAutoPlay) {
        setIsAutoPlaying(false);
      }
      setSearchError(null);
      setActiveSampleIndex(null);
      setActiveChapterId(chapter.id);
      flyCameraToTarget(
        chapter.camera.center,
        chapter.camera.tilt,
        chapter.camera.heading,
        chapter.camera.range,
        chapter.camera.altitudeMode ?? 'RELATIVE_TO_GROUND',
        2400
      );
      void enrichChapterLandmark(chapter);
    },
    [enrichChapterLandmark, flyCameraToTarget]
  );

  // Auto-play guided camera tour across the 5 chapters
  useEffect(() => {
    if (!isAutoPlaying) return;
    const interval = window.setInterval(() => {
      setActiveChapterId((currentId) => {
        const currentIdx = TRAIL_CHAPTERS.findIndex((c) => c.id === currentId);
        const nextChapter =
          TRAIL_CHAPTERS[(currentIdx + 1) % TRAIL_CHAPTERS.length];
        flyCameraToTarget(
          nextChapter.camera.center,
          nextChapter.camera.tilt,
          nextChapter.camera.heading,
          nextChapter.camera.range,
          nextChapter.camera.altitudeMode ?? 'RELATIVE_TO_GROUND',
          2400
        );
        void enrichChapterLandmark(nextChapter);
        return nextChapter.id;
      });
    }, 5500);

    return () => {
      window.clearInterval(interval);
    };
  }, [isAutoPlaying, enrichChapterLandmark, flyCameraToTarget]);

  const handleOrbitActiveView = useCallback(() => {
    setIsAutoPlaying(false);
    const activeChapter = TRAIL_CHAPTERS.find((c) => c.id === activeChapterId);
    const center = activeChapter
      ? activeChapter.camera.center
      : {
          lat: selectedLandmark?.location.lat ?? INITIAL_CAMERA.center.lat,
          lng: selectedLandmark?.location.lng ?? INITIAL_CAMERA.center.lng,
          altitude: 25
        };

    map3dRef.current?.flyCameraAround({
      camera: {
        center,
        tilt: telemetry.tilt || 68,
        heading: telemetry.heading || 45,
        range: Math.max(800, Math.min(3500, telemetry.range || 1600)),
        altitudeMode: 'RELATIVE_TO_GROUND'
      },
      durationMillis: 14000,
      repeatCount: 1
    });
  }, [activeChapterId, selectedLandmark, telemetry]);

  const handleResetOverview = useCallback(() => {
    handleSelectChapter(TRAIL_CHAPTERS[0]);
  }, [handleSelectChapter]);

  const handleFlyToPlace = useCallback(
    async (place: google.maps.places.Place) => {
      setIsAutoPlaying(false);
      setSearchError(null);
      setActiveChapterId(null);
      setActiveSampleIndex(null);

      const lat = place.location?.lat();
      const lng = place.location?.lng();
      if (lat == null || lng == null) {
        setSearchError('Selected place has no geographic coordinates.');
        return;
      }

      const elevationMeters = await queryPointElevation(lat, lng);

      const landmark: SelectedLandmark = {
        id: place.id ?? `place-${lat}-${lng}`,
        source: 'place',
        title: place.displayName ?? 'Searched Landmark',
        subtitle: 'Lake Tahoe Place Result',
        description:
          place.editorialSummary ??
          'Live place result located via Google Places API (New).',
        location: { lat, lng },
        elevationMeters,
        placeId: place.id ?? null,
        formattedAddress: place.formattedAddress ?? null,
        rating: place.rating ?? null,
        userRatingCount: place.userRatingCount ?? null,
        googleMapsURI: place.googleMapsURI ?? null
      };

      setSelectedLandmark(landmark);
      flyCameraToTarget(
        { lat, lng, altitude: 25 },
        68,
        42,
        1500,
        'RELATIVE_TO_GROUND',
        2500
      );
    },
    [flyCameraToTarget, queryPointElevation]
  );

  const handleSearchTextSubmit = useCallback(
    async (queryText: string) => {
      if (!hasApiKey || !placesLibrary) {
        setSearchError('Add VITE_GOOGLE_MAPS_API_KEY to search Places.');
        return;
      }

      setIsSearching(true);
      setSearchError(null);

      try {
        const { places } = await placesLibrary.Place.searchByText({
          textQuery: `${queryText} Lake Tahoe`,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'rating',
            'userRatingCount',
            'googleMapsURI',
            'editorialSummary'
          ],
          locationBias: LAKE_TAHOE_BOUNDS,
          internalUsageAttributionIds: [INTERNAL_USAGE_ATTRIBUTION_ID],
          maxResultCount: 1
        });

        if (places.length === 0) {
          setSearchError(`No landmark found for "${queryText}".`);
        } else {
          await handleFlyToPlace(places[0]);
        }
      } catch (err: unknown) {
        console.error('Place.searchByText failed:', err);
        setSearchError('Places search failed. Check API key restrictions.');
      } finally {
        setIsSearching(false);
      }
    },
    [hasApiKey, placesLibrary, handleFlyToPlace]
  );

  const handleSelectElevationSample = useCallback(
    (sample: ElevationSample) => {
      setIsAutoPlaying(false);
      setActiveChapterId(null);
      setActiveSampleIndex(sample.index);
      setSelectedLandmark({
        id: `sample-${sample.index}`,
        source: 'sample',
        title: `Trail Milepost ${(sample.distanceMeters / 1000).toFixed(2)} km`,
        subtitle: 'Live Elevation Profile Sample',
        description: `Sampled at ${(sample.distanceMeters / 1000).toFixed(2)} km along the Emerald Bay alpine traverse (resolution ${sample.resolutionMeters.toFixed(1)} m).`,
        location: { lat: sample.lat, lng: sample.lng },
        elevationMeters: sample.elevationMeters
      });
      flyCameraToTarget(
        { lat: sample.lat, lng: sample.lng, altitude: 24 },
        72,
        55,
        1050,
        'RELATIVE_TO_GROUND',
        1800
      );
    },
    [flyCameraToTarget]
  );

  return (
    <div className="trail-explorer-app" data-testid="trail-explorer-app">
      <HeaderBar
        hasApiKey={hasApiKey}
        telemetry={telemetry}
        isSearching={isSearching}
        searchError={searchError}
        onSearchTextSubmit={(q) => void handleSearchTextSubmit(q)}
        onAutocompletePlaceSelect={(place) => void handleFlyToPlace(place)}
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
      />

      <main className="explorer-workspace">
        <aside
          className={`explorer-sidebar ${isSidebarOpen ? 'is-open' : 'is-collapsed'}`}
          aria-label="Trail controls and elevation metrics"
        >
          <ChapterTourPanel
            activeChapterId={activeChapterId}
            isAutoPlaying={isAutoPlaying}
            mapMode={mapMode}
            onSelectChapter={(chapter) => handleSelectChapter(chapter)}
            onToggleAutoPlay={() => setIsAutoPlaying((prev) => !prev)}
            onOrbitActiveView={handleOrbitActiveView}
            onResetOverview={handleResetOverview}
            onChangeMapMode={setMapMode}
          />

          <SelectedViewpointCard
            landmark={selectedLandmark}
            isLoadingDetails={isLoadingDetails}
          />

          <ElevationProfileChart
            samples={elevationSamples}
            metrics={trailMetrics}
            isLoading={isElevationLoading}
            error={elevationError}
            activeSampleIndex={activeSampleIndex}
            onHoverSample={setHoveredSample}
            onSelectSample={handleSelectElevationSample}
          />
        </aside>

        <section className="explorer-map-pane" aria-label="3D Terrain Viewport">
          {!hasApiKey ? (
            <div className="map-3d-container" data-testid="map-3d-container">
              <div className="map-fallback-banner">
                <div className="map-fallback-card">
                  <h3>Google Maps API Key Required</h3>
                  <p>
                    Add <code>VITE_GOOGLE_MAPS_API_KEY</code> to{' '}
                    <code>.env.local</code> to load Lake Tahoe Photorealistic
                    3D Tiles, live Elevation API profiles, and Places API (New)
                    landmark search.
                  </p>
                  <p className="fallback-hint">
                    Prototype for free with a zero-billing{' '}
                    <a
                      href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Google Maps Demo Key
                    </a>
                    .
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <ErrorBoundary fallbackTitle="3D Terrain Viewport Unavailable">
              <TrailMap3D
                map3dRef={map3dRef}
                mapMode={mapMode}
                activeChapterId={activeChapterId}
                selectedLandmark={selectedLandmark}
                hoveredSample={hoveredSample}
                onCameraTelemetry={setTelemetry}
                onSelectChapter={(chapter) => handleSelectChapter(chapter)}
                onMapError={setMapError}
              />
              {mapError && (
                <div className="map-error-toast" role="status">
                  {mapError}
                </div>
              )}
            </ErrorBoundary>
          )}
        </section>
      </main>
    </div>
  );
}

export default function App() {
  if (!HAS_API_KEY) {
    return <TrailExplorerWorkspace hasApiKey={false} />;
  }

  return (
    <APIProvider
      apiKey={API_KEY}
      libraries={['maps3d', 'marker', 'places', 'elevation']}
      version="weekly"
      language="en"
      region="US"
    >
      <TrailExplorerWorkspace hasApiKey={true} />
    </APIProvider>
  );
}
