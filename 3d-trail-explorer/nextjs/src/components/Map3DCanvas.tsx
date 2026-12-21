'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type MutableRefObject,
} from 'react';
import { X } from 'lucide-react';
import { TrailMarker3D } from '@/components/TrailMarker3D';
import {
  ATTRIBUTION_IDS,
  CHAPTER_STOPS,
  INITIAL_CAMERA_VIEW,
  INITIAL_MAP_CENTER,
  TRAIL_PATH,
} from '@/lib/trail-data';
import type {
  CameraTelemetry,
  ChapterStop,
  ElevationSample,
  PlaceSummary,
} from '@/types/trail';

export interface PopoverInfo {
  title: string;
  subtitle: string;
  elevationText: string | null;
  anchor: google.maps.LatLngAltitudeLiteral;
}

interface Map3DCanvasProps {
  mapRef: MutableRefObject<google.maps.maps3d.Map3DElement | null>;
  mapMode: 'SATELLITE' | 'HYBRID';
  activeChapterId: ChapterStop['id'] | null;
  searchedPlace: PlaceSummary | null;
  scrubSample: ElevationSample | null;
  popoverInfo: PopoverInfo | null;
  onSelectChapter: (chapter: ChapterStop) => void;
  onSelectSearchedPlace: (place: PlaceSummary) => void;
  onDismissPopover: () => void;
  onTelemetryChange: (telemetry: CameraTelemetry) => void;
  onMapError: (message: string) => void;
}

const MAP_CONTAINER_STYLE = {
  width: '100%',
  height: '100%',
  display: 'block',
} as const;

