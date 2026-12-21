import React, { useEffect, useRef } from 'react';
import { Pencil, Trash2, Layers } from 'lucide-react';
import { Map as GoogleMapView, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { MarkerClusterer, type Cluster, type ClusterStats } from '@googlemaps/markerclusterer';
import { TerraDraw, TerraDrawPolygonMode, TerraDrawRenderMode } from 'terra-draw';
import { TerraDrawGoogleMapsAdapter } from 'terra-draw-google-maps-adapter';
import { formatCompactPrice } from '../data/properties';
import type {
  CommuteResult,
  LatLngPoint,
  NearbyAmenity,
  PropertyListing,
} from '../types/realEstate';

interface RealEstateMapProps {
  properties: PropertyListing[];
  selectedProperty: PropertyListing | null;
  hoveredPropertyId: string | null;
  mapType: 'roadmap' | 'satellite';
  isDrawingMode: boolean;
  hasDrawnPolygon: boolean;
  selectedAmenity: NearbyAmenity | null;
  commuteResult: CommuteResult | null;
  onSelectProperty: (property: PropertyListing) => void;
  onHoverProperty: (propertyId: string | null) => void;
  onToggleMapType: () => void;
  onStartDrawing: () => void;
  onClearPolygon: () => void;
  onPolygonCompleted: (ring: LatLngPoint[]) => void;
}

interface ClusteredMarkersProps {
  properties: PropertyListing[];
  selectedPropertyId: string | null;
  hoveredPropertyId: string | null;
  onSelectProperty: (property: PropertyListing) => void;
  onHoverProperty: (propertyId: string | null) => void;
}

const ClusteredPropertyMarkers: React.FC<ClusteredMarkersProps> = ({
  properties,
  selectedPropertyId,
  hoveredPropertyId,
  onSelectProperty,
  onHoverProperty,
}) => {
  const map = useMap('main-map');
  const markerLib = useMapsLibrary('marker');

  const clustererRef = useRef<MarkerClusterer | null>(null);
  const markersMapRef = useRef<Record<string, google.maps.marker.AdvancedMarkerElement>>({});
  const pillMapRef = useRef<Record<string, HTMLDivElement>>({});

  const onSelectRef = useRef(onSelectProperty);
  onSelectRef.current = onSelectProperty;
  const onHoverRef = useRef(onHoverProperty);
  onHoverRef.current = onHoverProperty;

  // Initialize MarkerClusterer once map & markerLib are ready
  useEffect(() => {
    if (!map || !markerLib) return;

    const clusterer = new MarkerClusterer({
      map,
      markers: [],
      renderer: {
        render: ({ count, position }: Cluster, _stats: ClusterStats) => {
          const clusterEl = document.createElement('div');
          clusterEl.className = 'cluster-pill';
          clusterEl.textContent = `${count} homes`;
          clusterEl.setAttribute('aria-label', `Cluster of ${count} properties`);

          const marker = new markerLib.AdvancedMarkerElement({
            position,
            gmpClickable: true,
            zIndex: 500 + count,
          });
          marker.append(clusterEl);
          return marker;
        },
      },
    });

    clustererRef.current = clusterer;

    return () => {
      clusterer.clearMarkers();
      clusterer.setMap(null);
      clustererRef.current = null;
    };
  }, [map, markerLib]);

  // Sync markers whenever filtered properties change
  useEffect(() => {
    const clusterer = clustererRef.current;
    if (!map || !markerLib || !clusterer) return;

    // Clean up previous markers
    Object.values(markersMapRef.current).forEach((m) => {
      m.map = null;
    });
    markersMapRef.current = {};
    pillMapRef.current = {};

    const newMarkers: google.maps.marker.AdvancedMarkerElement[] = [];

    for (const property of properties) {
      const pillEl = document.createElement('div');
      pillEl.className = 'price-pill-marker';
      pillEl.dataset.propertyId = property.id;
      pillEl.textContent = formatCompactPrice(property.price);
      pillEl.title = `${property.address} — ${formatCompactPrice(property.price)}`;

      const handleMouseEnter = () => onHoverRef.current(property.id);
      const handleMouseLeave = () => onHoverRef.current(null);
      pillEl.addEventListener('mouseenter', handleMouseEnter);
      pillEl.addEventListener('mouseleave', handleMouseLeave);

      const marker = new markerLib.AdvancedMarkerElement({
        position: { lat: property.lat, lng: property.lng },
        title: `${property.address} (${formatCompactPrice(property.price)})`,
        gmpClickable: true,
        zIndex: 100,
      });
      marker.append(pillEl);

      marker.addEventListener('gmp-click', () => {
        onSelectRef.current(property);
        map.panTo({ lat: property.lat, lng: property.lng });
      });

      markersMapRef.current[property.id] = marker;
      pillMapRef.current[property.id] = pillEl;
      newMarkers.push(marker);
    }

    clusterer.clearMarkers();
    clusterer.addMarkers(newMarkers);

    return () => {
      clusterer.clearMarkers();
      newMarkers.forEach((m) => {
        m.map = null;
      });
    };
  }, [map, markerLib, properties]);

  // Update active & hover styling without rebuilding MarkerClusterer
  useEffect(() => {
    for (const [id, pillEl] of Object.entries(pillMapRef.current)) {
      const isSelected = id === selectedPropertyId;
      const isHovered = id === hoveredPropertyId;

      pillEl.classList.toggle('is-selected', isSelected);
      pillEl.classList.toggle('is-hovered', isHovered);

      const marker = markersMapRef.current[id];
      if (marker) {
        marker.zIndex = isHovered ? 1000 : isSelected ? 900 : 100;
      }
    }
  }, [selectedPropertyId, hoveredPropertyId, properties]);

  return null;
};

interface ParcelPolygonOverlayProps {
  selectedProperty: PropertyListing | null;
  mapType: 'roadmap' | 'satellite';
}

const ParcelPolygonOverlay: React.FC<ParcelPolygonOverlayProps> = ({
  selectedProperty,
  mapType,
}) => {
  const map = useMap('main-map');
  const mapsLib = useMapsLibrary('maps');
  const polygonRef = useRef<google.maps.Polygon | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;

    if (!selectedProperty) {
      if (polygonRef.current) {
        polygonRef.current.setMap(null);
      }
      return;
    }

    const strokeColor = mapType === 'satellite' ? '#fbbf24' : '#1d4ed8';
    const fillColor = mapType === 'satellite' ? '#f59e0b' : '#2563eb';

    if (!polygonRef.current) {
      polygonRef.current = new mapsLib.Polygon({
        paths: selectedProperty.parcelPolygon,
        strokeColor,
        strokeOpacity: 0.95,
        strokeWeight: 3,
        fillColor,
        fillOpacity: 0.28,
        zIndex: 50,
        map,
      });
    } else {
      polygonRef.current.setOptions({
        paths: selectedProperty.parcelPolygon,
        strokeColor,
        fillColor,
        map,
      });
    }
  }, [map, mapsLib, selectedProperty, mapType]);

  useEffect(() => {
    return () => {
      if (polygonRef.current) {
        polygonRef.current.setMap(null);
        polygonRef.current = null;
      }
    };
  }, []);

  return null;
};

