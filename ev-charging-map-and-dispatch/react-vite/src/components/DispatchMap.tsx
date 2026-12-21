import { useCallback, useEffect, useRef, type CSSProperties } from 'react';
import { useMapsLibraries } from '@googlemaps/react';
import {
  ATTRIBUTION_IDS,
  INITIAL_CENTER,
  INITIAL_ZOOM,
  type RadiusKm,
} from '../constants/mapsConfig';
import type { ActiveRouteInfo, ProviderItem } from '../types/dispatch';
import {
  formatDistanceMeters,
  formatDurationMillis,
  toLatLngLiteral,
} from '../utils/mapsHelpers';

const MAP_STYLE: CSSProperties = {
  width: '100%',
  height: '100%',
  display: 'block',
};

const FIT_PADDING: google.maps.Padding = {
  top: 48,
  right: 48,
  bottom: 48,
  left: 48,
};

interface ProviderMarkerProps {
  provider: ProviderItem;
  rankIndex: number;
  isSelected: boolean;
  isRouted: boolean;
  onSelect: (provider: ProviderItem) => void;
  registerMarkerRef: (
    id: string,
    el: google.maps.marker.AdvancedMarkerElement | null,
  ) => void;
}

function ProviderMarker({
  provider,
  rankIndex,
  isSelected,
  isRouted,
  onSelect,
  registerMarkerRef,
}: ProviderMarkerProps) {
  const handleClick = useCallback(() => {
    onSelect(provider);
  }, [onSelect, provider]);

  const handleRef = useCallback(
    (el: google.maps.marker.AdvancedMarkerElement | null) => {
      registerMarkerRef(provider.id, el);
    },
    [provider.id, registerMarkerRef],
  );

  const isEv = provider.category === 'ev_charging';

  return (
    <gmp-advanced-marker
      ref={handleRef}
      position={provider.location}
      title={`${rankIndex + 1}. ${provider.name}`}
      gmpClickable
      zIndex={isRouted ? 90 : isSelected ? 80 : 30}
      ongmp-click={handleClick}
    >
      <div
        className={`map-provider-pin ${isEv ? 'ev' : 'repair'} ${
          isSelected ? 'selected' : ''
        } ${isRouted ? 'routed' : ''}`}
      >
        <span className="pin-rank">{rankIndex + 1}</span>
        <span className="pin-kind">{isEv ? 'EV' : 'FIX'}</span>
      </div>
    </gmp-advanced-marker>
  );
}

interface DispatchMapProps {
  driverPosition: google.maps.LatLngLiteral;
  radiusKm: RadiusKm;
  providers: ProviderItem[];
  selectedProviderId: string | null;
  activeRoute: ActiveRouteInfo | null;
  onDriverLocationChange: (pos: google.maps.LatLngLiteral) => void;
  onSelectProvider: (provider: ProviderItem) => void;
  onRouteToProvider: (provider: ProviderItem) => void;
  registerMapCenterGetter: (getter: () => google.maps.LatLngLiteral | null) => void;
}

