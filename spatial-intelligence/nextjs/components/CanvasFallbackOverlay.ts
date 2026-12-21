import type { DeckGlMode, SensorPoint } from '@/lib/types';

export interface SensorFallbackOverlayController {
  setMap(map: google.maps.Map | null): void;
  update(sensors: SensorPoint[], mode: DeckGlMode, highlightedIds: Set<string> | null): void;
}

function getLoadColorRgba(load: number, alpha: number): string {
  if (load >= 85) return `rgba(220, 38, 38, ${alpha})`;
  if (load >= 70) return `rgba(234, 88, 12, ${alpha})`;
  if (load >= 55) return `rgba(217, 119, 6, ${alpha})`;
  return `rgba(14, 165, 233, ${alpha})`;
}

/**
 * Lightweight 2D Canvas OverlayView fallback when WebGL2 is unavailable
 * (e.g., headless CI browsers without GPU acceleration), preventing deck.gl
 * WebGL2 initialization errors while keeping sensor density visually rendered.
 */
export function createCanvasSensorFallbackOverlay(
  mapsLib: typeof google.maps,
  initialSensors: SensorPoint[],
  initialMode: DeckGlMode,
): SensorFallbackOverlayController {
  let sensors = initialSensors;
  let mode = initialMode;
  let highlightedIds: Set<string> | null = null;
  let canvas: HTMLCanvasElement | null = null;

  class CanvasOverlay extends mapsLib.OverlayView {
    override onAdd(): void {
      const el = document.createElement('canvas');
      el.style.position = 'absolute';
      el.style.pointerEvents = 'none';
      canvas = el;
      const panes = this.getPanes();
      panes?.overlayLayer.appendChild(el);
    }

    override draw(): void {
      if (!canvas) return;
      const map = this.getMap() as google.maps.Map | null;
      const projection = this.getProjection();
      if (!map || !projection) return;

      const bounds = map.getBounds();
      if (!bounds) return;

      const ne = projection.fromLatLngToDivPixel(bounds.getNorthEast());
      const sw = projection.fromLatLngToDivPixel(bounds.getSouthWest());
      if (!ne || !sw) return;

      const width = Math.max(1, Math.round(ne.x - sw.x));
      const height = Math.max(1, Math.round(sw.y - ne.y));

      canvas.style.left = `${sw.x}px`;
      canvas.style.top = `${ne.y}px`;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      if (mode === 'hexagon') {
        const cellSize = 24;
        const bins = new Map<string, { x: number; y: number; count: number; sumLoad: number }>();
        for (const s of sensors) {
          if (highlightedIds && !highlightedIds.has(s.id)) continue;
          const px = projection.fromLatLngToDivPixel(new mapsLib.LatLng(s.lat, s.lng));
          if (!px) continue;
          const cx = px.x - sw.x;
          const cy = px.y - ne.y;
          if (cx < -cellSize || cy < -cellSize || cx > width + cellSize || cy > height + cellSize) {
            continue;
          }
          const gx = Math.floor(cx / cellSize);
          const gy = Math.floor(cy / cellSize);
          const key = `${gx}:${gy}`;
          const existing = bins.get(key);
          if (existing) {
            existing.count += 1;
            existing.sumLoad += s.capacityLoad;
          } else {
            bins.set(key, {
              x: (gx + 0.5) * cellSize,
              y: (gy + 0.5) * cellSize,
              count: 1,
              sumLoad: s.capacityLoad,
            });
          }
        }

        for (const bin of bins.values()) {
          const avg = bin.sumLoad / bin.count;
          const radius = Math.min(13, 5 + Math.sqrt(bin.count) * 1.8);
          ctx.beginPath();
          for (let i = 0; i < 6; i += 1) {
            const angle = (Math.PI / 3) * i;
            const hx = bin.x + radius * Math.cos(angle);
            const hy = bin.y + radius * Math.sin(angle);
            if (i === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fillStyle = getLoadColorRgba(avg, 0.72);
          ctx.fill();
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        return;
      }

      for (const s of sensors) {
        const px = projection.fromLatLngToDivPixel(new mapsLib.LatLng(s.lat, s.lng));
        if (!px) continue;
        const cx = px.x - sw.x;
        const cy = px.y - ne.y;
        if (cx < -6 || cy < -6 || cx > width + 6 || cy > height + 6) continue;

        const isActive = !highlightedIds || highlightedIds.has(s.id);
        ctx.beginPath();
        ctx.arc(cx, cy, isActive ? 3 : 2, 0, Math.PI * 2);
        ctx.fillStyle = getLoadColorRgba(s.capacityLoad, isActive ? 0.85 : 0.16);
        ctx.fill();
      }
    }

    override onRemove(): void {
      if (canvas && canvas.parentNode) {
        canvas.parentNode.removeChild(canvas);
      }
      canvas = null;
    }
  }

  const instance = new CanvasOverlay();

  return {
    setMap(map) {
      instance.setMap(map);
    },
    update(nextSensors, nextMode, nextHighlightedIds) {
      sensors = nextSensors;
      mode = nextMode;
      highlightedIds = nextHighlightedIds;
      instance.draw();
    },
  };
}
