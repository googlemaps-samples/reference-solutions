import { useCallback, useEffect, useRef, useState } from 'react';
import { GoogleMapsOverlay } from '@deck.gl/google-maps';
import { ScatterplotLayer } from '@deck.gl/layers';
import { HexagonLayer } from '@deck.gl/aggregation-layers';
import {
  TerraDraw,
  TerraDrawPolygonMode,
  TerraDrawSelectMode,
} from 'terra-draw';
import { TerraDrawGoogleMapsAdapter } from 'terra-draw-google-maps-adapter';
import { MousePointer, Pentagon, Trash2 } from 'lucide-react';
import { useMapsLibrary } from '@googlemaps/react';
import type {
  BasemapType,
  CivicPlaceHub,
  DeckLayerMode,
  SensorPoint,
  TerraDrawMode,
} from '../types/spatial';
import { NYC_DISTRICTS_GEOJSON } from '../data/nycSpatialData';
import {
  computeBoundsLiteral,
  getCapacityColorHex,
  getCapacityColorRgba,
  isWebGL2Available,
} from '../utils/spatial';

const INITIAL_CENTER: google.maps.LatLngLiteral = {
  lat: 40.73061,
  lng: -73.98661,
};
const INITIAL_ZOOM = 12;
const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];
const MAP_ELEMENT_STYLE: React.CSSProperties = {
  width: '100%',
  height: '100%',
  display: 'block',
};

interface SpatialMapViewProps {
  mapsReady: boolean;
  basemap: BasemapType;
  deckMode: DeckLayerMode;
  showGeoJson: boolean;
  sensors: SensorPoint[];
  selectedDistrictId: string | null;
  onSelectDistrict: (districtId: string | null) => void;
  drawMode: TerraDrawMode;
  onDrawModeChange: (mode: TerraDrawMode) => void;
  onCustomPolygonChange: (coordinates: number[][][] | null) => void;
  clearPolygonSignal: number;
  civicPlaces: CivicPlaceHub[];
  selectedPlaceId: string | null;
  onSelectCivicPlace: (place: CivicPlaceHub) => void;
  jumpedPlace: {
    place: CivicPlaceHub;
    viewport?: google.maps.LatLngBounds | null;
    nonce: number;
  } | null;
}

class CanvasSensorFallbackOverlay {
  private overlay: google.maps.OverlayView;
  private canvas: HTMLCanvasElement;
  private points: SensorPoint[];
  private mode: DeckLayerMode;

  constructor(points: SensorPoint[], mode: DeckLayerMode) {
    this.points = points;
    this.mode = mode;
    this.canvas = document.createElement('canvas');
    this.canvas.style.position = 'absolute';
    this.canvas.style.pointerEvents = 'none';

    const Overlay = google.maps.OverlayView;
    const self = this;
    this.overlay = new (class extends Overlay {
      onAdd() {
        const panes = this.getPanes();
        panes?.overlayLayer.appendChild(self.canvas);
      }
      draw() {
        self.render(this);
      }
      onRemove() {
        self.canvas.remove();
      }
    })();
  }

  setMap(map: google.maps.Map | null) {
    this.overlay.setMap(map);
  }

  update(points: SensorPoint[], mode: DeckLayerMode) {
    this.points = points;
    this.mode = mode;
    this.render(this.overlay);
  }

