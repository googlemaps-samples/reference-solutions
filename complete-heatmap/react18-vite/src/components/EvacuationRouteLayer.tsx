import { useEffect, useRef } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import type { EvacuationRouteState } from '../types/hazard';

interface EvacuationRouteLayerProps {
  route: EvacuationRouteState | null;
}

export function EvacuationRouteLayer({ route }: EvacuationRouteLayerProps) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    for (const poly of polylinesRef.current) {
      poly.setMap(null);
    }
    polylinesRef.current = [];

    if (!map || !mapsLib || !route || route.path.length === 0) {
      return;
    }

    const color = route.avoidedFloodZones ? '#0f766e' : '#b45309';

    const casing = new mapsLib.Polyline({
      map,
      path: route.path,
      strokeColor: '#ffffff',
      strokeOpacity: 0.92,
      strokeWeight: 9,
      zIndex: 18,
      clickable: false,
    });

    const core = new mapsLib.Polyline({
      map,
      path: route.path,
      strokeColor: color,
      strokeOpacity: 0.98,
      strokeWeight: 5,
      zIndex: 19,
      clickable: false,
      icons: [
        {
          icon: {
            path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
            scale: 3,
            strokeColor: '#ffffff',
            fillColor: color,
            fillOpacity: 1,
          },
          offset: '20%',
          repeat: '120px',
        },
      ],
    });

    polylinesRef.current = [casing, core];

    return () => {
      for (const poly of polylinesRef.current) {
        poly.setMap(null);
      }
      polylinesRef.current = [];
    };
  }, [map, mapsLib, route]);

  return null;
}