interface TerraDrawControllerProps {
  isDrawingMode: boolean;
  clearSignal: number;
  onPolygonCompleted: (ring: LatLngPoint[]) => void;
}

const TerraDrawController: React.FC<TerraDrawControllerProps> = ({
  isDrawingMode,
  clearSignal,
  onPolygonCompleted,
}) => {
  const map = useMap('main-map');
  const drawRef = useRef<TerraDraw | null>(null);
  const onPolygonCompletedRef = useRef(onPolygonCompleted);
  onPolygonCompletedRef.current = onPolygonCompleted;

  useEffect(() => {
    if (!map) return;

    let projectionListener: google.maps.MapsEventListener | null = null;

    const initTerraDraw = () => {
      if (drawRef.current || !map.getProjection()) return;

      const draw = new TerraDraw({
        adapter: new TerraDrawGoogleMapsAdapter({
          map,
          lib: google.maps,
          coordinatePrecision: 9,
        }),
        modes: [
          new TerraDrawPolygonMode({
            editable: false,
            styles: {
              fillColor: '#2563eb',
              fillOpacity: 0.16,
              outlineColor: '#1d4ed8',
              outlineWidth: 2,
            },
          }),
          new TerraDrawRenderMode({
            modeName: 'render',
            styles: {
              polygonFillColor: '#2563eb',
              polygonFillOpacity: 0.14,
              polygonOutlineColor: '#1d4ed8',
              polygonOutlineWidth: 2,
            },
          }),
        ],
      });

      draw.start();
      draw.setMode('render');

      draw.on('finish', (finishedId) => {
        const snapshot = draw.getSnapshot();
        const feature = snapshot.find((f) => f.id === finishedId) ?? snapshot[snapshot.length - 1];

        if (feature && feature.geometry.type === 'Polygon') {
          const outerRing = feature.geometry.coordinates[0];
          if (Array.isArray(outerRing) && outerRing.length >= 4) {
            const path: LatLngPoint[] = outerRing.map(([lng, lat]) => ({
              lat: Number(lat),
              lng: Number(lng),
            }));
            onPolygonCompletedRef.current(path);
            draw.setMode('render');
          }
        }
      });

      drawRef.current = draw;
    };

    if (map.getProjection()) {
      initTerraDraw();
    } else {
      projectionListener = map.addListener('projection_changed', initTerraDraw);
    }

    return () => {
      if (projectionListener) {
        google.maps.event.removeListener(projectionListener);
      }
      if (drawRef.current) {
        try {
          drawRef.current.stop();
        } catch {
          // Ignore teardown errors if map already unmounted
        }
        drawRef.current = null;
      }
    };
  }, [map]);

  useEffect(() => {
    const draw = drawRef.current;
    if (!draw) return;

    if (isDrawingMode) {
      draw.clear();
      draw.setMode('polygon');
    } else {
      if (draw.getMode() !== 'render') {
        draw.setMode('render');
      }
    }
  }, [isDrawingMode]);

  useEffect(() => {
    if (clearSignal === 0) return;
    const draw = drawRef.current;
    if (!draw) return;
    draw.clear();
    draw.setMode('render');
  }, [clearSignal]);

  return null;
};

