import { useEffect, useMemo, useRef, useState } from 'react';
import { useMap } from '@vis.gl/react-google-maps';
import { GoogleMapsOverlay } from '@deck.gl/google-maps';
import { ScatterplotLayer } from '@deck.gl/layers';
import { HexagonLayer } from '@deck.gl/aggregation-layers';
import type { DeckLayerMode, SensorPoint } from '../types/gis';
import { getCapacityColorHex, getCapacityRgba } from '../utils/geometry';

interface DeckGlSensorOverlayProps {
  sensors: SensorPoint[];
  activeSensorIds: Record<string, true> | null;
  mode: DeckLayerMode;
  onWebGlStatusChange?: (isWebGlActive: boolean) => void;
}

function detectWebGL2Support(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', {
      failIfMajorPerformanceCaveat: false,
    });
    return gl !== null;
  } catch {
    return false;
  }
}

export function DeckGlSensorOverlay({
  sensors,
  activeSensorIds,
  mode,
  onWebGlStatusChange,
}: DeckGlSensorOverlayProps) {
  const map = useMap('nyc-gis-map');
  const overlayRef = useRef<GoogleMapsOverlay | null>(null);
  const fallbackCanvasRef = useRef<google.maps.OverlayView | null>(null);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);

  const webgl2Available = useMemo(
    () => !webglFailed && detectWebGL2Support(),
    [webglFailed]
  );

  useEffect(() => {
    onWebGlStatusChange?.(webgl2Available);
  }, [webgl2Available, onWebGlStatusChange]);

  const activeSensors = useMemo(() => {
    if (!activeSensorIds) return sensors;
    return sensors.filter((s) => Boolean(activeSensorIds[s.id]));
  }, [sensors, activeSensorIds]);

  const layers = useMemo(() => {
    if (mode === 'hexagon') {
      return [
        new HexagonLayer<SensorPoint>({
          id: 'nyc-sensor-hexagon-layer',
          data: activeSensors,
          getPosition: (d) => [d.lng, d.lat],
          getColorWeight: (d) => d.loadPct,
          colorAggregation: 'MEAN',
          getElevationWeight: (d) => d.kwh,
          elevationAggregation: 'SUM',
          radius: 260,
          coverage: 0.86,
          extruded: true,
          elevationScale: 2,
          pickable: true,
          colorRange: [
            [16, 185, 129],
            [132, 204, 22],
            [234, 179, 8],
            [249, 115, 22],
            [239, 68, 68],
            [185, 28, 28],
          ],
          opacity: 0.72,
        }),
      ];
    }

    return [
      new ScatterplotLayer<SensorPoint>({
        id: 'nyc-sensor-scatterplot-layer',
        data: sensors,
        getPosition: (d) => [d.lng, d.lat],
        getRadius: (d) => {
          if (activeSensorIds && !activeSensorIds[d.id]) return 22;
          return d.sensorType === 'substation' ? 68 : 40;
        },
        radiusUnits: 'meters',
        radiusMinPixels: 2.5,
        radiusMaxPixels: 11,
        filled: true,
        stroked: true,
        getFillColor: (d) => {
          if (activeSensorIds && !activeSensorIds[d.id]) {
            return [148, 163, 184, 55];
          }
          return getCapacityRgba(d.loadPct, 215);
        },
        getLineColor: (d) => {
          if (activeSensorIds && !activeSensorIds[d.id]) {
            return [148, 163, 184, 30];
          }
          return [15, 23, 42, 140];
        },
        lineWidthMinPixels: 0.75,
        pickable: true,
        autoHighlight: true,
        updateTriggers: {
          getFillColor: [activeSensorIds],
          getLineColor: [activeSensorIds],
          getRadius: [activeSensorIds],
        },
      }),
    ];
  }, [sensors, activeSensors, activeSensorIds, mode]);

  // Mount WebGL GoogleMapsOverlay when WebGL2 is supported
  useEffect(() => {
    if (!map || !webgl2Available) return;

    let overlay: GoogleMapsOverlay | null = null;
    try {
      overlay = new GoogleMapsOverlay({
        layers,
        onError: () => {
          setWebglFailed(true);
        },
      });
      overlay.setMap(map);
      overlayRef.current = overlay;
    } catch {
      setWebglFailed(true);
    }

    return () => {
      if (overlay) {
        try {
          overlay.setMap(null);
          overlay.finalize();
        } catch {
          // Ignore cleanup errors if map context disposed
        }
      }
      overlayRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, webgl2Available]);

  // Update layers when mode or active filter changes
  useEffect(() => {
    if (!overlayRef.current || !webgl2Available) return;
    try {
      overlayRef.current.setProps({ layers });
    } catch {
      setWebglFailed(true);
    }
  }, [layers, webgl2Available]);

  // Graceful Canvas 2D OverlayView fallback for headless/non-WebGL2 environments
  useEffect(() => {
    if (!map || webgl2Available) return;

    class Canvas2DFallbackOverlay extends google.maps.OverlayView {
      private canvas: HTMLCanvasElement | null = null;
      private boundsListener: google.maps.MapsEventListener | null = null;

      onAdd() {
        const canvas = document.createElement('canvas');
        canvas.style.position = 'absolute';
        canvas.style.top = '0';
        canvas.style.left = '0';
        canvas.style.pointerEvents = 'none';
        this.canvas = canvas;
        const panes = this.getPanes();
        panes?.overlayLayer.appendChild(canvas);

        this.boundsListener = map!.addListener('bounds_changed', () => {
          this.draw();
        });
      }

      draw() {
        const canvas = this.canvas;
        const projection = this.getProjection();
        const mapDiv = map?.getDiv();
        if (!canvas || !projection || !mapDiv) return;

        const width = mapDiv.clientWidth;
        const height = mapDiv.clientHeight;
        if (width === 0 || height === 0) return;

        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;

        // Align overlay canvas to top-left of map viewport
        const bounds = map?.getBounds();
        if (!bounds) return;
        const nw = projection.fromLatLngToDivPixel(
          new google.maps.LatLng(
            bounds.getNorthEast().lat(),
            bounds.getSouthWest().lng()
          )
        );
        if (nw) {
          canvas.style.left = `${nw.x}px`;
          canvas.style.top = `${nw.y}px`;
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        if (mode === 'hexagon') {
          const cellSize = 26;
          const bins: Record<
            string,
            { x: number; y: number; sumLoad: number; count: number }
          > = {};
          for (const s of activeSensors) {
            const pt = projection.fromLatLngToContainerPixel(
              new google.maps.LatLng(s.lat, s.lng)
            );
            if (!pt || pt.x < -cellSize || pt.y < -cellSize || pt.x > width + cellSize || pt.y > height + cellSize) {
              continue;
            }
            const gx = Math.floor(pt.x / cellSize);
            const gy = Math.floor(pt.y / cellSize);
            const key = `${gx}:${gy}`;
            if (!bins[key]) {
              bins[key] = {
                x: (gx + 0.5) * cellSize,
                y: (gy + 0.5) * cellSize,
                sumLoad: 0,
                count: 0,
              };
            }
            bins[key].sumLoad += s.loadPct;
            bins[key].count += 1;
          }

          Object.values(bins).forEach((bin) => {
            const meanLoad = bin.sumLoad / bin.count;
            const r = cellSize * 0.48;
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
              const angle = (Math.PI / 3) * i - Math.PI / 6;
              const hx = bin.x + r * Math.cos(angle);
              const hy = bin.y + r * Math.sin(angle);
              if (i === 0) ctx.moveTo(hx, hy);
              else ctx.lineTo(hx, hy);
            }
            ctx.closePath();
            ctx.fillStyle = getCapacityColorHex(meanLoad);
            ctx.globalAlpha = 0.7;
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1;
            ctx.globalAlpha = 0.45;
            ctx.stroke();
          });
          ctx.globalAlpha = 1;
          return;
        }

        for (const s of sensors) {
          const pt = projection.fromLatLngToContainerPixel(
            new google.maps.LatLng(s.lat, s.lng)
          );
          if (!pt || pt.x < -6 || pt.y < -6 || pt.x > width + 6 || pt.y > height + 6) {
            continue;
          }
          const isIncluded = !activeSensorIds || Boolean(activeSensorIds[s.id]);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, isIncluded ? 3.5 : 2, 0, Math.PI * 2);
          ctx.fillStyle = isIncluded
            ? getCapacityColorHex(s.loadPct)
            : '#94a3b8';
          ctx.globalAlpha = isIncluded ? 0.85 : 0.25;
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      onRemove() {
        if (this.boundsListener) {
          google.maps.event.removeListener(this.boundsListener);
          this.boundsListener = null;
        }
        if (this.canvas) {
          this.canvas.remove();
          this.canvas = null;
        }
      }
    }

    const fallback = new Canvas2DFallbackOverlay();
    fallback.setMap(map);
    fallbackCanvasRef.current = fallback;

    return () => {
      fallback.setMap(null);
      fallbackCanvasRef.current = null;
    };
  }, [map, webgl2Available, sensors, activeSensors, activeSensorIds, mode]);

  return null;
}
