'use client';

import { MapsLibraryLoader, useMapsLibrary } from '@googlemaps/react';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  DALLAS_CENTER,
  DALLAS_INITIAL_ZOOM,
  getStatusColors,
  getStatusLabel,
} from '@/lib/fleet-data';
import type {
  DispatchRouteResult,
  FleetVehicle,
  LogisticsHub,
  SnapToRoadsResult,
} from '@/lib/types';
import { ATTRIBUTION_IDS, MAP_LIBRARIES } from './HubAutocomplete';
import { MapsErrorBoundary } from './MapsErrorBoundary';

const MAP_STYLE: React.CSSProperties = {
  width: '100%',
  height: '100%',
  display: 'block',
};

function buildVehicleInfoElement(vehicle: FleetVehicle): HTMLElement {
  const colors = getStatusColors(vehicle.status);
  const root = document.createElement('div');
  root.style.fontFamily = 'Inter, system-ui, -apple-system, sans-serif';
  root.style.minWidth = '210px';
  root.style.padding = '2px 4px';

  const header = document.createElement('div');
  header.style.display = 'flex';
  header.style.alignItems = 'center';
  header.style.justifyContent = 'space-between';
  header.style.gap = '8px';
  header.style.marginBottom = '6px';

  const title = document.createElement('strong');
  title.style.fontSize = '14px';
  title.style.color = '#0f172a';
  title.textContent = vehicle.callSign;

  const badge = document.createElement('span');
  badge.style.fontSize = '11px';
  badge.style.fontWeight = '600';
  badge.style.padding = '2px 8px';
  badge.style.borderRadius = '9999px';
  badge.style.backgroundColor = colors.bg;
  badge.style.color = colors.text;
  badge.style.border = `1px solid ${colors.border}`;
  badge.textContent = getStatusLabel(vehicle.status);

  header.append(title, badge);

  const meta = document.createElement('div');
  meta.style.fontSize = '12px';
  meta.style.color = '#475569';
  meta.style.lineHeight = '1.45';

  const line1 = document.createElement('div');
  line1.textContent = `${vehicle.vehicleType} • ${vehicle.driver}`;
  const line2 = document.createElement('div');
  line2.textContent = `Speed: ${vehicle.speedMph} mph • ${vehicle.corridor}`;
  const line3 = document.createElement('div');
  line3.textContent = `Next: ${vehicle.nextStop} (${vehicle.etaLabel})`;

  meta.append(line1, line2, line3);

  if (vehicle.delayReason) {
    const delayLine = document.createElement('div');
    delayLine.style.marginTop = '4px';
    delayLine.style.color = '#b45309';
    delayLine.style.fontWeight = '500';
    delayLine.textContent = vehicle.delayReason;
    meta.append(delayLine);
  }

  root.append(header, meta);
  return root;
}

function buildHubInfoElement(hub: LogisticsHub, stopLabel: string): HTMLElement {
  const root = document.createElement('div');
  root.style.fontFamily = 'Inter, system-ui, -apple-system, sans-serif';
  root.style.minWidth = '200px';
  root.style.padding = '2px 4px';

  const roleTag = document.createElement('div');
  roleTag.style.fontSize = '11px';
  roleTag.style.fontWeight = '700';
  roleTag.style.textTransform = 'uppercase';
  roleTag.style.letterSpacing = '0.04em';
  roleTag.style.color = hub.role === 'depot' ? '#4338ca' : '#0369a1';
  roleTag.style.marginBottom = '3px';
  roleTag.textContent =
    hub.role === 'depot' ? 'Central Dispatch Depot' : `Drop-Off Stop ${stopLabel}`;

  const nameEl = document.createElement('div');
  nameEl.style.fontSize = '13px';
  nameEl.style.fontWeight = '700';
  nameEl.style.color = '#0f172a';
  nameEl.style.marginBottom = '3px';
  nameEl.textContent = hub.name;

  const addrEl = document.createElement('div');
  addrEl.style.fontSize = '12px';
  addrEl.style.color = '#475569';
  addrEl.textContent = hub.address;

  root.append(roleTag, nameEl, addrEl);
  return root;
}

interface VehicleMarkerProps {
  vehicle: FleetVehicle;
  isSelected: boolean;
  onSelect: (vehicleId: string, markerEl: google.maps.marker.AdvancedMarkerElement | null) => void;
  registerRef: (id: string, el: google.maps.marker.AdvancedMarkerElement | null) => void;
}

