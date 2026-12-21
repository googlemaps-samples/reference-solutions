import { useEffect, useRef, useState } from 'react';
import { useMap } from '@vis.gl/react-google-maps';
import { NYC_DISTRICTS_GEOJSON } from '../data/nycDistricts';
import { getCapacityColorHex } from '../utils/geometry';

interface DistrictGeoJsonLayerProps {
  visible: boolean;
  selectedDistrictId: string | null;
  isDrawingActive: boolean;
  onSelectDistrict: (districtId: string) => void;
}

export function DistrictGeoJsonLayer({
  visible,
  selectedDistrictId,
  isDrawingActive,
  onSelectDistrict,
}: DistrictGeoJsonLayerProps) {
  const map = useMap('nyc-gis-map');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const onSelectDistrictRef = useRef(onSelectDistrict);
  onSelectDistrictRef.current = onSelectDistrict;

  // Load GeoJSON features onto map.data once per map instance
  useEffect(() => {
    if (!map) return;

    const addedFeatures: google.maps.Data.Feature[] = [];
    NYC_DISTRICTS_GEOJSON.features.forEach((feature) => {
      const existing = map.data.getFeatureById(feature.id);
      if (!existing) {
        const added = map.data.addGeoJson(feature);
        addedFeatures.push(...added);
      }
    });

    const clickListener = map.data.addListener(
      'click',
      (event: google.maps.Data.MouseEvent) => {
        const id = event.feature.getProperty('id');
        if (typeof id === 'string') {
          onSelectDistrictRef.current(id);
        }
      }
    );

    const mouseOverListener = map.data.addListener(
      'mouseover',
      (event: google.maps.Data.MouseEvent) => {
        const id = event.feature.getProperty('id');
        if (typeof id === 'string') {
          setHoveredId(id);
        }
      }
    );

    const mouseOutListener = map.data.addListener('mouseout', () => {
      setHoveredId(null);
    });

    return () => {
      google.maps.event.removeListener(clickListener);
      google.maps.event.removeListener(mouseOverListener);
      google.maps.event.removeListener(mouseOutListener);
      addedFeatures.forEach((f) => {
        try {
          map.data.remove(f);
        } catch {
          // Ignore if map was already disposed
        }
      });
    };
  }, [map]);

  // Apply capacity-driven styling whenever visibility, selection, hover, or drawing state changes
  useEffect(() => {
    if (!map) return;

    map.data.setStyle((feature) => {
      const id = feature.getProperty('id');
      const capacityPct = Number(feature.getProperty('capacityPct') ?? 50);
      const isSelected = typeof id === 'string' && id === selectedDistrictId;
      const isHovered = typeof id === 'string' && id === hoveredId;
      const color = getCapacityColorHex(capacityPct);

      return {
        visible,
        clickable: visible && !isDrawingActive,
        fillColor: color,
        fillOpacity: isSelected ? 0.36 : isHovered ? 0.28 : 0.17,
        strokeColor: isSelected ? '#0f172a' : color,
        strokeWeight: isSelected ? 3 : isHovered ? 2.5 : 1.5,
        strokeOpacity: isSelected ? 0.95 : 0.85,
        zIndex: isSelected ? 4 : isHovered ? 3 : 1,
      };
    });
  }, [map, visible, selectedDistrictId, hoveredId, isDrawingActive]);

  return null;
}
