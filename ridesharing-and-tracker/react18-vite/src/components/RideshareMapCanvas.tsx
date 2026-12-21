import { useEffect, useRef } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Car, Flag, Navigation } from 'lucide-react';
import type {
  CandidateDriver,
  DispatchedDriverState,
  DualRouteComparison,
  ResolvedPlace,
  RouteOptionKind,
  SimulationPhase,
} from '../types/rideshare';
import { LA_CENTER, LA_INITIAL_ZOOM } from '../utils/faresAndEco';
import { RoutePolyline } from './RoutePolyline';

interface RideshareMapCanvasProps {
  pickup: ResolvedPlace | null;
  dropoff: ResolvedPlace | null;
  routes: DualRouteComparison | null;
  selectedRouteKind: RouteOptionKind;
  onSelectRouteKind: (kind: RouteOptionKind) => void;
  candidateDrivers: CandidateDriver[];
  dispatched: DispatchedDriverState | null;
  driverPosition: google.maps.LatLngLiteral | null;
  driverHeading: number;
  simulationPhase: SimulationPhase;
}

function MapBoundsController({
  pickup,
  dropoff,
  routes,
  dispatched,
}: {
  pickup: ResolvedPlace | null;
  dropoff: ResolvedPlace | null;
  routes: DualRouteComparison | null;
  dispatched: DispatchedDriverState | null;
}) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const lastBoundsKeyRef = useRef<string>('');

  useEffect(() => {
    if (!map || !coreLib || !pickup || !dropoff) return;

    const boundsKey = `${pickup.id}|${dropoff.id}|${dispatched?.driver.id ?? 'none'}|${routes?.fastest.distanceMeters ?? 0}`;
    if (lastBoundsKeyRef.current === boundsKey) return;
    lastBoundsKeyRef.current = boundsKey;

    const bounds = new coreLib.LatLngBounds();
    bounds.extend(pickup.location);
    bounds.extend(dropoff.location);

    const fastestPath = routes?.fastest.path ?? [];
    for (let i = 0; i < fastestPath.length; i += Math.max(1, Math.floor(fastestPath.length / 20))) {
      bounds.extend(fastestPath[i]);
    }
    const ecoPath = routes?.eco.path ?? [];
    for (let i = 0; i < ecoPath.length; i += Math.max(1, Math.floor(ecoPath.length / 20))) {
      bounds.extend(ecoPath[i]);
    }

    if (dispatched) {
      bounds.extend(dispatched.driver.startLocation);
    }

    map.fitBounds(bounds, { top: 64, right: 64, bottom: 72, left: 64 });
  }, [map, coreLib, pickup, dropoff, routes, dispatched]);

  return null;
}

