import { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  TerraDraw,
  TerraDrawPolygonMode,
  TerraDrawSelectMode,
} from 'terra-draw';
import { TerraDrawGoogleMapsAdapter } from 'terra-draw-google-maps-adapter';
import { Hand, MousePointer, Pentagon, Trash2 } from 'lucide-react';
import { AUSTIN_CENTER, INITIAL_ZOOM } from '../data/austinSeedData';
import type {
  GeofenceZone,
  OptimizedRouteSummary,
  OrderedAuditStop,
  TerraDrawMode,
} from '../types/geofencing';
import { formatCoordinates, formatDistance, formatDuration } from '../utils/formatters';

interface AuditMapCanvasProps {
  hasApiKey: boolean;
  preseededZones: GeofenceZone[];
  matchedZone: GeofenceZone | null;
  workerPosition: google.maps.LatLngLiteral;
  workerAddress: string;
  isInsideGeofence: boolean;
  orderedStops: OrderedAuditStop[];
  routeSummary: OptimizedRouteSummary | null;
  selectedStopId: string | null;
  onSelectStop: (stopId: string | null) => void;
  focusTarget: { center: google.maps.LatLngLiteral; zoom?: number; seq: number } | null;
  drawMode: TerraDrawMode;
  onChangeDrawMode: (mode: TerraDrawMode) => void;
  drawnCount: number;
  clearTrigger: number;
  onClearDrawn: () => void;
  onDrawnZonesSync: (zones: GeofenceZone[]) => void;
}

type ActiveInfoState =
  | { type: 'worker' }
  | { type: 'stop'; stopId: string }
  | null;

interface MapEffectsProps {
  preseededZones: GeofenceZone[];
  matchedZone: GeofenceZone | null;
  routeSummary: OptimizedRouteSummary | null;
  focusTarget: { center: google.maps.LatLngLiteral; zoom?: number; seq: number } | null;
  drawMode: TerraDrawMode;
  clearTrigger: number;
  onDrawnZonesSync: (zones: GeofenceZone[]) => void;
}