  private render(overlay: google.maps.OverlayView) {
    const projection = overlay.getProjection();
    const map = overlay.getMap();
    if (!projection || !map || !(map instanceof google.maps.Map)) return;

    const div = map.getDiv();
    const width = div.clientWidth || 800;
    const height = div.clientHeight || 600;
    const bounds = map.getBounds();
    if (!bounds) return;

    const topLeft = projection.fromLatLngToDivPixel(
      new google.maps.LatLng(
        bounds.getNorthEast().lat(),
        bounds.getSouthWest().lng(),
      ),
    );
    if (!topLeft) return;

    this.canvas.width = width;
    this.canvas.height = height;
    this.canvas.style.left = `${topLeft.x}px`;
    this.canvas.style.top = `${topLeft.y}px`;

    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    const radius = this.mode === 'hexagon' ? 5.5 : 3.2;
    for (const pt of this.points) {
      const px = projection.fromLatLngToDivPixel(
        new google.maps.LatLng(pt.lat, pt.lng),
      );
      if (!px) continue;
      const x = px.x - topLeft.x;
      const y = px.y - topLeft.y;
      if (x < -10 || y < -10 || x > width + 10 || y > height + 10) continue;

      const [r, g, b] = getCapacityColorRgba(pt.loadPct);
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${this.mode === 'hexagon' ? 0.45 : 0.78})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function buildInfoWindowContent(
  title: string,
  subtitle: string,
  badgeText?: string,
): HTMLElement {
  const container = document.createElement('div');
  container.style.fontFamily =
    'Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  container.style.color = '#0f172a';
  container.style.padding = '2px 4px';
  container.style.maxWidth = '240px';

  if (badgeText) {
    const badge = document.createElement('div');
    badge.textContent = badgeText;
    badge.style.fontSize = '10px';
    badge.style.fontWeight = '700';
    badge.style.letterSpacing = '0.04em';
    badge.style.textTransform = 'uppercase';
    badge.style.color = '#0284c7';
    badge.style.marginBottom = '3px';
    container.appendChild(badge);
  }

  const heading = document.createElement('div');
  heading.textContent = title;
  heading.style.fontWeight = '700';
  heading.style.fontSize = '13px';
  heading.style.marginBottom = '2px';
  container.appendChild(heading);

  const address = document.createElement('div');
  address.textContent = subtitle;
  address.style.fontSize = '12px';
  address.style.color = '#475569';
  container.appendChild(address);

  return container;
}

function ActiveGoogleMapCanvas({
  basemap,
  deckMode,
  showGeoJson,
  sensors,
  selectedDistrictId,
  onSelectDistrict,
  drawMode,
  onDrawModeChange,
  onCustomPolygonChange,
  clearPolygonSignal,
  civicPlaces,
  selectedPlaceId,
  onSelectCivicPlace,
  jumpedPlace,
  onDeckEngineStatus,
}: Omit<SpatialMapViewProps, 'mapsReady'> & {
  onDeckEngineStatus: (status: 'webgl2' | 'canvas-fallback') => void;
}) {
  const markerLib = useMapsLibrary('marker');
  const mapRef = useRef<google.maps.MapElement>(null);
  const [innerMap, setInnerMap] = useState<google.maps.Map | null>(null);

  const districtsDataRef = useRef<google.maps.Data | null>(null);
  const deckOverlayRef = useRef<GoogleMapsOverlay | null>(null);
  const canvasFallbackRef = useRef<CanvasSensorFallbackOverlay | null>(null);
  const drawRef = useRef<TerraDraw | null>(null);
  const drawReadyRef = useRef(false);
  const pendingDrawModeRef = useRef<TerraDrawMode | null>(null);

  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const civicMarkersRef = useRef<
    Map<string, google.maps.marker.AdvancedMarkerElement>
  >(new Map());
  const jumpedMarkerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(
    null,
  );

  const hoveredDistrictRef = useRef<string | null>(null);
  const selectedDistrictRef = useRef<string | null>(selectedDistrictId);
  selectedDistrictRef.current = selectedDistrictId;

  const drawModeRef = useRef<TerraDrawMode>(drawMode);
  drawModeRef.current = drawMode;

  const onSelectDistrictRef = useRef(onSelectDistrict);
  onSelectDistrictRef.current = onSelectDistrict;

  const onCustomPolygonChangeRef = useRef(onCustomPolygonChange);
  onCustomPolygonChangeRef.current = onCustomPolygonChange;

  const onDrawModeChangeRef = useRef(onDrawModeChange);
  onDrawModeChangeRef.current = onDrawModeChange;

  const onSelectCivicPlaceRef = useRef(onSelectCivicPlace);
  onSelectCivicPlaceRef.current = onSelectCivicPlace;

  // 1. Resolve innerMap from <gmp-map>
  useEffect(() => {
    let rafId = 0;
    let active = true;

    const attachInnerMap = () => {
      if (!active) return;
      const mapEl = mapRef.current;
      if (mapEl?.innerMap) {
        mapEl.innerMap.setOptions({
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          clickableIcons: false,
        });
        setInnerMap(mapEl.innerMap);
        return;
      }
      rafId = requestAnimationFrame(attachInnerMap);
    };

    attachInnerMap();

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
    };
  }, []);

  // 2. Basemap switching
  useEffect(() => {
    if (!innerMap) return;
    innerMap.setMapTypeId(basemap);
  }, [innerMap, basemap]);

  // 3. Isolated GeoJSON District Boundary Layer
  const applyDistrictStyle = useCallback(() => {
    const dataLayer = districtsDataRef.current;
    if (!dataLayer) return;

    if (!showGeoJson) {
      dataLayer.setStyle({ visible: false });
      return;
    }

    dataLayer.setStyle((feature) => {
      const id = String(feature.getProperty('id') ?? '');
      const cap = Number(feature.getProperty('capacityPct') ?? 50);
      const isSelected = selectedDistrictRef.current === id;
      const isHovered = hoveredDistrictRef.current === id;
      const fillColor = getCapacityColorHex(cap);

      return {
        visible: true,
        fillColor,
        fillOpacity: isSelected ? 0.42 : isHovered ? 0.34 : 0.2,
        strokeColor: isSelected ? '#ffffff' : fillColor,
        strokeOpacity: isSelected ? 0.98 : 0.85,
        strokeWeight: isSelected ? 3 : isHovered ? 2.5 : 1.5,
        clickable: drawModeRef.current !== 'polygon',
        zIndex: isSelected ? 4 : isHovered ? 3 : 1,
      };
    });
  }, [showGeoJson]);

  useEffect(() => {
    if (!innerMap) return;

    const dataLayer = new google.maps.Data({ map: innerMap });
    dataLayer.addGeoJson(NYC_DISTRICTS_GEOJSON);
    districtsDataRef.current = dataLayer;

    const clickListener = dataLayer.addListener(
      'click',
      (event: google.maps.Data.MouseEvent) => {
        if (drawModeRef.current === 'polygon') return;
        const id = String(event.feature.getProperty('id') ?? '');
        if (id) {
          onSelectDistrictRef.current(
            selectedDistrictRef.current === id ? null : id,
          );
        }
      },
    );

    const overListener = dataLayer.addListener(
      'mouseover',
      (event: google.maps.Data.MouseEvent) => {
        hoveredDistrictRef.current = String(event.feature.getProperty('id') ?? '');
        applyDistrictStyle();
      },
    );

    const outListener = dataLayer.addListener('mouseout', () => {
      hoveredDistrictRef.current = null;
      applyDistrictStyle();
    });

    applyDistrictStyle();

    return () => {
      google.maps.event.removeListener(clickListener);
      google.maps.event.removeListener(overListener);
      google.maps.event.removeListener(outListener);
      dataLayer.setMap(null);
      districtsDataRef.current = null;
    };
  }, [innerMap, applyDistrictStyle]);

  useEffect(() => {
    applyDistrictStyle();
  }, [selectedDistrictId, showGeoJson, drawMode, applyDistrictStyle]);

  // Smooth fitBounds when district is selected or reset
  useEffect(() => {
    if (!innerMap) return;
    if (!selectedDistrictId) {
      innerMap.panTo(INITIAL_CENTER);
      innerMap.setZoom(INITIAL_ZOOM);
      return;
    }
    const feature = NYC_DISTRICTS_GEOJSON.features.find(
      (f) => f.properties.id === selectedDistrictId,
    );
    if (feature) {
      const bounds = computeBoundsLiteral(feature.geometry.coordinates);
      innerMap.fitBounds(bounds, { top: 52, right: 52, bottom: 52, left: 52 });
    }
  }, [innerMap, selectedDistrictId]);

  // 4. deck.gl GoogleMapsOverlay with WebGL2 guard + Canvas 2D fallback
  useEffect(() => {
    if (!innerMap) return;

    const buildDeckLayers = () => {
      if (deckMode === 'hexagon') {
        return [
          new HexagonLayer<SensorPoint>({
            id: 'nyc-sensor-hexagon-layer',
            data: sensors,
            getPosition: (d) => [d.lng, d.lat],
            getColorWeight: (d) => d.loadPct,
            getElevationWeight: (d) => d.powerKw,
            colorAggregation: 'MEAN',
            elevationAggregation: 'SUM',
            radius: 260,
            elevationScale: 4,
            extruded: false,
            coverage: 0.86,
            opacity: 0.72,
            pickable: false,
            colorRange: [
              [16, 185, 129],
              [52, 211, 153],
              [250, 204, 21],
              [245, 158, 11],
              [249, 115, 22],
              [239, 68, 68],
            ],
          }),
        ];
      }

      return [
        new ScatterplotLayer<SensorPoint>({
          id: 'nyc-sensor-scatterplot-layer',
          data: sensors,
          getPosition: (d) => [d.lng, d.lat],
          getFillColor: (d) => getCapacityColorRgba(d.loadPct, 210),
          getLineColor: [15, 23, 42, 160],
          getRadius: (d) => 28 + (d.loadPct / 100) * 32,
          radiusUnits: 'meters',
          radiusMinPixels: 3,
          radiusMaxPixels: 9,
          stroked: true,
          lineWidthMinPixels: 0.75,
          opacity: 0.88,
          pickable: false,
        }),
      ];
    };

    if (isWebGL2Available()) {
      try {
        if (!deckOverlayRef.current) {
          const overlay = new GoogleMapsOverlay({
            interleaved: false,
            layers: buildDeckLayers(),
            onError: () => {
              // Gracefully fall back if WebGL context drops asynchronously
              onDeckEngineStatus('canvas-fallback');
            },
          });
          overlay.setMap(innerMap);
          deckOverlayRef.current = overlay;
        } else {
          deckOverlayRef.current.setProps({ layers: buildDeckLayers() });
        }
        onDeckEngineStatus('webgl2');
        return;
      } catch {
        // Fall through to 2D canvas fallback without emitting console errors
      }
    }

    onDeckEngineStatus('canvas-fallback');
    if (!canvasFallbackRef.current) {
      const fallback = new CanvasSensorFallbackOverlay(sensors, deckMode);
      fallback.setMap(innerMap);
      canvasFallbackRef.current = fallback;
    } else {
      canvasFallbackRef.current.update(sensors, deckMode);
    }
  }, [innerMap, sensors, deckMode, onDeckEngineStatus]);

  useEffect(() => {
    return () => {
      if (deckOverlayRef.current) {
        deckOverlayRef.current.finalize();
        deckOverlayRef.current = null;
      }
      if (canvasFallbackRef.current) {
        canvasFallbackRef.current.setMap(null);
        canvasFallbackRef.current = null;
      }
    };
  }, []);

  // 5. Terra Draw initialization on innerMap
  useEffect(() => {
    if (!innerMap) return;

    let disposed = false;
    let projectionListener: google.maps.MapsEventListener | null = null;

    const initTerraDraw = () => {
      if (disposed || drawRef.current) return;

      const draw = new TerraDraw({
        adapter: new TerraDrawGoogleMapsAdapter({
          map: innerMap,
          lib: google.maps,
          coordinatePrecision: 9,
          forwardMapElementEvents: true,
        }),
        modes: [
          new TerraDrawSelectMode({
            flags: {
              polygon: {
                feature: {
                  draggable: true,
                  rotateable: true,
                  coordinates: {
                    midpoints: true,
                    draggable: true,
                    deletable: true,
                  },
                },
              },
            },
          }),
          new TerraDrawPolygonMode({
            editable: true,
            styles: {
              fillColor: '#0ea5e9',
              fillOpacity: 0.24,
              outlineColor: '#38bdf8',
              outlineWidth: 2.5,
              closingPointColor: '#ffffff',
              closingPointOutlineColor: '#0284c7',
              closingPointWidth: 5,
              closingPointOutlineWidth: 2,
            },
          }),
        ],
      });

      draw.on('ready', () => {
        if (disposed) return;
        drawReadyRef.current = true;
        if (pendingDrawModeRef.current) {
          draw.setMode(pendingDrawModeRef.current);
          pendingDrawModeRef.current = null;
        }
      });

      const syncSnapshotPolygon = (latestFinishedId?: string | number) => {
        const snapshot = draw.getSnapshot();
        const polygons = snapshot.filter(
          (f) => f.geometry.type === 'Polygon',
        );
        if (polygons.length === 0) {
          onCustomPolygonChangeRef.current(null);
          return;
        }

        // Keep only the latest study zone polygon so metrics stay focused
        const activeFeature =
          (latestFinishedId !== undefined
            ? polygons.find((p) => p.id === latestFinishedId)
            : undefined) ?? polygons[polygons.length - 1];

        if (latestFinishedId !== undefined && polygons.length > 1) {
          const idsToRemove = polygons
            .filter((p) => p.id !== activeFeature.id && p.id !== undefined)
            .map((p) => p.id as string | number);
          if (idsToRemove.length > 0) {
            draw.removeFeatures(idsToRemove);
          }
        }

        if (activeFeature.geometry.type === 'Polygon') {
          onCustomPolygonChangeRef.current(
            activeFeature.geometry.coordinates as number[][][],
          );
        }
      };

      draw.on('finish', (id) => {
        syncSnapshotPolygon(id);
        draw.setMode('select');
        onDrawModeChangeRef.current('select');
      });

      draw.on('change', (_ids, type) => {
        if (type === 'update' || type === 'delete') {
          syncSnapshotPolygon();
        }
      });

      draw.start();
      drawRef.current = draw;
    };

    if (innerMap.getProjection()) {
      initTerraDraw();
    } else {
      projectionListener = innerMap.addListener('projection_changed', () => {
        if (projectionListener) {
          google.maps.event.removeListener(projectionListener);
          projectionListener = null;
        }
        initTerraDraw();
      });
    }

    return () => {
      disposed = true;
      drawReadyRef.current = false;
      if (projectionListener) {
        google.maps.event.removeListener(projectionListener);
      }
      if (drawRef.current) {
        try {
          drawRef.current.stop();
        } catch {
          // Ignore teardown errors if map div already detached
        }
        drawRef.current = null;
      }
    };
  }, [innerMap]);

  // Sync Terra Draw mode changes from toolbar
  useEffect(() => {
    const draw = drawRef.current;
    if (!draw) return;
    if (!drawReadyRef.current) {
      pendingDrawModeRef.current = drawMode;
      return;
    }
    if (draw.getMode() !== drawMode) {
      draw.setMode(drawMode);
    }
  }, [drawMode]);

  // Clear Terra Draw polygon when parent clears custom zone
  const clearTerraDraw = useCallback(() => {
    const draw = drawRef.current;
    if (draw && drawReadyRef.current) {
      draw.clear();
      draw.setMode('static');
    }
    onCustomPolygonChangeRef.current(null);
    onDrawModeChangeRef.current('static');
  }, []);

  useEffect(() => {
    if (clearPolygonSignal <= 0) return;
    const draw = drawRef.current;
    if (draw && drawReadyRef.current && draw.getSnapshot().length > 0) {
      draw.clear();
      draw.setMode('static');
    }
  }, [clearPolygonSignal]);

  // 6. Live NYC Civic Reference Hubs via AdvancedMarkerElement + PinElement
  useEffect(() => {
    if (!innerMap || !markerLib) return;

    if (!infoWindowRef.current) {
      infoWindowRef.current = new google.maps.InfoWindow();
    }

    for (const marker of civicMarkersRef.current.values()) {
      marker.map = null;
    }
    civicMarkersRef.current.clear();

    civicPlaces.forEach((hub, index) => {
      const isSelected = hub.id === selectedPlaceId;
      const pin = new markerLib.PinElement({
        background: isSelected ? '#f59e0b' : '#0284c7',
        borderColor: '#f8fafc',
        glyphColor: '#ffffff',
        glyphText: String(index + 1),
        scale: isSelected ? 1.12 : 0.92,
      });

      const marker = new markerLib.AdvancedMarkerElement({
        map: innerMap,
        position: hub.location,
        title: hub.displayName,
        content: pin,
        gmpClickable: true,
      });

      marker.addListener('gmp-click', () => {
        onSelectCivicPlaceRef.current(hub);
        if (infoWindowRef.current) {
          infoWindowRef.current.setContent(
            buildInfoWindowContent(
              hub.displayName,
              hub.formattedAddress,
              'Civic Reference Hub',
            ),
          );
          infoWindowRef.current.open({
            map: innerMap,
            anchor: marker,
          });
        }
      });

      civicMarkersRef.current.set(hub.id, marker);
    });

    return () => {
      for (const marker of civicMarkersRef.current.values()) {
        marker.map = null;
      }
      civicMarkersRef.current.clear();
    };
  }, [innerMap, markerLib, civicPlaces, selectedPlaceId]);

  // Focus selected civic hub when clicked in sidebar
  useEffect(() => {
    if (!innerMap || !selectedPlaceId) return;
    const hub = civicPlaces.find((h) => h.id === selectedPlaceId);
    const marker = civicMarkersRef.current.get(selectedPlaceId);
    if (hub) {
      innerMap.panTo(hub.location);
      if ((innerMap.getZoom() ?? 12) < 14) {
        innerMap.setZoom(14);
      }
      if (marker && infoWindowRef.current) {
        infoWindowRef.current.setContent(
          buildInfoWindowContent(
            hub.displayName,
            hub.formattedAddress,
            'Civic Reference Hub',
          ),
        );
        infoWindowRef.current.open({ map: innerMap, anchor: marker });
      }
    }
  }, [innerMap, selectedPlaceId, civicPlaces]);

  // Focus jumped place from PlaceAutocompleteElement
  useEffect(() => {
    if (!innerMap || !markerLib || !jumpedPlace) return;

    if (jumpedPlace.viewport) {
      innerMap.fitBounds(jumpedPlace.viewport);
    } else {
      innerMap.panTo(jumpedPlace.place.location);
      innerMap.setZoom(15);
    }

    if (!infoWindowRef.current) {
      infoWindowRef.current = new google.maps.InfoWindow();
    }

    if (jumpedMarkerRef.current) {
      jumpedMarkerRef.current.map = null;
    }

    const pin = new markerLib.PinElement({
      background: '#10b981',
      borderColor: '#ecfdf5',
      glyphColor: '#ffffff',
      glyphText: '★',
      scale: 1.08,
    });

    const marker = new markerLib.AdvancedMarkerElement({
      map: innerMap,
      position: jumpedPlace.place.location,
      title: jumpedPlace.place.displayName,
      content: pin,
      gmpClickable: true,
    });

    jumpedMarkerRef.current = marker;

    infoWindowRef.current.setContent(
      buildInfoWindowContent(
        jumpedPlace.place.displayName,
        jumpedPlace.place.formattedAddress,
        'Location Search Result',
      ),
    );
    infoWindowRef.current.open({ map: innerMap, anchor: marker });
  }, [innerMap, markerLib, jumpedPlace]);

  useEffect(() => {
    return () => {
      if (jumpedMarkerRef.current) {
        jumpedMarkerRef.current.map = null;
        jumpedMarkerRef.current = null;
      }
      if (infoWindowRef.current) {
        infoWindowRef.current.close();
      }
    };
  }, []);

  return (
    <>
      <gmp-map
        ref={mapRef}
        mapId="DEMO_MAP_ID"
        center={INITIAL_CENTER}
        zoom={INITIAL_ZOOM}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={MAP_ELEMENT_STYLE}
      />

      {/* Floating Top-Left Terra Draw Toolbar */}
      <div
        className="terradraw-toolbar"
        data-testid="terradraw-toolbar"
        role="toolbar"
        aria-label="Terra Draw study zone tools"
      >
        <button
          type="button"
          data-testid="terradraw-polygon-btn"
          className={`draw-btn ${drawMode === 'polygon' ? 'is-active' : ''}`}
          aria-pressed={drawMode === 'polygon'}
          onClick={() =>
            onDrawModeChange(drawMode === 'polygon' ? 'static' : 'polygon')
          }
        >
          <Pentagon size={14} />
          <span>Draw Polygon</span>
        </button>
        <button
          type="button"
          data-testid="terradraw-select-btn"
          className={`draw-btn ${drawMode === 'select' ? 'is-active' : ''}`}
          aria-pressed={drawMode === 'select'}
          onClick={() =>
            onDrawModeChange(drawMode === 'select' ? 'static' : 'select')
          }
        >
          <MousePointer size={14} />
          <span>Select / Edit</span>
        </button>
        <button
          type="button"
          data-testid="terradraw-clear-btn"
          className="draw-btn is-danger"
          onClick={clearTerraDraw}
        >
          <Trash2 size={14} />
          <span>Clear Zone</span>
        </button>
      </div>
    </>
  );
}

export function SpatialMapView(props: SpatialMapViewProps) {
  const [deckEngineStatus, setDeckEngineStatus] = useState<
    'webgl2' | 'canvas-fallback'
  >(() => (isWebGL2Available() ? 'webgl2' : 'canvas-fallback'));

  return (
    <main className="map-pane" data-testid="map-canvas">
      {props.mapsReady ? (
        <ActiveGoogleMapCanvas
          basemap={props.basemap}
          deckMode={props.deckMode}
          showGeoJson={props.showGeoJson}
          sensors={props.sensors}
          selectedDistrictId={props.selectedDistrictId}
          onSelectDistrict={props.onSelectDistrict}
          drawMode={props.drawMode}
          onDrawModeChange={props.onDrawModeChange}
          onCustomPolygonChange={props.onCustomPolygonChange}
          clearPolygonSignal={props.clearPolygonSignal}
          civicPlaces={props.civicPlaces}
          selectedPlaceId={props.selectedPlaceId}
          onSelectCivicPlace={props.onSelectCivicPlace}
          jumpedPlace={props.jumpedPlace}
          onDeckEngineStatus={setDeckEngineStatus}
        />
      ) : (
        <div className="missing-key-canvas">
          <div
            className="terradraw-toolbar"
            data-testid="terradraw-toolbar"
            role="toolbar"
            aria-label="Terra Draw study zone tools"
          >
            <button
              type="button"
              data-testid="terradraw-polygon-btn"
              className={`draw-btn ${props.drawMode === 'polygon' ? 'is-active' : ''}`}
              onClick={() =>
                props.onDrawModeChange(
                  props.drawMode === 'polygon' ? 'static' : 'polygon',
                )
              }
            >
              <Pentagon size={14} />
              <span>Draw Polygon</span>
            </button>
            <button
              type="button"
              data-testid="terradraw-select-btn"
              className={`draw-btn ${props.drawMode === 'select' ? 'is-active' : ''}`}
              onClick={() =>
                props.onDrawModeChange(
                  props.drawMode === 'select' ? 'static' : 'select',
                )
              }
            >
              <MousePointer size={14} />
              <span>Select / Edit</span>
            </button>
            <button
              type="button"
              data-testid="terradraw-clear-btn"
              className="draw-btn is-danger"
              onClick={() => {
                props.onCustomPolygonChange(null);
                props.onDrawModeChange('static');
              }}
            >
              <Trash2 size={14} />
              <span>Clear Zone</span>
            </button>
          </div>

          <div className="missing-key-card">
            <h2>Google Maps API Key Required for Live Basemap</h2>
            <p>
              Add <code>VITE_GOOGLE_MAPS_API_KEY</code> to{' '}
              <code>.env.local</code> in this workspace to enable the live{' '}
              <code>&lt;gmp-map&gt;</code> canvas, <code>deck.gl</code> WebGL
              overlay, Terra Draw polygon tool, Elevation API, and Places API
              (New).
            </p>
            <p className="missing-key-sub">
              Need a free prototyping key? Visit{' '}
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                target="_blank"
                rel="noreferrer"
              >
                Google Maps Demo Key
              </a>{' '}
              (no credit card required).
            </p>
          </div>
        </div>
      )}

      {/* Bottom-Left Capacity & Overlay Legend */}
      <div className="map-legend-card" aria-label="Capacity and sensor legend">
        <div className="legend-header">
          <span>Infrastructure Load Tier</span>
          <span className="legend-engine-tag">
            {deckEngineStatus === 'webgl2'
              ? `deck.gl ${props.deckMode === 'hexagon' ? 'Hexagon' : 'Scatterplot'}`
              : '2D Canvas Fallback'}
          </span>
        </div>
        <div className="legend-items">
          <span className="legend-item">
            <i className="dot dot-optimal" /> Optimal (&lt;65%)
          </span>
          <span className="legend-item">
            <i className="dot dot-elevated" /> Elevated (65–81%)
          </span>
          <span className="legend-item">
            <i className="dot dot-critical" /> Critical (&ge;82%)
          </span>
        </div>
        {props.drawMode === 'polygon' && (
          <div className="legend-draw-hint">
            Click points on the map and click the first vertex to close your
            study zone.
          </div>
        )}
      </div>
    </main>
  );
}
