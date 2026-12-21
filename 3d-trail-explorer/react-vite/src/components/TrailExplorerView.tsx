import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import { Layers, Mountain } from 'lucide-react';
import {
  ATTRIBUTION_IDS,
  INITIAL_CAMERA_VIEW,
  INITIAL_MAP_CENTER,
  SEED_SEARCH_QUERY,
  TAHOE_LOCATION_BIAS,
  TOUR_CHAPTERS,
  TRAIL_POLYLINE_PATH,
  TRAIL_WAYPOINTS,
  buildElevationSeries,
  type ActiveLocationDetails,
  type ElevationSamplePoint,
  type TourChapter,
  type TrailMetrics,
} from '../data/trailData';
import { ChapterTourPanel } from './ChapterTourPanel';
import { ElevationProfilePanel } from './ElevationProfilePanel';
import { LandmarkSearchBar, PLACE_FIELDS } from './LandmarkSearchBar';
import { SelectedViewpointCard } from './SelectedViewpointCard';
import { ViewpointMarker3D } from './ViewpointMarker3D';

interface CameraTelemetry {
  heading: number;
  tilt: number;
  range: number;
}

interface SearchedLandmarkState {
  id: string;
  title: string;
  subtitle: string;
  position: google.maps.LatLngAltitudeLiteral;
}

