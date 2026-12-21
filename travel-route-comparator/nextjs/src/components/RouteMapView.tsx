'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import type {
  ComputedRouteOption,
  ElevationSamplePoint,
  PlaceSummary,
  TravelMode,
} from '@/types/route';

const INITIAL_MAP_CENTER: google.maps.LatLngLiteral = {
  lat: 39.884,
  lng: -105.135,
};

const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];

interface RouteMapViewProps {
  origin: PlaceSummary | null;
  destination: PlaceSummary | null;
  travelMode: TravelMode;
  routes: ComputedRouteOption[];
  selectedRouteIndex: number;
  hoverSample: ElevationSamplePoint | null;
  onSelectRoute: (index: number) => void;
}

export function RouteMapView({
  origin,
  destination,
  travelMode,
  routes,
  selectedRouteIndex,
  hoverSample,
  onSelectRoute,
}: RouteMapViewProps) {
  const mapsLib = useMapsLibrary('maps');
  useMapsLibrary('marker');
  useMapsLibrary('core');

  const mapRef = useRef<google.maps.MapElement>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const bicyclingLayerRef = useRef<google.maps.BicyclingLayer | null>(null);
  const onSelectRouteRef = useRef(onSelectRoute);
  onSelectRouteRef.current = onSelectRoute;

  const originPosition = useMemo<google.maps.LatLngLiteral | null>(() => {
    if (!origin) return null;
    return { lat: origin.location.lat, lng: origin.location.lng };
  }, [origin?.location.lat, origin?.location.lng]);

  const destinationPosition = useMemo<google.maps.LatLngLiteral | null>(() => {
    if (!destination) return null;
    return { lat: destination.location.lat, lng: destination.location.lng };
  }, [destination?.location.lat, destination?.location.lng]);

  const hoverPosition = useMemo<google.maps.LatLngLiteral | null>(() => {
    if (!hoverSample) return null;
    return { lat: hoverSample.location.lat, lng: hoverSample.location.lng };
  }, [hoverSample?.location.lat, hoverSample?.location.lng]);

  // Toggle BicyclingLayer when BICYCLE travel mode is active
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap || !mapsLib) return;

    if (!bicyclingLayerRef.current) {
      bicyclingLayerRef.current = new mapsLib.BicyclingLayer();
    }

    bicyclingLayerRef.current.setMap(travelMode === 'BICYCLE' ? innerMap : null);

    return () => {
      bicyclingLayerRef.current?.setMap(null);
    };
  }, [mapsLib, travelMode]);

  // Render route polylines imperatively on innerMap
  const routesGeometrySignature = useMemo(() => {
    return routes.map((r) => `${r.index}:${r.encodedPolyline}`).join('|');
  }, [routes]);

  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap || !mapsLib) return;

    // Clear existing polylines
    for (const poly of polylinesRef.current) {
      poly.setMap(null);
    }
    polylinesRef.current = [];

    if (routes.length === 0) return;

    // Draw inactive routes first, active route last so it sits on top
    const orderedRoutes = [
      ...routes.filter((r) => r.index !== selectedRouteIndex),
      ...routes.filter((r) => r.index === selectedRouteIndex),
    ];

    for (const route of orderedRoutes) {
      if (route.path.length === 0) continue;
      const isSelected = route.index === selectedRouteIndex;

      if (isSelected) {
        // Subtle white casing underneath active route for high contrast
        const casing = new mapsLib.Polyline({
          path: route.path,
          strokeColor: '#ffffff',
          strokeOpacity: 0.9,
          strokeWeight: 9,
          zIndex: 9,
          clickable: false,
          map: innerMap,
        });
        polylinesRef.current.push(casing);
      }

      const poly = new mapsLib.Polyline({
        path: route.path,
        strokeColor: route.color,
        strokeOpacity: isSelected ? 0.96 : 0.52,
        strokeWeight: isSelected ? 6 : 5,
        zIndex: isSelected ? 10 : 4 + route.index,
        clickable: true,
        map: innerMap,
      });

      poly.addListener('click', () => {
        onSelectRouteRef.current(route.index);
      });

      polylinesRef.current.push(poly);
    }

    return () => {
      for (const poly of polylinesRef.current) {
        poly.setMap(null);
      }
      polylinesRef.current = [];
    };
  }, [mapsLib, routes, selectedRouteIndex]);

  // Fit bounds only when the route geometry or endpoints actually change (not on hover)
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    const bounds = new google.maps.LatLngBounds();
    let hasPoint = false;

    for (const route of routes) {
      for (const pt of route.path) {
        bounds.extend(pt);
        hasPoint = true;
      }
    }

    if (!hasPoint) {
      if (originPosition) {
        bounds.extend(originPosition);
        hasPoint = true;
      }
      if (destinationPosition) {
        bounds.extend(destinationPosition);
        hasPoint = true;
      }
    }

    if (hasPoint) {
      innerMap.fitBounds(bounds, { top: 44, right: 44, bottom: 44, left: 44 });
    }
  }, [routesGeometrySignature, originPosition, destinationPosition]);

  return (
    <div className="map-stage">
      <gmp-map
        ref={mapRef}
        id="map-canvas"
        mapId="DEMO_MAP_ID"
        center={INITIAL_MAP_CENTER}
        zoom={11}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={{ width: '100%', height: '100%', display: 'block' }}
      >
        {originPosition && (
          <gmp-advanced-marker
            position={originPosition}
            title={origin?.displayName ?? 'Origin'}
            zIndex={20}
          >
            <div className="map-pin map-pin--origin">
              <span className="map-pin-letter">A</span>
              <span className="map-pin-label">{origin?.displayName}</span>
            </div>
          </gmp-advanced-marker>
        )}

        {destinationPosition && (
          <gmp-advanced-marker
            position={destinationPosition}
            title={destination?.displayName ?? 'Destination'}
            zIndex={20}
          >
            <div className="map-pin map-pin--destination">
              <span className="map-pin-letter">B</span>
              <span className="map-pin-label">{destination?.displayName}</span>
            </div>
          </gmp-advanced-marker>
        )}

        {hoverPosition && hoverSample && (
          <gmp-advanced-marker
            position={hoverPosition}
            title={`Elevation: ${Math.round(hoverSample.elevationMeters)} m`}
            zIndex={30}
          >
            <div className="map-hover-beacon">
              <span className="map-hover-dot" />
              <span className="map-hover-badge">
                {Math.round(hoverSample.elevationMeters)} m •{' '}
                {hoverSample.gradePercent >= 0 ? '+' : ''}
                {hoverSample.gradePercent.toFixed(1)}%
              </span>
            </div>
          </gmp-advanced-marker>
        )}
      </gmp-map>
    </div>
  );
}
