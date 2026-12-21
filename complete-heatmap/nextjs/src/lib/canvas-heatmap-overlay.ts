import type { HazardIncident } from '@/types/hazard';

export function detectWebGL2Support(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    return Boolean(gl);
  } catch {
    return false;
  }
}

/**
 * Lightweight 2D Canvas OverlayView fallback for environments without WebGL2
 * (e.g., headless Chromium CI runners) so the hazard heatmap renders cleanly
 * with zero console errors.
 */
export function createCanvasHeatmapOverlay(
  mapsLib: google.maps.MapsLibrary,
  coreLib: google.maps.CoreLibrary,
  initialIncidents: HazardIncident[],
  initialVisible: boolean,
): {
  setMap: (map: google.maps.Map | null) => void;
  update: (incidents: HazardIncident[], visible: boolean) => void;
} {
  let incidents = initialIncidents;
  let visible = initialVisible;
  let canvas: HTMLCanvasElement | null = null;

  class CanvasHeatmapView extends mapsLib.OverlayView {
    override onAdd() {
      canvas = document.createElement('canvas');
      canvas.style.position = 'absolute';
      canvas.style.pointerEvents = 'none';
      canvas.style.left = '0';
      canvas.style.top = '0';
      const panes = this.getPanes();
      panes?.overlayLayer.appendChild(canvas);
    }

    override draw() {
      if (!canvas) return;
      const projection = this.getProjection();
      const map = this.getMap() as google.maps.Map | null;
      if (!projection || !map) return;

      const mapDiv = map.getDiv();
      const width = mapDiv.clientWidth || 800;
      const height = mapDiv.clientHeight || 600;

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      }

      const bounds = map.getBounds();
      const ne = bounds?.getNorthEast();
      const sw = bounds?.getSouthWest();
      if (ne && sw) {
        const topLeft = projection.fromLatLngToDivPixel(new coreLib.LatLng(ne.lat(), sw.lng()));
        if (topLeft) {
          canvas.style.transform = `translate(${Math.round(topLeft.x)}px, ${Math.round(topLeft.y)}px)`;
        }
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      if (!visible || !bounds || !ne || !sw) return;

      const topLeftDiv = projection.fromLatLngToDivPixel(new coreLib.LatLng(ne.lat(), sw.lng()));
      if (!topLeftDiv) return;

      const zoom = map.getZoom() ?? 13;
      const radiusPx = Math.max(22, Math.min(54, (zoom - 9) * 9));

      for (const inc of incidents) {
        const pt = projection.fromLatLngToDivPixel(new coreLib.LatLng(inc.lat, inc.lng));
        if (!pt) continue;
        const x = pt.x - topLeftDiv.x;
        const y = pt.y - topLeftDiv.y;
        const intensity = Math.min(1, Math.max(0.35, inc.severity / 5));
        const grad = ctx.createRadialGradient(x, y, 2, x, y, radiusPx);
        grad.addColorStop(0, `rgba(220, 38, 38, ${(0.52 * intensity).toFixed(2)})`);
        grad.addColorStop(0.45, `rgba(249, 115, 22, ${(0.34 * intensity).toFixed(2)})`);
        grad.addColorStop(0.75, `rgba(250, 204, 21, ${(0.18 * intensity).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, radiusPx, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    override onRemove() {
      if (canvas && canvas.parentElement) {
        canvas.parentElement.removeChild(canvas);
      }
      canvas = null;
    }
  }

  const view = new CanvasHeatmapView();

  return {
    setMap: (map: google.maps.Map | null) => {
      view.setMap(map);
    },
    update: (nextIncidents: HazardIncident[], nextVisible: boolean) => {
      incidents = nextIncidents;
      visible = nextVisible;
      view.draw();
    },
  };
}