export function TrailExplorerView() {
  const mapRef = useRef<google.maps.maps3d.Map3DElement>(null);
  const { ElevationService } = useMapsLibrary('elevation');
  const { Place } = useMapsLibrary('places');

  const [activeChapterId, setActiveChapterId] = useState<TourChapter['id'] | null>('overview');
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [telemetry, setTelemetry] = useState<CameraTelemetry>({
    heading: INITIAL_CAMERA_VIEW.heading,
    tilt: INITIAL_CAMERA_VIEW.tilt,
    range: INITIAL_CAMERA_VIEW.range,
  });

  const [elevationSamples, setElevationSamples] = useState<ElevationSamplePoint[]>([]);
  const [trailMetrics, setTrailMetrics] = useState<TrailMetrics | null>(null);
  const [elevationLoading, setElevationLoading] = useState(true);
  const [elevationError, setElevationError] = useState<string | null>(null);
  const [hoveredSample, setHoveredSample] = useState<ElevationSamplePoint | null>(null);

  const [activeDetails, setActiveDetails] = useState<ActiveLocationDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);

  const [searchedLandmark, setSearchedLandmark] = useState<SearchedLandmarkState | null>(null);
  const [searchedMarkerEl, setSearchedMarkerEl] =
    useState<google.maps.maps3d.Marker3DInteractiveElement | null>(null);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);

  const elevationInitRef = useRef(false);
  const seedSearchInitRef = useRef(false);
  const chapterPlaceCacheRef = useRef<Map<string, ActiveLocationDetails>>(new Map());

  // Fetch Elevation Profile along the Lake Tahoe trail once using ElevationService
  useEffect(() => {
    if (!ElevationService || elevationInitRef.current) return;
    elevationInitRef.current = true;

    let cancelled = false;
    const elevator = new ElevationService();

    elevator
      .getElevationAlongPath({
        path: [...TRAIL_WAYPOINTS],
        samples: 64,
      })
      .then((response) => {
        if (cancelled) return;
        const { samples, metrics } = buildElevationSeries(response.results);
        setElevationSamples(samples);
        setTrailMetrics(metrics);
        setElevationError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setElevationError(
          err instanceof Error
            ? `Elevation profile unavailable: ${err.message}`
            : 'Unable to fetch Elevation API profile.',
        );
      })
      .finally(() => {
        if (!cancelled) setElevationLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [ElevationService]);

  const queryElevationPoint = useCallback(
    async (lat: number, lng: number): Promise<number | null> => {
      if (!ElevationService) return null;
      try {
        const elevator = new ElevationService();
        const response = await elevator.getElevationForLocations({
          locations: [{ lat, lng }],
        });
        const first = response.results?.[0];
        return typeof first?.elevation === 'number' ? first.elevation : null;
      } catch {
        return null;
      }
    },
    [ElevationService],
  );

  // Initial seed search for Emerald Bay State Park using Places API (New)
  useEffect(() => {
    if (!Place || seedSearchInitRef.current) return;
    seedSearchInitRef.current = true;

    let cancelled = false;
    setDetailsLoading(true);

    Place.searchByText({
      textQuery: SEED_SEARCH_QUERY,
      fields: [...PLACE_FIELDS],
      locationBias: TAHOE_LOCATION_BIAS,
      maxResultCount: 1,
    })
      .then(async ({ places }) => {
        if (cancelled) return;
        const first = places?.[0];
        const overview = TOUR_CHAPTERS[0];
        const lat = first?.location?.lat() ?? overview.markerPosition.lat;
        const lng = first?.location?.lng() ?? overview.markerPosition.lng;
        const elevationMeters = await queryElevationPoint(lat, lng);
        if (cancelled) return;

        const details: ActiveLocationDetails = {
          source: 'chapter',
          title: overview.title,
          subtitle: overview.subtitle,
          placeId: first?.id,
          displayName: first?.displayName ?? overview.title,
          formattedAddress: first?.formattedAddress ?? undefined,
          rating: first?.rating ?? null,
          userRatingCount: first?.userRatingCount ?? null,
          googleMapsUri: first?.googleMapsURI ?? null,
          elevationMeters,
          lat,
          lng,
        };
        chapterPlaceCacheRef.current.set(overview.id, details);
        setActiveDetails(details);
      })
      .catch(() => {
        if (cancelled) return;
        const overview = TOUR_CHAPTERS[0];
        setActiveDetails({
          source: 'chapter',
          title: overview.title,
          subtitle: overview.subtitle,
          lat: overview.markerPosition.lat,
          lng: overview.markerPosition.lng,
          elevationMeters: null,
        });
      })
      .finally(() => {
        if (!cancelled) setDetailsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [Place, queryElevationPoint]);

  const enrichChapterDetails = useCallback(
    async (chapter: TourChapter) => {
      const cached = chapterPlaceCacheRef.current.get(chapter.id);
      if (cached) {
        setActiveDetails(cached);
        return;
      }

      setDetailsLoading(true);
      try {
        const [{ places }, elevationMeters] = await Promise.all([
          Place.searchByText({
            textQuery: chapter.placeQuery,
            fields: [...PLACE_FIELDS],
            locationBias: TAHOE_LOCATION_BIAS,
            maxResultCount: 1,
          }),
          queryElevationPoint(chapter.markerPosition.lat, chapter.markerPosition.lng),
        ]);

        const match = places?.[0];
        const details: ActiveLocationDetails = {
          source: 'chapter',
          title: chapter.title,
          subtitle: chapter.subtitle,
          placeId: match?.id,
          displayName: match?.displayName ?? chapter.title,
          formattedAddress: match?.formattedAddress ?? undefined,
          rating: match?.rating ?? null,
          userRatingCount: match?.userRatingCount ?? null,
          googleMapsUri: match?.googleMapsURI ?? null,
          elevationMeters,
          lat: chapter.markerPosition.lat,
          lng: chapter.markerPosition.lng,
        };
        chapterPlaceCacheRef.current.set(chapter.id, details);
        setActiveDetails(details);
      } catch {
        const elevationMeters = await queryElevationPoint(
          chapter.markerPosition.lat,
          chapter.markerPosition.lng,
        );
        setActiveDetails({
          source: 'chapter',
          title: chapter.title,
          subtitle: chapter.subtitle,
          elevationMeters,
          lat: chapter.markerPosition.lat,
          lng: chapter.markerPosition.lng,
        });
      } finally {
        setDetailsLoading(false);
      }
    },
    [Place, queryElevationPoint],
  );

  const flyToChapter = useCallback(
    (chapter: TourChapter, fromAutoPlay = false) => {
      if (!fromAutoPlay) {
        setIsAutoPlaying(false);
      }
      setActiveChapterId(chapter.id);
      setIsPopoverOpen(false);
      setSearchError(null);

      mapRef.current?.flyCameraTo({
        endCamera: chapter.camera,
        durationMillis: 2200,
      });

      void enrichChapterDetails(chapter);
    },
    [enrichChapterDetails],
  );

  const handleMarkerSelect = useCallback(
    (id: string) => {
      if (id === 'searched-landmark') {
        setIsPopoverOpen((prev) => !prev);
        return;
      }
      const chapter = TOUR_CHAPTERS.find((c) => c.id === id);
      if (chapter) {
        flyToChapter(chapter);
      }
    },
    [flyToChapter],
  );

  // Auto-play camera tour interval
  useEffect(() => {
    if (!isAutoPlaying) return;
    const timer = window.setInterval(() => {
      const currentIdx = TOUR_CHAPTERS.findIndex((c) => c.id === activeChapterId);
      const nextIdx = currentIdx >= 0 ? (currentIdx + 1) % TOUR_CHAPTERS.length : 0;
      flyToChapter(TOUR_CHAPTERS[nextIdx], true);
    }, 6200);

    return () => window.clearInterval(timer);
  }, [activeChapterId, flyToChapter, isAutoPlaying]);

  const handleToggleAutoPlay = useCallback(() => {
    setIsAutoPlaying((prev) => {
      const next = !prev;
      if (next) {
        const currentIdx = TOUR_CHAPTERS.findIndex((c) => c.id === activeChapterId);
        const nextIdx = currentIdx >= 0 ? (currentIdx + 1) % TOUR_CHAPTERS.length : 0;
        flyToChapter(TOUR_CHAPTERS[nextIdx], true);
      }
      return next;
    });
  }, [activeChapterId, flyToChapter]);

  const handlePlaceResolved = useCallback(
    async (place: google.maps.places.Place) => {
      const loc = place.location;
      if (!loc) return;
      const lat = loc.lat();
      const lng = loc.lng();

      setIsAutoPlaying(false);
      setActiveChapterId(null);
      setDetailsLoading(true);

      const elevationMeters = await queryElevationPoint(lat, lng);
      const groundAltitude = elevationMeters ?? 1900;

      setSearchedLandmark({
        id: 'searched-landmark',
        title: place.displayName ?? 'Searched Landmark',
        subtitle: place.formattedAddress ?? 'Lake Tahoe Region',
        position: { lat, lng, altitude: 24 },
      });
      setIsPopoverOpen(true);

      setActiveDetails({
        source: 'search',
        title: place.displayName ?? 'Searched Landmark',
        placeId: place.id,
        displayName: place.displayName ?? undefined,
        formattedAddress: place.formattedAddress ?? undefined,
        rating: place.rating ?? null,
        userRatingCount: place.userRatingCount ?? null,
        googleMapsUri: place.googleMapsURI ?? null,
        elevationMeters,
        lat,
        lng,
      });
      setDetailsLoading(false);

      mapRef.current?.flyCameraTo({
        endCamera: {
          center: { lat, lng, altitude: groundAltitude },
          tilt: 64,
          heading: 20,
          range: 1600,
        },
        durationMillis: 2400,
      });
    },
    [queryElevationPoint],
  );

  const handleFocusSample = useCallback((sample: ElevationSamplePoint) => {
    setIsAutoPlaying(false);
    mapRef.current?.flyCameraTo({
      endCamera: {
        center: {
          lat: sample.lat,
          lng: sample.lng,
          altitude: sample.elevationMeters,
        },
        tilt: 66,
        heading: 315,
        range: 950,
      },
      durationMillis: 1500,
    });
  }, []);

  const syncTelemetry = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    setTelemetry({
      heading: Math.round(((map.heading ?? 0) % 360 + 360) % 360),
      tilt: Math.round(map.tilt ?? 0),
      range: Math.round(map.range ?? 0),
    });
  }, []);

  const handleMapError = useCallback(() => {
    setMapError(
      '3D map rendering encountered an error. Photorealistic 3D Tiles require WebGL2 and a valid Maps JavaScript API key.',
    );
  }, []);

  const handleResetOverview = useCallback(() => {
    flyToChapter(TOUR_CHAPTERS[0]);
  }, [flyToChapter]);

  const hoveredMarkerPosition = useMemo<google.maps.LatLngAltitudeLiteral | null>(() => {
    if (!hoveredSample) return null;
    return {
      lat: hoveredSample.lat,
      lng: hoveredSample.lng,
      altitude: 22,
    };
  }, [hoveredSample]);

  return (
    <div className="trail-explorer-app" data-testid="trail-explorer-app">
      <header className="explorer-header">
        <div className="brand-group">
          <div className="brand-icon" aria-hidden="true">
            <Mountain size={18} />
          </div>
          <div className="brand-text">
            <h1>Lake Tahoe 3D Trail Explorer</h1>
            <div className="brand-subtitle">
              <span className="trail-dot" aria-hidden="true" />
              <span>Emerald Bay &amp; Rubicon Ridge · 3D Terrain</span>
            </div>
          </div>
        </div>

        <LandmarkSearchBar
          onPlaceResolved={handlePlaceResolved}
          onSearchError={setSearchError}
        />

        <div
          className="telemetry-badge"
          data-testid="camera-telemetry-badge"
          aria-live="polite"
        >
          <span className="telemetry-item">
            <span className="telemetry-label">HDG</span>
            <span className="telemetry-val">{telemetry.heading}°</span>
          </span>
          <span className="telemetry-item">
            <span className="telemetry-label">TILT</span>
            <span className="telemetry-val">{telemetry.tilt}°</span>
          </span>
          <span className="telemetry-item">
            <span className="telemetry-label">RNG</span>
            <span className="telemetry-val">{telemetry.range.toLocaleString()}m</span>
          </span>
        </div>

        <button
          type="button"
          className="mobile-drawer-toggle"
          onClick={() => setIsSidebarOpen((prev) => !prev)}
          aria-expanded={isSidebarOpen}
        >
          <Layers size={14} aria-hidden="true" />
          <span>{isSidebarOpen ? 'Hide Trail Panel' : 'Show Trail Panel'}</span>
        </button>
      </header>

      <div className="explorer-workspace">
        <aside className={`explorer-sidebar${isSidebarOpen ? '' : ' collapsed'}`}>
          {searchError && (
            <div className="search-error-pill" role="status">
              {searchError}
            </div>
          )}

          <ChapterTourPanel
            chapters={TOUR_CHAPTERS}
            activeChapterId={activeChapterId}
            isAutoPlaying={isAutoPlaying}
            onSelectChapter={flyToChapter}
            onToggleAutoPlay={handleToggleAutoPlay}
          />

          <SelectedViewpointCard details={activeDetails} isLoading={detailsLoading} />

          <ElevationProfilePanel
            samples={elevationSamples}
            metrics={trailMetrics}
            isLoading={elevationLoading}
            error={elevationError}
            activeSampleIndex={hoveredSample?.index ?? null}
            onHoverSample={setHoveredSample}
            onFocusSample={handleFocusSample}
          />
        </aside>

        <main className="map-3d-container" data-testid="map-3d-container">
          {mapError ? (
            <div className="map-status-banner" role="alert">
              <div className="status-box">
                <h2>3D Map Unavailable</h2>
                <p>{mapError}</p>
              </div>
            </div>
          ) : (
            <gmp-map-3d
              ref={mapRef}
              className="map-3d-element"
              data-testid="gmp-map-3d"
              mode="HYBRID"
              center={INITIAL_MAP_CENTER}
              range={INITIAL_CAMERA_VIEW.range}
              tilt={INITIAL_CAMERA_VIEW.tilt}
              heading={INITIAL_CAMERA_VIEW.heading}
              internalUsageAttributionIds={ATTRIBUTION_IDS}
              ongmp-headingchange={syncTelemetry}
              ongmp-tiltchange={syncTelemetry}
              ongmp-rangechange={syncTelemetry}
              ongmp-error={handleMapError}
            >
              <gmp-polyline-3d
                path={TRAIL_POLYLINE_PATH}
                strokeColor="rgb(255, 0, 0)"
                outerColor="rgba(127, 29, 29, 0.85)"
                outerWidth={0.25}
                strokeWidth={8}
                altitudeMode="RELATIVE_TO_GROUND"
                extruded
                drawsOccludedSegments
              />

              {TOUR_CHAPTERS.map((chapter) => (
                <ViewpointMarker3D
                  key={chapter.id}
                  id={chapter.id}
                  position={chapter.markerPosition}
                  title={chapter.title}
                  label={chapter.shortLabel}
                  glyphText={String(chapter.chapterNumber)}
                  isActive={activeChapterId === chapter.id}
                  onSelect={handleMarkerSelect}
                />
              ))}

              {searchedLandmark && (
                <ViewpointMarker3D
                  id={searchedLandmark.id}
                  position={searchedLandmark.position}
                  title={searchedLandmark.title}
                  label={searchedLandmark.title}
                  glyphText="★"
                  isActive
                  variant="search"
                  onSelect={handleMarkerSelect}
                  onMarkerElementReady={setSearchedMarkerEl}
                />
              )}

              {searchedLandmark && searchedMarkerEl && (
                <gmp-popover
                  open={isPopoverOpen}
                  positionAnchor={searchedMarkerEl}
                  altitudeMode="RELATIVE_TO_GROUND"
                >
                  <div className="popover-content">
                    <div className="popover-title">{searchedLandmark.title}</div>
                    <div className="popover-subtitle">{searchedLandmark.subtitle}</div>
                  </div>
                </gmp-popover>
              )}

              {hoveredMarkerPosition && (
                <gmp-marker-3d
                  position={hoveredMarkerPosition}
                  title="Trail Elevation Sample"
                  label={`${Math.round(hoveredSample?.elevationMeters ?? 0)} m`}
                  altitudeMode="RELATIVE_TO_GROUND"
                  extruded
                />
              )}
            </gmp-map-3d>
          )}

          <div className="map-overlay-legend">
            <span className="legend-swatch" aria-hidden="true" />
            <span>3D Trail Route</span>
            <button
              type="button"
              className="reset-view-btn"
              onClick={handleResetOverview}
            >
              Reset Overview
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
