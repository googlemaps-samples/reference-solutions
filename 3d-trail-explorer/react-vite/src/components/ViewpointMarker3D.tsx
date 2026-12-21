import { useCallback, useEffect, useRef } from 'react';
import { useMapsLibrary } from '@googlemaps/react';

interface ViewpointMarker3DProps {
  id: string;
  position: google.maps.LatLngAltitudeLiteral;
  title: string;
  label: string;
  glyphText: string;
  isActive: boolean;
  variant?: 'chapter' | 'search';
  onSelect: (id: string) => void;
  onMarkerElementReady?: (el: google.maps.maps3d.Marker3DInteractiveElement | null) => void;
}

export function ViewpointMarker3D({
  id,
  position,
  title,
  label,
  glyphText,
  isActive,
  variant = 'chapter',
  onSelect,
  onMarkerElementReady,
}: ViewpointMarker3DProps) {
  const markerRef = useRef<google.maps.maps3d.Marker3DInteractiveElement>(null);
  const { PinElement } = useMapsLibrary('marker');

  useEffect(() => {
    const markerEl = markerRef.current;
    onMarkerElementReady?.(markerEl);
    return () => {
      onMarkerElementReady?.(null);
    };
  }, [onMarkerElementReady]);

  useEffect(() => {
    const markerEl = markerRef.current;
    if (!markerEl || !PinElement) return;

    const isSearch = variant === 'search';
    const pin = new PinElement({
      background: isSearch ? '#10b981' : isActive ? '#ef4444' : '#0f172a',
      borderColor: isSearch ? '#a7f3d0' : isActive ? '#fecaca' : '#38bdf8',
      glyphColor: '#ffffff',
      glyphText,
      scale: isActive || isSearch ? 1.25 : 1.05,
    });

    markerEl.replaceChildren(pin);
    return () => {
      markerEl.replaceChildren();
    };
  }, [PinElement, glyphText, isActive, variant]);

  const handleClick = useCallback(() => {
    onSelect(id);
  }, [id, onSelect]);

  return (
    <gmp-marker-3d-interactive
      ref={markerRef}
      position={position}
      title={title}
      label={label}
      altitudeMode="RELATIVE_TO_GROUND"
      extruded
      collisionBehavior="REQUIRED"
      ongmp-click={handleClick}
    />
  );
}
