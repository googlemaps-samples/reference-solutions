import { useEffect, useRef, useState } from 'react';
import { useMapsLibraries } from '@googlemaps/react';
import { GoogleMapsOverlay } from '@deck.gl/google-maps';
import { HeatmapLayer } from '@deck.gl/aggregation-layers';
import { FLOOD_HAZARD_ZONES, INITIAL_ZOOM, MIAMI_CENTER } from '../data/miamiHazards';
import type {
  CivicIncident,
  EvacuationRouteSummary,
  LatLngPoint,
  ShelterPlace,
} from '../types/hazard';
import { formatDistance, type FloodPolygonEntry } from '../utils/geometry';

const MAP_LIBRARIES: ['core', 'maps', 'marker'] = ['core', 'maps', 'marker'];
const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

const HEATMAP_COLOR_RANGE: [number, number, number, number][] = [
  [254, 240, 138, 130],
  [253, 186, 116, 175],
  [249, 115, 22, 205],
  [239, 68, 68, 230],
  [185, 28, 28, 245],
  [127, 29, 29, 255],
];

function supportsWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGL2RenderingContext && canvas.getContext('webgl2'));
  } catch {
    return false;
  }
}

interface MiamiHazardMapProps {
  incidents: CivicIncident[];
  shelters: ShelterPlace[];
  selectedPoint: LatLngPoint | null;
  routeSummary: EvacuationRouteSummary | null;
  showHeatmap: boolean;
  showPolygons: boolean;
  onMapClick: (point: LatLngPoint) => void;
  onPolygonsReady: (entries: FloodPolygonEntry[]) => void;
  onSelectShelterForRoute: (shelter: ShelterPlace) => void;
}

