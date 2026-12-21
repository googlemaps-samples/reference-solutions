import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import { Compass, Layers, X } from 'lucide-react';
import {
  ATTRIBUTION_IDS,
  CLINIC_DEFAULT_CENTER,
  CLINIC_INITIAL_ZOOM,
  HOME_VISIT_RADIUS_METERS,
} from '../constants';
import type { ComputedRouteState, OriginPoint, ViewportMode } from '../types';

interface StorefrontMapStageProps {
  clinicLocation: google.maps.LatLngLiteral;
  clinicName: string;
  clinicAddress: string;
  clinicPhone: string | null;
  origin: OriginPoint;
  routeState: ComputedRouteState | null;
  showCoverageOverlay: boolean;
  viewportMode: ViewportMode;
  onCloseStreetView: () => void;
}

const MAP_ELEMENT_STYLE: React.CSSProperties = {
  width: '100%',
  height: '100%',
  display: 'block',
};

export function StorefrontMapStage({
  clinicLocation,
  clinicName,
  clinicAddress,
  clinicPhone,
  origin,
  routeState,
  showCoverageOverlay,
  viewportMode,
  onCloseStreetView,
}: StorefrontMapStageProps) {
  const mapElementRef = useRef<google.maps.MapElement | null>(null);
  const streetViewDivRef = useRef<HTMLDivElement | null>(null);
  const circleRef = useRef<google.maps.Circle | null>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const clinicMarkerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const panoramaRef = useRef<google.maps.StreetViewPanorama | null>(null);

  const [streetViewStatus, setStreetViewStatus] = useState<'idle' | 'loading' | 'ready' | 'unavailable'>('idle');
  const [streetViewCaption, setStreetViewCaption] = useState<string>('');

  const { LatLng, LatLngBounds } = useMapsLibrary('core');
  const { Circle, InfoWindow } = useMapsLibrary('maps');
  const { StreetViewPanorama, StreetViewService, StreetViewPreference, StreetViewSource } =
    useMapsLibrary('streetView');
  const { spherical } = useMapsLibrary('geometry');

  const stableClinicPosition = useMemo(
    () => ({ lat: clinicLocation.lat, lng: clinicLocation.lng }),
    [clinicLocation.lat, clinicLocation.lng],
  );

  const stableOriginPosition = useMemo(
    () => ({ lat: origin.location.lat, lng: origin.location.lng }),
    [origin.location.lat, origin.location.lng],
  );

  // Configure innerMap options once mounted
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap) return;

    innerMap.setOptions({
      mapTypeControl: false,
      fullscreenControl: true,
      streetViewControl: true,
      zoomControl: true,
    });
  }, []);

  // Manage 3.5 km home-visit coverage Circle overlay
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap) return;

    if (!circleRef.current) {
      circleRef.current = new Circle({
        center: stableClinicPosition,
        radius: HOME_VISIT_RADIUS_METERS,
        strokeColor: '#0f766e',
        strokeOpacity: 0.78,
        strokeWeight: 2,
        fillColor: '#14b8a6',
        fillOpacity: 0.12,
        clickable: false,
      });
    } else {
      circleRef.current.setCenter(stableClinicPosition);
    }

    circleRef.current.setMap(showCoverageOverlay ? innerMap : null);

    return () => {
      circleRef.current?.setMap(null);
    };
  }, [Circle, showCoverageOverlay, stableClinicPosition]);

  // Render active route polylines and fit map bounds cleanly
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap) return;

    // Clear previous polylines
    for (const poly of polylinesRef.current) {
      poly.setMap(null);
    }
    polylinesRef.current = [];

    const route = routeState?.route;
    if (!route) return;

    let created: google.maps.Polyline[] = [];
    if (routeState.travelMode === 'TRANSIT') {
      created = route.createPolylines();
    } else if (routeState.travelMode === 'WALKING') {
      created = route.createPolylines({
        polylineOptions: {
          strokeColor: '#b45309',
          strokeWeight: 5,
          strokeOpacity: 0.9,
        },
      });
    } else {
      created = route.createPolylines({
        polylineOptions: {
          strokeColor: '#0284c7',
          strokeWeight: 6,
          strokeOpacity: 0.9,
        },
      });
    }

    for (const poly of created) {
      poly.setMap(innerMap);
    }
    polylinesRef.current = created;

    // Fit map bounds to include origin, clinic, and route path
    const bounds = new LatLngBounds();
    bounds.extend(stableOriginPosition);
    bounds.extend(stableClinicPosition);
    if (route.viewport) {
      bounds.union(route.viewport);
    }
    innerMap.fitBounds(bounds, { top: 64, right: 56, bottom: 56, left: 56 });

    return () => {
      for (const poly of polylinesRef.current) {
        poly.setMap(null);
      }
      polylinesRef.current = [];
    };
  }, [LatLngBounds, routeState, stableClinicPosition, stableOriginPosition]);

  // Synchronized Street View entrance panorama when Split or Street View mode is active
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;

    if (viewportMode === 'map') {
      if (innerMap) {
        innerMap.setStreetView(null);
      }
      panoramaRef.current = null;
      setStreetViewStatus('idle');
      return;
    }

    const container = streetViewDivRef.current;
    if (!container || !innerMap) return;

    let cancelled = false;
    setStreetViewStatus('loading');

    const svService = new StreetViewService();
    svService
      .getPanorama({
        location: stableClinicPosition,
        radius: 80,
        preference: StreetViewPreference.NEAREST,
        source: StreetViewSource.OUTDOOR,
      })
      .then(({ data }) => {
        if (cancelled || !streetViewDivRef.current) return;

        const panoLatLng = data.location?.latLng;
        const panoId = data.location?.pano;
        if (!panoLatLng || !panoId) {
          setStreetViewStatus('unavailable');
          return;
        }

        const clinicLatLng = new LatLng(stableClinicPosition);
        const heading = spherical.computeHeading(panoLatLng, clinicLatLng);

        const panorama = new StreetViewPanorama(streetViewDivRef.current, {
          pano: panoId,
          pov: {
            heading,
            pitch: 8,
          },
          zoom: 1,
          addressControl: true,
          linksControl: true,
          panControl: true,
          enableCloseButton: false,
          visible: true,
        });

        panoramaRef.current = panorama;
        innerMap.setStreetView(panorama);
        setStreetViewCaption(data.location?.description || clinicAddress);
        setStreetViewStatus('ready');
      })
      .catch(() => {
        if (!cancelled) {
          setStreetViewStatus('unavailable');
        }
      });

    return () => {
      cancelled = true;
      innerMap.setStreetView(null);
      panoramaRef.current = null;
    };
  }, [
    LatLng,
    StreetViewPanorama,
    StreetViewPreference,
    StreetViewService,
    StreetViewSource,
    clinicAddress,
    spherical,
    stableClinicPosition,
    viewportMode,
  ]);

  const handleClinicMarkerClick = useCallback(() => {
    const innerMap = mapElementRef.current?.innerMap;
    const markerEl = clinicMarkerRef.current;
    if (!innerMap || !markerEl) return;

    if (!infoWindowRef.current) {
      infoWindowRef.current = new InfoWindow();
    }

    // Build InfoWindow DOM safely without innerHTML
    const wrapper = document.createElement('div');
    wrapper.style.padding = '4px 2px';
    wrapper.style.maxWidth = '240px';
    wrapper.style.fontFamily = 'Instrument Sans, system-ui, sans-serif';

    const titleEl = document.createElement('strong');
    titleEl.textContent = clinicName;
    titleEl.style.display = 'block';
    titleEl.style.fontSize = '14px';
    titleEl.style.color = '#0f172a';
    titleEl.style.marginBottom = '4px';
    wrapper.appendChild(titleEl);

    const addrEl = document.createElement('div');
    addrEl.textContent = clinicAddress;
    addrEl.style.fontSize = '12.5px';
    addrEl.style.color = '#475569';
    wrapper.appendChild(addrEl);

    if (clinicPhone) {
      const phoneEl = document.createElement('div');
      phoneEl.textContent = clinicPhone;
      phoneEl.style.fontSize = '12.5px';
      phoneEl.style.color = '#0f766e';
      phoneEl.style.marginTop = '4px';
      phoneEl.style.fontWeight = '600';
      wrapper.appendChild(phoneEl);
    }

    infoWindowRef.current.setContent(wrapper);
    infoWindowRef.current.open({
      map: innerMap,
      anchor: markerEl,
    });
  }, [InfoWindow, clinicAddress, clinicName, clinicPhone]);

  return (
    <div className={`stage-grid mode-${viewportMode}`}>
      <div
        className={`map-pane ${viewportMode === 'streetview' ? 'is-hidden' : ''}`}
        data-testid="map-container"
      >
        <gmp-map
          ref={mapElementRef}
          center={CLINIC_DEFAULT_CENTER}
          zoom={CLINIC_INITIAL_ZOOM}
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={ATTRIBUTION_IDS}
          style={MAP_ELEMENT_STYLE}
        >
          <gmp-advanced-marker
            ref={clinicMarkerRef}
            position={stableClinicPosition}
            title={clinicName}
            gmpClickable
            ongmp-click={handleClinicMarkerClick}
          >
            <div className="clinic-marker-pin">
              <span className="clinic-marker-cross" aria-hidden="true">
                +
              </span>
              <span className="clinic-marker-label">{clinicName}</span>
            </div>
          </gmp-advanced-marker>

          <gmp-advanced-marker
            position={stableOriginPosition}
            title={`Origin: ${origin.label}`}
          >
            <div className="origin-marker-pin">
              <span className="origin-marker-dot" aria-hidden="true" />
              <span className="origin-marker-label">Start: {origin.label}</span>
            </div>
          </gmp-advanced-marker>
        </gmp-map>

        <div className="map-legend-chip" aria-label="Map overlay legend">
          <span className="legend-dot clinic-dot" />
          <span>Clinic</span>
          <span className="legend-dot origin-dot" />
          <span>Origin</span>
          {showCoverageOverlay && (
            <>
              <span className="legend-dot zone-dot" />
              <span>3.5 km Home-Visit Radius</span>
            </>
          )}
        </div>
      </div>

      {viewportMode !== 'map' && (
        <div
          className="street-view-pane"
          data-testid="street-view-container"
        >
          <div className="street-view-banner">
            <div className="sv-banner-left">
              <Compass size={15} />
              <span>
                Entrance Street View
                {streetViewCaption ? ` · ${streetViewCaption}` : ''}
              </span>
            </div>
            <button
              type="button"
              className="sv-close-btn"
              onClick={onCloseStreetView}
              aria-label="Close Street View panel"
            >
              <X size={14} />
              <span>Hide</span>
            </button>
          </div>

          <div ref={streetViewDivRef} className="street-view-canvas" />

          {streetViewStatus === 'loading' && (
            <div className="sv-overlay-msg">
              Locating nearest Street View entrance panorama...
            </div>
          )}
          {streetViewStatus === 'unavailable' && (
            <div className="sv-overlay-msg">
              <Layers size={18} />
              <span>
                Street View imagery is unavailable at this exact coordinate. Drag Pegman
                on the map to inspect nearby streets.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
