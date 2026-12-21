import { useEffect, useRef } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Home, Navigation2, Store } from 'lucide-react';
import {
  CHICAGO_DELIVERY_ZONE_POLYGON,
  KITCHEN_HUB,
  MAP_ID,
  USAGE_ATTRIBUTION_ID,
} from '../constants/chicagoDelivery';
import type {
  ComputedDeliveryRoute,
  CourierState,
  DeliveryTierInfo,
  ValidationVerdictSummary,
  ZoneEligibilityResult,
} from '../types/delivery';
import { formatCurrencyUsd, formatStageLabel } from '../utils/geo';

interface LiveTrackingMapProps {
  verdict: ValidationVerdictSummary | null;
  route: ComputedDeliveryRoute | null;
  tier: DeliveryTierInfo | null;
  eligibility: ZoneEligibilityResult;
  courier: CourierState;
}

function ZoneAndRouteOverlays({
  verdict,
  route,
  eligibility,
}: {
  verdict: ValidationVerdictSummary | null;
  route: ComputedDeliveryRoute | null;
  eligibility: ZoneEligibilityResult;
}) {
  const map = useMap();
  const mapsLibrary = useMapsLibrary('maps');
  const coreLibrary = useMapsLibrary('core');

  const polygonRef = useRef<google.maps.Polygon | null>(null);
  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const lastFittedKeyRef = useRef<string>('');

  useEffect(() => {
    if (!map || !mapsLibrary) return;

    const polygon = new mapsLibrary.Polygon({
      paths: CHICAGO_DELIVERY_ZONE_POLYGON,
      strokeColor: '#0d9488',
      strokeOpacity: 0.85,
      strokeWeight: 2,
      fillColor: '#14b8a6',
      fillOpacity: 0.1,
      clickable: false,
      map,
    });
    polygonRef.current = polygon;

    return () => {
      polygon.setMap(null);
      polygonRef.current = null;
    };
  }, [map, mapsLibrary]);

  useEffect(() => {
    if (!polygonRef.current) return;
    polygonRef.current.setOptions({
      strokeColor: eligibility.insidePolygon ? '#0d9488' : '#d97706',
      fillColor: eligibility.insidePolygon ? '#14b8a6' : '#f59e0b',
      fillOpacity: eligibility.insidePolygon ? 0.1 : 0.08,
    });
  }, [eligibility.insidePolygon]);

  useEffect(() => {
    if (!map || !mapsLibrary) return;

    if (!polylineRef.current) {
      polylineRef.current = new mapsLibrary.Polyline({
        path: [],
        geodesic: true,
        strokeColor: '#2563eb',
        strokeOpacity: 0.92,
        strokeWeight: 5,
        map,
      });
    }

    const polyline = polylineRef.current;
    if (route && route.path.length > 0) {
      polyline.setPath(route.path);
      polyline.setOptions({
        strokeColor: eligibility.eligible ? '#2563eb' : '#dc2626',
        strokeOpacity: eligibility.eligible ? 0.92 : 0.72,
        strokeWeight: eligibility.eligible ? 5 : 4,
      });
      polyline.setMap(map);
    } else {
      polyline.setMap(null);
    }
  }, [map, mapsLibrary, route, eligibility.eligible]);

  useEffect(() => {
    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!map || !coreLibrary || !verdict) return;
    const fitKey = `${verdict.location.lat.toFixed(5)},${verdict.location.lng.toFixed(5)}:${route?.distanceMeters ?? 0}`;
    if (lastFittedKeyRef.current === fitKey) return;
    lastFittedKeyRef.current = fitKey;

    const bounds = new coreLibrary.LatLngBounds();
    bounds.extend(KITCHEN_HUB.location);
    bounds.extend(verdict.location);
    if (route) {
      for (const pt of route.path) {
        bounds.extend(pt);
      }
    }
    map.fitBounds(bounds, { top: 72, right: 48, bottom: 72, left: 48 });
  }, [map, coreLibrary, verdict, route]);

  return null;
}