interface CommuteAndAmenityOverlayProps {
  selectedAmenity: NearbyAmenity | null;
  commuteResult: CommuteResult | null;
}

const CommuteAndAmenityOverlay: React.FC<CommuteAndAmenityOverlayProps> = ({
  selectedAmenity,
  commuteResult,
}) => {
  const map = useMap('main-map');
  const mapsLib = useMapsLibrary('maps');
  const markerLib = useMapsLibrary('marker');
  const coreLib = useMapsLibrary('core');

  const routePolylineRef = useRef<google.maps.Polyline | null>(null);
  const workplaceMarkerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const amenityMarkerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);

  useEffect(() => {
    if (!map || !mapsLib || !markerLib || !coreLib) return;

    // Clear previous commute overlays
    if (routePolylineRef.current) {
      routePolylineRef.current.setMap(null);
      routePolylineRef.current = null;
    }
    if (workplaceMarkerRef.current) {
      workplaceMarkerRef.current.map = null;
      workplaceMarkerRef.current = null;
    }

    if (!commuteResult) return;

    if (commuteResult.drivePath.length > 1) {
      routePolylineRef.current = new mapsLib.Polyline({
        path: commuteResult.drivePath,
        strokeColor: '#0f766e',
        strokeOpacity: 0.9,
        strokeWeight: 4,
        zIndex: 80,
        map,
      });
    }

    const workPin = new markerLib.PinElement({
      glyphText: 'W',
      glyphColor: '#ffffff',
      background: '#0f766e',
      borderColor: '#ffffff',
    });

    const workMarker = new markerLib.AdvancedMarkerElement({
      map,
      position: commuteResult.workplaceLocation,
      title: `Workplace: ${commuteResult.workplaceName}`,
      zIndex: 950,
    });
    workMarker.append(workPin);
    workplaceMarkerRef.current = workMarker;

    if (commuteResult.drivePath.length > 1) {
      const bounds = new coreLib.LatLngBounds();
      commuteResult.drivePath.forEach((pt) => bounds.extend(pt));
      map.fitBounds(bounds, 70);
    }
  }, [map, mapsLib, markerLib, coreLib, commuteResult]);

  useEffect(() => {
    if (!map || !markerLib) return;

    if (amenityMarkerRef.current) {
      amenityMarkerRef.current.map = null;
      amenityMarkerRef.current = null;
    }

    if (!selectedAmenity) return;

    const badge = document.createElement('div');
    badge.className = 'amenity-map-pill';
    badge.textContent = selectedAmenity.name;

    const marker = new markerLib.AdvancedMarkerElement({
      map,
      position: { lat: selectedAmenity.lat, lng: selectedAmenity.lng },
      title: selectedAmenity.name,
      zIndex: 960,
    });
    marker.append(badge);
    amenityMarkerRef.current = marker;
    map.panTo({ lat: selectedAmenity.lat, lng: selectedAmenity.lng });
  }, [map, markerLib, selectedAmenity]);

  useEffect(() => {
    return () => {
      if (routePolylineRef.current) {
        routePolylineRef.current.setMap(null);
      }
      if (workplaceMarkerRef.current) {
        workplaceMarkerRef.current.map = null;
      }
      if (amenityMarkerRef.current) {
        amenityMarkerRef.current.map = null;
      }
    };
  }, []);

  return null;
};