export function Map3DCanvas({
  mapRef,
  mapMode,
  activeChapterId,
  searchedPlace,
  scrubSample,
  popoverInfo,
  onSelectChapter,
  onSelectSearchedPlace,
  onDismissPopover,
  onTelemetryChange,
  onMapError,
}: Map3DCanvasProps) {
  const rafRef = useRef<number | null>(null);

  const emitTelemetry = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const el = mapRef.current;
      if (!el) return;
      const center = el.center;
      onTelemetryChange({
        heading: typeof el.heading === 'number' ? el.heading : INITIAL_CAMERA_VIEW.heading,
        tilt: typeof el.tilt === 'number' ? el.tilt : INITIAL_CAMERA_VIEW.tilt,
        range: typeof el.range === 'number' ? el.range : INITIAL_CAMERA_VIEW.range,
        lat: center ? center.lat : INITIAL_MAP_CENTER.lat,
        lng: center ? center.lng : INITIAL_MAP_CENTER.lng,
      });
    });
  }, [mapRef, onTelemetryChange]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleMapError = useCallback(() => {
    onMapError(
      'Photorealistic 3D Tiles encountered a rendering error. Verify WebGL2 support and your Google Maps API key.'
    );
  }, [onMapError]);

  const searchedLat = searchedPlace?.location.lat ?? null;
  const searchedLng = searchedPlace?.location.lng ?? null;
  const searchedMarkerPosition = useMemo<google.maps.LatLngAltitudeLiteral | null>(() => {
    if (searchedLat === null || searchedLng === null) return null;
    return { lat: searchedLat, lng: searchedLng, altitude: 36 };
  }, [searchedLat, searchedLng]);

  const scrubLat = scrubSample?.lat ?? null;
  const scrubLng = scrubSample?.lng ?? null;
  const scrubMarkerPosition = useMemo<google.maps.LatLngAltitudeLiteral | null>(() => {
    if (scrubLat === null || scrubLng === null) return null;
    return { lat: scrubLat, lng: scrubLng, altitude: 34 };
  }, [scrubLat, scrubLng]);

  const handleSelectSearchMarker = useCallback(() => {
    if (searchedPlace) {
      onSelectSearchedPlace(searchedPlace);
    }
  }, [searchedPlace, onSelectSearchedPlace]);

  const handleSelectScrubMarker = useCallback(() => {
    // Scrub marker click keeps focus on current elevation point
  }, []);

  return (
    <gmp-map-3d
      ref={mapRef}
      data-testid="gmp-map-3d"
      mode={mapMode}
      center={INITIAL_MAP_CENTER}
      range={INITIAL_CAMERA_VIEW.range}
      tilt={INITIAL_CAMERA_VIEW.tilt}
      heading={INITIAL_CAMERA_VIEW.heading}
      internalUsageAttributionIds={ATTRIBUTION_IDS}
      style={MAP_CONTAINER_STYLE}
      ongmp-headingchange={emitTelemetry}
      ongmp-tiltchange={emitTelemetry}
      ongmp-rangechange={emitTelemetry}
      ongmp-centerchange={emitTelemetry}
      ongmp-error={handleMapError}
    >
      {/* Bright Red RGB(255, 0, 0) Extruded 3D Trail Route */}
      <gmp-polyline-3d
        path={TRAIL_PATH}
        strokeColor="rgb(255, 0, 0)"
        strokeWidth={8}
        altitudeMode="RELATIVE_TO_GROUND"
        extruded
        drawsOccludedSegments
      />

      {/* Interactive 3D Chapter Trailhead & Viewpoint Markers */}
      {CHAPTER_STOPS.map((chapter) => {
        const isActive = activeChapterId === chapter.id;
        return (
          <TrailMarker3D
            key={chapter.id}
            position={chapter.markerPosition}
            title={chapter.title}
            label={chapter.shortLabel}
            glyphText={chapter.glyphText}
            background={isActive ? '#ef4444' : '#0f172a'}
            borderColor={isActive ? '#ffffff' : '#f87171'}
            glyphColor="#ffffff"
            scale={isActive ? 1.25 : 1.0}
            zIndex={isActive ? 30 : 15}
            onSelect={() => onSelectChapter(chapter)}
          />
        );
      })}

      {/* Searched Landmark 3D Marker */}
      {searchedPlace && searchedMarkerPosition ? (
        <TrailMarker3D
          position={searchedMarkerPosition}
          title={searchedPlace.displayName}
          label={searchedPlace.displayName}
          glyphText="★"
          background="#0284c7"
          borderColor="#e0f2fe"
          glyphColor="#ffffff"
          scale={1.2}
          zIndex={40}
          onSelect={handleSelectSearchMarker}
        />
      ) : null}

      {/* Elevation Chart Scrub Marker */}
      {scrubSample && scrubMarkerPosition ? (
        <TrailMarker3D
          position={scrubMarkerPosition}
          title={`Elevation ${Math.round(scrubSample.elevationMeters)} m`}
          label={`${Math.round(scrubSample.elevationMeters)} m`}
          glyphText="▲"
          background="#f59e0b"
          borderColor="#ffffff"
          glyphColor="#0f172a"
          scale={1.05}
          zIndex={45}
          onSelect={handleSelectScrubMarker}
        />
      ) : null}

      {/* Contextual 3D Popover */}
      <gmp-popover
        open={Boolean(popoverInfo)}
        positionAnchor={popoverInfo?.anchor ?? null}
        altitudeMode="RELATIVE_TO_GROUND"
        autoPanDisabled
      >
        {popoverInfo ? (
          <div className="map-popover-card">
            <div className="map-popover-header">
              <strong>{popoverInfo.title}</strong>
              <button
                type="button"
                className="popover-close-btn"
                aria-label="Close viewpoint details"
                onClick={onDismissPopover}
              >
                <X size={13} />
              </button>
            </div>
            <p className="map-popover-subtitle">{popoverInfo.subtitle}</p>
            {popoverInfo.elevationText ? (
              <span className="map-popover-elev">{popoverInfo.elevationText}</span>
            ) : null}
          </div>
        ) : null}
      </gmp-popover>
    </gmp-map-3d>
  );
}