function MapOverlaysAndTerraDraw({
  preseededZones,
  matchedZone,
  routeSummary,
  focusTarget,
  drawMode,
  clearTrigger,
  onDrawnZonesSync,
}: MapEffectsProps) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const coreLib = useMapsLibrary('core');

  const polygonsRef = useRef<google.maps.Polygon[]>([]);
  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const terraDrawRef = useRef<TerraDraw | null>(null);
  const terraReadyRef = useRef<boolean>(false);
  const drawModeRef = useRef<TerraDrawMode>(drawMode);
  const onDrawnZonesSyncRef = useRef(onDrawnZonesSync);

  drawModeRef.current = drawMode;
  onDrawnZonesSyncRef.current = onDrawnZonesSync;

  // Render pre-seeded Austin site geofence polygons
  useEffect(() => {
    if (!map || !mapsLib) return;

    polygonsRef.current.forEach((poly) => poly.setMap(null));
    polygonsRef.current = preseededZones.map((zone) => {
      const isMatched = matchedZone?.id === zone.id;
      return new mapsLib.Polygon({
        paths: zone.paths,
        strokeColor: isMatched ? '#16a34a' : zone.color,
        strokeOpacity: 0.92,
        strokeWeight: isMatched ? 3 : 2,
        fillColor: isMatched ? '#22c55e' : zone.color,
        fillOpacity: isMatched ? 0.28 : 0.16,
        clickable: false,
        map,
      });
    });

    return () => {
      polygonsRef.current.forEach((poly) => poly.setMap(null));
      polygonsRef.current = [];
    };
  }, [map, mapsLib, preseededZones, matchedZone]);

  // Render optimized driving route polyline
  useEffect(() => {
    if (!map || !mapsLib) return;

    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }

    if (!routeSummary || routeSummary.path.length === 0) {
      return;
    }

    const routePolyline = new mapsLib.Polyline({
      path: routeSummary.path,
      strokeColor: '#0f766e',
      strokeOpacity: 0.92,
      strokeWeight: 5,
      map,
    });
    polylineRef.current = routePolyline;

    if (coreLib && routeSummary.path.length > 1) {
      const bounds = new coreLib.LatLngBounds();
      for (const point of routeSummary.path) {
        bounds.extend(point);
      }
      map.fitBounds(bounds, { top: 82, right: 36, bottom: 48, left: 36 });
    }

    return () => {
      routePolyline.setMap(null);
      if (polylineRef.current === routePolyline) {
        polylineRef.current = null;
      }
    };
  }, [map, mapsLib, coreLib, routeSummary]);

  // Focus camera when sidebar item is clicked
  useEffect(() => {
    if (!map || !focusTarget) return;
    map.panTo(focusTarget.center);
    if (focusTarget.zoom != null) {
      map.setZoom(focusTarget.zoom);
    }
  }, [map, focusTarget]);

  // Initialize Terra Draw + Google Maps Adapter
  useEffect(() => {
    if (!map || !mapsLib || !coreLib) return;

    let cancelled = false;
    let projectionListener: google.maps.MapsEventListener | null = null;

    const syncSnapshot = (draw: TerraDraw) => {
      const snapshot = draw.getSnapshot();
      const customZones: GeofenceZone[] = [];
      let zoneCounter = 1;

      for (const feature of snapshot) {
        if (feature.geometry.type !== 'Polygon') continue;
        const polygonCoords = feature.geometry.coordinates as number[][][];
        const ring = polygonCoords[0];
        if (!ring || ring.length < 4) continue;
        if (feature.properties?.currentlyDrawing === true) continue;

        const paths: google.maps.LatLngLiteral[] = ring
          .slice(0, -1)
          .map((coord: number[]) => ({
            lng: Number(coord[0]),
            lat: Number(coord[1]),
          }));

        if (paths.length < 3) continue;

        customZones.push({
          id: `drawn-${String(feature.id ?? zoneCounter)}`,
          name: `Supervisor Zone #${zoneCounter}`,
          siteCode: `CUSTOM-0${zoneCounter}`,
          source: 'drawn',
          color: '#0284c7',
          paths,
        });
        zoneCounter += 1;
      }

      onDrawnZonesSyncRef.current(customZones);
    };

    const startTerraDraw = () => {
      if (cancelled || terraDrawRef.current) return;

      const draw = new TerraDraw({
        adapter: new TerraDrawGoogleMapsAdapter({
          map,
          lib: google.maps,
          coordinatePrecision: 9,
          isolatedData: true,
        }),
        modes: [
          new TerraDrawPolygonMode({
            editable: true,
            styles: {
              fillColor: '#0284c7',
              fillOpacity: 0.25,
              outlineColor: '#0369a1',
              outlineWidth: 2,
              closingPointColor: '#0ea5e9',
              closingPointWidth: 5,
            },
          }),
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
        ],
      });

      draw.on('ready', () => {
        if (cancelled) return;
        terraReadyRef.current = true;
        if (drawModeRef.current !== 'static') {
          draw.setMode(drawModeRef.current);
        }
      });

      draw.on('finish', () => {
        if (cancelled) return;
        syncSnapshot(draw);
      });

      draw.on('change', () => {
        if (cancelled) return;
        if (draw.getModeState() !== 'drawing') {
          syncSnapshot(draw);
        }
      });

      draw.start();
      terraDrawRef.current = draw;
    };

    if (map.getProjection()) {
      startTerraDraw();
    } else {
      projectionListener = coreLib.event.addListenerOnce(
        map,
        'projection_changed',
        startTerraDraw,
      );
    }

    return () => {
      cancelled = true;
      if (projectionListener) {
        projectionListener.remove();
      }
      if (terraDrawRef.current) {
        if (terraDrawRef.current.enabled) {
          terraDrawRef.current.stop();
        }
        terraDrawRef.current = null;
        terraReadyRef.current = false;
      }
    };
  }, [map, mapsLib, coreLib]);

  // Sync Terra Draw active mode
  useEffect(() => {
    const draw = terraDrawRef.current;
    if (!draw || !draw.enabled || !terraReadyRef.current) return;
    if (draw.getMode() !== drawMode) {
      draw.setMode(drawMode);
    }
  }, [drawMode]);

  // Handle Clear Drawn trigger
  useEffect(() => {
    if (clearTrigger === 0) return;
    const draw = terraDrawRef.current;
    if (!draw || !draw.enabled) return;
    draw.clear();
    onDrawnZonesSyncRef.current([]);
  }, [clearTrigger]);

  return null;
}

