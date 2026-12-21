import React, { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { MapPin, Stethoscope } from 'lucide-react';
import type {
  LatLngPoint,
  OriginLocation,
  RouteSummary,
  TravelModeKey,
  VenueDetails,
  ViewMode,
} from '../types/storefront';
import { DEFAULT_CLINIC_CENTER } from '../hooks/useClinicVenue';
import { StreetViewPanel } from './StreetViewPanel';

interface StorefrontMapPaneProps {
  venue: VenueDetails | null;
  clinicLocation: LatLngPoint;
  origin: OriginLocation;
  travelMode: TravelModeKey;
  routeSummary: RouteSummary | null;
  showCoverage: boolean;
  viewMode: ViewMode;
  hasApiKey: boolean;
}

const ROUTE_STROKE_COLORS: Record<TravelModeKey, string> = {
  DRIVING: '#0f766e',
  TRANSIT: '#4338ca',
  WALKING: '#059669',
};

const MapOverlaysController: React.FC<{
  clinicLocation: LatLngPoint;
  originLocation: LatLngPoint;
  travelMode: TravelModeKey;
  routeSummary: RouteSummary | null;
  showCoverage: boolean;
  viewMode: ViewMode;
}> = ({
  clinicLocation,
  originLocation,
  travelMode,
  routeSummary,
  showCoverage,
  viewMode,
}) => {
  const map = useMap();
  const mapsLibrary = useMapsLibrary('maps');
  const coreLibrary = useMapsLibrary('core');

  const circleRef = useRef<google.maps.Circle | null>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  const clinicLat = clinicLocation.lat;
  const clinicLng = clinicLocation.lng;
  const originLat = originLocation.lat;
  const originLng = originLocation.lng;

  // Manage 3.5 km home-visit coverage Circle overlay
  useEffect(() => {
    if (!map || !mapsLibrary) {
      return;
    }

    if (!circleRef.current) {
      circleRef.current = new mapsLibrary.Circle({
        center: { lat: clinicLat, lng: clinicLng },
        radius: 3500,
        strokeColor: '#0f766e',
        strokeOpacity: 0.85,
        strokeWeight: 2,
        fillColor: '#0f766e',
        fillOpacity: 0.1,
        clickable: false,
      });
    } else {
      circleRef.current.setCenter({ lat: clinicLat, lng: clinicLng });
    }

    circleRef.current.setMap(showCoverage ? map : null);
  }, [map, mapsLibrary, clinicLat, clinicLng, showCoverage]);

  useEffect(() => {
    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
    };
  }, []);

  // Manage active route Polyline[] created via Route.createPolylines()
  useEffect(() => {
    for (const polyline of polylinesRef.current) {
      polyline.setMap(null);
    }
    polylinesRef.current = [];

    if (!map || !coreLibrary || !routeSummary?.route) {
      return;
    }

    const strokeColor = ROUTE_STROKE_COLORS[travelMode];
    const polylines = routeSummary.route.createPolylines({
      polylineOptions: (defaults) => ({
        ...defaults,
        strokeColor:
          travelMode === 'TRANSIT' && defaults.strokeColor
            ? defaults.strokeColor
            : strokeColor,
        strokeOpacity: 0.92,
        strokeWeight: travelMode === 'WALKING' ? 4 : 5,
      }),
    });

    for (const polyline of polylines) {
      polyline.setMap(map);
    }
    polylinesRef.current = polylines;

    // Fit map viewport cleanly to origin, clinic, and route path
    const bounds = new coreLibrary.LatLngBounds();
    bounds.extend({ lat: clinicLat, lng: clinicLng });
    bounds.extend({ lat: originLat, lng: originLng });
    if (routeSummary.route.path) {
      for (const point of routeSummary.route.path) {
        bounds.extend({ lat: point.lat, lng: point.lng });
      }
    }
    map.fitBounds(bounds, { top: 48, right: 48, bottom: 64, left: 48 });

    return () => {
      for (const polyline of polylinesRef.current) {
        polyline.setMap(null);
      }
      polylinesRef.current = [];
    };
  }, [map, coreLibrary, routeSummary, travelMode, clinicLat, clinicLng, originLat, originLng]);

  // Trigger map resize when toggling split view
  useEffect(() => {
    if (!map || viewMode === 'street-view') {
      return;
    }
    const timer = window.setTimeout(() => {
      google.maps.event.trigger(map, 'resize');
    }, 60);
    return () => {
      window.clearTimeout(timer);
    };
  }, [map, viewMode]);

  return null;
};

