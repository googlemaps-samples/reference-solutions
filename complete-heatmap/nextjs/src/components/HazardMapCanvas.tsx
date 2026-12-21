'use client';

import { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import { HeatmapLayer } from '@deck.gl/aggregation-layers';
import { GoogleMapsOverlay } from '@deck.gl/google-maps';
import {
  ATTRIBUTION_IDS,
  INITIAL_MAP_ZOOM,
  MIAMI_CENTER,
} from '@/lib/miami-hazards';
import {
  createCanvasHeatmapOverlay,
  detectWebGL2Support,
} from '@/lib/canvas-heatmap-overlay';
import type {
  EmergencyShelter,
  EvacuationRouteSummary,
  FloodZonePolygon,
  HazardIncident,
  LatLngPoint,
} from '@/types/hazard';

interface HazardMapCanvasProps {
  incidents: HazardIncident[];
  floodZones: FloodZonePolygon[];
  shelters: EmergencyShelter[];
  selectedLocation: LatLngPoint;
  selectedShelterId: string | null;
  activeRoute: EvacuationRouteSummary | null;
  showHeatmap: boolean;
  showPolygons: boolean;
  onMapClick: (coords: LatLngPoint) => void;
  onShelterSelect: (shelter: EmergencyShelter) => void;
  onGeometryReady?: (
    polyLib: typeof google.maps.geometry.poly,
    encodingLib: typeof google.maps.geometry.encoding,
    polygonMap: Map<string, google.maps.Polygon>,
  ) => void;
}

const MAP_ELEMENT_STYLE = {
  width: '100%',
  height: '100%',
  display: 'block',
} as const;

const HEATMAP_COLOR_RANGE: [number, number, number, number][] = [
  [254, 240, 138, 120],
  [253, 224, 71, 165],
  [251, 146, 60, 200],
  [239, 68, 68, 225],
  [185, 28, 28, 245],
  [127, 29, 29, 255],
];

function buildSafeInfoNode(title: string, lines: string[], badgeText?: string): HTMLElement {
  const root = document.createElement('div');
  root.style.fontFamily = 'system-ui, -apple-system, sans-serif';
  root.style.color = '#0f172a';
  root.style.maxWidth = '240px';
  root.style.padding = '2px 4px';

  if (badgeText) {
    const badge = document.createElement('div');
    badge.textContent = badgeText;
    badge.style.fontSize = '10px';
    badge.style.fontWeight = '700';
    badge.style.letterSpacing = '0.04em';
    badge.style.textTransform = 'uppercase';
    badge.style.color = '#0369a1';
    badge.style.marginBottom = '3px';
    root.appendChild(badge);
  }

  const heading = document.createElement('div');
  heading.textContent = title;
  heading.style.fontSize = '13px';
  heading.style.fontWeight = '700';
  heading.style.marginBottom = '4px';
  root.appendChild(heading);

  for (const line of lines) {
    const p = document.createElement('div');
    p.textContent = line;
    p.style.fontSize = '11.5px';
    p.style.lineHeight = '1.35';
    p.style.color = '#334155';
    p.style.marginTop = '2px';
    root.appendChild(p);
  }

  return root;
}

export function HazardMapCanvas({
  incidents,
  floodZones,
  shelters,
  selectedLocation,
  selectedShelterId,
  activeRoute,
  showHeatmap,
  showPolygons,
  onMapClick,
  onShelterSelect,
  onGeometryReady,
}: HazardMapCanvasProps) {
  const coreLib = useMapsLibrary('core');
  const mapsLib = useMapsLibrary('maps');
  const markerLib = useMapsLibrary('marker');
  const geometryLib = useMapsLibrary('geometry');

  const mapElementRef = useRef<google.maps.MapElement>(null);
  const [innerMap, setInnerMap] = useState<google.maps.Map | null>(null);
  const [heatmapBackend, setHeatmapBackend] = useState<'deckgl' | 'canvas-fallback'>('deckgl');

  // Refs for imperative Maps JS overlays & callbacks (prevents stale closures / loops)
  const onMapClickRef = useRef(onMapClick);
  const onShelterSelectRef = useRef(onShelterSelect);
  const onGeometryReadyRef = useRef(onGeometryReady);

  useEffect(() => {
    onMapClickRef.current = onMapClick;
    onShelterSelectRef.current = onShelterSelect;
    onGeometryReadyRef.current = onGeometryReady;
  }, [onMapClick, onShelterSelect, onGeometryReady]);

  const deckOverlayRef = useRef<GoogleMapsOverlay | null>(null);
  const canvasOverlayRef = useRef<ReturnType<typeof createCanvasHeatmapOverlay> | null>(null);
  const polygonMapRef = useRef<Map<string, google.maps.Polygon>>(new Map());
  const shelterMarkersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const incidentMarkersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const selectedPinRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const routeCasingRef = useRef<google.maps.Polyline | null>(null);
  const routeLineRef = useRef<google.maps.Polyline | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  // 1. Obtain innerMap once <gmp-map> upgrades
  useEffect(() => {
    let rafId = 0;
    let active = true;

    const resolveInnerMap = () => {
      if (!active) return;
      const candidate = mapElementRef.current?.innerMap;
      if (candidate) {
        candidate.setOptions({
          clickableIcons: false,
          mapTypeControl: true,
          streetViewControl: false,
          fullscreenControl: false,
        });
        setInnerMap(candidate);
        return;
      }
      rafId = requestAnimationFrame(resolveInnerMap);
    };

    resolveInnerMap();
    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  // 2. Attach single InfoWindow + map click listener
  useEffect(() => {
    if (!innerMap || !mapsLib) return;

    const infoWindow = new mapsLib.InfoWindow();
    infoWindowRef.current = infoWindow;

    const clickListener = innerMap.addListener(
      'click',
      (event: google.maps.MapMouseEvent) => {
        if (!event.latLng) return;
        onMapClickRef.current({
          lat: event.latLng.lat(),
          lng: event.latLng.lng(),
        });
      },
    );

    return () => {
      clickListener.remove();
      infoWindow.close();
      infoWindowRef.current = null;
    };
  }, [innerMap, mapsLib]);

  // 3. Render active flood-hazard zone polygons & report geometry library readiness
  useEffect(() => {
    if (!innerMap || !mapsLib || !geometryLib) return;

    const polyInstances = new Map<string, google.maps.Polygon>();
    const listeners: google.maps.MapsEventListener[] = [];

    for (const zone of floodZones) {
      const polygon = new mapsLib.Polygon({
        paths: zone.paths,
        strokeColor: zone.strokeColor,
        strokeOpacity: 0.9,
        strokeWeight: 2,
        fillColor: zone.fillColor,
        fillOpacity: zone.riskLevel === 'CRITICAL' ? 0.3 : 0.22,
        clickable: true,
        zIndex: 10,
        map: showPolygons ? innerMap : null,
      });

      const listener = polygon.addListener('click', (event: google.maps.PolyMouseEvent) => {
        if (event.latLng) {
          onMapClickRef.current({
            lat: event.latLng.lat(),
            lng: event.latLng.lng(),
          });
          if (infoWindowRef.current) {
            infoWindowRef.current.setContent(
              buildSafeInfoNode(
                zone.name,
                [zone.advisory],
                `Flood Zone • ${zone.riskLevel}`,
              ),
            );
            infoWindowRef.current.setPosition(event.latLng);
            infoWindowRef.current.open(innerMap);
          }
        }
      });

      listeners.push(listener);
      polyInstances.set(zone.id, polygon);
    }

    polygonMapRef.current = polyInstances;
    onGeometryReadyRef.current?.(geometryLib.poly, geometryLib.encoding, polyInstances);

    return () => {
      for (const l of listeners) l.remove();
      for (const p of polyInstances.values()) p.setMap(null);
      polyInstances.clear();
    };
  }, [innerMap, mapsLib, geometryLib, floodZones, showPolygons]);

  // 4. Initialize deck.gl GoogleMapsOverlay + HeatmapLayer (with graceful WebGL2 fallback)
  useEffect(() => {
    if (!innerMap || !mapsLib || !coreLib) return;

    let active = true;
    let usingCanvasFallback = !detectWebGL2Support();

    if (!usingCanvasFallback) {
      try {
        const layer = new HeatmapLayer<HazardIncident>({
          id: 'miami-hazard-heatmap',
          data: incidents,
          getPosition: (d) => [d.lng, d.lat],
          getWeight: (d) => d.severity,
          radiusPixels: 42,
          intensity: 1.35,
          threshold: 0.05,
          colorRange: HEATMAP_COLOR_RANGE,
          visible: showHeatmap,
        });

        const overlay = new GoogleMapsOverlay({
          layers: [layer],
        });
        overlay.setMap(innerMap);
        deckOverlayRef.current = overlay;
      } catch {
        usingCanvasFallback = true;
      }
    }

    if (usingCanvasFallback) {
      const canvasFallback = createCanvasHeatmapOverlay(
        mapsLib,
        coreLib,
        incidents,
        showHeatmap,
      );
      canvasFallback.setMap(innerMap);
      canvasOverlayRef.current = canvasFallback;
    }

    queueMicrotask(() => {
      if (active) {
        setHeatmapBackend(usingCanvasFallback ? 'canvas-fallback' : 'deckgl');
      }
    });

    return () => {
      active = false;
      if (deckOverlayRef.current) {
        try {
          deckOverlayRef.current.setMap(null);
          deckOverlayRef.current.finalize();
        } catch {
          // Ignore teardown errors when WebGL context was already lost
        }
        deckOverlayRef.current = null;
      }
      if (canvasOverlayRef.current) {
        canvasOverlayRef.current.setMap(null);
        canvasOverlayRef.current = null;
      }
    };
    // Intentionally initialize once per map instance; updates handled in the sync effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [innerMap, mapsLib, coreLib]);

  // 5. Update HeatmapLayer or Canvas fallback dynamically when incidents or visibility change
  useEffect(() => {
    if (deckOverlayRef.current) {
      try {
        const updatedLayer = new HeatmapLayer<HazardIncident>({
          id: 'miami-hazard-heatmap',
          data: incidents,
          getPosition: (d) => [d.lng, d.lat],
          getWeight: (d) => d.severity,
          radiusPixels: 42,
          intensity: 1.35,
          threshold: 0.05,
          colorRange: HEATMAP_COLOR_RANGE,
          visible: showHeatmap,
        });
        deckOverlayRef.current.setProps({ layers: [updatedLayer] });
      } catch {
        // Ignore if WebGL lost
      }
    }
    if (canvasOverlayRef.current) {
      canvasOverlayRef.current.update(incidents, showHeatmap);
    }
  }, [incidents, showHeatmap]);

  // 6. Selected incident origin AdvancedMarkerElement
  useEffect(() => {
    if (!innerMap || !markerLib) return;

    const pin = new markerLib.PinElement({
      background: '#dc2626',
      borderColor: '#ffffff',
      glyphColor: '#ffffff',
      glyphText: '!',
      scale: 1.15,
    });

    const marker = new markerLib.AdvancedMarkerElement({
      map: innerMap,
      position: selectedLocation,
      title: 'Selected Incident / Origin Location',
      content: pin,
      zIndex: 90,
    });

    selectedPinRef.current = marker;

    return () => {
      marker.map = null;
      selectedPinRef.current = null;
    };
  }, [innerMap, markerLib, selectedLocation]);

  // 7. User-submitted incident markers
  useEffect(() => {
    if (!innerMap || !markerLib) return;

    for (const m of incidentMarkersRef.current) m.map = null;
    incidentMarkersRef.current = [];

    const userIncidents = incidents.filter((inc) => inc.isUserSubmitted);
    const created: google.maps.marker.AdvancedMarkerElement[] = [];

    for (const inc of userIncidents) {
      const pin = new markerLib.PinElement({
        background: '#ea580c',
        borderColor: '#fff7ed',
        glyphColor: '#ffffff',
        glyphText: String(inc.severity),
        scale: 0.9,
      });

      const marker = new markerLib.AdvancedMarkerElement({
        map: innerMap,
        position: { lat: inc.lat, lng: inc.lng },
        title: `${inc.category} (${inc.address})`,
        content: pin,
        gmpClickable: true,
        zIndex: 60,
      });

      marker.addEventListener('gmp-click', () => {
        if (!infoWindowRef.current) return;
        infoWindowRef.current.setContent(
          buildSafeInfoNode(
            inc.category,
            [
              inc.address,
              `Severity: ${inc.severity}/5`,
              inc.elevationMeters !== null
                ? `Elevation: ${inc.elevationMeters.toFixed(1)} m`
                : 'Elevation: N/A',
              inc.windSummary ? `Wind: ${inc.windSummary}` : '',
            ].filter(Boolean),
            'Civic Hazard Report',
          ),
        );
        infoWindowRef.current.open({ map: innerMap, anchor: marker });
      });

      created.push(marker);
    }

    incidentMarkersRef.current = created;

    return () => {
      for (const m of created) m.map = null;
    };
  }, [innerMap, markerLib, incidents]);

  // 8. Emergency shelter AdvancedMarkerElements (Places API New results)
  useEffect(() => {
    if (!innerMap || !markerLib) return;

    for (const m of shelterMarkersRef.current) m.map = null;
    shelterMarkersRef.current = [];

    const created: google.maps.marker.AdvancedMarkerElement[] = [];

    for (const shelter of shelters) {
      const isSelected = shelter.id === selectedShelterId;
      const isHospital = shelter.categoryLabel === 'Hospital';

      const pin = new markerLib.PinElement({
        background: isSelected ? '#059669' : isHospital ? '#0284c7' : '#0f766e',
        borderColor: isSelected ? '#fef08a' : '#ffffff',
        glyphColor: '#ffffff',
        glyphText: isHospital ? 'H' : 'S',
        scale: isSelected ? 1.2 : 1.0,
      });

      const marker = new markerLib.AdvancedMarkerElement({
        map: innerMap,
        position: { lat: shelter.lat, lng: shelter.lng },
        title: shelter.name,
        content: pin,
        gmpClickable: true,
        zIndex: isSelected ? 85 : 50,
      });

      marker.addEventListener('gmp-click', () => {
        onShelterSelectRef.current(shelter);
        if (infoWindowRef.current) {
          const lines = [
            shelter.address,
            shelter.rating !== null
              ? `Rating: ${shelter.rating.toFixed(1)} (${shelter.userRatingCount ?? 0} reviews)`
              : 'Rating unavailable',
            shelter.insideFloodZone
              ? 'Advisory: Located inside active flood zone'
              : 'Clear of active flood zones',
          ];
          infoWindowRef.current.setContent(
            buildSafeInfoNode(shelter.name, lines, shelter.categoryLabel),
          );
          infoWindowRef.current.open({ map: innerMap, anchor: marker });
        }
      });

      created.push(marker);
    }

    shelterMarkersRef.current = created;

    return () => {
      for (const m of created) m.map = null;
    };
  }, [innerMap, markerLib, shelters, selectedShelterId]);

  // 9. Evacuation route Polyline rendering (with high-contrast casing)
  useEffect(() => {
    if (!innerMap || !mapsLib || !coreLib) return;

    if (routeCasingRef.current) {
      routeCasingRef.current.setMap(null);
      routeCasingRef.current = null;
    }
    if (routeLineRef.current) {
      routeLineRef.current.setMap(null);
      routeLineRef.current = null;
    }

    if (!activeRoute || activeRoute.decodedPath.length === 0) return;

    const strokeMain = activeRoute.intersectsFloodZone ? '#f59e0b' : '#10b981';

    const casing = new mapsLib.Polyline({
      path: activeRoute.decodedPath,
      strokeColor: '#0f172a',
      strokeOpacity: 0.85,
      strokeWeight: 9,
      zIndex: 38,
      map: innerMap,
    });

    const line = new mapsLib.Polyline({
      path: activeRoute.decodedPath,
      strokeColor: strokeMain,
      strokeOpacity: 0.98,
      strokeWeight: 5,
      zIndex: 40,
      map: innerMap,
    });

    routeCasingRef.current = casing;
    routeLineRef.current = line;

    const bounds = new coreLib.LatLngBounds();
    for (const pt of activeRoute.decodedPath) {
      bounds.extend(pt);
    }
    innerMap.fitBounds(bounds, { top: 64, right: 48, bottom: 84, left: 48 });

    return () => {
      casing.setMap(null);
      line.setMap(null);
    };
  }, [innerMap, mapsLib, coreLib, activeRoute]);

  return (
    <div id="map-container" data-testid="map-container" className="relative h-full w-full bg-slate-900">
      <gmp-map
        ref={mapElementRef}
        center={MIAMI_CENTER}
        zoom={INITIAL_MAP_ZOOM}
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={MAP_ELEMENT_STYLE}
      />

      {/* Compact Bottom-Left Map Legend & Civic Planning Disclaimer */}
      <div className="pointer-events-auto absolute bottom-3 left-3 z-10 max-w-xs rounded-xl border border-slate-700/80 bg-slate-950/90 p-3 text-xs text-slate-200 shadow-2xl backdrop-blur-md">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="font-semibold tracking-wide text-slate-100">Hazard &amp; Shelter Legend</span>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-sky-300">
            {heatmapBackend === 'deckgl' ? 'deck.gl WebGL2' : 'Canvas 2D Fallback'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] text-slate-300">
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-gradient-to-r from-amber-300 to-red-600" />
            <span>Incident Heatmap</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-red-400 bg-red-500/40" />
            <span>Flood Hazard Zone</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-sky-600 text-[9px] font-bold text-white">
              H
            </span>
            <span>Hospital / Medical</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-teal-700 text-[9px] font-bold text-white">
              S
            </span>
            <span>Community Shelter</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-1 w-3.5 rounded bg-emerald-400" />
            <span>Flood-Bypass Route</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[9px] font-bold text-white">
              !
            </span>
            <span>Selected Point</span>
          </div>
        </div>

        <p className="mt-2 border-t border-slate-800 pt-1.5 text-[10px] leading-snug text-slate-400">
          Planning &amp; situational awareness demo only. Always follow official Miami-Dade Emergency Management evacuation directives.
        </p>
      </div>
    </div>
  );
}
