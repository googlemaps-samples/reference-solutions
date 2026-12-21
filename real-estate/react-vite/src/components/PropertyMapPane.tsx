import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import {
  MarkerClusterer,
  type ClusterStats,
} from '@googlemaps/markerclusterer';
import {
  TerraDraw,
  TerraDrawPolygonMode,
  TerraDrawSelectMode,
} from 'terra-draw';
import { TerraDrawGoogleMapsAdapter } from 'terra-draw-google-maps-adapter';
import { Layers, PenTool, Trash2, Crosshair } from 'lucide-react';
import {
  ATTRIBUTION_IDS,
  INITIAL_CENTER,
  INITIAL_ZOOM,
} from '../constants/maps';
import { formatPriceCompact } from '../data/sfListings';
import type {
  CommuteSummary,
  LatLngPoint,
  NearbyAmenity,
  PropertyListing,
} from '../types/realEstate';

export interface MapCameraCommand {
  seq: number;
  center: google.maps.LatLngLiteral;
  zoom?: number;
  bounds?: google.maps.LatLngBoundsLiteral | null;
}

interface PropertyMapPaneProps {
  filteredProperties: PropertyListing[];
  selectedProperty: PropertyListing | null;
  hoveredPropertyId: string | null;
  hasSearchPolygon: boolean;
  cameraCommand: MapCameraCommand | null;
  commuteSummary: CommuteSummary | null;
  focusedAmenity: NearbyAmenity | null;
  onSelectProperty: (id: string) => void;
  onHoverProperty: (id: string | null) => void;
  onSearchPolygonChange: (coords: LatLngPoint[] | null) => void;
}

