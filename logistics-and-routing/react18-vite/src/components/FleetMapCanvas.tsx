import { useEffect, useMemo, useRef } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  Polyline,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  DALLAS_CENTER,
  INITIAL_ZOOM,
} from '../data/dallasFleetData';
import type {
  ActiveSelection,
  DispatchRouteSummary,
  FleetVehicle,
  LogisticsHub,
  SnappedRoadTrace,
} from '../types/logistics';
import {
  formatDistance,
  formatDurationSeconds,
  VEHICLE_STATUS_META,
} from '../utils/formatters';

interface FleetMapCanvasProps {
  vehicles: FleetVehicle[];
  inspectedVehicle: FleetVehicle | null;
  snappedTrace: SnappedRoadTrace | null;
  showSnappedRoad: boolean;
  showTrafficLayer: boolean;
  depot: LogisticsHub;
  hubs: LogisticsHub[];
  dispatchRoute: DispatchRouteSummary | null;
  selection: ActiveSelection;
  onSelectVehicle: (vehicleId: string) => void;
  onSelectHub: (hubId: string) => void;
  onCloseInfoWindow: () => void;
}

function TrafficLayerOverlay({ visible }: { visible: boolean }) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);

  useEffect(() => {
    if (!mapsLib || !map) return;
    if (!trafficLayerRef.current) {
      trafficLayerRef.current = new mapsLib.TrafficLayer();
    }
    trafficLayerRef.current.setMap(visible ? map : null);
  }, [mapsLib, map, visible]);

  useEffect(() => {
    return () => {
      if (trafficLayerRef.current) {
        trafficLayerRef.current.setMap(null);
      }
    };
  }, []);

  return null;
}

function CameraController({
  inspectedVehicle,
  dispatchRoute,
  selection,
  hubs,
  depot,
}: {
  inspectedVehicle: FleetVehicle | null;
  dispatchRoute: DispatchRouteSummary | null;
  selection: ActiveSelection;
  hubs: LogisticsHub[];
  depot: LogisticsHub;
}) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const lastRouteKeyRef = useRef<string>('');

  useEffect(() => {
    if (!map || !selection) return;
    if (selection.kind === 'vehicle' && inspectedVehicle?.id === selection.id) {
      map.panTo(inspectedVehicle.position);
    } else if (selection.kind === 'hub') {
      if (selection.id === depot.id) {
        map.panTo(depot.location);
      } else {
        const target = hubs.find((h) => h.id === selection.id);
        if (target) map.panTo(target.location);
      }
    }
  }, [map, selection, inspectedVehicle, hubs, depot]);

  useEffect(() => {
    if (!map || !coreLib || !dispatchRoute || dispatchRoute.path.length < 2) {
      return;
    }
    const routeKey = `${dispatchRoute.totalDistanceMeters}-${dispatchRoute.orderedStopNames.join('|')}`;
    if (lastRouteKeyRef.current === routeKey) return;
    lastRouteKeyRef.current = routeKey;

    const bounds = new coreLib.LatLngBounds();
    dispatchRoute.path.forEach((pt) => bounds.extend(pt));
    map.fitBounds(bounds, { top: 40, right: 40, bottom: 72, left: 40 });
  }, [map, coreLib, dispatchRoute]);

  return null;
}

function VehicleMarker({
  vehicle,
  isSelected,
  onSelect,
  assignSelectedRef,
}: {
  vehicle: FleetVehicle;
  isSelected: boolean;
  onSelect: (id: string) => void;
  assignSelectedRef: (marker: google.maps.marker.AdvancedMarkerElement | null) => void;
}) {
  const meta = VEHICLE_STATUS_META[vehicle.status];
  return (
    <AdvancedMarker
      ref={isSelected ? assignSelectedRef : undefined}
      position={vehicle.position}
      title={`${vehicle.id} · ${vehicle.unitName} (${meta.label})`}
      clickable={true}
      zIndex={isSelected ? 40 : 30}
      onClick={() => onSelect(vehicle.id)}
    >
      <Pin
        background={meta.pinBackground}
        borderColor={isSelected ? '#0F172A' : meta.pinBorder}
        glyphColor={meta.pinGlyphColor}
        glyphText={meta.shortGlyph}
        scale={isSelected ? 1.2 : 1.0}
      />
    </AdvancedMarker>
  );
}