function VehicleMarker({
  vehicle,
  isSelected,
  onSelect,
  registerRef,
}: VehicleMarkerProps) {
  const markerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const colors = getStatusColors(vehicle.status);

  const setRef = useCallback(
    (el: google.maps.marker.AdvancedMarkerElement | null) => {
      markerRef.current = el;
      registerRef(vehicle.id, el);
    },
    [registerRef, vehicle.id]
  );

  const handleClick = useCallback(() => {
    onSelect(vehicle.id, markerRef.current);
  }, [onSelect, vehicle.id]);

  return (
    <gmp-advanced-marker
      ref={setRef}
      position={vehicle.position}
      title={`${vehicle.callSign} (${getStatusLabel(vehicle.status)})`}
      gmpClickable
      zIndex={isSelected ? 60 : 30}
      ongmp-click={handleClick}
    >
      <div
        className={`fleet-pin ${isSelected ? 'fleet-pin--selected' : ''}`}
        style={{
          backgroundColor: colors.pinBg,
          borderColor: isSelected ? '#0f172a' : colors.pinBorder,
        }}
      >
        <span className="fleet-pin__code">{vehicle.callSign}</span>
        <span className="fleet-pin__speed">{vehicle.speedMph}</span>
      </div>
    </gmp-advanced-marker>
  );
}

interface HubMarkerProps {
  hub: LogisticsHub;
  badgeText: string;
  onSelect: (
    hub: LogisticsHub,
    badgeText: string,
    markerEl: google.maps.marker.AdvancedMarkerElement | null
  ) => void;
}

function HubMarker({ hub, badgeText, onSelect }: HubMarkerProps) {
  const markerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);

  const handleClick = useCallback(() => {
    onSelect(hub, badgeText, markerRef.current);
  }, [badgeText, hub, onSelect]);

  return (
    <gmp-advanced-marker
      ref={markerRef}
      position={hub.location}
      title={hub.name}
      gmpClickable
      zIndex={hub.role === 'depot' ? 45 : 25}
      ongmp-click={handleClick}
    >
      <div
        className={`hub-pin ${hub.role === 'depot' ? 'hub-pin--depot' : 'hub-pin--stop'}`}
      >
        {badgeText}
      </div>
    </gmp-advanced-marker>
  );
}

interface DispatchMapInnerProps {
  vehicles: FleetVehicle[];
  selectedVehicle: FleetVehicle;
  onSelectVehicle: (vehicleId: string) => void;
  orderedHubs: LogisticsHub[];
  snapResult: SnapToRoadsResult | null;
  showSnappedPath: boolean;
  dispatchRoute: DispatchRouteResult | null;
  showTraffic: boolean;
  focusTarget: { lat: number; lng: number; nonce: number } | null;
}