export function AuditMapCanvas({
  hasApiKey,
  preseededZones,
  matchedZone,
  workerPosition,
  workerAddress,
  isInsideGeofence,
  orderedStops,
  routeSummary,
  selectedStopId,
  onSelectStop,
  focusTarget,
  drawMode,
  onChangeDrawMode,
  drawnCount,
  clearTrigger,
  onClearDrawn,
  onDrawnZonesSync,
}: AuditMapCanvasProps) {
  const [activeInfo, setActiveInfo] = useState<ActiveInfoState>(null);

  const selectedStop =
    orderedStops.find((stop) => stop.id === selectedStopId) ?? null;

  const infoStop =
    activeInfo?.type === 'stop'
      ? orderedStops.find((s) => s.id === activeInfo.stopId) ?? selectedStop
      : null;

  return (
    <main className="map-pane">
      {/* Top-Left Floating Terra Draw Toolbar */}
      <div
        id="terra-draw-toolbar"
        className="terra-draw-toolbar"
        role="toolbar"
        aria-label="Terra Draw Geofence Toolbar"
      >
        <div className="toolbar-row">
          <span className="toolbar-label">Geofence Draw</span>
          <button
            id="draw-polygon-btn"
            type="button"
            className={`btn btn-secondary btn-sm ${drawMode === 'polygon' ? 'active' : ''}`}
            onClick={() =>
              onChangeDrawMode(drawMode === 'polygon' ? 'static' : 'polygon')
            }
            disabled={!hasApiKey}
          >
            <Pentagon size={13} />
            Draw Polygon
          </button>
          <button
            id="select-mode-btn"
            type="button"
            className={`btn btn-secondary btn-sm ${drawMode === 'select' ? 'active' : ''}`}
            onClick={() =>
              onChangeDrawMode(drawMode === 'select' ? 'static' : 'select')
            }
            disabled={!hasApiKey}
          >
            <MousePointer size={13} />
            Select / Edit
          </button>
          {drawMode !== 'static' && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onChangeDrawMode('static')}
            >
              <Hand size={13} />
              Pan
            </button>
          )}
          <button
            id="clear-drawn-btn"
            type="button"
            className="btn btn-danger-ghost btn-sm"
            onClick={onClearDrawn}
            disabled={!hasApiKey || drawnCount === 0}
          >
            <Trash2 size={13} />
            Clear Drawn
          </button>
        </div>

        <div className="toolbar-hint">
          {drawMode === 'polygon'
            ? 'Click points on the map to trace a new zone. Click the first vertex to close.'
            : drawMode === 'select'
              ? 'Click a supervisor-drawn polygon to move or reshape vertices.'
              : 'Select Draw Polygon to add a custom Austin geofence zone.'}
        </div>
      </div>

      {/* Map Container */}
      <div id="map-container">
        {!hasApiKey ? (
          <div className="api-key-overlay">
            <div className="api-key-card">
              <h2>Google Maps API Key Required</h2>
              <p>
                Set <code>VITE_GOOGLE_MAPS_API_KEY</code> inside{' '}
                <code>.env.local</code> to load the interactive Austin map,
                Terra Draw geofence layers, Places search, and Routes API
                waypoint optimization.
              </p>
              <ol>
                <li>
                  Copy <code>.env.example</code> to <code>.env.local</code>.
                </li>
                <li>
                  Generate a free zero-billing Maps Demo Key at{' '}
                  <a
                    href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                    target="_blank"
                    rel="noreferrer"
                  >
                    mapsplatform.google.com/maps-demo-key
                  </a>
                  .
                </li>
                <li>Restart the Vite dev or preview server.</li>
              </ol>
            </div>
          </div>
        ) : (
          <GoogleMap
            id="austin-audit-map"
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}
            defaultCenter={AUSTIN_CENTER}
            defaultZoom={INITIAL_ZOOM}
            gestureHandling="greedy"
            mapTypeControl={false}
            streetViewControl={false}
            fullscreenControl={false}
            style={{ width: '100%', height: '100%' }}
            onClick={() => setActiveInfo(null)}
          >
            <MapOverlaysAndTerraDraw
              preseededZones={preseededZones}
              matchedZone={matchedZone}
              routeSummary={routeSummary}
              focusTarget={focusTarget}
              drawMode={drawMode}
              clearTrigger={clearTrigger}
              onDrawnZonesSync={onDrawnZonesSync}
            />

            {/* Simulated Worker GPS Marker */}
            <AdvancedMarker
              position={workerPosition}
              clickable
              zIndex={100}
              onClick={() => setActiveInfo({ type: 'worker' })}
            >
              <div className={`worker-pin ${isInsideGeofence ? 'inside' : 'outside'}`}>
                <span>{isInsideGeofence ? 'WORKER · IN ZONE' : 'WORKER · OUTSIDE'}</span>
              </div>
            </AdvancedMarker>

            {/* Numbered Optimized Audit Stop Markers */}
            {orderedStops.map((stop) => (
              <AdvancedMarker
                key={stop.id}
                position={stop.location}
                clickable
                zIndex={50 + stop.order}
                onClick={() => {
                  onSelectStop(stop.id);
                  setActiveInfo({ type: 'stop', stopId: stop.id });
                }}
              >
                <Pin
                  background={selectedStopId === stop.id ? '#0284c7' : '#0f766e'}
                  borderColor="#ffffff"
                  glyphColor="#ffffff"
                  glyphText={String(stop.order)}
                />
              </AdvancedMarker>
            ))}

            {/* Worker InfoWindow */}
            {activeInfo?.type === 'worker' && (
              <InfoWindow
                position={workerPosition}
                pixelOffset={[0, -34]}
                onCloseClick={() => setActiveInfo(null)}
              >
                <div className="iw-content">
                  <h3 className="iw-title">Simulated Field Worker</h3>
                  <p className="iw-subtitle">
                    {isInsideGeofence && matchedZone
                      ? `Inside ${matchedZone.name}`
                      : 'Outside Active Geofences'}
                  </p>
                  <p className="iw-body">
                    {workerAddress}
                    <br />
                    <span className="coords-mono">
                      {formatCoordinates(workerPosition)}
                    </span>
                  </p>
                </div>
              </InfoWindow>
            )}

            {/* Audit Stop InfoWindow */}
            {activeInfo?.type === 'stop' && infoStop && (
              <InfoWindow
                position={infoStop.location}
                pixelOffset={[0, -38]}
                onCloseClick={() => setActiveInfo(null)}
              >
                <div className="iw-content">
                  <h3 className="iw-title">
                    Stop #{infoStop.order}: {infoStop.displayName}
                  </h3>
                  {infoStop.primaryTypeDisplayName && (
                    <p className="iw-subtitle">{infoStop.primaryTypeDisplayName}</p>
                  )}
                  <p className="iw-body">
                    {infoStop.formattedAddress}
                    {infoStop.legDistanceMeters != null && (
                      <>
                        <br />
                        <strong>Leg {infoStop.order}:</strong>{' '}
                        {formatDuration(infoStop.legDurationMillis)} ·{' '}
                        {formatDistance(infoStop.legDistanceMeters)}
                      </>
                    )}
                  </p>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        )}
      </div>

      {/* Bottom-Left Map Legend */}
      <div className="map-legend" aria-label="Map Legend">
        <span className="legend-item">
          <span className="legend-dot" style={{ background: '#0f766e' }} />
          Pre-seeded Site Zone
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: '#0284c7' }} />
          Supervisor Drawn Zone
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: '#16a34a' }} />
          Worker Inside
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: '#dc2626' }} />
          Worker Outside
        </span>
      </div>
    </main>
  );
}
