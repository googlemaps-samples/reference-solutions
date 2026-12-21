import { useEffect, useRef } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import type { FloodHazardZone } from '../types/hazard';

interface FloodZonePolygonsProps {
  zones: FloodHazardZone[];
  visible: boolean;
  polygonLookupRef: React.MutableRefObject<Record<string, google.maps.Polygon>>;
  onPolygonClick?: (zone: FloodHazardZone, position: google.maps.LatLngLiteral) => void;
}

export function FloodZonePolygons({
  zones,
  visible,
  polygonLookupRef,
  onPolygonClick,
}: FloodZonePolygonsProps) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const clickCallbackRef = useRef(onPolygonClick);
  clickCallbackRef.current = onPolygonClick;

  useEffect(() => {
    if (!map || !mapsLib) return;

    const listeners: google.maps.MapsEventListener[] = [];
    const created: Record<string, google.maps.Polygon> = {};

    for (const zone of zones) {
      const polygon = new mapsLib.Polygon({
        paths: zone.paths,
        strokeColor: zone.strokeColor,
        strokeOpacity: 0.88,
        strokeWeight: 2,
        fillColor: zone.fillColor,
        fillOpacity: zone.fillOpacity,
        clickable: true,
        zIndex: 4,
        map: visible ? map : null,
      });

      const listener = polygon.addListener('click', (e: google.maps.MapMouseEvent) => {
        if (e.latLng) {
          clickCallbackRef.current?.(zone, {
            lat: e.latLng.lat(),
            lng: e.latLng.lng(),
          });
        }
      });

      listeners.push(listener);
      created[zone.id] = polygon;
    }

    polygonLookupRef.current = created;

    return () => {
      for (const listener of listeners) {
        listener.remove();
      }
      for (const id of Object.keys(created)) {
        created[id].setMap(null);
      }
      polygonLookupRef.current = {};
    };
  }, [map, mapsLib, zones, polygonLookupRef]);

  useEffect(() => {
    const lookup = polygonLookupRef.current;
    for (const id of Object.keys(lookup)) {
      lookup[id].setMap(visible && map ? map : null);
    }
  }, [visible, map, polygonLookupRef]);

  return null;
}
