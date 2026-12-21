'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import { Compass, Layers, LocateFixed, Navigation } from 'lucide-react';
import {
  ATTRIBUTION_IDS,
  DEFAULT_CLINIC_COORDS,
  SERVICE_RADIUS_METERS,
  type LatLngPoint,
  type OriginLocation,
  type RouteResult,
  type VenueDetails,
  type ViewMode,
} from '@/lib/clinic';

const INITIAL_MAP_CENTER: google.maps.LatLngLiteral = {
  lat: DEFAULT_CLINIC_COORDS.lat,
  lng: DEFAULT_CLINIC_COORDS.lng,
};

const MAP_ELEMENT_STYLE = {
  width: '100%',
  height: '100%',
} as const;

interface MapWorkspaceProps {
  venue: VenueDetails | null;
  origin: OriginLocation;
  activeRoute: RouteResult | null;
  showCoverageOverlay: boolean;
  viewMode: ViewMode;
  onToggleCoverageOverlay: () => void;
  onFocusClinic: () => void;
}

function buildInfoWindowContent(
  name: string,
  address: string,
  rating?: number,
  googleMapsUri?: string,
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.style.fontFamily = 'inherit';
  wrapper.style.maxWidth = '240px';
  wrapper.style.padding = '2px';

  const titleEl = document.createElement('div');
  titleEl.textContent = name;
  titleEl.style.fontWeight = '700';
  titleEl.style.fontSize = '14px';
  titleEl.style.color = '#0f172a';
  titleEl.style.marginBottom = '4px';
  wrapper.appendChild(titleEl);

  if (typeof rating === 'number') {
    const ratingEl = document.createElement('div');
    ratingEl.textContent = `★ ${rating.toFixed(1)} Google rating`;
    ratingEl.style.fontSize = '12px';
    ratingEl.style.fontWeight = '600';
    ratingEl.style.color = '#0f766e';
    ratingEl.style.marginBottom = '4px';
    wrapper.appendChild(ratingEl);
  }

  if (address) {
    const addrEl = document.createElement('div');
    addrEl.textContent = address;
    addrEl.style.fontSize = '12px';
    addrEl.style.color = '#475569';
    addrEl.style.lineHeight = '1.4';
    wrapper.appendChild(addrEl);
  }

  if (googleMapsUri) {
    const linkEl = document.createElement('a');
    linkEl.href = googleMapsUri;
    linkEl.target = '_blank';
    linkEl.rel = 'noopener noreferrer';
    linkEl.textContent = 'Open in Google Maps ↗';
    linkEl.style.display = 'inline-block';
    linkEl.style.marginTop = '6px';
    linkEl.style.fontSize = '12px';
    linkEl.style.fontWeight = '600';
    linkEl.style.color = '#0f766e';
    linkEl.style.textDecoration = 'none';
    wrapper.appendChild(linkEl);
  }

  return wrapper;
}

