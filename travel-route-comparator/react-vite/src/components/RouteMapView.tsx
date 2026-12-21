import { useEffect, useRef } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import {
  ATTRIBUTION_IDS,
  INITIAL_CENTER,
  INITIAL_ZOOM,
} from '../constants/maps';
import type {
  ComputedRouteOption,
  ElevationSamplePoint,
  PlaceEndpoint,
  TravelModeKey,
} from '../types/routing';

interface RouteMapViewProps {
  origin: PlaceEndpoint | null;
  destination: PlaceEndpoint | null;
  activeMode: TravelModeKey;
  routes: ComputedRouteOption[];
  selectedRouteIndex: number;
  hoveredSample: ElevationSamplePoint | null;
  onSelectRoute: (index: number) => void;
}

const MAP_ELEMENT_STYLE: React.CSSProperties = {
  width: '100%',
  height: '100%',
  display: 'block',
};

export function RouteMapView({
  origin,
  destination,
  activeMode,
  routes,
  selectedRouteIndex,
  hoveredSample,
  onSelectRoute,
}: RouteMapViewProps) {
  const mapElementRef = useRef<google.maps.MapElement>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const listenersRef = useRef<google.maps.MapsEventListener[]>([]);
  const bicyclingLayerRef = useRef<google.maps.BicyclingLayer | null>(null);
  const onSelectRouteRef = useRef(onSelectRoute);
  onSelectRouteRef.current = onSelectRoute;

  const { LatLngBounds } = useMapsLibrary('core');
  const { BicyclingLayer } = useMapsLibrary('maps');

  // Toggle BicyclingLayer when Cycling mode is active
  useEffect(() => {
    const map = mapElementRef.current?.innerMap;
    if (!map) return;

    if (!bicyclingLayerRef.current) {
      bicyclingLayerRef.current = new BicyclingLayer();
    }

    bicyclingLayerRef.current.setMap(activeMode === 'BICYCLING' ? map : null);

    return () => {
      bicyclingLayerRef.current?.setMap(null);
    };
  }, [BicyclingLayer, activeMode]);

  // Render comparative route polylines via Route.createPolylines()
  useEffect(() => {
    const map = mapElementRef.current?.innerMap;
    if (!map) return;

    // Cleanup prior polylines and listeners
    listenersRef.current.forEach((l) => l.remove());
    listenersRef.current = [];
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (routes.length === 0) {
      return;
    }

    // Draw non-selected routes underneath, selected route on top
    const orderedIndices = routes
      .map((_, i) => i)
      .sort((a, b) =>
        a === selectedRouteIndex ? 1 : b === selectedRouteIndex ? -1 : a - b,
      );

    for (const idx of orderedIndices) {
      const option = routes[idx];
      const isSelected = idx === selectedRouteIndex;
      const routePolylines = option.route.createPolylines({
        polylineOptions: {
          strokeColor: option.color,
          strokeOpacity: isSelected ? 0.96 : 0.45,
          strokeWeight: isSelected ? 6 : 4,
          zIndex: isSelected ? 50 : 10 + idx,
          clickable: true,
        },
      });

      for (const poly of routePolylines) {
        poly.setMap(map);
        const listener = poly.addListener('click', () => {
          onSelectRouteRef.current(idx);
        });
        listenersRef.current.push(listener);
        polylinesRef.current.push(poly);
      }
    }

    return () => {
      listenersRef.current.forEach((l) => l.remove());
      listenersRef.current = [];
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [routes, selectedRouteIndex]);

  // Fit map bounds when active route path changes
  const activeRoute = routes[selectedRouteIndex] ?? routes[0] ?? null;
  const activeRouteKey = activeRoute
    ? `${activeRoute.id}-${activeRoute.distanceMeters}-${activeRoute.path.length}`
    : `${origin?.location.lat ?? ''},${origin?.location.lng ?? ''}-${destination?.location.lat ?? ''},${destination?.location.lng ?? ''}`;

  useEffect(() => {
    const map = mapElementRef.current?.innerMap;
    if (!map) return;

    if (activeRoute?.route.viewport) {
      map.fitBounds(activeRoute.route.viewport, {
        top: 44,
        right: 44,
        bottom: 44,
        left: 44,
      });
      return;
    }

    const bounds = new LatLngBounds();
    let hasPoint = false;

    if (activeRoute && activeRoute.path.length > 0) {
      for (const pt of activeRoute.path) {
        bounds.extend(pt);
        hasPoint = true;
      }
    } else {
      if (origin) {
        bounds.extend(origin.location);
        hasPoint = true;
      }
      if (destination) {
        bounds.extend(destination.location);
        hasPoint = true;
      }
    }

    if (hasPoint) {
      map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
    }
  }, [LatLngBounds, activeRoute, activeRouteKey, origin, destination]);

  return (
    <div className="map-wrapper">
      <gmp-map
        id="map-canvas"
        data-testid="map-canvas"
        ref={mapElementRef}
        mapId="DEMO_MAP_ID"
        center={INITIAL_CENTER}
        zoom={INITIAL_ZOOM}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={MAP_ELEMENT_STYLE}
      >
        {origin && (
          <gmp-advanced-marker
            position={origin.location}
            title={`Origin: ${origin.name}`}
            zIndex={100}
          >
            <div className="map-pin map-pin-origin">
              <span className="map-pin-badge">A</span>
              <span className="map-pin-text">{origin.name}</span>
            </div>
          </gmp-advanced-marker>
        )}

        {destination && (
          <gmp-advanced-marker
            position={destination.location}
            title={`Destination: ${destination.name}`}
            zIndex={100}
          >
            <div className="map-pin map-pin-dest">
              <span className="map-pin-badge">B</span>
              <span className="map-pin-text">{destination.name}</span>
            </div>
          </gmp-advanced-marker>
        )}

        {hoveredSample && (
          <gmp-advanced-marker
            position={hoveredSample.location}
            title={`Elevation: ${Math.round(hoveredSample.elevationMeters)} m`}
            zIndex={200}
          >
            <div className="map-hover-pin">
              <span className="map-hover-dot" />
              <span className="map-hover-pill">
                {Math.round(hoveredSample.elevationMeters)} m ·{' '}
                {hoveredSample.gradePercent >= 0 ? '+' : ''}
                {hoveredSample.gradePercent.toFixed(1)}%
              </span>
            </div>
          </gmp-advanced-marker>
        )}
      </gmp-map>
    </div>
  );
}
