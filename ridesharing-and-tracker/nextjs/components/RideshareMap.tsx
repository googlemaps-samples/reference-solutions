'use client';

import { useEffect, useRef } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import {
  ATTRIBUTION_IDS,
  INITIAL_LA_CENTER,
  INITIAL_LA_ZOOM,
} from '@/lib/rideshare';
import type {
  CandidateDriver,
  ComputedRouteSummary,
  DriverMatrixEntry,
  LatLngLiteral,
  LiveDriverTelemetry,
  PlaceSelection,
  RouteOptionKey,
} from '@/lib/types';

interface RideshareMapProps {
  pickup: PlaceSelection | null;
  dropoff: PlaceSelection | null;
  fastestRoute: ComputedRouteSummary | null;
  ecoRoute: ComputedRouteSummary | null;
  selectedRouteKey: RouteOptionKey;
  isSamePhysicalRoute: boolean;
  candidateDrivers: CandidateDriver[];
  driverMatrix: DriverMatrixEntry[];
  dispatchedDriver: CandidateDriver | null;
  approachRoute: ComputedRouteSummary | null;
  simulationRunId: number;
  isSimulationPaused: boolean;
  onTelemetryUpdate: (telemetry: LiveDriverTelemetry) => void;
}

interface PathSegmentData {
  points: google.maps.LatLng[];
  cumulativeMeters: number[];
  totalMeters: number;
}

function buildPathData(
  path: google.maps.LatLng[],
  spherical: typeof google.maps.geometry.spherical,
): PathSegmentData {
  const cumulativeMeters: number[] = [0];
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const segLen = spherical.computeDistanceBetween(path[i], path[i + 1]);
    total += segLen;
    cumulativeMeters.push(total);
  }
  return { points: path, cumulativeMeters, totalMeters: total };
}

function samplePathAtFraction(
  data: PathSegmentData,
  fraction: number,
  spherical: typeof google.maps.geometry.spherical,
): { position: LatLngLiteral; heading: number } {
  if (data.points.length === 0) {
    return { position: INITIAL_LA_CENTER, heading: 0 };
  }
  if (data.points.length === 1 || data.totalMeters <= 0) {
    return {
      position: {
        lat: data.points[0].lat(),
        lng: data.points[0].lng(),
      },
      heading: 0,
    };
  }

  const clamped = Math.max(0, Math.min(1, fraction));
  const targetDist = clamped * data.totalMeters;

  let idx = 0;
  while (
    idx < data.cumulativeMeters.length - 2 &&
    data.cumulativeMeters[idx + 1] < targetDist
  ) {
    idx++;
  }

  const startDist = data.cumulativeMeters[idx];
  const endDist = data.cumulativeMeters[idx + 1];
  const segLen = Math.max(0.001, endDist - startDist);
  const segFrac = Math.max(0, Math.min(1, (targetDist - startDist) / segLen));

  const pA = data.points[idx];
  const pB = data.points[idx + 1];
  const interp = spherical.interpolate(pA, pB, segFrac);
  const heading = spherical.computeHeading(pA, pB);

  return {
    position: { lat: interp.lat(), lng: interp.lng() },
    heading,
  };
}

function createDriverBadgeElement(): {
  root: HTMLDivElement;
  rotator: HTMLDivElement;
} {
  const root = document.createElement('div');
  root.className = 'live-driver-marker';

  const pulse = document.createElement('div');
  pulse.className = 'live-driver-pulse';
  root.appendChild(pulse);

  const puck = document.createElement('div');
  puck.className = 'live-driver-puck';

  const rotator = document.createElement('div');
  rotator.className = 'live-driver-rotator';

  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '22');
  svg.setAttribute('height', '22');
  svg.setAttribute('aria-hidden', 'true');

  // Top-down sleek vehicle arrow/car silhouette pointing North (0 deg)
  const bodyPath = document.createElementNS(svgNs, 'path');
  bodyPath.setAttribute(
    'd',
    'M12 2L17 7.5V18.5C17 19.88 15.88 21 14.5 21H9.5C8.12 21 7 19.88 7 18.5V7.5L12 2Z',
  );
  bodyPath.setAttribute('fill', '#ffffff');

  const windshield = document.createElementNS(svgNs, 'path');
  windshield.setAttribute('d', 'M9 8.5L12 5.5L15 8.5L14.2 11H9.8L9 8.5Z');
  windshield.setAttribute('fill', '#0f172a');

  svg.appendChild(bodyPath);
  svg.appendChild(windshield);
  rotator.appendChild(svg);
  puck.appendChild(rotator);
  root.appendChild(puck);

  return { root, rotator };
}

