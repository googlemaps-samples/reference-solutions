import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pin } from '@vis.gl/react-google-maps';
import {
  GestureHandling,
  Map3D,
  MapMode,
  Marker3D,
  Polyline3D,
  Popover,
  useMap3D,
  type Map3DCameraChangedEvent,
  type Map3DRef
} from '@vis.gl/react-google-maps/3d';
import {
  INITIAL_CAMERA,
  INTERNAL_USAGE_ATTRIBUTION_ID,
  TRAIL_3D_PATH,
  TRAIL_CHAPTERS
} from '../data/tahoeTrail';
import type {
  CameraTelemetry,
  ChapterId,
  ElevationSample,
  SelectedLandmark,
  TrailChapter
} from '../types/trail';

interface TrailMap3DProps {
  map3dRef: React.RefObject<Map3DRef>;
  mapMode: MapMode;
  activeChapterId: ChapterId | null;
  selectedLandmark: SelectedLandmark | null;
  hoveredSample: ElevationSample | null;
  onCameraTelemetry: (telemetry: CameraTelemetry) => void;
  onSelectChapter: (chapter: TrailChapter) => void;
  onMapError: (message: string) => void;
}

const Map3DDomBridge: React.FC = () => {
  const map3d = useMap3D();

  useEffect(() => {
    if (!map3d) return;
    map3d.setAttribute('data-testid', 'gmp-map-3d');
  }, [map3d]);

  return null;
};

interface ChapterMarkerItemProps {
  chapter: TrailChapter;
  isActive: boolean;
  onRegisterMarker: (
    id: ChapterId,
    el: google.maps.maps3d.Marker3DElement | google.maps.maps3d.Marker3DInteractiveElement | null
  ) => void;
  onMarkerClick: (chapter: TrailChapter) => void;
}

const ChapterMarkerItem: React.FC<ChapterMarkerItemProps> = React.memo(
  ({ chapter, isActive, onRegisterMarker, onMarkerClick }) => {
    const handleClick = useCallback(() => {
      onMarkerClick(chapter);
    }, [chapter, onMarkerClick]);

    const handleRef = useCallback(
      (
        el:
          | google.maps.maps3d.Marker3DElement
          | google.maps.maps3d.Marker3DInteractiveElement
          | null
      ) => {
        onRegisterMarker(chapter.id, el);
      },
      [chapter.id, onRegisterMarker]
    );

    return (
      <Marker3D
        ref={handleRef}
        position={chapter.markerPosition}
        altitudeMode="RELATIVE_TO_GROUND"
        extruded={true}
        title={chapter.shortTitle}
        zIndex={isActive ? 20 : 10}
        onClick={handleClick}
      >
        <Pin
          background={isActive ? '#ff0000' : chapter.pinColor}
          borderColor="#ffffff"
          glyphColor="#ffffff"
          glyphText={chapter.pinGlyph}
          scale={isActive ? 1.25 : 1.0}
        />
      </Marker3D>
    );
  }
);
ChapterMarkerItem.displayName = 'ChapterMarkerItem';

