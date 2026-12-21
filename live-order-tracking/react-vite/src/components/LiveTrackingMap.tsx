import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import {
  ATTRIBUTION_IDS,
  DELIVERY_ZONE_POLYGON,
  INITIAL_CENTER,
  INITIAL_ZOOM,
  KITCHEN_HUB,
} from '../config/delivery';
import type {
  AddressValidationSummary,
  CourierProgress,
  RouteEvaluation,
} from '../types/delivery';

interface LiveTrackingMapProps {
  validationSummary: AddressValidationSummary | null;
  routeEvaluation: RouteEvaluation | null;
  courierProgress: CourierProgress;
  initialCourierPosition: google.maps.LatLngLiteral;
  courierMarkerRef: RefObject<google.maps.marker.AdvancedMarkerElement | null>;
}

export function LiveTrackingMap({
  validationSummary,
  routeEvaluation,
  courierProgress,
  initialCourierPosition,
  courierMarkerRef,
}: LiveTrackingMapProps) {
  const mapRef = useRef<google.maps.MapElement>(null);
  const zonePolygonRef = useRef<google.maps.Polygon | null>(null);
  const routePolylineRef = useRef<google.maps.Polyline | null>(null);
  const routeOutlineRef = useRef<google.maps.Polyline | null>(null);

  const { LatLngBounds } = useMapsLibrary('core');

  const dropOffLat = validationSummary?.location?.lat ?? null;
  const dropOffLng = validationSummary?.location?.lng ?? null;

  const dropOffPosition = useMemo<google.maps.LatLngLiteral | null>(() => {
    if (dropOffLat === null || dropOffLng === null) return null;
    return { lat: dropOffLat, lng: dropOffLng };
  }, [dropOffLat, dropOffLng]);

  // Attach Chicago delivery zone Polygon once innerMap is ready
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    const polygon = new google.maps.Polygon({
      paths: DELIVERY_ZONE_POLYGON,
      strokeColor: '#0F766E',
      strokeOpacity: 0.85,
      strokeWeight: 2,
      fillColor: '#14B8A6',
      fillOpacity: 0.11,
      clickable: false,
      map: innerMap,
    });
    zonePolygonRef.current = polygon;

    return () => {
      polygon.setMap(null);
      zonePolygonRef.current = null;
    };
  }, []);

  // Update Route Polyline & fit viewport bounds whenever routeEvaluation changes
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    if (routePolylineRef.current) {
      routePolylineRef.current.setMap(null);
      routePolylineRef.current = null;
    }
    if (routeOutlineRef.current) {
      routeOutlineRef.current.setMap(null);
      routeOutlineRef.current = null;
    }

    if (!routeEvaluation || routeEvaluation.path.length < 2) {
      return;
    }

    const strokeColor = routeEvaluation.isEligible ? '#2563EB' : '#DC2626';
    const outlineColor = routeEvaluation.isEligible ? '#1E3A8A' : '#7F1D1D';

    const outline = new google.maps.Polyline({
      path: routeEvaluation.path,
      strokeColor: outlineColor,
      strokeOpacity: 0.4,
      strokeWeight: 8,
      zIndex: 4,
      map: innerMap,
    });
    routeOutlineRef.current = outline;

    const polyline = new google.maps.Polyline({
      path: routeEvaluation.path,
      strokeColor,
      strokeOpacity: 0.95,
      strokeWeight: 5,
      zIndex: 5,
      map: innerMap,
    });
    routePolylineRef.current = polyline;

    const bounds = new LatLngBounds();
    bounds.extend(KITCHEN_HUB.location);
    for (const point of routeEvaluation.path) {
      bounds.extend(point);
    }
    if (dropOffLat !== null && dropOffLng !== null) {
      bounds.extend({ lat: dropOffLat, lng: dropOffLng });
    }
    innerMap.fitBounds(bounds, { top: 68, right: 48, bottom: 72, left: 48 });

    return () => {
      outline.setMap(null);
      polyline.setMap(null);
    };
  }, [LatLngBounds, dropOffLat, dropOffLng, routeEvaluation]);

  return (
    <div className="map-stage">
      <gmp-map
        id="live-tracking-map"
        ref={mapRef}
        mapId="DEMO_MAP_ID"
        center={INITIAL_CENTER}
        zoom={INITIAL_ZOOM}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={{ height: '100%', width: '100%' }}
      >
        <gmp-advanced-marker
          position={KITCHEN_HUB.location}
          title={KITCHEN_HUB.name}
          zIndex={20}
        >
          <div className="map-pin map-pin--kitchen">
            <span className="map-pin__icon" aria-hidden="true">
              🍳
            </span>
            <span className="map-pin__label">Fulton Hub</span>
          </div>
        </gmp-advanced-marker>

        {dropOffPosition ? (
          <gmp-advanced-marker
            position={dropOffPosition}
            title={validationSummary?.formattedAddress ?? 'Customer Drop-Off'}
            zIndex={25}
          >
            <div
              className={`map-pin ${
                routeEvaluation?.isEligible
                  ? 'map-pin--customer'
                  : 'map-pin--ineligible'
              }`}
            >
              <span className="map-pin__icon" aria-hidden="true">
                📍
              </span>
              <span className="map-pin__label">Drop-Off</span>
            </div>
          </gmp-advanced-marker>
        ) : null}

        {routeEvaluation?.isEligible ? (
          <gmp-advanced-marker
            ref={courierMarkerRef}
            position={initialCourierPosition}
            title="Live Delivery Courier"
            zIndex={35}
          >
            <div className="map-pin map-pin--courier">
              <span className="map-pin__icon" aria-hidden="true">
                🛵
              </span>
              <span className="map-pin__label">
                Courier {Math.round(courierProgress.fraction * 100)}%
              </span>
            </div>
          </gmp-advanced-marker>
        ) : null}
      </gmp-map>

      <div className="map-hud">
        <div className="map-hud__badge">
          <span className="map-hud__label">Live ETA</span>
          <strong className="map-hud__value">
            {routeEvaluation
              ? routeEvaluation.isEligible
                ? courierProgress.status === 'delivered'
                  ? 'Arrived'
                  : `${courierProgress.remainingMinutes} min`
                : 'Out of Zone'
              : 'Calculating'}
          </strong>
        </div>
        <div className="map-hud__badge">
          <span className="map-hud__label">Delivery Fee</span>
          <strong className="map-hud__value">
            {routeEvaluation?.deliveryFeeUsd != null
              ? `$${routeEvaluation.deliveryFeeUsd.toFixed(2)}`
              : '—'}
          </strong>
        </div>
      </div>

      <div className="map-legend" aria-label="Map Legend">
        <span className="legend-item">
          <i className="legend-swatch legend-swatch--zone" /> Chicago Delivery Zone
        </span>
        <span className="legend-item">
          <i className="legend-swatch legend-swatch--route" /> Routes API Polyline
        </span>
        <span className="legend-item">
          <i className="legend-swatch legend-swatch--kitchen" /> Kitchen Hub
        </span>
        <span className="legend-item">
          <i className="legend-swatch legend-swatch--courier" /> Live Courier
        </span>
      </div>
    </div>
  );
}