function DispatchMapInner({
  vehicles,
  selectedVehicle,
  onSelectVehicle,
  orderedHubs,
  snapResult,
  showSnappedPath,
  dispatchRoute,
  showTraffic,
  focusTarget,
}: DispatchMapInnerProps) {
  const mapsLib = useMapsLibrary('maps');
  const geometryLib = useMapsLibrary('geometry');
  const mapRef = useRef<google.maps.MapElement | null>(null);
  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);
  const rawTracePolylineRef = useRef<google.maps.Polyline | null>(null);
  const snappedPolylineRef = useRef<google.maps.Polyline | null>(null);
  const dispatchPolylineRef = useRef<google.maps.Polyline | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const vehicleMarkersRef = useRef<
    Record<string, google.maps.marker.AdvancedMarkerElement | null>
  >({});

  const registerVehicleMarker = useCallback(
    (id: string, el: google.maps.marker.AdvancedMarkerElement | null) => {
      if (el) {
        vehicleMarkersRef.current[id] = el;
      } else {
        delete vehicleMarkersRef.current[id];
      }
    },
    []
  );

  // Configure distraction-free logistics map options on innerMap
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    innerMap.setOptions({
      clickableIcons: false,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
    });

    if (!infoWindowRef.current) {
      infoWindowRef.current = new mapsLib.InfoWindow();
    }

    return () => {
      infoWindowRef.current?.close();
    };
  }, [mapsLib]);

  // Toggle TrafficLayer
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    let trafficLayer = trafficLayerRef.current;
    if (!trafficLayer) {
      trafficLayer = new mapsLib.TrafficLayer();
      trafficLayerRef.current = trafficLayer;
    }
    trafficLayer.setMap(showTraffic ? innerMap : null);

    return () => {
      trafficLayer.setMap(null);
    };
  }, [mapsLib, showTraffic]);

  // Pan map when focusTarget changes (e.g. sidebar card or autocomplete selection)
  useEffect(() => {
    if (!focusTarget) return;
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;
    innerMap.panTo({ lat: focusTarget.lat, lng: focusTarget.lng });
  }, [focusTarget]);

  // Render Raw GPS Trace (dashed coral) vs. Road-Snapped Trace (solid cyan)
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    rawTracePolylineRef.current?.setMap(null);
    snappedPolylineRef.current?.setMap(null);

    const rawLine = new mapsLib.Polyline({
      path: selectedVehicle.rawTrace,
      geodesic: true,
      strokeColor: '#ef4444',
      strokeOpacity: 0,
      strokeWeight: 3,
      zIndex: 15,
      icons: [
        {
          icon: {
            path: 'M 0,-1 0,1',
            strokeOpacity: 0.92,
            strokeColor: '#ef4444',
            scale: 3,
          },
          offset: '0',
          repeat: '12px',
        },
      ],
    });
    rawLine.setMap(innerMap);
    rawTracePolylineRef.current = rawLine;

    if (showSnappedPath && snapResult && snapResult.snappedPoints.length >= 2) {
      const snappedLine = new mapsLib.Polyline({
        path: snapResult.snappedPoints.map((pt) => pt.location),
        geodesic: true,
        strokeColor: '#0284c7',
        strokeOpacity: 0.94,
        strokeWeight: 5,
        zIndex: 18,
      });
      snappedLine.setMap(innerMap);
      snappedPolylineRef.current = snappedLine;
    }

    return () => {
      rawTracePolylineRef.current?.setMap(null);
      snappedPolylineRef.current?.setMap(null);
    };
  }, [mapsLib, selectedVehicle, showSnappedPath, snapResult]);

  // Render Multi-Stop Dispatch Corridor Polyline via geometry.encoding.decodePath
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    dispatchPolylineRef.current?.setMap(null);
    if (!dispatchRoute?.encodedPolyline) return;

    const decodedPath = geometryLib.encoding.decodePath(dispatchRoute.encodedPolyline);
    const routeLine = new mapsLib.Polyline({
      path: decodedPath,
      geodesic: true,
      strokeColor: '#4f46e5',
      strokeOpacity: 0.86,
      strokeWeight: 5,
      zIndex: 10,
      icons: [
        {
          icon: {
            path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
            scale: 2.5,
            strokeColor: '#312e81',
            fillColor: '#eef2ff',
            fillOpacity: 1,
          },
          offset: '36px',
          repeat: '110px',
        },
      ],
    });
    routeLine.setMap(innerMap);
    dispatchPolylineRef.current = routeLine;

    return () => {
      dispatchPolylineRef.current?.setMap(null);
    };
  }, [dispatchRoute, geometryLib, mapsLib]);

  const handleVehicleMarkerClick = useCallback(
    (vehicleId: string, markerEl: google.maps.marker.AdvancedMarkerElement | null) => {
      onSelectVehicle(vehicleId);
      const vehicle = vehicles.find((v) => v.id === vehicleId);
      const innerMap = mapRef.current?.innerMap;
      if (!vehicle || !innerMap || !markerEl) return;

      let infoWin = infoWindowRef.current;
      if (!infoWin) {
        infoWin = new mapsLib.InfoWindow();
        infoWindowRef.current = infoWin;
      }
      infoWin.setContent(buildVehicleInfoElement(vehicle));
      infoWin.open({ map: innerMap, anchor: markerEl });
    },
    [mapsLib, onSelectVehicle, vehicles]
  );

  const handleHubMarkerClick = useCallback(
    (
      hub: LogisticsHub,
      badgeText: string,
      markerEl: google.maps.marker.AdvancedMarkerElement | null
    ) => {
      const innerMap = mapRef.current?.innerMap;
      if (!innerMap || !markerEl) return;

      let infoWin = infoWindowRef.current;
      if (!infoWin) {
        infoWin = new mapsLib.InfoWindow();
        infoWindowRef.current = infoWin;
      }
      infoWin.setContent(buildHubInfoElement(hub, badgeText));
      infoWin.open({ map: innerMap, anchor: markerEl });
    },
    [mapsLib]
  );

  const hubBadges = useMemo(() => {
    let stopCounter = 0;
    return orderedHubs.map((hub) => {
      if (hub.role === 'depot') return 'D';
      stopCounter += 1;
      return String(stopCounter);
    });
  }, [orderedHubs]);

  return (
    <>
      <gmp-map
        ref={mapRef}
        mapId="DEMO_MAP_ID"
        center={DALLAS_CENTER}
        zoom={DALLAS_INITIAL_ZOOM}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={MAP_STYLE}
      >
        {vehicles.map((vehicle) => (
          <VehicleMarker
            key={vehicle.id}
            vehicle={vehicle}
            isSelected={vehicle.id === selectedVehicle.id}
            onSelect={handleVehicleMarkerClick}
            registerRef={registerVehicleMarker}
          />
        ))}

        {orderedHubs.map((hub, idx) => (
          <HubMarker
            key={hub.id}
            hub={hub}
            badgeText={hubBadges[idx] ?? String(idx + 1)}
            onSelect={handleHubMarkerClick}
          />
        ))}
      </gmp-map>

      <div className="map-legend" aria-label="Map Legend">
        <div className="map-legend__title">Dallas Logistics Layers</div>
        <div className="map-legend__grid">
          <span className="legend-item">
            <span className="legend-dot legend-dot--enroute" />
            En Route
          </span>
          <span className="legend-item">
            <span className="legend-dot legend-dot--delayed" />
            Delayed
          </span>
          <span className="legend-item">
            <span className="legend-dot legend-dot--idle" />
            Idle
          </span>
          <span className="legend-item">
            <span className="legend-line legend-line--raw" />
            Raw GPS
          </span>
          <span className="legend-item">
            <span className="legend-line legend-line--snapped" />
            Road-Snapped
          </span>
          <span className="legend-item">
            <span className="legend-line legend-line--dispatch" />
            Dispatch Route
          </span>
        </div>
      </div>
    </>
  );
}