export function MiamiHazardMap({
  incidents,
  shelters,
  selectedPoint,
  routeSummary,
  showHeatmap,
  showPolygons,
  onMapClick,
  onPolygonsReady,
  onSelectShelterForRoute,
}: MiamiHazardMapProps) {
  const [coreLib, mapsLib, markerLib] = useMapsLibraries(MAP_LIBRARIES);
  const mapElementRef = useRef<google.maps.MapElement | null>(null);
  const [innerMap, setInnerMap] = useState<google.maps.Map | null>(null);
  const [webglFallback, setWebglFallback] = useState<boolean>(() => !supportsWebGL2());

  const polygonEntriesRef = useRef<FloodPolygonEntry[]>([]);
  const overlayRef = useRef<GoogleMapsOverlay | null>(null);
  const fallbackCirclesRef = useRef<google.maps.Circle[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const shelterMarkersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const incidentMarkersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const inspectionMarkerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const routePolylinesRef = useRef<google.maps.Polyline[]>([]);
  const bypassMarkerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);

  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;
  const onPolygonsReadyRef = useRef(onPolygonsReady);
  onPolygonsReadyRef.current = onPolygonsReady;
  const onSelectShelterRef = useRef(onSelectShelterForRoute);
  onSelectShelterRef.current = onSelectShelterForRoute;

  // Capture innerMap cleanly from <gmp-map> element ref
  useEffect(() => {
    let cancelled = false;
    let rafId = 0;

    const resolveInnerMap = () => {
      if (cancelled) return;
      const map = mapElementRef.current?.innerMap;
      if (map) {
        setInnerMap(map);
      } else {
        rafId = requestAnimationFrame(resolveInnerMap);
      }
    };

    void customElements.whenDefined('gmp-map').then(() => {
      resolveInnerMap();
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, []);

  // Configure map options, InfoWindow, map click listener, and flood-hazard polygons
  useEffect(() => {
    if (!innerMap) return;

    innerMap.setOptions({
      mapTypeControl: true,
      streetViewControl: false,
      fullscreenControl: true,
      clickableIcons: false,
    });

    const infoWindow = new mapsLib.InfoWindow();
    infoWindowRef.current = infoWindow;

    const entries: FloodPolygonEntry[] = FLOOD_HAZARD_ZONES.map((zone) => {
      const polygon = new mapsLib.Polygon({
        paths: zone.paths,
        strokeColor: zone.strokeColor,
        strokeOpacity: 0.9,
        strokeWeight: 2,
        fillColor: zone.fillColor,
        fillOpacity: 0.24,
        map: innerMap,
        zIndex: 1,
      });
      return { zone, polygon };
    });

    polygonEntriesRef.current = entries;
    onPolygonsReadyRef.current(entries);

    const mapClickListener = innerMap.addListener('click', (event: google.maps.MapMouseEvent) => {
      if (event.latLng) {
        onMapClickRef.current({ lat: event.latLng.lat(), lng: event.latLng.lng() });
      }
    });

    const polygonListeners = entries.map((entry) =>
      entry.polygon.addListener('click', (event: google.maps.PolyMouseEvent) => {
        if (event.latLng) {
          onMapClickRef.current({ lat: event.latLng.lat(), lng: event.latLng.lng() });
        }
      }),
    );

    return () => {
      mapClickListener.remove();
      polygonListeners.forEach((l) => l.remove());
      entries.forEach((e) => e.polygon.setMap(null));
      polygonEntriesRef.current = [];
      infoWindow.close();
      infoWindowRef.current = null;
    };
  }, [innerMap, mapsLib]);

  // Toggle flood-hazard polygons visibility
  useEffect(() => {
    if (!innerMap) return;
    polygonEntriesRef.current.forEach((entry) => {
      entry.polygon.setMap(showPolygons ? innerMap : null);
    });
  }, [innerMap, showPolygons]);

  // Manage deck.gl GoogleMapsOverlay + HeatmapLayer (with WebGL2 fallback)
  useEffect(() => {
    if (!innerMap) return;

    const clearFallbackCircles = () => {
      fallbackCirclesRef.current.forEach((c) => c.setMap(null));
      fallbackCirclesRef.current = [];
    };

    if (!webglFallback) {
      try {
        const layer = showHeatmap
          ? [
              new HeatmapLayer<CivicIncident>({
                id: 'miami-civic-hazard-heatmap',
                data: incidents,
                getPosition: (d) => [d.lng, d.lat],
                getWeight: (d) => d.weight,
                radiusPixels: 42,
                intensity: 1.35,
                threshold: 0.04,
                colorRange: HEATMAP_COLOR_RANGE,
                aggregation: 'SUM',
              }),
            ]
          : [];

        if (!overlayRef.current) {
          const overlay = new GoogleMapsOverlay({
            interleaved: false,
            layers: layer,
            onError: () => {
              setWebglFallback(true);
            },
          });
          overlay.setMap(innerMap);
          overlayRef.current = overlay;
        } else {
          overlayRef.current.setProps({ layers: layer });
        }
        clearFallbackCircles();
        return;
      } catch {
        setWebglFallback(true);
      }
    }

    // Headless / WebGL2-unavailable fallback: translucent density circles on 2D map
    if (overlayRef.current) {
      try {
        overlayRef.current.setMap(null);
        overlayRef.current.finalize();
      } catch {
        // Ignore cleanup errors when WebGL context was never initialized
      }
      overlayRef.current = null;
    }

    clearFallbackCircles();
    if (showHeatmap) {
      fallbackCirclesRef.current = incidents.map((inc) => {
        const isHigh = inc.weight >= 8;
        return new mapsLib.Circle({
          map: innerMap,
          center: { lat: inc.lat, lng: inc.lng },
          radius: 170 + inc.weight * 14,
          strokeWeight: 0,
          fillColor: isHigh ? '#dc2626' : '#f97316',
          fillOpacity: Math.min(0.45, 0.16 + inc.weight * 0.025),
          clickable: false,
          zIndex: 0,
        });
      });
    }
  }, [innerMap, incidents, showHeatmap, webglFallback, mapsLib]);

  // Cleanup deck.gl overlay & fallback circles on unmount
  useEffect(() => {
    return () => {
      if (overlayRef.current) {
        try {
          overlayRef.current.setMap(null);
          overlayRef.current.finalize();
        } catch {
          // Ignore WebGL cleanup errors
        }
        overlayRef.current = null;
      }
      fallbackCirclesRef.current.forEach((c) => c.setMap(null));
      fallbackCirclesRef.current = [];
    };
  }, []);

  // Render Emergency Shelter AdvancedMarkerElement pins with PinElement
  useEffect(() => {
    if (!innerMap) return;

    shelterMarkersRef.current.forEach((m) => {
      m.map = null;
    });
    shelterMarkersRef.current = [];

    const selectedShelterId = routeSummary?.shelter.id ?? null;

    const createdMarkers = shelters.map((shelter) => {
      const isSelected = shelter.id === selectedShelterId;
      const pin = new markerLib.PinElement({
        background: isSelected ? '#0284c7' : shelter.insideFloodZone ? '#b45309' : '#0f766e',
        borderColor: '#ffffff',
        glyphColor: '#ffffff',
        glyphText: isSelected ? '★' : 'H',
        scale: isSelected ? 1.2 : 1.0,
      });

      const marker = new markerLib.AdvancedMarkerElement({
        map: innerMap,
        position: shelter.location,
        title: shelter.name,
        gmpClickable: true,
        zIndex: isSelected ? 40 : 20,
      });
      marker.append(pin);

      marker.addListener('gmp-click', () => {
        const iw = infoWindowRef.current;
        if (!iw) return;

        const container = document.createElement('div');
        container.className = 'map-infowindow';

        const titleEl = document.createElement('h3');
        titleEl.textContent = shelter.name;
        container.appendChild(titleEl);

        const addrEl = document.createElement('p');
        addrEl.textContent = shelter.address;
        container.appendChild(addrEl);

        const metaEl = document.createElement('p');
        metaEl.className = 'iw-meta';
        const ratingStr =
          shelter.rating !== null
            ? `Rating ${shelter.rating.toFixed(1)} (${shelter.userRatingCount ?? 0}) · `
            : '';
        const zoneStr = shelter.insideFloodZone
          ? `Inside ${shelter.insideFloodZone}`
          : 'Outside active flood zones';
        metaEl.textContent = `${ratingStr}${formatDistance(shelter.distanceMeters)} · ${zoneStr}`;
        container.appendChild(metaEl);

        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        actionBtn.className = 'iw-route-btn';
        actionBtn.textContent = 'Calculate Evacuation Route Here';
        actionBtn.addEventListener('click', () => {
          onSelectShelterRef.current(shelter);
          iw.close();
        });
        container.appendChild(actionBtn);

        iw.setContent(container);
        iw.open({ anchor: marker, map: innerMap });
      });

      return marker;
    });

    shelterMarkersRef.current = createdMarkers;

    return () => {
      createdMarkers.forEach((m) => {
        m.map = null;
      });
    };
  }, [innerMap, markerLib, shelters, routeSummary?.shelter.id]);

  // Render user-submitted Civic Incident markers
  useEffect(() => {
    if (!innerMap) return;

    incidentMarkersRef.current.forEach((m) => {
      m.map = null;
    });
    incidentMarkersRef.current = [];

    const userIncidents = incidents.filter((inc) => inc.isUserReported);
    const created = userIncidents.map((inc) => {
      const pin = new markerLib.PinElement({
        background: inc.severity === 'Critical' ? '#b91c1c' : '#dc2626',
        borderColor: '#ffffff',
        glyphColor: '#ffffff',
        glyphText: '!',
        scale: 0.95,
      });

      const marker = new markerLib.AdvancedMarkerElement({
        map: innerMap,
        position: { lat: inc.lat, lng: inc.lng },
        title: `${inc.type} (${inc.severity})`,
        gmpClickable: true,
        zIndex: 30,
      });
      marker.append(pin);

      marker.addListener('gmp-click', () => {
        const iw = infoWindowRef.current;
        if (!iw) return;

        const container = document.createElement('div');
        container.className = 'map-infowindow';

        const titleEl = document.createElement('h3');
        titleEl.textContent = `${inc.type} · ${inc.severity}`;
        container.appendChild(titleEl);

        const addrEl = document.createElement('p');
        addrEl.textContent = inc.address;
        container.appendChild(addrEl);

        const telemetryEl = document.createElement('p');
        telemetryEl.className = 'iw-meta';
        const elevStr =
          inc.elevationMeters !== null ? `${inc.elevationMeters.toFixed(2)} m elev` : 'Elev N/A';
        telemetryEl.textContent = `${elevStr} · Wind ${inc.windSummary} · Precip ${inc.precipSummary}`;
        container.appendChild(telemetryEl);

        if (inc.notes) {
          const notesEl = document.createElement('p');
          notesEl.textContent = inc.notes;
          container.appendChild(notesEl);
        }

        iw.setContent(container);
        iw.open({ anchor: marker, map: innerMap });
      });

      return marker;
    });

    incidentMarkersRef.current = created;

    return () => {
      created.forEach((m) => {
        m.map = null;
      });
    };
  }, [innerMap, markerLib, incidents]);

  // Render active inspection / clicked point pin
  useEffect(() => {
    if (!innerMap) return;

    if (inspectionMarkerRef.current) {
      inspectionMarkerRef.current.map = null;
      inspectionMarkerRef.current = null;
    }

    if (!selectedPoint) return;

    const pin = new markerLib.PinElement({
      background: '#ea580c',
      borderColor: '#ffffff',
      glyphColor: '#ffffff',
      glyphText: '●',
      scale: 1.15,
    });

    const marker = new markerLib.AdvancedMarkerElement({
      map: innerMap,
      position: selectedPoint,
      title: 'Inspected Incident Location',
      zIndex: 50,
    });
    marker.append(pin);
    inspectionMarkerRef.current = marker;

    return () => {
      marker.map = null;
    };
  }, [innerMap, markerLib, selectedPoint]);

  // Render Evacuation Route Polyline + Bypass Waypoint Marker + Fit Bounds
  useEffect(() => {
    if (!innerMap) return;

    routePolylinesRef.current.forEach((p) => p.setMap(null));
    routePolylinesRef.current = [];
    if (bypassMarkerRef.current) {
      bypassMarkerRef.current.map = null;
      bypassMarkerRef.current = null;
    }

    if (!routeSummary || routeSummary.path.length === 0) return;

    const isHazardFree = routeSummary.remainingFloodIntersections.length === 0;
    const outerStroke = isHazardFree ? '#064e3b' : '#78350f';
    const innerStroke = isHazardFree ? '#10b981' : '#f59e0b';

    const casing = new mapsLib.Polyline({
      path: routeSummary.path,
      strokeColor: outerStroke,
      strokeOpacity: 0.9,
      strokeWeight: 8,
      map: innerMap,
      zIndex: 10,
      clickable: false,
    });

    const coreLine = new mapsLib.Polyline({
      path: routeSummary.path,
      strokeColor: innerStroke,
      strokeOpacity: 1,
      strokeWeight: 4.5,
      map: innerMap,
      zIndex: 11,
      clickable: false,
    });

    routePolylinesRef.current = [casing, coreLine];

    if (routeSummary.bypassWaypoint) {
      const wpPin = new markerLib.PinElement({
        background: '#059669',
        borderColor: '#ffffff',
        glyphColor: '#ffffff',
        glyphText: '↗',
        scale: 0.85,
      });
      const wpMarker = new markerLib.AdvancedMarkerElement({
        map: innerMap,
        position: routeSummary.bypassWaypoint,
        title: 'Flood-Zone Bypass Waypoint',
        zIndex: 35,
      });
      wpMarker.append(wpPin);
      bypassMarkerRef.current = wpMarker;
    }

    const bounds = new coreLib.LatLngBounds();
    routeSummary.path.forEach((pt) => bounds.extend(pt));
    bounds.extend(routeSummary.originLocation);
    bounds.extend(routeSummary.shelter.location);
    innerMap.fitBounds(bounds, { top: 48, right: 48, bottom: 72, left: 48 });

    return () => {
      casing.setMap(null);
      coreLine.setMap(null);
      if (bypassMarkerRef.current) {
        bypassMarkerRef.current.map = null;
        bypassMarkerRef.current = null;
      }
    };
  }, [innerMap, coreLib, mapsLib, markerLib, routeSummary]);

  return (
    <div id="map-container" data-testid="map-container" className="map-pane">
      <gmp-map
        ref={mapElementRef}
        mapId="DEMO_MAP_ID"
        center={MIAMI_CENTER}
        zoom={INITIAL_ZOOM}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={{ width: '100%', height: '100%' }}
      />

      <div className="map-legend-overlay" aria-label="Hazard Map Legend">
        <div className="legend-row">
          <span className="legend-swatch heat-gradient" />
          <span>Reported Flood / Storm Density {webglFallback ? '(2D Fallback)' : '(deck.gl)'}</span>
        </div>
        <div className="legend-row">
          <span className="legend-swatch flood-poly" />
          <span>Active Flood-Hazard Zone Polygons</span>
        </div>
        <div className="legend-row">
          <span className="legend-swatch shelter-pin" />
          <span>Emergency Shelter / Hospital</span>
        </div>
        <div className="legend-row">
          <span className="legend-swatch route-line" />
          <span>Safe Evacuation Route</span>
        </div>
        <p className="legend-disclaimer">
          Civic planning demo: flood zones &amp; seed density points are illustrative; shelters, elevation, weather &amp; routes are live Google Maps Platform data. Not for life-safety dispatch.
        </p>
      </div>
    </div>
  );
}
