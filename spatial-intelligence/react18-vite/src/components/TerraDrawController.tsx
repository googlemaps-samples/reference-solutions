import { useEffect, useRef, useState } from 'react';
import { useMap } from '@vis.gl/react-google-maps';
import {
  TerraDraw,
  TerraDrawPolygonMode,
  TerraDrawSelectMode,
} from 'terra-draw';
import { TerraDrawGoogleMapsAdapter } from 'terra-draw-google-maps-adapter';
import { Pentagon, MousePointer2, Trash2 } from 'lucide-react';
import type { TerraDrawModeType } from '../types/gis';

interface TerraDrawControllerProps {
  mode: TerraDrawModeType;
  hasActiveZone: boolean;
  onModeChange: (mode: TerraDrawModeType) => void;
  onPolygonChange: (ring: [number, number][] | null) => void;
}

export function TerraDrawController({
  mode,
  hasActiveZone,
  onModeChange,
  onPolygonChange,
}: TerraDrawControllerProps) {
  const map = useMap('nyc-gis-map');
  const drawRef = useRef<TerraDraw | null>(null);
  const [drawReady, setDrawReady] = useState(false);

  const onModeChangeRef = useRef(onModeChange);
  onModeChangeRef.current = onModeChange;
  const onPolygonChangeRef = useRef(onPolygonChange);
  onPolygonChangeRef.current = onPolygonChange;
  const modeRef = useRef<TerraDrawModeType>(mode);
  modeRef.current = mode;

  useEffect(() => {
    if (!map) return;

    let disposed = false;
    let projListener: google.maps.MapsEventListener | null = null;

    const initTerraDraw = () => {
      if (disposed || drawRef.current) return;

      const draw = new TerraDraw({
        adapter: new TerraDrawGoogleMapsAdapter({
          map,
          lib: google.maps,
          coordinatePrecision: 9,
          isolatedData: true,
        }),
        modes: [
          new TerraDrawSelectMode({
            flags: {
              polygon: {
                feature: {
                  draggable: true,
                  rotateable: false,
                  coordinates: {
                    midpoints: true,
                    draggable: true,
                    deletable: true,
                  },
                },
              },
            },
            styles: {
              selectedPolygonColor: '#0ea5e9',
              selectedPolygonFillOpacity: 0.24,
              selectedPolygonOutlineColor: '#0369a1',
              selectedPolygonOutlineOpacity: 1,
              selectedPolygonOutlineWidth: 3,
              selectionPointColor: '#ffffff',
              selectionPointOutlineColor: '#0369a1',
              selectionPointWidth: 6,
              selectionPointOutlineWidth: 2,
              midPointColor: '#38bdf8',
              midPointOutlineColor: '#0369a1',
              midPointWidth: 4,
              midPointOutlineWidth: 1.5,
            },
          }),
          new TerraDrawPolygonMode({
            editable: true,
            styles: {
              fillColor: '#0ea5e9',
              fillOpacity: 0.22,
              outlineColor: '#0284c7',
              outlineOpacity: 0.95,
              outlineWidth: 3,
              closingPointColor: '#f97316',
              closingPointWidth: 6,
              closingPointOutlineColor: '#ffffff',
              closingPointOutlineWidth: 2,
              coordinatePointColor: '#0ea5e9',
              coordinatePointWidth: 5,
              coordinatePointOutlineColor: '#ffffff',
              coordinatePointOutlineWidth: 2,
            },
          }),
        ],
      });

      const extractLatestPolygonRing = (): [number, number][] | null => {
        const snapshot = draw.getSnapshot();
        const finishedPolygons = snapshot.filter(
          (f) =>
            f.geometry.type === 'Polygon' &&
            f.properties?.mode === 'polygon' &&
            !f.properties?.currentlyDrawing
        );
        if (finishedPolygons.length === 0) return null;
        const latest = finishedPolygons[finishedPolygons.length - 1];
        if (latest.geometry.type !== 'Polygon') return null;
        const outer = latest.geometry.coordinates[0] as [number, number][];
        return outer && outer.length >= 4 ? outer : null;
      };

      draw.on('ready', () => {
        if (disposed) return;
        setDrawReady(true);
        if (modeRef.current !== 'static') {
          draw.setMode(modeRef.current);
        }
      });

      draw.on('finish', (finishedId) => {
        if (disposed) return;
        // Keep only the newly finished polygon as the active study zone
        const snapshot = draw.getSnapshot();
        const staleIds = snapshot
          .filter((f) => f.id !== finishedId && f.geometry.type === 'Polygon')
          .map((f) => f.id)
          .filter((id): id is string | number => id !== undefined);
        if (staleIds.length > 0) {
          try {
            draw.removeFeatures(staleIds);
          } catch {
            // Ignore if feature already removed
          }
        }
        const ring = extractLatestPolygonRing();
        onPolygonChangeRef.current(ring);
        draw.setMode('select');
        onModeChangeRef.current('select');
      });

      draw.on('change', (_ids, type) => {
        if (disposed) return;
        if (type === 'update' || type === 'delete') {
          const ring = extractLatestPolygonRing();
          if (ring) {
            onPolygonChangeRef.current(ring);
          }
        }
      });

      draw.start();
      drawRef.current = draw;
    };

    if (map.getProjection()) {
      initTerraDraw();
    } else {
      projListener = map.addListener('projection_changed', () => {
        if (projListener) {
          google.maps.event.removeListener(projListener);
          projListener = null;
        }
        initTerraDraw();
      });
    }

    return () => {
      disposed = true;
      setDrawReady(false);
      if (projListener) {
        google.maps.event.removeListener(projListener);
      }
      if (drawRef.current) {
        try {
          drawRef.current.stop();
        } catch {
          // Ignore stop errors if already stopped
        }
        drawRef.current = null;
      }
    };
  }, [map]);

  // Sync React mode state into Terra Draw instance
  useEffect(() => {
    const draw = drawRef.current;
    if (!draw || !drawReady) return;
    try {
      if (draw.getMode() !== mode) {
        draw.setMode(mode);
      }
    } catch {
      // Ignore if Terra Draw is transitioning
    }
  }, [mode, drawReady]);

  const handleDrawPolygonClick = () => {
    const nextMode: TerraDrawModeType =
      mode === 'polygon' ? 'static' : 'polygon';
    onModeChange(nextMode);
  };

  const handleSelectModeClick = () => {
    const nextMode: TerraDrawModeType = mode === 'select' ? 'static' : 'select';
    onModeChange(nextMode);
  };

  const handleClearZone = () => {
    const draw = drawRef.current;
    if (draw && drawReady) {
      try {
        draw.clear();
        draw.setMode('static');
      } catch {
        // Ignore clear errors
      }
    }
    onModeChange('static');
    onPolygonChange(null);
  };

  return (
    <div
      className="terradraw-toolbar"
      data-testid="terradraw-toolbar"
      role="toolbar"
      aria-label="Terra Draw study zone tools"
    >
      <div className="terradraw-toolbar-row">
        <button
          type="button"
          data-testid="terradraw-polygon-btn"
          className={`td-btn ${mode === 'polygon' ? 'td-btn-active' : ''}`}
          onClick={handleDrawPolygonClick}
          title="Draw a custom study zone polygon on the map"
        >
          <Pentagon size={15} />
          <span>Draw Polygon</span>
        </button>

        <button
          type="button"
          data-testid="terradraw-select-btn"
          className={`td-btn ${mode === 'select' ? 'td-btn-active' : ''}`}
          onClick={handleSelectModeClick}
          title="Select and edit vertices of the study zone polygon"
        >
          <MousePointer2 size={15} />
          <span>Select / Edit</span>
        </button>

        <button
          type="button"
          data-testid="terradraw-clear-btn"
          className="td-btn td-btn-danger"
          onClick={handleClearZone}
          disabled={!hasActiveZone && mode === 'static'}
          title="Clear custom study zone"
        >
          <Trash2 size={15} />
          <span>Clear Zone</span>
        </button>
      </div>

      <div className="terradraw-hint">
        {mode === 'polygon'
          ? 'Click on the map to place polygon vertices. Click the first point or double-click to finish.'
          : mode === 'select'
            ? 'Click the polygon to drag or reshape vertices. Zone metrics update live.'
            : hasActiveZone
              ? 'Custom study zone active — select vertices to reshape or clear zone.'
              : 'Use Draw Polygon to filter sensors & sample terrain elevation.'}
      </div>
    </div>
  );
}
