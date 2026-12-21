import { useEffect, useRef } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';

interface RoutePolylineProps {
  path: google.maps.LatLngLiteral[];
  strokeColor: string;
  strokeOpacity: number;
  strokeWeight: number;
  zIndex?: number;
  dashed?: boolean;
  onClick?: () => void;
}

export function RoutePolyline({
  path,
  strokeColor,
  strokeOpacity,
  strokeWeight,
  zIndex = 1,
  dashed = false,
  onClick,
}: RoutePolylineProps) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const onClickRef = useRef(onClick);
  onClickRef.current = onClick;

  useEffect(() => {
    if (!map || !mapsLib) return;

    const polyline = new mapsLib.Polyline({
      map,
      clickable: Boolean(onClickRef.current),
    });

    const clickListener = polyline.addListener('click', () => {
      onClickRef.current?.();
    });

    polylineRef.current = polyline;

    return () => {
      clickListener.remove();
      polyline.setMap(null);
      polylineRef.current = null;
    };
  }, [map, mapsLib]);

  useEffect(() => {
    const polyline = polylineRef.current;
    if (!polyline || !mapsLib) return;

    const icons: google.maps.IconSequence[] | null = dashed
      ? [
          {
            icon: {
              path: 'M 0,-1 0,1',
              strokeOpacity,
              strokeColor,
              scale: Math.max(2, strokeWeight * 0.65),
            },
            offset: '0',
            repeat: '14px',
          },
        ]
      : null;

    polyline.setOptions({
      path,
      strokeColor,
      strokeOpacity: dashed ? 0 : strokeOpacity,
      strokeWeight,
      zIndex,
      icons,
      clickable: Boolean(onClickRef.current),
    });
  }, [mapsLib, path, strokeColor, strokeOpacity, strokeWeight, zIndex, dashed]);

  return null;
}