export function RideshareMap({
  pickup,
  dropoff,
  fastestRoute,
  ecoRoute,
  selectedRouteKey,
  isSamePhysicalRoute,
  candidateDrivers,
  driverMatrix,
  dispatchedDriver,
  approachRoute,
  simulationRunId,
  isSimulationPaused,
  onTelemetryUpdate,
}: RideshareMapProps) {
  const mapElementRef = useRef<google.maps.MapElement>(null);
  const mapsLib = useMapsLibrary('maps');
  const markerLib = useMapsLibrary('marker');
  const geometryLib = useMapsLibrary('geometry');
  const coreLib = useMapsLibrary('core');

  const fastestPolylineRef = useRef<google.maps.Polyline | null>(null);
  const ecoPolylineRef = useRef<google.maps.Polyline | null>(null);
  const approachPolylineRef = useRef<google.maps.Polyline | null>(null);
  const driverMarkerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(
    null,
  );
  const driverRotatorRef = useRef<HTMLDivElement | null>(null);

  const onTelemetryUpdateRef = useRef(onTelemetryUpdate);
  useEffect(() => {
    onTelemetryUpdateRef.current = onTelemetryUpdate;
  }, [onTelemetryUpdate]);

  const pausedRef = useRef(isSimulationPaused);
  useEffect(() => {
    pausedRef.current = isSimulationPaused;
  }, [isSimulationPaused]);

  const activeTripRoute =
    selectedRouteKey === 'eco' && ecoRoute ? ecoRoute : fastestRoute;

  // Render & style polylines + fit map bounds whenever routes/pins change
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap || !mapsLib || !geometryLib || !coreLib) return;

    // Clean up existing polylines
    fastestPolylineRef.current?.setMap(null);
    ecoPolylineRef.current?.setMap(null);
    approachPolylineRef.current?.setMap(null);
    fastestPolylineRef.current = null;
    ecoPolylineRef.current = null;
    approachPolylineRef.current = null;

    const bounds = new coreLib.LatLngBounds();
    let hasBoundsPoints = false;

    if (pickup) {
      bounds.extend(pickup.location);
      hasBoundsPoints = true;
    }
    if (dropoff) {
      bounds.extend(dropoff.location);
      hasBoundsPoints = true;
    }

    // Draw fastest route polyline
    if (fastestRoute?.encodedPolyline) {
      const path = geometryLib.encoding.decodePath(fastestRoute.encodedPolyline);
      path.forEach((pt) => bounds.extend(pt));
      hasBoundsPoints = true;

      const isActive = selectedRouteKey === 'fastest';
      fastestPolylineRef.current = new mapsLib.Polyline({
        map: innerMap,
        path,
        strokeColor: isActive ? '#2563eb' : '#93c5fd',
        strokeOpacity: isActive ? 0.95 : 0.7,
        strokeWeight: isActive ? 6 : 4,
        zIndex: isActive ? 30 : 15,
      });
    }

    // Draw eco-friendly route polyline
    if (ecoRoute?.encodedPolyline) {
      const path = geometryLib.encoding.decodePath(ecoRoute.encodedPolyline);
      path.forEach((pt) => bounds.extend(pt));
      hasBoundsPoints = true;

      const isActive = selectedRouteKey === 'eco';
      // If both routes share identical geometry and fastest is active, keep eco subtly visible as dashed green border
      if (isSamePhysicalRoute && !isActive) {
        ecoPolylineRef.current = new mapsLib.Polyline({
          map: innerMap,
          path,
          strokeOpacity: 0,
          icons: [
            {
              icon: {
                path: 'M 0,-1 0,1',
                strokeOpacity: 0.9,
                strokeColor: '#059669',
                scale: 3,
              },
              offset: '0',
              repeat: '16px',
            },
          ],
          zIndex: 32,
        });
      } else {
        ecoPolylineRef.current = new mapsLib.Polyline({
          map: innerMap,
          path,
          strokeColor: isActive ? '#059669' : '#34d399',
          strokeOpacity: isActive ? 0.96 : 0.78,
          strokeWeight: isActive ? 6 : 4.5,
          zIndex: isActive ? 31 : 20,
        });
      }
    }

    // Draw dispatched driver approach polyline (driver -> pickup)
    if (approachRoute?.encodedPolyline) {
      const path = geometryLib.encoding.decodePath(approachRoute.encodedPolyline);
      path.forEach((pt) => bounds.extend(pt));
      hasBoundsPoints = true;

      approachPolylineRef.current = new mapsLib.Polyline({
        map: innerMap,
        path,
        strokeColor: '#7c3aed',
        strokeOpacity: 0.25,
        strokeWeight: 4,
        icons: [
          {
            icon: {
              path: 'M 0,-1 0,1',
              strokeOpacity: 0.95,
              strokeColor: '#7c3aed',
              scale: 3,
            },
            offset: '0',
            repeat: '14px',
          },
        ],
        zIndex: 35,
      });
    }

    if (hasBoundsPoints) {
      innerMap.fitBounds(bounds, { top: 48, right: 48, bottom: 92, left: 48 });
    }

    return () => {
      fastestPolylineRef.current?.setMap(null);
      ecoPolylineRef.current?.setMap(null);
      approachPolylineRef.current?.setMap(null);
    };
  }, [
    mapsLib,
    geometryLib,
    coreLib,
    pickup,
    dropoff,
    fastestRoute,
    ecoRoute,
    approachRoute,
    selectedRouteKey,
    isSamePhysicalRoute,
  ]);

  // Smooth 60fps driver AdvancedMarkerElement animation along approach + trip polylines
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (
      !innerMap ||
      !markerLib ||
      !geometryLib ||
      !dispatchedDriver ||
      !approachRoute?.encodedPolyline ||
      !activeTripRoute?.encodedPolyline ||
      simulationRunId === 0
    ) {
      return;
    }

    const approachRaw = geometryLib.encoding.decodePath(
      approachRoute.encodedPolyline,
    );
    const tripRaw = geometryLib.encoding.decodePath(
      activeTripRoute.encodedPolyline,
    );

    const approachData = buildPathData(approachRaw, geometryLib.spherical);
    const tripData = buildPathData(tripRaw, geometryLib.spherical);

    if (!driverMarkerRef.current) {
      const { root, rotator } = createDriverBadgeElement();
      driverRotatorRef.current = rotator;
      driverMarkerRef.current = new markerLib.AdvancedMarkerElement({
        map: innerMap,
        position: dispatchedDriver.location,
        content: root,
        title: `${dispatchedDriver.name} · ${dispatchedDriver.vehicleModel}`,
        zIndex: 100,
      });
    } else {
      driverMarkerRef.current.map = innerMap;
      driverMarkerRef.current.position = dispatchedDriver.location;
      driverMarkerRef.current.title = `${dispatchedDriver.name} · ${dispatchedDriver.vehicleModel}`;
    }

    // Scaled simulation durations so user sees smooth pickup & full trip progress cleanly
    const simApproachMs =
      Math.min(16, Math.max(8, (approachRoute.durationSeconds || 240) / 25)) *
      1000;
    const simBoardingMs = 1800;
    const simTripMs =
      Math.min(34, Math.max(16, (activeTripRoute.durationSeconds || 1200) / 45)) *
      1000;

    let elapsedMs = 0;
    let lastTimestamp: number | null = null;
    let lastUiReportMs = -1000;
    let rafId = 0;
    let cancelled = false;

    const tick = (now: number) => {
      if (cancelled) return;

      if (lastTimestamp !== null && !pausedRef.current) {
        const dt = Math.min(100, now - lastTimestamp);
        elapsedMs += dt;
      }
      lastTimestamp = now;

      let telemetry: LiveDriverTelemetry;

      if (elapsedMs < simApproachMs) {
        const frac = elapsedMs / simApproachMs;
        const { position, heading } = samplePathAtFraction(
          approachData,
          frac,
          geometryLib.spherical,
        );
        driverMarkerRef.current!.position = position;
        if (driverRotatorRef.current) {
          driverRotatorRef.current.style.transform = `rotate(${heading}deg)`;
        }

        const remainingEtaSeconds = Math.max(
          1,
          Math.round(approachRoute.durationSeconds * (1 - frac)),
        );
        const remainingDistanceMeters = Math.max(
          0,
          Math.round(approachRoute.distanceMeters * (1 - frac)),
        );

        telemetry = {
          phase: 'EN_ROUTE_TO_PICKUP',
          statusLabel: 'En route to pickup',
          remainingEtaSeconds,
          remainingDistanceMeters,
          progressPercent: Math.round(frac * 100),
          currentHeading: heading,
        };
      } else if (elapsedMs < simApproachMs + simBoardingMs) {
        const pickupPos = pickup?.location ?? dispatchedDriver.location;
        driverMarkerRef.current!.position = pickupPos;
        telemetry = {
          phase: 'ARRIVING_AT_PICKUP',
          statusLabel: 'Arrived at pickup · Boarding',
          remainingEtaSeconds: activeTripRoute.durationSeconds,
          remainingDistanceMeters: activeTripRoute.distanceMeters,
          progressPercent: 100,
          currentHeading: 0,
        };
      } else if (elapsedMs < simApproachMs + simBoardingMs + simTripMs) {
        const tripElapsed = elapsedMs - simApproachMs - simBoardingMs;
        const frac = tripElapsed / simTripMs;
        const { position, heading } = samplePathAtFraction(
          tripData,
          frac,
          geometryLib.spherical,
        );
        driverMarkerRef.current!.position = position;
        if (driverRotatorRef.current) {
          driverRotatorRef.current.style.transform = `rotate(${heading}deg)`;
        }

        const remainingEtaSeconds = Math.max(
          1,
          Math.round(activeTripRoute.durationSeconds * (1 - frac)),
        );
        const remainingDistanceMeters = Math.max(
          0,
          Math.round(activeTripRoute.distanceMeters * (1 - frac)),
        );

        telemetry = {
          phase: 'TRIP_IN_PROGRESS',
          statusLabel: 'Trip in progress to drop-off',
          remainingEtaSeconds,
          remainingDistanceMeters,
          progressPercent: Math.round(frac * 100),
          currentHeading: heading,
        };
      } else {
        const endPos = dropoff?.location ?? pickup?.location ?? dispatchedDriver.location;
        driverMarkerRef.current!.position = endPos;
        telemetry = {
          phase: 'ARRIVED_AT_DROPOFF',
          statusLabel: 'Arrived at drop-off',
          remainingEtaSeconds: 0,
          remainingDistanceMeters: 0,
          progressPercent: 100,
          currentHeading: 0,
        };
      }

      if (
        now - lastUiReportMs >= 200 ||
        telemetry.phase === 'ARRIVED_AT_DROPOFF'
      ) {
        lastUiReportMs = now;
        onTelemetryUpdateRef.current(telemetry);
      }

      if (telemetry.phase !== 'ARRIVED_AT_DROPOFF') {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [
    markerLib,
    geometryLib,
    dispatchedDriver,
    approachRoute,
    activeTripRoute,
    pickup,
    dropoff,
    simulationRunId,
  ]);

  // Cleanup driver marker on unmount
  useEffect(() => {
    return () => {
      if (driverMarkerRef.current) {
        driverMarkerRef.current.map = null;
        driverMarkerRef.current = null;
      }
    };
  }, []);

  const matrixByDriverId = new Map(
    driverMatrix.map((entry) => [entry.driverId, entry]),
  );

  return (
    <div className="map-pane" data-testid="rideshare-map">
      <gmp-map
        ref={mapElementRef}
        mapId="DEMO_MAP_ID"
        center={INITIAL_LA_CENTER}
        zoom={INITIAL_LA_ZOOM}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={{
          width: '100%',
          height: '100%',
          minHeight: '560px',
          display: 'block',
        }}
      >
        {pickup ? (
          <gmp-advanced-marker
            position={pickup.location}
            title={`Pickup: ${pickup.displayName}`}
          >
            <div className="map-pin map-pin-pickup">
              <span className="map-pin-letter">A</span>
              <span className="map-pin-label">Pickup</span>
            </div>
          </gmp-advanced-marker>
        ) : null}

        {dropoff ? (
          <gmp-advanced-marker
            position={dropoff.location}
            title={`Drop-off: ${dropoff.displayName}`}
          >
            <div className="map-pin map-pin-dropoff">
              <span className="map-pin-letter">B</span>
              <span className="map-pin-label">Drop-off</span>
            </div>
          </gmp-advanced-marker>
        ) : null}

        {candidateDrivers
          .filter((drv) => drv.id !== dispatchedDriver?.id)
          .map((drv) => {
            const eta = matrixByDriverId.get(drv.id);
            return (
              <gmp-advanced-marker
                key={drv.id}
                position={drv.location}
                title={`${drv.name} · ${drv.vehicleModel}`}
              >
                <div className="candidate-car-chip">
                  <span className="candidate-car-dot" />
                  <span>
                    {drv.emissionType === 'ELECTRIC' ? 'EV' : 'Hybrid'}
                    {eta ? ` · ${eta.etaMinutes}m` : ''}
                  </span>
                </div>
              </gmp-advanced-marker>
            );
          })}
      </gmp-map>

      <div className="map-route-legend" data-testid="map-route-legend">
        <div className="legend-item">
          <span className="legend-line legend-line-fastest" />
          <span>Fastest Route</span>
        </div>
        <div className="legend-item">
          <span className="legend-line legend-line-eco" />
          <span>Eco-Friendly Route</span>
        </div>
        <div className="legend-item">
          <span className="legend-line legend-line-approach" />
          <span>Driver Pickup</span>
        </div>
        <div className="legend-item">
          <span className="legend-dot legend-dot-pickup" />
          <span>Pickup (A)</span>
        </div>
        <div className="legend-item">
          <span className="legend-dot legend-dot-dropoff" />
          <span>Drop-off (B)</span>
        </div>
        <div className="legend-item">
          <span className="legend-dot legend-dot-driver" />
          <span>Live Driver</span>
        </div>
      </div>
    </div>
  );
}