export function PropertyMapPane({
  filteredProperties,
  selectedProperty,
  hoveredPropertyId,
  hasSearchPolygon,
  cameraCommand,
  commuteSummary,
  focusedAmenity,
  onSelectProperty,
  onHoverProperty,
  onSearchPolygonChange,
}: PropertyMapPaneProps) {
  const { Polygon, Polyline, InfoWindow } = useMapsLibrary('maps');
  const { AdvancedMarkerElement, PinElement } = useMapsLibrary('marker');
  const { LatLngBounds } = useMapsLibrary('core');

  const mapElementRef = useRef<google.maps.MapElement | null>(null);
  const innerMapRef = useRef<google.maps.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const [mapType, setMapType] = useState<'roadmap' | 'satellite'>('roadmap');
  const [isDrawing, setIsDrawing] = useState(false);

  const terraDrawRef = useRef<TerraDraw | null>(null);
  const markerMapRef = useRef<
    Map<
      string,
      {
        marker: google.maps.marker.AdvancedMarkerElement;
        pill: HTMLButtonElement;
      }
    >
  >(new Map());
  const clustererRef = useRef<MarkerClusterer | null>(null);
  const parcelPolygonRef = useRef<google.maps.Polygon | null>(null);
  const commutePolylineRef = useRef<google.maps.Polyline | null>(null);
  const workplaceMarkerRef =
    useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const amenityMarkerRef =
    useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  const onSelectRef = useRef(onSelectProperty);
  onSelectRef.current = onSelectProperty;
  const onHoverRef = useRef(onHoverProperty);
  onHoverRef.current = onHoverProperty;
  const onSearchPolygonChangeRef = useRef(onSearchPolygonChange);
  onSearchPolygonChangeRef.current = onSearchPolygonChange;

  // Obtain innerMap cleanly once <gmp-map> upgrades
  useEffect(() => {
    let rafId = 0;
    let cancelled = false;

    const resolveInnerMap = () => {
      if (cancelled) return;
      const mapEl = mapElementRef.current;
      const innerMap = mapEl?.innerMap;
      if (innerMap) {
        innerMapRef.current = innerMap;
        innerMap.setOptions({
          mapTypeControl: false,
          fullscreenControl: false,
          streetViewControl: true,
        });
        setMapReady(true);
        return;
      }
      rafId = window.requestAnimationFrame(resolveInnerMap);
    };

    void customElements.whenDefined('gmp-map').then(() => {
      if (!cancelled) resolveInnerMap();
    });

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Initialize Terra Draw on innerMap once projection is available
  useEffect(() => {
    const innerMap = innerMapRef.current;
    if (!mapReady || !innerMap) return;

    let disposed = false;
    let projectionListener: google.maps.MapsEventListener | null = null;

    const initTerraDraw = () => {
      if (disposed || terraDrawRef.current) return;

      const adapter = new TerraDrawGoogleMapsAdapter({
        map: innerMap,
        lib: google.maps,
        coordinatePrecision: 9,
      });

      const draw = new TerraDraw({
        adapter,
        modes: [
          new TerraDrawPolygonMode({
            editable: true,
            styles: {
              fillColor: '#0f766e',
              fillOpacity: 0.16,
              outlineColor: '#0f766e',
              outlineWidth: 2,
              closingPointColor: '#0f766e',
              closingPointOutlineColor: '#ffffff',
            },
          }),
          new TerraDrawSelectMode({
            flags: {
              polygon: {
                feature: {
                  draggable: true,
                  coordinates: {
                    midpoints: true,
                    draggable: true,
                    deletable: true,
                  },
                },
              },
            },
          }),
        ],
      });

      draw.start();

      const extractPolygonRing = (
        targetId?: string | number,
      ): LatLngPoint[] | null => {
        const snapshot = draw.getSnapshot();
        const polyFeature = snapshot.find(
          (f) =>
            f.geometry.type === 'Polygon' &&
            (targetId === undefined || f.id === targetId),
        );
        if (!polyFeature || polyFeature.geometry.type !== 'Polygon') {
          return null;
        }
        const ring = polyFeature.geometry.coordinates[0];
        if (!ring || ring.length < 3) return null;
        return ring.map(([lng, lat]) => ({ lat, lng }));
      };

      draw.on('finish', (finishedId) => {
        // Keep only the most recently finished polygon
        const staleIds = draw
          .getSnapshot()
          .filter(
            (f) => f.geometry.type === 'Polygon' && f.id !== finishedId,
          )
          .map((f) => f.id)
          .filter((id): id is string | number => id !== undefined);

        if (staleIds.length > 0) {
          draw.removeFeatures(staleIds);
        }

        const coords = extractPolygonRing(finishedId);
        onSearchPolygonChangeRef.current(coords);
        draw.setMode('select');
        setIsDrawing(false);
      });

      draw.on('change', () => {
        if (draw.getMode() === 'select') {
          const coords = extractPolygonRing();
          if (coords) {
            onSearchPolygonChangeRef.current(coords);
          }
        }
      });

      terraDrawRef.current = draw;
    };

    if (innerMap.getProjection()) {
      initTerraDraw();
    } else {
      projectionListener = google.maps.event.addListenerOnce(
        innerMap,
        'projection_changed',
        initTerraDraw,
      );
    }

    return () => {
      disposed = true;
      projectionListener?.remove();
      const existing = terraDrawRef.current;
      terraDrawRef.current = null;
      if (existing) {
        try {
          existing.stop();
        } catch {
          // Ignore teardown errors during hot reload
        }
      }
    };
  }, [mapReady]);

  // Clear Terra Draw overlay if parent resets polygon filter
  useEffect(() => {
    const draw = terraDrawRef.current;
    if (!hasSearchPolygon && draw && !isDrawing) {
      if (draw.getSnapshot().length > 0) {
        draw.clear();
        draw.setMode('static');
      }
    }
  }, [hasSearchPolygon, isDrawing]);

  // Synchronize clustered price-pill AdvancedMarkerElements with filteredProperties
  useEffect(() => {
    const innerMap = innerMapRef.current;
    if (!mapReady || !innerMap) return;

    clustererRef.current?.clearMarkers();
    clustererRef.current?.setMap(null);
    clustererRef.current = null;

    for (const entry of markerMapRef.current.values()) {
      entry.marker.map = null;
    }
    markerMapRef.current.clear();

    const createdMarkers: google.maps.marker.AdvancedMarkerElement[] = [];

    for (const property of filteredProperties) {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'price-pill-marker';
      pill.textContent = formatPriceCompact(property.price);
      pill.dataset.propertyId = property.id;
      pill.setAttribute(
        'aria-label',
        `${property.address} - ${formatPriceCompact(property.price)}`,
      );

      pill.addEventListener('mouseenter', () => {
        onHoverRef.current(property.id);
      });
      pill.addEventListener('mouseleave', () => {
        onHoverRef.current(null);
      });

      const marker = new AdvancedMarkerElement({
        position: { lat: property.lat, lng: property.lng },
        title: `${property.address} (${formatPriceCompact(property.price)})`,
        gmpClickable: true,
        zIndex: 10,
      });
      marker.append(pill);

      marker.addEventListener('gmp-click', () => {
        onSelectRef.current(property.id);
      });

      markerMapRef.current.set(property.id, { marker, pill });
      createdMarkers.push(marker);
    }

    const renderer = {
      render: (
        {
          count,
          position,
        }: { count: number; position: google.maps.LatLng },
        stats: ClusterStats,
      ) => {
        const isLarge = count > Math.max(4, stats.clusters.markers.mean);
        const clusterEl = document.createElement('div');
        clusterEl.className = `cluster-pill-marker${
          isLarge ? ' is-large' : ''
        }`;
        clusterEl.textContent = String(count);

        const clusterMarker = new AdvancedMarkerElement({
          position,
          zIndex: 1000 + count,
          gmpClickable: true,
        });
        clusterMarker.append(clusterEl);
        return clusterMarker;
      },
    };

    const clusterer = new MarkerClusterer({
      markers: createdMarkers,
      map: innerMap,
      renderer,
    });
    clustererRef.current = clusterer;

    return () => {
      clusterer.clearMarkers();
      clusterer.setMap(null);
      for (const entry of markerMapRef.current.values()) {
        entry.marker.map = null;
      }
      markerMapRef.current.clear();
    };
  }, [AdvancedMarkerElement, filteredProperties, mapReady]);

  // Update active & hover styling in place without recreating markers or clusters
  useEffect(() => {
    const selectedId = selectedProperty?.id ?? null;
    for (const [id, { marker, pill }] of markerMapRef.current.entries()) {
      const isSelected = id === selectedId;
      const isHovered = id === hoveredPropertyId;
      pill.classList.toggle('is-selected', isSelected);
      pill.classList.toggle('is-hovered', isHovered);
      marker.zIndex = isSelected ? 600 : isHovered ? 500 : 10;
    }
  }, [filteredProperties, hoveredPropertyId, selectedProperty?.id]);

  // Render cadastral parcel Polygon outline for the selected listing
  useEffect(() => {
    const innerMap = innerMapRef.current;
    if (!mapReady || !innerMap) return;

    parcelPolygonRef.current?.setMap(null);
    parcelPolygonRef.current = null;

    if (!selectedProperty) return;

    const parcel = new Polygon({
      paths: selectedProperty.parcelPolygon,
      strokeColor: '#0f766e',
      strokeOpacity: 0.95,
      strokeWeight: 2.5,
      fillColor: '#14b8a6',
      fillOpacity: 0.26,
      clickable: false,
      zIndex: 5,
      map: innerMap,
    });
    parcelPolygonRef.current = parcel;

    return () => {
      parcel.setMap(null);
    };
  }, [Polygon, mapReady, selectedProperty]);

  // Execute imperative camera moves from user actions (card click, search, reset)
  useEffect(() => {
    const innerMap = innerMapRef.current;
    if (!mapReady || !innerMap || !cameraCommand) return;

    if (cameraCommand.bounds) {
      innerMap.fitBounds(cameraCommand.bounds, 48);
    } else {
      innerMap.panTo(cameraCommand.center);
      if (cameraCommand.zoom !== undefined) {
        innerMap.setZoom(cameraCommand.zoom);
      }
    }
  }, [cameraCommand, mapReady]);

  // Render commute route Polyline and Workplace marker when commute is calculated
  useEffect(() => {
    const innerMap = innerMapRef.current;
    if (!mapReady || !innerMap) return;

    commutePolylineRef.current?.setMap(null);
    commutePolylineRef.current = null;
    if (workplaceMarkerRef.current) {
      workplaceMarkerRef.current.map = null;
      workplaceMarkerRef.current = null;
    }

    if (!commuteSummary || !selectedProperty) return;

    const pin = new PinElement({
      glyphText: 'W',
      glyphColor: '#ffffff',
      background: '#1d4ed8',
      borderColor: '#ffffff',
      scale: 0.95,
    });

    const workplaceMarker = new AdvancedMarkerElement({
      map: innerMap,
      position: commuteSummary.workplaceLocation,
      title: `Workplace: ${commuteSummary.workplaceName}`,
      zIndex: 450,
    });
    workplaceMarker.append(pin);
    workplaceMarkerRef.current = workplaceMarker;

    if (commuteSummary.routePath.length > 1) {
      const polyline = new Polyline({
        path: commuteSummary.routePath,
        strokeColor: '#1d4ed8',
        strokeOpacity: 0.85,
        strokeWeight: 4,
        map: innerMap,
      });
      commutePolylineRef.current = polyline;
    }

    const bounds = new LatLngBounds();
    bounds.extend({ lat: selectedProperty.lat, lng: selectedProperty.lng });
    bounds.extend(commuteSummary.workplaceLocation);
    innerMap.fitBounds(bounds, 72);

    return () => {
      commutePolylineRef.current?.setMap(null);
      if (workplaceMarkerRef.current) {
        workplaceMarkerRef.current.map = null;
      }
    };
  }, [
    AdvancedMarkerElement,
    LatLngBounds,
    PinElement,
    Polyline,
    commuteSummary,
    mapReady,
    selectedProperty,
  ]);

  // Highlight clicked nearby amenity on the map
  useEffect(() => {
    const innerMap = innerMapRef.current;
    if (!mapReady || !innerMap) return;

    if (amenityMarkerRef.current) {
      amenityMarkerRef.current.map = null;
      amenityMarkerRef.current = null;
    }
    infoWindowRef.current?.close();

    if (!focusedAmenity) return;

    const colorByCategory: Record<NearbyAmenity['category'], string> = {
      schools: '#0369a1',
      groceries: '#15803d',
      transit: '#7c3aed',
    };

    const pin = new PinElement({
      glyphText: focusedAmenity.category[0].toUpperCase(),
      glyphColor: '#ffffff',
      background: colorByCategory[focusedAmenity.category],
      borderColor: '#ffffff',
      scale: 0.9,
    });

    const marker = new AdvancedMarkerElement({
      map: innerMap,
      position: focusedAmenity.location,
      title: focusedAmenity.name,
      zIndex: 420,
    });
    marker.append(pin);
    amenityMarkerRef.current = marker;

    const infoWin = infoWindowRef.current ?? new InfoWindow();
    infoWindowRef.current = infoWin;
    const content = document.createElement('div');
    content.className = 'map-info-content';
    const titleEl = document.createElement('strong');
    titleEl.textContent = focusedAmenity.name;
    const addrEl = document.createElement('div');
    addrEl.textContent = focusedAmenity.address;
    content.append(titleEl, addrEl);
    infoWin.setContent(content);
    infoWin.open({ anchor: marker, map: innerMap });

    innerMap.panTo(focusedAmenity.location);
    if ((innerMap.getZoom() ?? 13) < 15) {
      innerMap.setZoom(15);
    }

    return () => {
      marker.map = null;
      infoWin.close();
    };
  }, [
    AdvancedMarkerElement,
    InfoWindow,
    PinElement,
    focusedAmenity,
    mapReady,
  ]);

  const handleDrawAreaClick = useCallback(() => {
    const draw = terraDrawRef.current;
    if (!draw) return;

    if (isDrawing) {
      draw.setMode('select');
      setIsDrawing(false);
    } else {
      draw.clear();
      onSearchPolygonChangeRef.current(null);
      draw.setMode('polygon');
      setIsDrawing(true);
    }
  }, [isDrawing]);

  const handleClearAreaClick = useCallback(() => {
    const draw = terraDrawRef.current;
    if (draw) {
      draw.clear();
      draw.setMode('static');
    }
    setIsDrawing(false);
    onSearchPolygonChangeRef.current(null);
  }, []);

  const handleMapTypeToggle = useCallback(() => {
    const innerMap = innerMapRef.current;
    if (!innerMap) return;
    const nextType = mapType === 'roadmap' ? 'satellite' : 'roadmap';
    innerMap.setMapTypeId(nextType);
    setMapType(nextType);
  }, [mapType]);

  const handleResetView = useCallback(() => {
    const innerMap = innerMapRef.current;
    if (!innerMap) return;
    innerMap.panTo(INITIAL_CENTER);
    innerMap.setZoom(INITIAL_ZOOM);
  }, []);

  return (
    <div data-testid="map-container" className="map-pane">
      <div className="map-floating-controls">
        <button
          type="button"
          data-testid="draw-area-btn"
          className={`map-ctrl-btn${isDrawing ? ' is-active' : ''}`}
          onClick={handleDrawAreaClick}
        >
          <PenTool size={14} />
          {isDrawing ? 'Cancel Drawing' : 'Draw Search Area'}
        </button>

        <button
          type="button"
          data-testid="clear-area-btn"
          className="map-ctrl-btn"
          onClick={handleClearAreaClick}
          disabled={!hasSearchPolygon && !isDrawing}
        >
          <Trash2 size={14} />
          Clear Area
        </button>

        <button
          type="button"
          data-testid="map-type-toggle"
          className={`map-ctrl-btn${mapType === 'satellite' ? ' is-active' : ''}`}
          onClick={handleMapTypeToggle}
        >
          <Layers size={14} />
          {mapType === 'roadmap' ? 'Satellite' : 'Roadmap'}
        </button>

        <button
          type="button"
          className="map-ctrl-btn"
          onClick={handleResetView}
          title="Reset camera to San Francisco overview"
        >
          <Crosshair size={14} />
          SF View
        </button>
      </div>

      {isDrawing && (
        <div className="map-draw-banner" role="status">
          Click points on the map to outline a search area. Click the starting
          point or double-click to finish.
        </div>
      )}

      <gmp-map
        ref={mapElementRef}
        mapId="DEMO_MAP_ID"
        center={INITIAL_CENTER}
        zoom={INITIAL_ZOOM}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={{ width: '100%', height: '100%' }}
      />
    </div>
  );
}
