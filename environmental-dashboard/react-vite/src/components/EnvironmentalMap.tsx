import { useCallback, useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import {
  ATTRIBUTION_IDS,
  INITIAL_CENTER,
  INITIAL_ZOOM,
} from '../constants/maps';
import type {
  LocationSelection,
  MapTypeMode,
  SolarBoundingBox,
} from '../types/environmental';

interface EnvironmentalMapProps {
  location: LocationSelection;
  mapType: MapTypeMode;
  showAqiLayer: boolean;
  solarBoundingBox: SolarBoundingBox | null;
  aqiValue?: number | null;
  onSelectLocation: (location: LocationSelection) => void;
  onAddressResolved: (lat: number, lng: number, name: string, address: string) => void;
}

const MAP_STYLE: CSSProperties = {
  width: '100%',
  height: '100%',
  minHeight: '520px',
  display: 'block',
};

export function EnvironmentalMap({
  location,
  mapType,
  showAqiLayer,
  solarBoundingBox,
  aqiValue,
  onSelectLocation,
  onAddressResolved,
}: EnvironmentalMapProps) {
  const mapRef = useRef<google.maps.MapElement>(null);
  const solarRectRef = useRef<google.maps.Rectangle | null>(null);
  const onSelectRef = useRef(onSelectLocation);
  const onResolveRef = useRef(onAddressResolved);

  useEffect(() => {
    onSelectRef.current = onSelectLocation;
  }, [onSelectLocation]);

  useEffect(() => {
    onResolveRef.current = onAddressResolved;
  }, [onAddressResolved]);

  const mapsLib = useMapsLibrary('maps');
  const coreLib = useMapsLibrary('core');
  const geocodingLib = useMapsLibrary('geocoding');

  const markerPosition = useMemo<google.maps.LatLngLiteral>(
    () => ({ lat: location.lat, lng: location.lng }),
    [location.lat, location.lng],
  );

  // Configure innerMap options and building-click coordinate inspection
  useEffect(() => {
    const mapElement = mapRef.current;
    const innerMap = mapElement?.innerMap;
    if (!innerMap) return;

    innerMap.setOptions({
      draggableCursor: 'crosshair',
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
      clickableIcons: false,
    });

    const geocoder = new geocodingLib.Geocoder();

    const clickListener = innerMap.addListener(
      'click',
      async (event: google.maps.MapMouseEvent) => {
        if (!event.latLng) return;
        const lat = event.latLng.lat();
        const lng = event.latLng.lng();

        onSelectRef.current({
          lat,
          lng,
          name: 'Selected Coordinates',
          address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          source: 'map-click',
        });

        try {
          const { results } = await geocoder.geocode({ location: { lat, lng } });
          if (results && results[0]) {
            const first = results[0];
            const streetPart = first.formatted_address.split(',')[0]?.trim();
            onResolveRef.current(
              lat,
              lng,
              streetPart || 'Selected Building',
              first.formatted_address,
            );
          }
        } catch {
          // Reverse geocoding is best-effort; coordinates remain active.
        }
      },
    );

    return () => {
      clickListener.remove();
    };
  }, [geocodingLib]);

  // Sync mapTypeId (roadmap vs hybrid satellite)
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;
    innerMap.setMapTypeId(mapType);
  }, [mapType]);

  // Smoothly pan camera when location changes via search, seed, or click
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;
    innerMap.panTo({ lat: location.lat, lng: location.lng });
    if (location.source === 'search' || location.source === 'seed') {
      const currentZoom = innerMap.getZoom();
      if (currentZoom !== undefined && currentZoom < 16) {
        innerMap.setZoom(16);
      }
    }
  }, [location.lat, location.lng, location.source]);

  // Toggle native ImageMapType US_AQI overlay without WebGL
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    innerMap.overlayMapTypes.clear();
    if (!showAqiLayer) return;

    const airQualityTiles = new mapsLib.ImageMapType({
      getTileUrl(coord, zoom) {
        if (zoom < 0 || zoom > 16) return null;
        const maxTile = 1 << zoom;
        if (coord.y < 0 || coord.y >= maxTile) return null;
        const x = ((coord.x % maxTile) + maxTile) % maxTile;
        return `/api/air-quality/tiles/US_AQI/${zoom}/${x}/${coord.y}`;
      },
      tileSize: new coreLib.Size(256, 256),
      opacity: 0.62,
      name: 'US AQI Heatmap',
      minZoom: 0,
      maxZoom: 16,
    });

    innerMap.overlayMapTypes.insertAt(0, airQualityTiles);

    return () => {
      innerMap.overlayMapTypes.clear();
    };
  }, [showAqiLayer, mapsLib, coreLib]);

  // Highlight Solar API building boundingBox on the map
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    if (solarRectRef.current) {
      solarRectRef.current.setMap(null);
      solarRectRef.current = null;
    }

    if (!solarBoundingBox) return;

    const rectangle = new mapsLib.Rectangle({
      map: innerMap,
      bounds: {
        south: solarBoundingBox.sw.latitude,
        west: solarBoundingBox.sw.longitude,
        north: solarBoundingBox.ne.latitude,
        east: solarBoundingBox.ne.longitude,
      },
      strokeColor: '#f59e0b',
      strokeOpacity: 0.95,
      strokeWeight: 2.5,
      fillColor: '#fbbf24',
      fillOpacity: 0.2,
      clickable: false,
    });

    solarRectRef.current = rectangle;

    return () => {
      rectangle.setMap(null);
    };
  }, [solarBoundingBox, mapsLib]);

  const handleMarkerClick = useCallback(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;
    innerMap.panTo({ lat: location.lat, lng: location.lng });
  }, [location.lat, location.lng]);

  return (
    <div data-testid="map-container" className="map-container">
      <gmp-map
        ref={mapRef}
        mapId="DEMO_MAP_ID"
        center={INITIAL_CENTER}
        zoom={INITIAL_ZOOM}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={MAP_STYLE}
      >
        <gmp-advanced-marker
          position={markerPosition}
          title={location.name}
          gmpClickable
          ongmp-click={handleMarkerClick}
        >
          <div className="map-pin">
            <span className="map-pin-dot" />
            <span className="map-pin-label">{location.name}</span>
            {typeof aqiValue === 'number' && (
              <span className="map-pin-aqi">AQI {aqiValue}</span>
            )}
          </div>
        </gmp-advanced-marker>
      </gmp-map>

      <div className="map-floating-hint">
        Click any building rooftop on the map to inspect hyperlocal conditions &amp; solar potential
      </div>

      {showAqiLayer && (
        <div className="aqi-legend" aria-label="US AQI heatmap overlay legend">
          <div className="aqi-legend-title">US AQI Heatmap Overlay</div>
          <div className="aqi-legend-scale">
            <span className="aqi-swatch aqi-good">Good</span>
            <span className="aqi-swatch aqi-moderate">Moderate</span>
            <span className="aqi-swatch aqi-usg">USG</span>
            <span className="aqi-swatch aqi-unhealthy">Unhealthy</span>
            <span className="aqi-swatch aqi-hazardous">Hazardous</span>
          </div>
          <div className="aqi-legend-attribution">Air Quality data &copy; Google</div>
        </div>
      )}
    </div>
  );
}
