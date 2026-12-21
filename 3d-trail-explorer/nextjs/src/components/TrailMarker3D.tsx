'use client';

import { useEffect, useRef } from 'react';
import { useMapsLibrary } from '@googlemaps/react';

export interface TrailMarker3DProps {
  position: google.maps.LatLngAltitudeLiteral;
  title: string;
  label: string;
  glyphText: string;
  background?: string;
  borderColor?: string;
  glyphColor?: string;
  scale?: number;
  zIndex?: number;
  onSelect: () => void;
}

export function TrailMarker3D({
  position,
  title,
  label,
  glyphText,
  background = '#0f172a',
  borderColor = '#f87171',
  glyphColor = '#ffffff',
  scale = 1,
  zIndex = 10,
  onSelect,
}: TrailMarker3DProps) {
  const markerRef = useRef<google.maps.maps3d.Marker3DInteractiveElement>(null);
  const { PinElement } = useMapsLibrary('marker');

  useEffect(() => {
    const marker = markerRef.current;
    if (!marker || !PinElement) return;

    const pin = new PinElement({
      glyphText,
      background,
      borderColor,
      glyphColor,
      scale,
    });

    marker.replaceChildren(pin);

    return () => {
      pin.remove();
    };
  }, [PinElement, glyphText, background, borderColor, glyphColor, scale]);

  return (
    <gmp-marker-3d-interactive
      ref={markerRef}
      position={position}
      altitudeMode="RELATIVE_TO_GROUND"
      extruded
      drawsWhenOccluded
      title={title}
      label={label}
      zIndex={zIndex}
      ongmp-click={onSelect}
    />
  );
}