export function RideshareMapCanvas({
  pickup,
  dropoff,
  routes,
  selectedRouteKind,
  onSelectRouteKind,
  candidateDrivers,
  dispatched,
  driverPosition,
  driverHeading,
  simulationPhase,
}: RideshareMapCanvasProps) {
  const showDistinctEco = Boolean(routes && !routes.sameRoute);
  const fastestActive = selectedRouteKind === 'fastest' || !showDistinctEco;
  const ecoActive = selectedRouteKind === 'eco';

  return (
    <div className="map-pane" data-testid="rideshare-map">
      <GoogleMap
        defaultCenter={LA_CENTER}
        defaultZoom={LA_INITIAL_ZOOM}
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}
        gestureHandling="greedy"
        disableDefaultUI={false}
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={true}
        style={{ width: '100%', height: '100%' }}
      >
        <MapBoundsController
          pickup={pickup}
          dropoff={dropoff}
          routes={routes}
          dispatched={dispatched}
        />

        {/* Fastest traffic-aware route polyline */}
        {routes && routes.fastest.path.length > 1 && (
          <RoutePolyline
            path={routes.fastest.path}
            strokeColor={fastestActive ? '#2563eb' : '#94a3b8'}
            strokeOpacity={fastestActive ? 0.92 : 0.65}
            strokeWeight={fastestActive ? 6 : 4}
            zIndex={fastestActive ? 4 : 2}
            dashed={!fastestActive}
            onClick={() => onSelectRouteKind('fastest')}
          />
        )}

        {/* Eco-friendly reference route polyline (shown when distinct or selected) */}
        {routes && showDistinctEco && routes.eco.path.length > 1 && (
          <RoutePolyline
            path={routes.eco.path}
            strokeColor="#059669"
            strokeOpacity={ecoActive ? 0.95 : 0.72}
            strokeWeight={ecoActive ? 6 : 4}
            zIndex={ecoActive ? 5 : 3}
            dashed={!ecoActive}
            onClick={() => onSelectRouteKind('eco')}
          />
        )}

        {/* Driver approach polyline (dispatched vehicle -> passenger pickup) */}
        {dispatched && dispatched.approachRoute.path.length > 1 && (
          <RoutePolyline
            path={dispatched.approachRoute.path}
            strokeColor="#d97706"
            strokeOpacity={simulationPhase === 'to_pickup' ? 0.9 : 0.35}
            strokeWeight={simulationPhase === 'to_pickup' ? 5 : 3}
            zIndex={6}
            dashed={true}
          />
        )}

        {/* Passenger Pickup AdvancedMarker */}
        {pickup && (
          <AdvancedMarker
            position={pickup.location}
            title={`Pickup: ${pickup.displayName}`}
            zIndex={20}
          >
            <div className="map-pin map-pin-pickup">
              <span className="map-pin-badge">P</span>
              <span className="map-pin-label">Pickup</span>
            </div>
          </AdvancedMarker>
        )}

        {/* Passenger Drop-off AdvancedMarker */}
        {dropoff && (
          <AdvancedMarker
            position={dropoff.location}
            title={`Drop-off: ${dropoff.displayName}`}
            zIndex={20}
          >
            <div className="map-pin map-pin-dropoff">
              <Flag size={13} strokeWidth={2.5} aria-hidden="true" />
              <span className="map-pin-label">Drop-off</span>
            </div>
          </AdvancedMarker>
        )}

        {/* Idle / Standby Candidate Vehicle Markers */}
        {candidateDrivers.map((drv) => {
          const isDispatched = dispatched?.driver.id === drv.id;
          if (isDispatched) return null;
          return (
            <AdvancedMarker
              key={drv.id}
              position={drv.startLocation}
              title={`${drv.name} · ${drv.vehicleModel} (${drv.neighborhood})`}
              zIndex={10}
            >
              <div className="candidate-car-pin" title={`${drv.vehicleModel} (${drv.emissionType})`}>
                <Car size={14} strokeWidth={2.2} aria-hidden="true" />
              </div>
            </AdvancedMarker>
          );
        })}

        {/* Animated Dispatched Driver AdvancedMarker */}
        {dispatched && driverPosition && (
          <AdvancedMarker
            position={driverPosition}
            title={`Live Driver: ${dispatched.driver.name} (${dispatched.driver.vehicleModel})`}
            zIndex={35}
          >
            <div className="driver-live-marker">
              <div className="driver-pulse-ring" />
              <div
                className="driver-vehicle-puck"
                style={{ transform: `rotate(${Math.round(driverHeading)}deg)` }}
              >
                <Navigation size={16} strokeWidth={2.4} aria-hidden="true" />
              </div>
              <div className="driver-callout-tag">
                {dispatched.driver.name} · {dispatched.driver.licensePlate}
              </div>
            </div>
          </AdvancedMarker>
        )}
      </GoogleMap>

      {/* Floating Map Route Legend */}
      <div className="map-route-legend" data-testid="map-route-legend">
        <div className="legend-title">Route &amp; Fleet Legend</div>
        <div className="legend-items">
          <div className="legend-item">
            <span className="legend-swatch legend-swatch-fastest" />
            <span>Fastest (Traffic-Aware)</span>
          </div>
          <div className="legend-item">
            <span className="legend-swatch legend-swatch-eco" />
            <span>Eco-Friendly (Fuel-Efficient)</span>
          </div>
          <div className="legend-item">
            <span className="legend-swatch legend-swatch-approach" />
            <span>Driver Approach</span>
          </div>
          <div className="legend-item">
            <span className="legend-dot legend-dot-pickup" />
            <span>Pickup / Drop-off Pins</span>
          </div>
          <div className="legend-item">
            <span className="legend-dot legend-dot-driver" />
            <span>Live Dispatched Driver</span>
          </div>
        </div>
      </div>
    </div>
  );
}