export const TrailMap3D: React.FC<TrailMap3DProps> = ({
  map3dRef,
  mapMode,
  activeChapterId,
  selectedLandmark,
  hoveredSample,
  onCameraTelemetry,
  onSelectChapter,
  onMapError
}) => {
  const markerElementsRef = useRef<
    Record<string, google.maps.maps3d.Marker3DInteractiveElement | null>
  >({});
  const [popoverChapter, setPopoverChapter] = useState<TrailChapter | null>(null);
  const [popoverAnchor, setPopoverAnchor] =
    useState<google.maps.maps3d.Marker3DInteractiveElement | null>(null);

  const handleRegisterMarker = useCallback(
    (
      id: ChapterId,
      el:
        | google.maps.maps3d.Marker3DElement
        | google.maps.maps3d.Marker3DInteractiveElement
        | null
    ) => {
      markerElementsRef.current[id] =
        el as google.maps.maps3d.Marker3DInteractiveElement | null;
    },
    []
  );

  const handleChapterMarkerClick = useCallback(
    (chapter: TrailChapter) => {
      const anchor = markerElementsRef.current[chapter.id] ?? null;
      setPopoverChapter(chapter);
      setPopoverAnchor(anchor);
      onSelectChapter(chapter);
    },
    [onSelectChapter]
  );

  const handleCameraChanged = useCallback(
    (event: Map3DCameraChangedEvent) => {
      const { center, heading, tilt, range } = event.detail;
      onCameraTelemetry({
        heading,
        tilt,
        range,
        centerLat: center.lat,
        centerLng: center.lng
      });
    },
    [onCameraTelemetry]
  );

  const handleError = useCallback(() => {
    onMapError(
      'Photorealistic 3D rendering encountered a WebGL2 or tile loading error.'
    );
  }, [onMapError]);

  const showSearchedPin =
    selectedLandmark && selectedLandmark.source === 'place';

  return (
    <div className="map-3d-container" data-testid="map-3d-container">
      <Map3D
        ref={map3dRef}
        id="tahoe-trail-3d-map"
        internalUsageAttributionIds={[INTERNAL_USAGE_ATTRIBUTION_ID]}
        mode={mapMode}
        gestureHandling={GestureHandling.GREEDY}
        defaultCenter={INITIAL_CAMERA.center}
        defaultRange={INITIAL_CAMERA.range}
        defaultTilt={INITIAL_CAMERA.tilt}
        defaultHeading={INITIAL_CAMERA.heading}
        onCameraChanged={handleCameraChanged}
        onError={handleError}
        style={{ width: '100%', height: '100%' }}
      >
        <Map3DDomBridge />

        {/* Bright red RGB(255, 0, 0) extruded 3D hiking trail route */}
        <Polyline3D
          path={TRAIL_3D_PATH}
          strokeColor="rgb(255, 0, 0)"
          strokeWidth={8}
          altitudeMode="RELATIVE_TO_GROUND"
          extruded={true}
          drawsOccludedSegments={true}
        />

        {/* Interactive 3D trailhead & viewpoint markers */}
        {TRAIL_CHAPTERS.map((chapter) => (
          <ChapterMarkerItem
            key={chapter.id}
            chapter={chapter}
            isActive={activeChapterId === chapter.id}
            onRegisterMarker={handleRegisterMarker}
            onMarkerClick={handleChapterMarkerClick}
          />
        ))}

        {/* Searched Places API landmark 3D marker */}
        {showSearchedPin && (
          <Marker3D
            position={{
              lat: selectedLandmark.location.lat,
              lng: selectedLandmark.location.lng,
              altitude: 28
            }}
            altitudeMode="RELATIVE_TO_GROUND"
            extruded={true}
            title={selectedLandmark.title}
            zIndex={30}
            onClick={() => {}}
          >
            <Pin
              background="#0ea5e9"
              borderColor="#ffffff"
              glyphColor="#ffffff"
              glyphText="★"
              scale={1.2}
            />
          </Marker3D>
        )}

        {/* Hovered Elevation Profile sample marker */}
        {hoveredSample && (
          <Marker3D
            position={{
              lat: hoveredSample.lat,
              lng: hoveredSample.lng,
              altitude: 24
            }}
            altitudeMode="RELATIVE_TO_GROUND"
            extruded={true}
            title={`${Math.round(hoveredSample.elevationMeters)} m`}
            zIndex={25}
          >
            <Pin
              background="#f43f5e"
              borderColor="#ffffff"
              glyphColor="#ffffff"
              glyphText="▲"
              scale={0.85}
            />
          </Marker3D>
        )}

        {/* 3D Popover anchored to clicked viewpoint marker */}
        {popoverChapter && popoverAnchor && (
          <Popover
            anchor={popoverAnchor}
            open={true}
            onClose={() => {
              setPopoverChapter(null);
              setPopoverAnchor(null);
            }}
            headerContent={
              <strong style={{ color: '#0f172a', fontSize: '13px' }}>
                {popoverChapter.label}
              </strong>
            }
          >
            <div
              style={{
                color: '#334155',
                fontSize: '12px',
                lineHeight: 1.45,
                maxWidth: '220px'
              }}
            >
              {popoverChapter.description}
            </div>
          </Popover>
        )}
      </Map3D>
    </div>
  );
};
