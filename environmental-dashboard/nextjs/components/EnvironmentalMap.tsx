'use client';

import { useMapsLibrary } from '@googlemaps/react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ATTRIBUTION_IDS,
  INITIAL_MAP_ZOOM,
  PHOENIX_SEED_CENTER,
} from '@/lib/constants/maps';
import type {
  SelectedLocation,
  SolarBuildingInsightsResponse,
} from '@/lib/types/environmental';

const MAP_ELEMENT_STYLE: CSSProperties = {
  width: '100%',
  height: '100%',
  minHeight: '520px',
  display: 'block',
};

interface EnvironmentalMapProps {
  selectedLocation: SelectedLocation;
  mapType: 'roadmap' | 'hybrid';
  showAqiLayer: boolean;
  solarData: SolarBuildingInsightsResponse | null;
  onSelectLocation: (location: SelectedLocation) => void;
}

export function EnvironmentalMap({
  selectedLocation,
  mapType,
  showAqiLayer,
  solarData,
  onSelectLocation,
}: EnvironmentalMapProps) {
  const { ImageMapType, Rectangle } = useMapsLibrary('maps');
  const { Size } = useMapsLibrary('core');
  const { Geocoder } = useMapsLibrary('geocoding');

  const mapRef = useRef<google.maps.MapElement>(null);
  const [innerMap, setInnerMap] = useState<google.maps.Map | null>(null);

  const onSelectLocationRef = useRef(onSelectLocation);
  onSelectLocationRef.current = onSelectLocation;

  const geocoderRef = useRef<google.maps.Geocoder | null>(null);
  const solarRectRef = useRef<google.maps.Rectangle | null>(null);
  const aqiLayerRef = useRef<google.maps.ImageMapType | null>(null);

  const { lat, lng, name } = selectedLocation;

  const markerPosition = useMemo<google.maps.LatLngLiteral>(
    () => ({ lat, lng }),
    [lat, lng],
  );

  // Obtain underlying google.maps.Map once <gmp-map> upgrades
  useEffect(() => {
    let rafId = 0;
    let cancelled = false;

    const resolveInnerMap = () => {
      if (cancelled) return;
      const instance = mapRef.current?.innerMap;
      if (instance) {
        instance.setOptions({
          clickableIcons: true,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: true,
        });
        setInnerMap(instance);
      } else {
        rafId = window.requestAnimationFrame(resolveInnerMap);
      }
    };

    resolveInnerMap();

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Attach map click listener for building / coordinate inspection + reverse geocoding
  useEffect(() => {
    if (!innerMap) return;

    if (!geocoderRef.current) {
      geocoderRef.current = new Geocoder();
    }

    const listener = innerMap.addListener(
      'click',
      async (event: google.maps.MapMouseEvent) => {
        if (!event.latLng) return;

        const clickedLat = event.latLng.lat();
        const clickedLng = event.latLng.lng();

        let resolvedName = 'Inspected Building / Point';
        let resolvedAddress = `${clickedLat.toFixed(5)}, ${clickedLng.toFixed(5)}`;
        let resolvedPlaceId: string | undefined;

        try {
          const response = await geocoderRef.current?.geocode({
            location: { lat: clickedLat, lng: clickedLng },
          });
          const topResult = response?.results?.[0];
          if (topResult) {
            resolvedAddress = topResult.formatted_address || resolvedAddress;
            const streetPart = topResult.formatted_address?.split(',')[0]?.trim();
            resolvedName = streetPart || resolvedName;
            resolvedPlaceId = topResult.place_id;
          }
        } catch {
          // Graceful fallback to coordinates when reverse geocoding is unavailable
        }

        onSelectLocationRef.current({
          name: resolvedName,
          formattedAddress: resolvedAddress,
          lat: clickedLat,
          lng: clickedLng,
          placeId: resolvedPlaceId,
          source: 'map-click',
        });
      },
    );

    return () => {
      listener.remove();
    };
  }, [innerMap, Geocoder]);

  // Imperatively pan map when selected coordinates change (uncontrolled camera)
  useEffect(() => {
    if (!innerMap) return;
    innerMap.panTo({ lat, lng });
    if (selectedLocation.source !== 'map-click') {
      const currentZoom = innerMap.getZoom() ?? INITIAL_MAP_ZOOM;
      if (currentZoom < 15) {
        innerMap.setZoom(INITIAL_MAP_ZOOM);
      }
    }
  }, [innerMap, lat, lng, selectedLocation.source]);

  // Sync roadmap vs hybrid satellite mode
  useEffect(() => {
    if (!innerMap) return;
    innerMap.setMapTypeId(mapType);
  }, [innerMap, mapType]);

  // Manage WebGL-free ImageMapType US_AQI heatmap overlay
  useEffect(() => {
    if (!innerMap) return;

    const removeExistingOverlay = () => {
      if (!aqiLayerRef.current) return;
      const overlays = innerMap.overlayMapTypes;
      for (let i = overlays.getLength() - 1; i >= 0; i--) {
        if (overlays.getAt(i) === aqiLayerRef.current) {
          overlays.removeAt(i);
        }
      }
      aqiLayerRef.current = null;
    };

    if (!showAqiLayer) {
      removeExistingOverlay();
      return;
    }

    const tileLayer = new ImageMapType({
      getTileUrl: (coord: google.maps.Point, zoom: number): string => {
        if (zoom < 0 || zoom > 16) return '';
        const tileRange = 1 << zoom;
        if (coord.y < 0 || coord.y >= tileRange) return '';
        const normalizedX = ((coord.x % tileRange) + tileRange) % tileRange;
        return `/api/air-quality/tiles?mapType=US_AQI&z=${zoom}&x=${normalizedX}&y=${coord.y}`;
      },
      tileSize: new Size(256, 256),
      maxZoom: 16,
      minZoom: 0,
      opacity: 0.56,
      name: 'US AQI Heatmap',
    });

    removeExistingOverlay();
    aqiLayerRef.current = tileLayer;
    innerMap.overlayMapTypes.insertAt(0, tileLayer);

    return () => {
      removeExistingOverlay();
    };
  }, [innerMap, showAqiLayer, ImageMapType, Size]);

  // Highlight inspected Solar building bounding box
  useEffect(() => {
    if (solarRectRef.current) {
      solarRectRef.current.setMap(null);
      solarRectRef.current = null;
    }

    if (!innerMap || !solarData?.boundingBox) return;

    const { sw, ne } = solarData.boundingBox;
    const rect = new Rectangle({
      map: innerMap,
      clickable: false,
      strokeColor: '#f59e0b',
      strokeOpacity: 0.95,
      strokeWeight: 2,
      fillColor: '#fbbf24',
      fillOpacity: 0.18,
      bounds: {
        north: ne.latitude,
        south: sw.latitude,
        east: ne.longitude,
        west: sw.longitude,
      },
    });

    solarRectRef.current = rect;

    return () => {
      rect.setMap(null);
      if (solarRectRef.current === rect) {
        solarRectRef.current = null;
      }
    };
  }, [innerMap, solarData, Rectangle]);

  return (
    <div className="map-container-inner">
      <gmp-map
        ref={mapRef}
        mapId="DEMO_MAP_ID"
        center={PHOENIX_SEED_CENTER}
        zoom={INITIAL_MAP_ZOOM}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={MAP_ELEMENT_STYLE}
      >
        <gmp-advanced-marker position={markerPosition} title={name}>
          <div className="map-pin-badge">
            <span className="map-pin-dot" aria-hidden="true" />
            <span>{name}</span>
          </div>
        </gmp-advanced-marker>
      </gmp-map>
    </div>
  );
}
