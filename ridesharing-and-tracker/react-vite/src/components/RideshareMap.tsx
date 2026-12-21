import { useEffect, useRef, type RefObject } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import { Car, Flag, MapPin } from 'lucide-react';
import type {
  CandidateDriver,
  ComputedRouteOption,
  DriverSimulationState,
  ResolvedPlace,
  RouteVariant,
} from '../types/rideshare';

const INITIAL_CENTER = { lat: 34.0328, lng: -118.3669 };
const INITIAL_ZOOM = 12;
const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];

interface RideshareMapProps {
  pickup: ResolvedPlace | null;
  dropoff: ResolvedPlace | null;
  fastestRoute: ComputedRouteOption | null;
  ecoRoute: ComputedRouteOption | null;
  selectedRouteVariant: RouteVariant;
  candidateDrivers: CandidateDriver[];
  simulation: DriverSimulationState;
  driverMarkerRef: RefObject<google.maps.marker.AdvancedMarkerElement | null>;
  driverArrowRef: RefObject<HTMLDivElement | null>;
}

export function RideshareMap({
  pickup,
  dropoff,
  fastestRoute,
  ecoRoute,
  selectedRouteVariant,
  candidateDrivers,
  simulation,
  driverMarkerRef,
  driverArrowRef,
}: RideshareMapProps) {
  const mapRef = useRef<google.maps.MapElement>(null);
  const mapsLib = useMapsLibrary('maps');
  const polylinesRef = useRef<{
    fastest: google.maps.Polyline | null;
    eco: google.maps.Polyline | null;
    approach: google.maps.Polyline | null;
  }>({
    fastest: null,
    eco: null,
    approach: null,
  });

  const lastFittedTripKeyRef = useRef<string>('');

  const fastestEncoded = fastestRoute?.encodedPolyline ?? '';
  const fastestLen = fastestRoute?.path.length ?? 0;
  const ecoEncoded = ecoRoute?.encodedPolyline ?? '';
  const ecoLen = ecoRoute?.path.length ?? 0;
  const approachLen = simulation.approachPath.length;
  const pickupLat = pickup?.location.lat ?? 0;
  const pickupLng = pickup?.location.lng ?? 0;
  const dropoffLat = dropoff?.location.lat ?? 0;
  const dropoffLng = dropoff?.location.lng ?? 0;

  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap || !mapsLib) return;

    const clearLine = (line: google.maps.Polyline | null) => {
      if (line) line.setMap(null);
    };

    clearLine(polylinesRef.current.fastest);
    clearLine(polylinesRef.current.eco);
    clearLine(polylinesRef.current.approach);
    polylinesRef.current = { fastest: null, eco: null, approach: null };

    // 1. Driver-to-pickup approach polyline (dashed cyan)
    if (simulation.approachPath.length > 1) {
      polylinesRef.current.approach = new mapsLib.Polyline({
        map: innerMap,
        path: simulation.approachPath,
        strokeColor: '#0891b2',
        strokeOpacity: 0,
        strokeWeight: 4,
        zIndex: 15,
        icons: [
          {
            icon: {
              path: 'M 0,-1 0,1',
              strokeOpacity: 0.9,
              strokeWeight: 3.5,
              scale: 3,
            },
            offset: '0',
            repeat: '14px',
          },
        ],
      });
    }

    // 2. Eco-Friendly polyline (emerald green)
    if (ecoRoute && ecoRoute.path.length > 1 && !ecoRoute.sameAsFastest) {
      const isSelected = selectedRouteVariant === 'eco';
      polylinesRef.current.eco = new mapsLib.Polyline({
        map: innerMap,
        path: ecoRoute.path,
        strokeColor: '#059669',
        strokeOpacity: isSelected ? 0.95 : 0.45,
        strokeWeight: isSelected ? 6 : 4,
        zIndex: isSelected ? 12 : 6,
      });
    }

    // 3. Fastest Traffic-Aware polyline (royal blue, or emerald if same as eco & eco selected)
    if (fastestRoute && fastestRoute.path.length > 1) {
      const isEcoMatched = Boolean(ecoRoute?.sameAsFastest);
      const isSelected = selectedRouteVariant === 'fastest' || isEcoMatched;
      const strokeColor =
        isEcoMatched && selectedRouteVariant === 'eco' ? '#059669' : '#2563eb';
      polylinesRef.current.fastest = new mapsLib.Polyline({
        map: innerMap,
        path: fastestRoute.path,
        strokeColor,
        strokeOpacity: isSelected ? 0.95 : 0.45,
        strokeWeight: isSelected ? 6 : 4,
        zIndex: isSelected ? 12 : 6,
      });
    }

    // Fit map bounds once per unique trip geometry
    const tripKey = `${pickupLat.toFixed(4)},${pickupLng.toFixed(4)}->${dropoffLat.toFixed(4)},${dropoffLng.toFixed(4)}:${fastestLen}:${ecoLen}`;
    if (tripKey !== lastFittedTripKeyRef.current && (fastestLen > 0 || pickup)) {
      const bounds = new google.maps.LatLngBounds();
      if (pickup) bounds.extend(pickup.location);
      if (dropoff) bounds.extend(dropoff.location);
      fastestRoute?.path.forEach((pt) => bounds.extend(pt));
      ecoRoute?.path.forEach((pt) => bounds.extend(pt));
      simulation.approachPath.forEach((pt) => bounds.extend(pt));
      if (!bounds.isEmpty()) {
        innerMap.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
        lastFittedTripKeyRef.current = tripKey;
      }
    }

    return () => {
      clearLine(polylinesRef.current.fastest);
      clearLine(polylinesRef.current.eco);
      clearLine(polylinesRef.current.approach);
    };
  }, [
    mapsLib,
    fastestEncoded,
    fastestLen,
    ecoEncoded,
    ecoLen,
    approachLen,
    selectedRouteVariant,
    pickupLat,
    pickupLng,
    dropoffLat,
    dropoffLng,
    fastestRoute,
    ecoRoute,
    simulation.approachPath,
    pickup,
    dropoff,
  ]);

  const initialDriverPos =
    simulation.currentPosition ?? simulation.dispatchedDriver?.location ?? null;

  return (
    <div className="map-pane">
      <gmp-map
        ref={mapRef}
        data-testid="rideshare-map"
        mapId="DEMO_MAP_ID"
        center={INITIAL_CENTER}
        zoom={INITIAL_ZOOM}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={{ height: '100%', width: '100%' }}
      >
        {pickup && (
          <gmp-advanced-marker
            position={pickup.location}
            title={`Pickup: ${pickup.displayName}`}
          >
            <div className="map-pin map-pin-pickup">
              <MapPin size={14} />
              <span>Pickup</span>
            </div>
          </gmp-advanced-marker>
        )}

        {dropoff && (
          <gmp-advanced-marker
            position={dropoff.location}
            title={`Drop-off: ${dropoff.displayName}`}
          >
            <div className="map-pin map-pin-dropoff">
              <Flag size={14} />
              <span>Drop-off</span>
            </div>
          </gmp-advanced-marker>
        )}

        {candidateDrivers
          .filter((drv) => drv.id !== simulation.dispatchedDriver?.id)
          .map((drv) => (
            <gmp-advanced-marker
              key={drv.id}
              position={drv.location}
              title={`${drv.name} · ${drv.vehicleModel}`}
            >
              <div className="map-pin-candidate">
                <Car size={12} />
                <span>
                  {drv.matrixDurationSeconds
                    ? `${Math.max(1, Math.round(drv.matrixDurationSeconds / 60))}m`
                    : drv.vehicleType}
                </span>
              </div>
            </gmp-advanced-marker>
          ))}

        {initialDriverPos && (
          <gmp-advanced-marker
            ref={driverMarkerRef}
            position={initialDriverPos}
            title={`Live Driver: ${simulation.dispatchedDriver?.name ?? 'Active Driver'}`}
            zIndex={40}
          >
            <div className="map-pin-driver">
              <div
                ref={driverArrowRef}
                className="driver-heading-beacon"
                style={{
                  transform: `rotate(${simulation.currentHeading}deg)`,
                }}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M12 2L19 20L12 16.5L5 20L12 2Z"
                    fill="#ffffff"
                    stroke="#0f172a"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <span className="driver-pin-label">
                {simulation.dispatchedDriver?.name ?? 'Driver'}
              </span>
            </div>
          </gmp-advanced-marker>
        )}
      </gmp-map>

      <div className="map-route-legend" data-testid="map-route-legend">
        <div className="legend-item">
          <span className="legend-swatch swatch-fastest" />
          <span>Fastest Route</span>
        </div>
        <div className="legend-item">
          <span className="legend-swatch swatch-eco" />
          <span>Eco-Friendly Route</span>
        </div>
        <div className="legend-item">
          <span className="legend-swatch swatch-approach" />
          <span>Driver Approach</span>
        </div>
        <div className="legend-item">
          <span className="legend-dot dot-pickup" />
          <span>Pickup</span>
        </div>
        <div className="legend-item">
          <span className="legend-dot dot-dropoff" />
          <span>Drop-off</span>
        </div>
        <div className="legend-item">
          <span className="legend-dot dot-driver" />
          <span>Live Driver</span>
        </div>
      </div>
    </div>
  );
}