export function DispatchMap({
  driverPosition,
  radiusKm,
  providers,
  selectedProviderId,
  activeRoute,
  onDriverLocationChange,
  onSelectProvider,
  onRouteToProvider,
  registerMapCenterGetter,
}: DispatchMapProps) {
  const [mapsLib, coreLib] = useMapsLibraries(['maps', 'core']);
  const mapElementRef = useRef<google.maps.MapElement>(null);
  const driverMarkerRef = useRef<google.maps.marker.AdvancedMarkerElement>(null);
  const circleRef = useRef<google.maps.Circle | null>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const markerRefs = useRef<Map<string, google.maps.marker.AdvancedMarkerElement>>(
    new Map(),
  );

  const onDriverChangeRef = useRef(onDriverLocationChange);
  onDriverChangeRef.current = onDriverLocationChange;

  const onRouteToProviderRef = useRef(onRouteToProvider);
  onRouteToProviderRef.current = onRouteToProvider;

  const registerMarkerRef = useCallback(
    (id: string, el: google.maps.marker.AdvancedMarkerElement | null) => {
      if (el) {
        markerRefs.current.set(id, el);
      } else {
        markerRefs.current.delete(id);
      }
    },
    [],
  );

  useEffect(() => {
    registerMapCenterGetter(() => {
      const innerMap = mapElementRef.current?.innerMap;
      if (!innerMap) return null;
      return toLatLngLiteral(innerMap.getCenter());
    });
  }, [registerMapCenterGetter]);

  // Initialize innerMap options, click listener, proximity circle, and shared InfoWindow
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap) return;

    innerMap.setOptions({
      mapTypeControl: true,
      streetViewControl: false,
      fullscreenControl: true,
      clickableIcons: false,
    });

    const circle = new mapsLib.Circle({
      map: innerMap,
      center: driverPosition,
      radius: radiusKm * 1000,
      clickable: false,
      strokeColor: '#0284c7',
      strokeOpacity: 0.75,
      strokeWeight: 2,
      fillColor: '#0ea5e9',
      fillOpacity: 0.08,
    });
    circleRef.current = circle;

    const infoWindow = new mapsLib.InfoWindow();
    infoWindowRef.current = infoWindow;

    const clickListener = innerMap.addListener(
      'click',
      (e: google.maps.MapMouseEvent) => {
        const clickedPos = toLatLngLiteral(e.latLng);
        if (clickedPos) {
          onDriverChangeRef.current(clickedPos);
        }
      },
    );

    return () => {
      coreLib.event.removeListener(clickListener);
      circle.setMap(null);
      circleRef.current = null;
      infoWindow.close();
      infoWindowRef.current = null;
    };
    // Intentionally initialize once when innerMap & libs are ready
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapsLib, coreLib]);

  // Update proximity circle & gently frame search area when driverPosition or radiusKm changes
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    const circle = circleRef.current;
    if (!innerMap || !circle) return;

    circle.setCenter(driverPosition);
    circle.setRadius(radiusKm * 1000);

    if (!activeRoute) {
      const bounds = circle.getBounds();
      if (bounds) {
        innerMap.fitBounds(bounds, FIT_PADDING);
      } else {
        innerMap.panTo(driverPosition);
      }
    }
  }, [driverPosition, radiusKm, activeRoute]);

  // Draw or clear active route polylines
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap) return;

    for (const polyline of polylinesRef.current) {
      polyline.setMap(null);
    }
    polylinesRef.current = [];

    if (!activeRoute) return;

    let created = activeRoute.routeInstance.createPolylines({
      polylineOptions: {
        strokeColor: '#2563eb',
        strokeOpacity: 0.92,
        strokeWeight: 6,
        zIndex: 50,
      },
    });

    if (!created || created.length === 0) {
      if (activeRoute.path.length > 0) {
        created = [
          new mapsLib.Polyline({
            path: activeRoute.path,
            strokeColor: '#2563eb',
            strokeOpacity: 0.92,
            strokeWeight: 6,
            zIndex: 50,
          }),
        ];
      }
    }

    for (const polyline of created) {
      polyline.setMap(innerMap);
    }
    polylinesRef.current = created;

    if (activeRoute.viewport) {
      innerMap.fitBounds(activeRoute.viewport, FIT_PADDING);
    } else if (activeRoute.path.length > 0) {
      const bounds = new coreLib.LatLngBounds();
      bounds.extend(driverPosition);
      for (const pt of activeRoute.path) {
        bounds.extend(pt);
      }
      innerMap.fitBounds(bounds, FIT_PADDING);
    }

    return () => {
      for (const polyline of polylinesRef.current) {
        polyline.setMap(null);
      }
      polylinesRef.current = [];
    };
  }, [activeRoute, coreLib, driverPosition, mapsLib]);

  // Open InfoWindow when selectedProviderId changes (built safely via DOM nodes, zero innerHTML)
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    const infoWindow = infoWindowRef.current;
    if (!innerMap || !infoWindow) return;

    if (!selectedProviderId) {
      infoWindow.close();
      return;
    }

    const provider = providers.find((p) => p.id === selectedProviderId);
    const anchor = markerRefs.current.get(selectedProviderId);
    if (!provider || !anchor) {
      infoWindow.close();
      return;
    }

    const container = document.createElement('div');
    container.className = 'map-infowindow';

    const badge = document.createElement('div');
    badge.className = `iw-badge ${provider.category === 'ev_charging' ? 'ev' : 'repair'}`;
    badge.textContent =
      provider.category === 'ev_charging' ? 'EV Fast Charging' : 'Auto Repair';
    container.appendChild(badge);

    const title = document.createElement('div');
    title.className = 'iw-title';
    title.textContent = provider.name;
    container.appendChild(title);

    const addr = document.createElement('div');
    addr.className = 'iw-address';
    addr.textContent = provider.address;
    container.appendChild(addr);

    const metrics = document.createElement('div');
    metrics.className = 'iw-metrics';
    const eta = formatDurationMillis(provider.durationMillis);
    const dist = formatDistanceMeters(
      provider.distanceMeters ?? provider.straightLineMeters,
    );
    const ratingPart =
      provider.rating !== null ? `★ ${provider.rating.toFixed(1)} · ` : '';
    metrics.textContent = `${ratingPart}${eta} (${dist}) · ${provider.openStatus.badgeText}`;
    container.appendChild(metrics);

    if (provider.evSummary) {
      const evLine = document.createElement('div');
      evLine.className = 'iw-ev';
      const bays =
        provider.evSummary.totalAvailable !== null
          ? `${provider.evSummary.totalAvailable}/${provider.evSummary.totalConnectors} bays open`
          : `${provider.evSummary.totalConnectors} connectors`;
      const kw =
        provider.evSummary.maxKw > 0 ? ` · ${provider.evSummary.maxKw} kW max` : '';
      evLine.textContent = `${bays}${kw}`;
      container.appendChild(evLine);
    }

    const routeBtn = document.createElement('button');
    routeBtn.type = 'button';
    routeBtn.className = 'iw-route-btn';
    routeBtn.textContent = 'Route Here';
    routeBtn.addEventListener('click', () => {
      onRouteToProviderRef.current(provider);
    });
    container.appendChild(routeBtn);

    infoWindow.setContent(container);
    infoWindow.open({ anchor, map: innerMap });
  }, [providers, selectedProviderId]);

  const handleDriverDragEnd = useCallback(() => {
    const newPos = toLatLngLiteral(driverMarkerRef.current?.position);
    if (newPos) {
      onDriverChangeRef.current(newPos);
    }
  }, []);

  return (
    <div
      id="map-container"
      data-testid="map-container"
      className="map-container"
    >
      <gmp-map
        ref={mapElementRef}
        mapId="DEMO_MAP_ID"
        center={INITIAL_CENTER}
        zoom={INITIAL_ZOOM}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={MAP_STYLE}
      >
        <gmp-advanced-marker
          ref={driverMarkerRef}
          position={driverPosition}
          title="Driver Breakdown Location — Drag or click map to update"
          gmpDraggable
          gmpClickable
          zIndex={100}
          ongmp-dragend={handleDriverDragEnd}
        >
          <div className="driver-pin" aria-label="Driver breakdown location">
            <span className="driver-pin-pulse" />
            <span className="driver-pin-core">SOS</span>
          </div>
        </gmp-advanced-marker>

        {providers.map((provider, idx) => (
          <ProviderMarker
            key={provider.id}
            provider={provider}
            rankIndex={idx}
            isSelected={selectedProviderId === provider.id}
            isRouted={activeRoute?.providerId === provider.id}
            onSelect={onSelectProvider}
            registerMarkerRef={registerMarkerRef}
          />
        ))}
      </gmp-map>

      <div className="map-legend" aria-label="Map legend">
        <span className="legend-item">
          <span className="legend-dot sos" /> Driver Pin (Drag / Click Map)
        </span>
        <span className="legend-item">
          <span className="legend-dot ev" /> EV Fast Charging
        </span>
        <span className="legend-item">
          <span className="legend-dot repair" /> Auto Repair
        </span>
        <span className="legend-item">
          <span className="legend-ring" /> {radiusKm} km Radius
        </span>
      </div>
    </div>
  );
}