function HubMarker({
  hub,
  labelGlyph,
  isDepot,
  isSelected,
  onSelect,
  assignSelectedRef,
}: {
  hub: LogisticsHub;
  labelGlyph: string;
  isDepot?: boolean;
  isSelected: boolean;
  onSelect: (id: string) => void;
  assignSelectedRef: (marker: google.maps.marker.AdvancedMarkerElement | null) => void;
}) {
  return (
    <AdvancedMarker
      ref={isSelected ? assignSelectedRef : undefined}
      position={hub.location}
      title={`${hub.name} — ${hub.address}`}
      clickable={true}
      zIndex={isDepot ? 35 : 25}
      onClick={() => onSelect(hub.id)}
    >
      <Pin
        background={isDepot ? '#0F172A' : hub.selectedForDispatch ? '#2563EB' : '#475569'}
        borderColor={isSelected ? '#F59E0B' : '#FFFFFF'}
        glyphColor="#FFFFFF"
        glyphText={labelGlyph}
        scale={isDepot ? 1.25 : 1.05}
      />
    </AdvancedMarker>
  );
}

export function FleetMapCanvas({
  vehicles,
  inspectedVehicle,
  snappedTrace,
  showSnappedRoad,
  showTrafficLayer,
  depot,
  hubs,
  dispatchRoute,
  selection,
  onSelectVehicle,
  onSelectHub,
  onCloseInfoWindow,
}: FleetMapCanvasProps) {
  const [selectedMarkerRef, selectedMarker] = useAdvancedMarkerRef();

  const selectedVehicle = useMemo(() => {
    if (selection?.kind !== 'vehicle') return null;
    return vehicles.find((v) => v.id === selection.id) ?? null;
  }, [selection, vehicles]);

  const selectedHub = useMemo(() => {
    if (selection?.kind !== 'hub') return null;
    if (selection.id === depot.id) return depot;
    return hubs.find((h) => h.id === selection.id) ?? null;
  }, [selection, hubs, depot]);

  const rawBreadcrumbIcons = useMemo<google.maps.IconSequence[]>(
    () => [
      {
        icon: {
          path: 'M 0,-1 0,1',
          strokeOpacity: 0.95,
          strokeColor: '#DC2626',
          strokeWeight: 3,
          scale: 3,
        },
        offset: '0',
        repeat: '12px',
      },
    ],
    []
  );

  const selectedHubIndexMap = useMemo(() => {
    const mapDict: Record<string, string> = {};
    let counter = 1;
    hubs.forEach((hub) => {
      if (hub.selectedForDispatch) {
        mapDict[hub.id] = String(counter);
        counter += 1;
      } else {
        mapDict[hub.id] = 'H';
      }
    });
    return mapDict;
  }, [hubs]);

  return (
    <div
      className="map-canvas-wrapper"
      data-testid="map-container"
      style={{ width: '100%', height: '100%', position: 'relative' }}
    >
      <GoogleMap
        defaultCenter={DALLAS_CENTER}
        defaultZoom={INITIAL_ZOOM}
        mapId="DEMO_MAP_ID"
        clickableIcons={false}
        gestureHandling="greedy"
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={true}
        internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}
        style={{ width: '100%', height: '100%' }}
      >
        <TrafficLayerOverlay visible={showTrafficLayer} />
        <CameraController
          inspectedVehicle={inspectedVehicle}
          dispatchRoute={dispatchRoute}
          selection={selection}
          hubs={hubs}
          depot={depot}
        />

        {/* Multi-Stop Dispatch Corridor Polyline */}
        {dispatchRoute && dispatchRoute.path.length > 1 && (
          <Polyline
            path={dispatchRoute.path}
            strokeColor="#2563EB"
            strokeOpacity={0.82}
            strokeWeight={6}
            zIndex={12}
          />
        )}

        {/* Raw Noisy GPS Breadcrumbs (Dashed Crimson) */}
        {inspectedVehicle && inspectedVehicle.rawBreadcrumbs.length > 1 && (
          <Polyline
            path={inspectedVehicle.rawBreadcrumbs}
            strokeColor="#DC2626"
            strokeOpacity={0}
            strokeWeight={3}
            icons={rawBreadcrumbIcons}
            zIndex={20}
          />
        )}

        {/* Roads API Snapped Geometry (Solid Cyan-Blue) */}
        {showSnappedRoad &&
          snappedTrace &&
          snappedTrace.snappedPoints.length > 1 && (
            <Polyline
              path={snappedTrace.snappedPoints}
              strokeColor="#0284C7"
              strokeOpacity={0.95}
              strokeWeight={5}
              zIndex={25}
            />
          )}

        {/* Central Depot AdvancedMarker */}
        <HubMarker
          hub={depot}
          labelGlyph="D"
          isDepot={true}
          isSelected={selection?.kind === 'hub' && selection.id === depot.id}
          onSelect={onSelectHub}
          assignSelectedRef={selectedMarkerRef}
        />

        {/* Discovered Dallas Drop-off Hub AdvancedMarkers */}
        {hubs.map((hub) => (
          <HubMarker
            key={hub.id}
            hub={hub}
            labelGlyph={selectedHubIndexMap[hub.id] ?? 'H'}
            isSelected={selection?.kind === 'hub' && selection.id === hub.id}
            onSelect={onSelectHub}
            assignSelectedRef={selectedMarkerRef}
          />
        ))}

        {/* Status-Coded Fleet Vehicle AdvancedMarkers */}
        {vehicles.map((vehicle) => (
          <VehicleMarker
            key={vehicle.id}
            vehicle={vehicle}
            isSelected={
              selection?.kind === 'vehicle' && selection.id === vehicle.id
            }
            onSelect={onSelectVehicle}
            assignSelectedRef={selectedMarkerRef}
          />
        ))}

        {/* Anchored InfoWindow for Selected Vehicle or Hub */}
        {selectedVehicle && selectedMarker && (
          <InfoWindow
            anchor={selectedMarker}
            onCloseClick={onCloseInfoWindow}
            maxWidth={290}
          >
            <div className="info-window-card">
              <div className="info-window-header">
                <strong>{selectedVehicle.id}</strong>
                <span
                  className="info-status-chip"
                  style={{
                    color: VEHICLE_STATUS_META[selectedVehicle.status].color,
                    backgroundColor:
                      VEHICLE_STATUS_META[selectedVehicle.status].bgColor,
                  }}
                >
                  {VEHICLE_STATUS_META[selectedVehicle.status].label}
                </span>
              </div>
              <div className="info-window-title">{selectedVehicle.unitName}</div>
              <div className="info-window-meta">
                <div>Driver: {selectedVehicle.driverName}</div>
                <div>Corridor: {selectedVehicle.corridor}</div>
                <div>Speed: {selectedVehicle.speedMph} mph</div>
                <div>Next Stop: {selectedVehicle.nextStopLabel}</div>
                <div>
                  Live ETA:{' '}
                  {selectedVehicle.etaMinutes !== null
                    ? `${selectedVehicle.etaMinutes} min`
                    : 'Docked / Standby'}
                </div>
              </div>
            </div>
          </InfoWindow>
        )}

        {selectedHub && selectedMarker && (
          <InfoWindow
            anchor={selectedMarker}
            onCloseClick={onCloseInfoWindow}
            maxWidth={300}
          >
            <div className="info-window-card">
              <div className="info-window-header">
                <strong>
                  {selectedHub.isDepot ? 'CENTRAL DEPOT' : 'LOGISTICS HUB'}
                </strong>
              </div>
              <div className="info-window-title">{selectedHub.name}</div>
              <div className="info-window-meta">
                <div>{selectedHub.address}</div>
                {dispatchRoute && (
                  <div className="info-window-route-note">
                    Active Dispatch: {formatDistance(dispatchRoute.totalDistanceMeters)} ·{' '}
                    {formatDurationSeconds(dispatchRoute.totalDurationSeconds)}
                  </div>
                )}
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Floating Legend Overlay */}
      <div className="map-legend-overlay" aria-label="Map layer legend">
        <div className="legend-section">
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#059669' }} />
            En Route
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#D97706' }} />
            Delayed
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#64748B' }} />
            Idle
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#0F172A' }} />
            Depot / Hubs
          </span>
        </div>
        <div className="legend-divider" />
        <div className="legend-section">
          <span className="legend-item">
            <span className="legend-line legend-line-dashed" />
            Raw GPS
          </span>
          <span className="legend-item">
            <span className="legend-line legend-line-snapped" />
            Road-Snapped
          </span>
          <span className="legend-item">
            <span className="legend-line legend-line-dispatch" />
            Dispatch Route
          </span>
        </div>
      </div>
    </div>
  );
}