export const RealEstateMap: React.FC<RealEstateMapProps> = ({
  properties,
  selectedProperty,
  hoveredPropertyId,
  mapType,
  isDrawingMode,
  hasDrawnPolygon,
  selectedAmenity,
  commuteResult,
  onSelectProperty,
  onHoverProperty,
  onToggleMapType,
  onStartDrawing,
  onClearPolygon,
  onPolygonCompleted,
}) => {
  const [clearSignal, setClearSignal] = React.useState(0);

  const handleClear = () => {
    setClearSignal((n) => n + 1);
    onClearPolygon();
  };

  return (
    <div id="map-container" data-testid="map-container" className="map-pane-inner">
      <div className="map-floating-controls" role="toolbar" aria-label="Map tools">
        <button
          id="draw-area-btn"
          data-testid="draw-area-btn"
          type="button"
          className={`map-tool-btn${isDrawingMode ? ' is-active' : ''}`}
          onClick={onStartDrawing}
        >
          <Pencil size={14} />
          <span>{isDrawingMode ? 'Click map vertices to draw…' : 'Draw Search Area'}</span>
        </button>

        <button
          id="clear-area-btn"
          data-testid="clear-area-btn"
          type="button"
          className="map-tool-btn"
          onClick={handleClear}
          disabled={!hasDrawnPolygon && !isDrawingMode}
        >
          <Trash2 size={14} />
          <span>Clear Area</span>
        </button>

        <button
          id="map-type-toggle"
          data-testid="map-type-toggle"
          type="button"
          className={`map-tool-btn${mapType === 'satellite' ? ' is-active' : ''}`}
          onClick={onToggleMapType}
        >
          <Layers size={14} />
          <span>{mapType === 'roadmap' ? 'Satellite' : 'Roadmap'}</span>
        </button>
      </div>

      {isDrawingMode && (
        <div className="drawing-helper-banner">
          Click points on the map to outline your search area. Click the first vertex to close.
        </div>
      )}

      <GoogleMapView
        id="main-map"
        defaultCenter={{ lat: 37.7749, lng: -122.4194 }}
        defaultZoom={13}
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}
        mapTypeId={mapType}
        gestureHandling="greedy"
        streetViewControl={false}
        mapTypeControl={false}
        fullscreenControl={false}
        style={{ width: '100%', height: '100%' }}
      >
        <ClusteredPropertyMarkers
          properties={properties}
          selectedPropertyId={selectedProperty?.id ?? null}
          hoveredPropertyId={hoveredPropertyId}
          onSelectProperty={onSelectProperty}
          onHoverProperty={onHoverProperty}
        />

        <ParcelPolygonOverlay selectedProperty={selectedProperty} mapType={mapType} />

        <TerraDrawController
          isDrawingMode={isDrawingMode}
          clearSignal={clearSignal}
          onPolygonCompleted={onPolygonCompleted}
        />

        <CommuteAndAmenityOverlay
          selectedAmenity={selectedAmenity}
          commuteResult={commuteResult}
        />
      </GoogleMapView>
    </div>
  );
};