export function LiveTrackingMap({
  verdict,
  route,
  tier,
  eligibility,
  courier,
}: LiveTrackingMapProps) {
  return (
    <div data-testid="live-tracking-map" className="map-canvas-shell">
      <GoogleMap
        defaultCenter={KITCHEN_HUB.location}
        defaultZoom={13}
        mapId={MAP_ID}
        internalUsageAttributionIds={[USAGE_ATTRIBUTION_ID]}
        gestureHandling="greedy"
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={true}
        style={{ width: '100%', height: '100%' }}
      >
        <ZoneAndRouteOverlays
          verdict={verdict}
          route={route}
          eligibility={eligibility}
        />

        <AdvancedMarker
          position={KITCHEN_HUB.location}
          title={`${KITCHEN_HUB.name} (${KITCHEN_HUB.address})`}
          zIndex={30}
        >
          <div className="map-pin pin-kitchen">
            <div className="pin-icon-wrap">
              <Store size={15} />
            </div>
            <span className="pin-label">Fulton Market Kitchen</span>
          </div>
        </AdvancedMarker>

        {verdict && (
          <AdvancedMarker
            position={verdict.location}
            title={`Drop-off: ${verdict.formattedAddress}`}
            zIndex={35}
          >
            <div
              className={`map-pin ${
                eligibility.eligible ? 'pin-customer' : 'pin-customer-ineligible'
              }`}
            >
              <div className="pin-icon-wrap">
                <Home size={15} />
              </div>
              <span className="pin-label">
                {eligibility.eligible ? 'Customer Drop-Off' : 'Outside Zone'}
              </span>
            </div>
          </AdvancedMarker>
        )}

        {route && eligibility.eligible && (
          <AdvancedMarker
            position={courier.position}
            title={`Live Courier — ${formatStageLabel(courier.stage)}`}
            zIndex={50}
          >
            <div
              className={`courier-marker ${
                courier.isRunning ? 'courier-marker-moving' : ''
              }`}
            >
              {courier.isRunning && <span className="courier-pulse" />}
              <div
                className="courier-badge"
                style={{
                  transform: `rotate(${Math.round(courier.headingDeg)}deg)`,
                }}
              >
                <Navigation2 size={16} fill="currentColor" />
              </div>
              <span className="courier-tag">
                {courier.stage === 'delivered'
                  ? 'Delivered'
                  : courier.isRunning
                    ? `${courier.remainingMinutes} min`
                    : 'Courier'}
              </span>
            </div>
          </AdvancedMarker>
        )}
      </GoogleMap>

      <div className="map-floating-hud">
        <div className="hud-card">
          <div className="hud-row">
            <span className="hud-eyebrow">Live Dispatch Telemetry</span>
            <span
              className={`hud-pill ${
                eligibility.eligible ? 'hud-pill-ok' : 'hud-pill-warn'
              }`}
            >
              {eligibility.eligible ? 'Zone Eligible' : 'Out of Zone'}
            </span>
          </div>
          <div className="hud-metrics">
            <div>
              <span className="hud-metric-label">ETA</span>
              <strong className="hud-metric-val">
                {route ? `${courier.remainingMinutes} min` : '—'}
              </strong>
            </div>
            <div>
              <span className="hud-metric-label">Distance</span>
              <strong className="hud-metric-val">
                {route ? `${route.distanceKm.toFixed(2)} km` : '—'}
              </strong>
            </div>
            <div>
              <span className="hud-metric-label">Fee</span>
              <strong className="hud-metric-val">
                {eligibility.eligible && tier?.feeUsd !== null && tier?.feeUsd !== undefined
                  ? formatCurrencyUsd(tier.feeUsd)
                  : 'N/A'}
              </strong>
            </div>
          </div>
        </div>
      </div>

      <div className="map-legend">
        <span className="legend-item">
          <span className="legend-swatch swatch-zone" />
          8 km Delivery Zone Polygon
        </span>
        <span className="legend-item">
          <span className="legend-swatch swatch-route" />
          Routes API Polyline
        </span>
        <span className="legend-item">
          <span className="legend-swatch swatch-kitchen" />
          Kitchen Hub
        </span>
        <span className="legend-item">
          <span className="legend-swatch swatch-courier" />
          Live Courier
        </span>
      </div>
    </div>
  );
}