export function MapWorkspace({
  venue,
  origin,
  activeRoute,
  showCoverageOverlay,
  viewMode,
  onToggleCoverageOverlay,
  onFocusClinic,
}: MapWorkspaceProps) {
  const mapsLib = useMapsLibrary('maps');
  const coreLib = useMapsLibrary('core');
  const streetViewLib = useMapsLibrary('streetView');
  const geometryLib = useMapsLibrary('geometry');

  const mapRef = useRef<google.maps.MapElement>(null);
  const clinicMarkerRef =
    useRef<google.maps.marker.AdvancedMarkerElement>(null);
  const circleRef = useRef<google.maps.Circle | null>(null);
  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const streetViewDivRef = useRef<HTMLDivElement>(null);
  const panoramaRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const lastFittedKeyRef = useRef<string>('');
  const lastPanoCoordsRef = useRef<string>('');

  const [streetViewStatus, setStreetViewStatus] = useState<
    'idle' | 'loading' | 'ready' | 'unavailable'
  >('idle');

  const clinicLat = venue?.location.lat ?? DEFAULT_CLINIC_COORDS.lat;
  const clinicLng = venue?.location.lng ?? DEFAULT_CLINIC_COORDS.lng;
  const clinicName = venue?.displayName ?? '450 Sutter Dental Clinic';
  const clinicAddress = venue?.formattedAddress ?? '450 Sutter St, San Francisco, CA';

  const clinicPosition = useMemo<LatLngPoint>(
    () => ({ lat: clinicLat, lng: clinicLng }),
    [clinicLat, clinicLng],
  );

  const originPosition = useMemo<LatLngPoint>(
    () => ({ lat: origin.lat, lng: origin.lng }),
    [origin.lat, origin.lng],
  );

  // Maintain 3.5 km home-visit Circle overlay on innerMap
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap || !mapsLib) return;

    if (!circleRef.current) {
      circleRef.current = new mapsLib.Circle({
        center: { lat: clinicLat, lng: clinicLng },
        radius: SERVICE_RADIUS_METERS,
        fillColor: '#0d9488',
        fillOpacity: 0.1,
        strokeColor: '#0f766e',
        strokeOpacity: 0.72,
        strokeWeight: 2,
        clickable: false,
      });
    } else {
      circleRef.current.setCenter({ lat: clinicLat, lng: clinicLng });
    }

    circleRef.current.setMap(showCoverageOverlay ? innerMap : null);

    return () => {
      circleRef.current?.setMap(null);
    };
  }, [mapsLib, clinicLat, clinicLng, showCoverageOverlay]);

  // Render active route Polyline and fit viewport bounds when route/origin changes
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap || !mapsLib || !coreLib || !geometryLib) return;

    if (!activeRoute) {
      polylineRef.current?.setMap(null);
      return;
    }

    let decodedPath: Array<google.maps.LatLng | google.maps.LatLngLiteral> = [];
    if (activeRoute.encodedPolyline) {
      decodedPath = geometryLib.encoding.decodePath(
        activeRoute.encodedPolyline,
      );
    } else if (activeRoute.path && activeRoute.path.length > 0) {
      decodedPath = activeRoute.path;
    }

    if (!polylineRef.current) {
      polylineRef.current = new mapsLib.Polyline({
        zIndex: 20,
      });
    }

    const isWalk = activeRoute.travelMode === 'WALK';
    const isTransit = activeRoute.travelMode === 'TRANSIT';
    const strokeColor = isTransit
      ? '#4338ca'
      : isWalk
        ? '#059669'
        : '#0f766e';

    polylineRef.current.setOptions({
      path: decodedPath,
      strokeColor,
      strokeOpacity: isWalk ? 0 : 0.92,
      strokeWeight: 5,
      icons: isWalk
        ? [
            {
              icon: {
                path: 'M 0,-1 0,1',
                strokeOpacity: 1,
                strokeColor,
                scale: 3,
              },
              offset: '0',
              repeat: '12px',
            },
          ]
        : null,
      map: innerMap,
    });

    const routeKey = `${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}->${clinicLat.toFixed(5)},${clinicLng.toFixed(5)}:${activeRoute.travelMode}:${activeRoute.encodedPolyline.slice(0, 24)}`;
    if (lastFittedKeyRef.current !== routeKey) {
      lastFittedKeyRef.current = routeKey;
      const bounds = new coreLib.LatLngBounds();
      bounds.extend({ lat: origin.lat, lng: origin.lng });
      bounds.extend({ lat: clinicLat, lng: clinicLng });
      for (const pt of decodedPath) {
        bounds.extend(pt);
      }
      innerMap.fitBounds(bounds, { top: 56, right: 56, bottom: 56, left: 56 });
    }
  }, [
    mapsLib,
    coreLib,
    geometryLib,
    activeRoute,
    origin.lat,
    origin.lng,
    clinicLat,
    clinicLng,
  ]);

  // Cleanup polyline & infoWindow on unmount
  useEffect(() => {
    return () => {
      polylineRef.current?.setMap(null);
      infoWindowRef.current?.close();
    };
  }, []);

  // Synchronized StreetViewPanorama entrance preview
  useEffect(() => {
    if (viewMode === 'map') return;
    const container = streetViewDivRef.current;
    const innerMap = mapRef.current?.innerMap;
    if (!container || !innerMap || !streetViewLib || !geometryLib || !coreLib) {
      return;
    }

    const coordKey = `${clinicLat.toFixed(5)},${clinicLng.toFixed(5)}`;
    if (panoramaRef.current && lastPanoCoordsRef.current === coordKey) {
      if (typeof google !== 'undefined' && google.maps?.event) {
        google.maps.event.trigger(panoramaRef.current, 'resize');
      }
      return;
    }

    let cancelled = false;
    setStreetViewStatus('loading');

    const service = new streetViewLib.StreetViewService();
    const targetCoords = { lat: clinicLat, lng: clinicLng };

    service
      .getPanorama({
        location: targetCoords,
        radius: 150,
        source: streetViewLib.StreetViewSource.OUTDOOR,
      })
      .then((response) => {
        if (cancelled) return;
        const panoData = response.data;
        const panoLatLng = panoData.location?.latLng;
        const heading = panoLatLng
          ? geometryLib.spherical.computeHeading(
              panoLatLng,
              new coreLib.LatLng(clinicLat, clinicLng),
            )
          : 0;

        if (!panoramaRef.current) {
          panoramaRef.current = new streetViewLib.StreetViewPanorama(container, {
            pano: panoData.location?.pano,
            position: panoLatLng ?? targetCoords,
            pov: { heading, pitch: 6 },
            zoom: 1,
            addressControl: true,
            fullscreenControl: false,
            motionTracking: false,
          });
        } else {
          if (panoData.location?.pano) {
            panoramaRef.current.setPano(panoData.location.pano);
          } else {
            panoramaRef.current.setPosition(panoLatLng ?? targetCoords);
          }
          panoramaRef.current.setPov({ heading, pitch: 6 });
        }

        innerMap.setStreetView(panoramaRef.current);
        lastPanoCoordsRef.current = coordKey;
        setStreetViewStatus('ready');
      })
      .catch(() => {
        if (cancelled) return;
        setStreetViewStatus('unavailable');
      });

    return () => {
      cancelled = true;
    };
  }, [
    viewMode,
    clinicLat,
    clinicLng,
    streetViewLib,
    geometryLib,
    coreLib,
  ]);

  // Trigger map resize when switching back from streetview/split
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;
    const timer = window.setTimeout(() => {
      if (typeof google !== 'undefined' && google.maps?.event) {
        google.maps.event.trigger(innerMap, 'resize');
        if (panoramaRef.current && viewMode !== 'map') {
          google.maps.event.trigger(panoramaRef.current, 'resize');
        }
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [viewMode]);

  const handleClinicPinClick = useCallback(() => {
    const innerMap = mapRef.current?.innerMap;
    const markerEl = clinicMarkerRef.current;
    if (!innerMap || !markerEl || !mapsLib) return;

    if (!infoWindowRef.current) {
      infoWindowRef.current = new mapsLib.InfoWindow();
    }

    infoWindowRef.current.setContent(
      buildInfoWindowContent(
        clinicName,
        clinicAddress,
        venue?.rating,
        venue?.googleMapsUri,
      ),
    );
    infoWindowRef.current.open({
      map: innerMap,
      anchor: markerEl,
    });
    onFocusClinic();
  }, [
    mapsLib,
    clinicName,
    clinicAddress,
    venue?.rating,
    venue?.googleMapsUri,
    onFocusClinic,
  ]);

  const handleRecenterClinic = useCallback(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;
    innerMap.panTo({ lat: clinicLat, lng: clinicLng });
    innerMap.setZoom(14);
  }, [clinicLat, clinicLng]);

  const mapPaneClass =
    viewMode === 'streetview'
      ? 'map-pane map-pane--collapsed'
      : 'map-pane map-pane--visible';

  const streetViewPaneClass =
    viewMode === 'map'
      ? 'street-view-pane street-view-pane--hidden'
      : 'street-view-pane street-view-pane--visible';

  return (
    <div className="workspace-right">
      <div data-testid="map-container" className={mapPaneClass}>
        <gmp-map
          ref={mapRef}
          mapId="DEMO_MAP_ID"
          center={INITIAL_MAP_CENTER}
          zoom={13}
          internalUsageAttributionIds={ATTRIBUTION_IDS}
          style={MAP_ELEMENT_STYLE}
        >
          <gmp-advanced-marker
            ref={clinicMarkerRef}
            position={clinicPosition}
            title={clinicName}
            gmpClickable
            ongmp-click={handleClinicPinClick}
          >
            <div className="clinic-marker-pin">
              <span className="clinic-marker-badge" aria-hidden="true">
                +
              </span>
              <span className="clinic-marker-label">450 Sutter Dental</span>
            </div>
          </gmp-advanced-marker>

          <gmp-advanced-marker
            position={originPosition}
            title={`Origin: ${origin.label}`}
          >
            <div className="origin-marker-pin">
              <span className="origin-marker-dot" aria-hidden="true" />
              <span className="origin-marker-label">Origin</span>
            </div>
          </gmp-advanced-marker>
        </gmp-map>

        {viewMode !== 'streetview' && (
          <div className="map-floating-hud">
            <button
              type="button"
              className="hud-chip"
              onClick={handleRecenterClinic}
              title="Recenter map on dental clinic"
            >
              <LocateFixed size={14} />
              Center Clinic
            </button>
            <button
              type="button"
              className={`hud-chip ${showCoverageOverlay ? 'hud-chip--active' : ''}`}
              onClick={onToggleCoverageOverlay}
            >
              <Layers size={14} />
              3.5 km Home Visit Zone
            </button>
            {activeRoute && (
              <div className="hud-route-pill">
                <Navigation size={13} />
                <span>
                  {activeRoute.durationText} · {activeRoute.distanceText}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      <div
        data-testid="street-view-container"
        className={streetViewPaneClass}
      >
        <div className="street-view-banner">
          <Compass size={15} />
          <span>Street View Entrance Preview · {clinicAddress}</span>
        </div>
        <div ref={streetViewDivRef} className="street-view-canvas" />
        {streetViewStatus === 'loading' && (
          <div className="street-view-overlay-msg">
            Locating outdoor Street View panorama near clinic entrance...
          </div>
        )}
        {streetViewStatus === 'unavailable' && (
          <div className="street-view-overlay-msg">
            Outdoor Street View panorama is currently unavailable for these
            coordinates.
          </div>
        )}
      </div>
    </div>
  );
}
