import { useEffect, useRef, useState } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { HeatmapLayer } from '@deck.gl/aggregation-layers';
import { GoogleMapsOverlay } from '@deck.gl/google-maps';
import type { HazardIncident } from '../types/hazard';

interface DeckHeatmapOverlayProps {
  incidents: HazardIncident[];
  visible: boolean;
  onRenderModeChange?: (mode: 'webgl2' | 'fallback') => void;
}

function isWebGL2Available(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function DeckHeatmapOverlay({
  incidents,
  visible,
  onRenderModeChange,
}: DeckHeatmapOverlayProps) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const overlayRef = useRef<GoogleMapsOverlay | null>(null);
  const fallbackCirclesRef = useRef<google.maps.Circle[]>([]);
  const [useFallback, setUseFallback] = useState<boolean>(() => !isWebGL2Available());
  const modeCallbackRef = useRef(onRenderModeChange);
  modeCallbackRef.current = onRenderModeChange;

  useEffect(() => {
    modeCallbackRef.current?.(useFallback ? 'fallback' : 'webgl2');
  }, [useFallback]);

  // Initialize / manage deck.gl GoogleMapsOverlay when WebGL2 is available
  useEffect(() => {
    if (!map || useFallback) {
      if (overlayRef.current) {
        overlayRef.current.setMap(null);
        overlayRef.current.finalize();
        overlayRef.current = null;
      }
      return;
    }

    let disposed = false;
    try {
      const overlay = new GoogleMapsOverlay({
        layers: [],
        onError: () => {
          if (!disposed) {
            setUseFallback(true);
          }
        },
      });
      overlay.setMap(map);
      overlayRef.current = overlay;
    } catch {
      setUseFallback(true);
    }

    return () => {
      disposed = true;
      if (overlayRef.current) {
        overlayRef.current.setMap(null);
        overlayRef.current.finalize();
        overlayRef.current = null;
      }
    };
  }, [map, useFallback]);

  // Update deck.gl HeatmapLayer props when incidents or visibility change
  useEffect(() => {
    if (!overlayRef.current || useFallback) return;

    const layers = visible
      ? [
          new HeatmapLayer<HazardIncident>({
            id: 'miami-civic-hazard-heatmap',
            data: incidents,
            getPosition: (d) => [d.lng, d.lat],
            getWeight: (d) => d.weight,
            radiusPixels: 44,
            intensity: 1.4,
            threshold: 0.04,
            colorRange: [
              [254, 240, 138, 120],
              [253, 186, 116, 175],
              [249, 115, 22, 210],
              [239, 68, 68, 230],
              [185, 28, 28, 245],
              [127, 29, 29, 255],
            ],
          }),
        ]
      : [];

    try {
      overlayRef.current.setProps({ layers });
    } catch {
      setUseFallback(true);
    }
  }, [incidents, visible, useFallback]);

  // Graceful Canvas/Vector Circle fallback when WebGL2 is unavailable (e.g. headless Chromium)
  useEffect(() => {
    for (const circle of fallbackCirclesRef.current) {
      circle.setMap(null);
    }
    fallbackCirclesRef.current = [];

    if (!map || !mapsLib || !useFallback || !visible) {
      return;
    }

    const created: google.maps.Circle[] = [];
    for (const inc of incidents) {
      const intensity = Math.min(1, Math.max(0.35, inc.weight / 5.5));
      const outer = new mapsLib.Circle({
        map,
        center: { lat: inc.lat, lng: inc.lng },
        radius: 210 + inc.weight * 32,
        strokeWeight: 0,
        fillColor: intensity > 0.78 ? '#dc2626' : '#f97316',
        fillOpacity: 0.16 * intensity,
        clickable: false,
        zIndex: 1,
      });
      const inner = new mapsLib.Circle({
        map,
        center: { lat: inc.lat, lng: inc.lng },
        radius: 95 + inc.weight * 14,
        strokeWeight: 0,
        fillColor: intensity > 0.78 ? '#991b1b' : '#ea580c',
        fillOpacity: 0.28 * intensity,
        clickable: false,
        zIndex: 2,
      });
      created.push(outer, inner);
    }

    fallbackCirclesRef.current = created;

    return () => {
      for (const circle of fallbackCirclesRef.current) {
        circle.setMap(null);
      }
      fallbackCirclesRef.current = [];
    };
  }, [map, mapsLib, incidents, visible, useFallback]);

  return null;
}
