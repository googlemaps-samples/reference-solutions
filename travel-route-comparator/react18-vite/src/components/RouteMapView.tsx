import React, { useEffect, useRef } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  Polyline,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type {
  ComputedRouteOption,
  ElevationSamplePoint,
  SelectedPlace,
  TravelModeKey,
} from '../types/route';
import {
  ATTRIBUTION_IDS,
  DENVER_BOULDER_CORRIDOR_CENTER,
} from '../services/routeService';

interface RouteMapViewProps {
  origin: SelectedPlace | null;
  destination: SelectedPlace | null;
  activeMode: TravelModeKey;
  routes: ComputedRouteOption[];
  selectedRouteIndex: number;
  hoverSample: ElevationSamplePoint | null;
  onSelectRoute: (index: number) => void;
}

interface MapViewportAndLayersProps {
  origin: SelectedPlace | null;
  destination: SelectedPlace | null;
  activeMode: TravelModeKey;
  routes: ComputedRouteOption[];
  selectedRouteIndex: number;
}

const MapViewportAndLayers: React.FC<MapViewportAndLayersProps> = ({
  origin,
  destination,
  activeMode,
  routes,
  selectedRouteIndex,
}) => {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const mapsLib = useMapsLibrary('maps');
  const bicyclingLayerRef = useRef<google.maps.BicyclingLayer | null>(null);
  const lastBoundsKeyRef = useRef<string>('');

  // Toggle BicyclingLayer when Cycling mode is active
  useEffect(() => {
    if (!map || !mapsLib) return;

    if (!bicyclingLayerRef.current) {
      bicyclingLayerRef.current = new mapsLib.BicyclingLayer();
    }

    if (activeMode === 'BICYCLE') {
      bicyclingLayerRef.current.setMap(map);
    } else {
      bicyclingLayerRef.current.setMap(null);
    }

    return () => {
      bicyclingLayerRef.current?.setMap(null);
    };
  }, [map, mapsLib, activeMode]);

  // Fit bounds when routes or endpoints update
  const activeRoute = routes[selectedRouteIndex] ?? routes[0];
  const boundsKey = [
    origin?.id ?? '',
    destination?.id ?? '',
    activeMode,
    activeRoute?.id ?? 'no-route',
    routes.length,
  ].join('|');

  useEffect(() => {
    if (!map || !coreLib) return;
    if (lastBoundsKeyRef.current === boundsKey) return;

    const bounds = new coreLib.LatLngBounds();
    let hasPoints = false;

    if (origin) {
      bounds.extend(origin.location);
      hasPoints = true;
    }
    if (destination) {
      bounds.extend(destination.location);
      hasPoints = true;
    }
    for (const route of routes) {
      for (const pt of route.path) {
        bounds.extend(pt);
        hasPoints = true;
      }
    }

    if (hasPoints) {
      map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
      lastBoundsKeyRef.current = boundsKey;
    }
  }, [map, coreLib, boundsKey, origin, destination, routes]);

  return null;
};

export const RouteMapView: React.FC<RouteMapViewProps> = ({
  origin,
  destination,
  activeMode,
  routes,
  selectedRouteIndex,
  hoverSample,
  onSelectRoute,
}) => {
  const activeRoute = routes[selectedRouteIndex] ?? routes[0] ?? null;
  const inactiveRoutes = routes.filter(
    (r) => !activeRoute || r.index !== activeRoute.index
  );

  return (
    <div id="map-canvas" data-testid="map-canvas" className="map-stage">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        defaultCenter={DENVER_BOULDER_CORRIDOR_CENTER}
        defaultZoom={11}
        gestureHandling="greedy"
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={true}
        clickableIcons={false}
        style={{ width: '100%', height: '100%' }}
      >
        <MapViewportAndLayers
          origin={origin}
          destination={destination}
          activeMode={activeMode}
          routes={routes}
          selectedRouteIndex={selectedRouteIndex}
        />

        {/* Alternative route polylines rendered underneath */}
        {inactiveRoutes.map((route) => (
          <Polyline
            key={route.id}
            path={route.path}
            strokeColor={route.color}
            strokeOpacity={0.5}
            strokeWeight={5}
            zIndex={10 + route.index}
            clickable={true}
            onClick={() => onSelectRoute(route.index)}
          />
        ))}

        {/* Active route casing + primary polyline */}
        {activeRoute && activeRoute.path.length > 1 && (
          <>
            <Polyline
              key={`${activeRoute.id}-casing`}
              path={activeRoute.path}
              strokeColor="#FFFFFF"
              strokeOpacity={0.92}
              strokeWeight={10}
              zIndex={28}
              clickable={false}
            />
            <Polyline
              key={`${activeRoute.id}-primary`}
              path={activeRoute.path}
              strokeColor={activeRoute.color}
              strokeOpacity={0.98}
              strokeWeight={6}
              zIndex={30}
              clickable={true}
            />
          </>
        )}

        {/* Origin & Destination AdvancedMarkers */}
        {origin && (
          <AdvancedMarker
            position={origin.location}
            title={`Origin: ${origin.displayName}`}
            zIndex={50}
          >
            <Pin
              background="#0F766E"
              borderColor="#115E59"
              glyphColor="#FFFFFF"
              glyphText="A"
            />
          </AdvancedMarker>
        )}

        {destination && (
          <AdvancedMarker
            position={destination.location}
            title={`Destination: ${destination.displayName}`}
            zIndex={50}
          >
            <Pin
              background="#DC2626"
              borderColor="#991B1B"
              glyphColor="#FFFFFF"
              glyphText="B"
            />
          </AdvancedMarker>
        )}

        {/* Synchronized Elevation Hover Marker */}
        {hoverSample && (
          <AdvancedMarker
            position={hoverSample.location}
            title={`Elevation ${Math.round(hoverSample.elevationFeet)} ft (${hoverSample.gradePercent.toFixed(1)}% grade)`}
            zIndex={100}
          >
            <div className="map-hover-marker">
              <div className="map-hover-marker__pill">
                <span className="map-hover-marker__elev">
                  {Math.round(hoverSample.elevationFeet).toLocaleString()} ft
                </span>
                <span
                  className={`map-hover-marker__grade ${
                    hoverSample.gradePercent >= 3
                      ? 'is-steep'
                      : hoverSample.gradePercent <= -3
                      ? 'is-descent'
                      : ''
                  }`}
                >
                  {hoverSample.gradePercent >= 0 ? '+' : ''}
                  {hoverSample.gradePercent.toFixed(1)}%
                </span>
              </div>
              <div className="map-hover-marker__dot" />
            </div>
          </AdvancedMarker>
        )}
      </GoogleMap>

      {/* Floating Legend Pill */}
      <div className="map-overlay-legend" aria-label="Map legend">
        <span className="legend-item">
          <span className="legend-dot legend-dot--origin" />
          Origin (A)
        </span>
        <span className="legend-item">
          <span className="legend-dot legend-dot--dest" />
          Destination (B)
        </span>
        {activeRoute && (
          <span className="legend-item">
            <span
              className="legend-line"
              style={{ backgroundColor: activeRoute.color }}
            />
            Active Route
          </span>
        )}
        {routes.length > 1 && (
          <span className="legend-item">
            <span className="legend-line legend-line--alt" />
            Click alt line to switch
          </span>
        )}
        {activeMode === 'BICYCLE' && (
          <span className="legend-bike-pill">Bike Trails Layer On</span>
        )}
      </div>
    </div>
  );
};