export const StorefrontMapPane: React.FC<StorefrontMapPaneProps> = ({
  venue,
  clinicLocation,
  origin,
  travelMode,
  routeSummary,
  showCoverage,
  viewMode,
  hasApiKey,
}) => {
  const [clinicMarkerRef, clinicMarker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState<boolean>(false);

  const clinicName = venue?.displayName ?? '450 Sutter Dental';

  if (!hasApiKey) {
    return (
      <div className="map-column">
        <div className="map-pane" data-testid="map-container">
          <div className="missing-key-overlay">
            <div className="missing-key-card">
              <h2>Google Maps API Key Required</h2>
              <p>
                Add <code>VITE_GOOGLE_MAPS_API_KEY</code> to <code>.env.local</code> to render
                the interactive San Francisco clinic map, branded Advanced Markers, 3.5 km
                home-visit coverage overlay, Street View entrance preview, and live routes.
              </p>
              <ol>
                <li>
                  Get a free zero-billing Maps Demo Key at{' '}
                  <a
                    href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    mapsplatform.google.com/maps-demo-key
                  </a>
                </li>
                <li>
                  Copy <code>.env.example</code> to <code>.env.local</code> and set{' '}
                  <code>VITE_GOOGLE_MAPS_API_KEY</code>.
                </li>
                <li>Restart the Vite dev or preview server.</li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="map-column">
      <div
        className={viewMode === 'street-view' ? 'map-pane map-pane--hidden' : 'map-pane'}
        data-testid="map-container"
      >
        <GoogleMap
          style={{ width: '100%', height: '100%' }}
          defaultCenter={DEFAULT_CLINIC_CENTER}
          defaultZoom={13}
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
        >
          <AdvancedMarker
            ref={clinicMarkerRef}
            position={clinicLocation}
            title={clinicName}
            zIndex={20}
            onClick={() => setInfoOpen((prev) => !prev)}
          >
            <div className="clinic-marker-pin">
              <Stethoscope size={14} />
              <span>{clinicName}</span>
            </div>
          </AdvancedMarker>

          {infoOpen && clinicMarker ? (
            <InfoWindow anchor={clinicMarker} onCloseClick={() => setInfoOpen(false)}>
              <div style={{ maxWidth: 230, fontFamily: 'inherit' }}>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>
                  {clinicName}
                </div>
                <div style={{ fontSize: 12, color: '#41555e', marginBottom: 4 }}>
                  {venue?.formattedAddress ?? '450 Sutter St, San Francisco, CA'}
                </div>
                {venue?.rating != null ? (
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#0f766e' }}>
                    {venue.rating.toFixed(1)} ★ ({venue.userRatingCount ?? 0} reviews) ·{' '}
                    {venue.openNowLabel}
                  </div>
                ) : null}
              </div>
            </InfoWindow>
          ) : null}

          <AdvancedMarker
            position={origin.location}
            title={`Origin: ${origin.label}`}
            zIndex={15}
          >
            <div className="origin-marker-pin">
              <MapPin size={12} />
              <span>Origin</span>
            </div>
          </AdvancedMarker>

          <MapOverlaysController
            clinicLocation={clinicLocation}
            originLocation={origin.location}
            travelMode={travelMode}
            routeSummary={routeSummary}
            showCoverage={showCoverage}
            viewMode={viewMode}
          />
        </GoogleMap>

        {viewMode !== 'street-view' ? (
          <div className="map-legend">
            <span className="legend-item">
              <span className="legend-dot legend-dot--clinic" />
              <span>Clinic</span>
            </span>
            <span className="legend-item">
              <span className="legend-dot legend-dot--origin" />
              <span>Origin</span>
            </span>
            {showCoverage ? (
              <span className="legend-item">
                <span className="legend-dot legend-dot--radius" />
                <span>3.5 km Home Visits</span>
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {viewMode === 'split' || viewMode === 'street-view' ? (
        <StreetViewPanel clinicLocation={clinicLocation} clinicName={clinicName} />
      ) : null}
    </div>
  );
};