export interface DispatchMapCanvasProps {
  hasApiKey: boolean;
  vehicles: FleetVehicle[];
  selectedVehicle: FleetVehicle;
  onSelectVehicle: (vehicleId: string) => void;
  orderedHubs: LogisticsHub[];
  snapResult: SnapToRoadsResult | null;
  showSnappedPath: boolean;
  dispatchRoute: DispatchRouteResult | null;
  showTraffic: boolean;
  focusTarget: { lat: number; lng: number; nonce: number } | null;
}

export function DispatchMapCanvas(props: DispatchMapCanvasProps) {
  if (!props.hasApiKey) {
    return (
      <div className="map-canvas" data-testid="map-container">
        <div className="map-error-state">
          <div className="map-error-card">
            <h3>Google Maps API Key Required</h3>
            <p>
              Set <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in{' '}
              <code>.env.local</code> to load the interactive Dallas logistics map,
              Places hub discovery, Roads API snapping, and Routes API dispatch engine.
            </p>
            <p className="map-error-hint">
              Get a free prototyping key (no credit card required) from{' '}
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                target="_blank"
                rel="noreferrer"
              >
                Google Maps Demo Key
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="map-canvas" data-testid="map-container">
      <MapsErrorBoundary>
        <MapsLibraryLoader
          libraries={MAP_LIBRARIES}
          fallback={
            <div className="map-loading-state">
              <div className="spinner" />
              <span>Initializing Dallas Logistics Vector Map...</span>
            </div>
          }
        >
          <DispatchMapInner
            vehicles={props.vehicles}
            selectedVehicle={props.selectedVehicle}
            onSelectVehicle={props.onSelectVehicle}
            orderedHubs={props.orderedHubs}
            snapResult={props.snapResult}
            showSnappedPath={props.showSnappedPath}
            dispatchRoute={props.dispatchRoute}
            showTraffic={props.showTraffic}
            focusTarget={props.focusTarget}
          />
        </MapsLibraryLoader>
      </MapsErrorBoundary>
    </div>
  );
}
