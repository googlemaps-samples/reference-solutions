'use client';

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { MapsLibraryLoader, useMapsLibrary } from '@googlemaps/react';
import { Compass, Eye, Maximize2, Minimize2, Navigation } from 'lucide-react';
import {
  ATTRIBUTION_IDS,
  DAY_CONFIG,
  INITIAL_CENTER,
  INITIAL_ZOOM,
  MAPS_LIBRARIES,
} from '@/lib/constants';
import type {
  ComputedRouteSummary,
  PlaceItem,
  TravelMode,
  TripDay,
} from '@/lib/types';
import { MapsErrorBoundary } from './MapsErrorBoundary';

export interface LoadedMapsLibs {
  placesLib: google.maps.PlacesLibrary;
  routesLib: google.maps.RoutesLibrary;
  geometryLib: google.maps.GeometryLibrary;
}

interface MapAndStreetViewWorkspaceProps {
  hasApiKey: boolean;
  destinationCenter: { lat: number; lng: number };
  destinationName: string;
  activeDay: TripDay;
  activeStops: PlaceItem[];
  discoveryPlaces: PlaceItem[];
  selectedPlace: PlaceItem | null;
  route: ComputedRouteSummary | null;
  travelMode: TravelMode;
  onSelectPlace: (place: PlaceItem) => void;
  onLibsReady: (libs: LoadedMapsLibs) => void;
}

const MAP_STYLE = { width: '100%', height: '100%' };

interface StopMarkerProps {
  place: PlaceItem;
  index: number;
  day: TripDay;
  isSelected: boolean;
  onMarkerClick: (place: PlaceItem, markerEl: google.maps.marker.AdvancedMarkerElement | null) => void;
}

const StopMarker = memo(function StopMarker({
  place,
  index,
  day,
  isSelected,
  onMarkerClick,
}: StopMarkerProps) {
  const markerRef = useRef<google.maps.marker.AdvancedMarkerElement>(null);
  const dayMeta = DAY_CONFIG[day];

  const handleClick = useCallback(() => {
    onMarkerClick(place, markerRef.current);
  }, [onMarkerClick, place]);

  return (
    <gmp-advanced-marker
      ref={markerRef}
      position={place.location}
      title={`${dayMeta.label} Stop ${index + 1}: ${place.name}`}
      zIndex={isSelected ? 300 : 120 + (50 - index)}
      gmpClickable
      ongmp-click={handleClick}
    >
      <div
        className={`map-stop-pin ${isSelected ? 'is-selected' : ''}`}
        style={{
          backgroundColor: dayMeta.color,
          borderColor: isSelected ? '#0F172A' : '#FFFFFF',
        }}
      >
        <span className="map-stop-pin-num">{index + 1}</span>
      </div>
    </gmp-advanced-marker>
  );
});

interface DiscoveryMarkerProps {
  place: PlaceItem;
  isSelected: boolean;
  onMarkerClick: (place: PlaceItem, markerEl: google.maps.marker.AdvancedMarkerElement | null) => void;
}

const DiscoveryMarker = memo(function DiscoveryMarker({
  place,
  isSelected,
  onMarkerClick,
}: DiscoveryMarkerProps) {
  const markerRef = useRef<google.maps.marker.AdvancedMarkerElement>(null);

  const handleClick = useCallback(() => {
    onMarkerClick(place, markerRef.current);
  }, [onMarkerClick, place]);

  return (
    <gmp-advanced-marker
      ref={markerRef}
      position={place.location}
      title={place.name}
      zIndex={isSelected ? 250 : 20}
      gmpClickable
      ongmp-click={handleClick}
    >
      <div
        className={`map-discovery-pin ${isSelected ? 'is-selected' : ''}`}
        data-category={place.category}
      >
        <span className="map-discovery-dot" />
      </div>
    </gmp-advanced-marker>
  );
});

function buildInfoWindowDom(place: PlaceItem, dayLabel?: string): HTMLDivElement {
  const root = document.createElement('div');
  root.className = 'gmp-infowindow-card';

  if (dayLabel) {
    const badge = document.createElement('div');
    badge.className = 'gmp-iw-badge';
    badge.textContent = dayLabel;
    root.appendChild(badge);
  }

  const title = document.createElement('div');
  title.className = 'gmp-iw-title';
  title.textContent = place.name;
  root.appendChild(title);

  const meta = document.createElement('div');
  meta.className = 'gmp-iw-meta';
  const ratingPart =
    place.rating !== null
      ? `★ ${place.rating.toFixed(1)}${place.userRatingCount ? ` (${place.userRatingCount.toLocaleString()})` : ''}`
      : 'Live Place';
  meta.textContent = `${place.primaryType} · ${ratingPart}`;
  root.appendChild(meta);

  if (place.address) {
    const addr = document.createElement('div');
    addr.className = 'gmp-iw-address';
    addr.textContent = place.address;
    root.appendChild(addr);
  }

  return root;
}

function InteractiveMapAndStreetView({
  destinationCenter,
  destinationName,
  activeDay,
  activeStops,
  discoveryPlaces,
  selectedPlace,
  route,
  travelMode,
  onSelectPlace,
  onLibsReady,
}: Omit<MapAndStreetViewWorkspaceProps, 'hasApiKey'>) {
  const mapsLib = useMapsLibrary('maps');
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const streetViewLib = useMapsLibrary('streetView');
  const geometryLib = useMapsLibrary('geometry');
  const coreLib = useMapsLibrary('core');

  const mapElRef = useRef<google.maps.MapElement>(null);
  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const casingPolylineRef = useRef<google.maps.Polyline | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const svContainerRef = useRef<HTMLDivElement>(null);
  const panoramaRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const libsReportedRef = useRef(false);

  const [svExpanded, setSvExpanded] = useState(false);
  const [svStatus, setSvStatus] = useState<'idle' | 'loading' | 'ready' | 'unavailable'>('idle');
  const [svHeading, setSvHeading] = useState<number>(0);

  // Notify parent once libraries are loaded
  useEffect(() => {
    if (!libsReportedRef.current && placesLib && routesLib && geometryLib) {
      libsReportedRef.current = true;
      onLibsReady({ placesLib, routesLib, geometryLib });
    }
  }, [placesLib, routesLib, geometryLib, onLibsReady]);

  // Helper to resolve innerMap cleanly
  const getInnerMap = useCallback((): google.maps.Map | null => {
    return mapElRef.current?.innerMap ?? null;
  }, []);

  // Recenter map when destination changes and there are no stops yet
  const destKey = `${destinationCenter.lat.toFixed(4)},${destinationCenter.lng.toFixed(4)}`;
  useEffect(() => {
    const map = getInnerMap();
    if (!map) return;
    if (activeStops.length === 0) {
      map.panTo(destinationCenter);
      map.setZoom(INITIAL_ZOOM);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destKey]);

  // Draw active day's route polyline and fit bounds
  const routeKey = route
    ? `${activeDay}|${travelMode}|${route.distanceMeters}|${route.path.length}|${route.path[0]?.lat ?? 0}`
    : `${activeDay}|none|${activeStops.map((s) => s.id).join(',')}`;

  useEffect(() => {
    let rafId = 0;

    const syncPolyline = () => {
      const map = getInnerMap();
      if (!map) {
        rafId = window.requestAnimationFrame(syncPolyline);
        return;
      }

      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
      if (casingPolylineRef.current) {
        casingPolylineRef.current.setMap(null);
        casingPolylineRef.current = null;
      }

      const dayColor = DAY_CONFIG[activeDay].color;

      if (route && route.path.length >= 2) {
        const casing = new mapsLib.Polyline({
          path: route.path,
          strokeColor: '#FFFFFF',
          strokeOpacity: 0.92,
          strokeWeight: 8,
          zIndex: 4,
          map,
        });

        const isWalk = travelMode === 'WALK';
        const line = new mapsLib.Polyline({
          path: route.path,
          strokeColor: dayColor,
          strokeOpacity: isWalk ? 0 : 0.95,
          strokeWeight: 5,
          zIndex: 5,
          icons: isWalk
            ? [
                {
                  icon: {
                    path: 'M 0,-1 0,1',
                    strokeOpacity: 1,
                    strokeColor: dayColor,
                    scale: 3.5,
                  },
                  offset: '0',
                  repeat: '14px',
                },
              ]
            : undefined,
          map,
        });

        casingPolylineRef.current = casing;
        polylineRef.current = line;
      }

      // Fit map bounds around active stops (or route bounds)
      if (activeStops.length >= 2) {
        const bounds = new coreLib.LatLngBounds();
        for (const stop of activeStops) {
          bounds.extend(stop.location);
        }
        if (route?.path) {
          const step = Math.max(1, Math.floor(route.path.length / 20));
          for (let i = 0; i < route.path.length; i += step) {
            bounds.extend(route.path[i]);
          }
        }
        map.fitBounds(bounds, { top: 56, right: 56, bottom: 56, left: 56 });
      } else if (activeStops.length === 1) {
        map.panTo(activeStops[0].location);
        map.setZoom(14);
      }
    };

    syncPolyline();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
      if (casingPolylineRef.current) {
        casingPolylineRef.current.setMap(null);
        casingPolylineRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  const handleFitRoute = useCallback(() => {
    const map = getInnerMap();
    if (!map) return;
    if (activeStops.length >= 2) {
      const bounds = new coreLib.LatLngBounds();
      for (const stop of activeStops) {
        bounds.extend(stop.location);
      }
      map.fitBounds(bounds, { top: 56, right: 56, bottom: 56, left: 56 });
    } else if (activeStops.length === 1) {
      map.panTo(activeStops[0].location);
      map.setZoom(14);
    } else {
      map.panTo(destinationCenter);
      map.setZoom(INITIAL_ZOOM);
    }
  }, [activeStops, coreLib.LatLngBounds, destinationCenter, getInnerMap]);

  const handleMarkerClick = useCallback(
    (place: PlaceItem, markerEl: google.maps.marker.AdvancedMarkerElement | null) => {
      onSelectPlace(place);
      const map = getInnerMap();
      if (!map) return;

      const infoWindow = infoWindowRef.current ?? new mapsLib.InfoWindow();
      infoWindowRef.current = infoWindow;

      const stopIdx = activeStops.findIndex((s) => s.id === place.id);
      const dayLabel =
        stopIdx >= 0 ? `${DAY_CONFIG[activeDay].label} · Stop #${stopIdx + 1}` : undefined;

      infoWindow.setContent(buildInfoWindowDom(place, dayLabel));
      if (markerEl) {
        infoWindow.open({
          map,
          anchor: markerEl,
        });
      } else {
        infoWindow.setPosition(place.location);
        infoWindow.open(map);
      }
    },
    [activeDay, activeStops, getInnerMap, mapsLib.InfoWindow, onSelectPlace],
  );

  // Sync docked Street View panorama with selectedPlace
  const selectedKey = selectedPlace
    ? `${selectedPlace.id}|${selectedPlace.location.lat.toFixed(6)},${selectedPlace.location.lng.toFixed(6)}`
    : 'none';

  useEffect(() => {
    if (!selectedPlace || !svContainerRef.current) {
      setSvStatus('idle');
      return;
    }

    let cancelled = false;
    setSvStatus('loading');

    const svService = new streetViewLib.StreetViewService();
    const targetLoc = selectedPlace.location;

    const loadPanorama = async () => {
      try {
        let result: google.maps.StreetViewResponse | null = null;
        try {
          result = await svService.getPanorama({
            location: targetLoc,
            radius: 150,
            preference: streetViewLib.StreetViewPreference.NEAREST,
          });
        } catch {
          result = null;
        }

        if (!result) {
          try {
            result = await svService.getPanorama({
              location: targetLoc,
              radius: 450,
              preference: streetViewLib.StreetViewPreference.NEAREST,
            });
          } catch {
            result = null;
          }
        }

        if (cancelled || !svContainerRef.current) return;

        if (!result?.data?.location?.pano) {
          setSvStatus('unavailable');
          return;
        }

        const panoLatLng = result.data.location.latLng;
        const computedHeading = panoLatLng
          ? Math.round(
              geometryLib.spherical.computeHeading(
                panoLatLng,
                new coreLib.LatLng(targetLoc.lat, targetLoc.lng),
              ),
            )
          : 0;

        setSvHeading(computedHeading);

        if (!panoramaRef.current) {
          panoramaRef.current = new streetViewLib.StreetViewPanorama(svContainerRef.current, {
            pano: result.data.location.pano,
            pov: { heading: computedHeading, pitch: 4 },
            zoom: 1,
            addressControl: false,
            fullscreenControl: true,
            motionTracking: false,
            linksControl: true,
            panControl: true,
            enableCloseButton: false,
          });
        } else {
          panoramaRef.current.setPano(result.data.location.pano);
          panoramaRef.current.setPov({ heading: computedHeading, pitch: 4 });
          panoramaRef.current.setVisible(true);
        }

        setSvStatus('ready');
      } catch {
        if (!cancelled) {
          setSvStatus('unavailable');
        }
      }
    };

    void loadPanorama();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey]);

  // Filter discovery pins that are not already active-day stops
  const activeStopIds = new Set(activeStops.map((s) => s.id));
  const extraDiscoveryPlaces = discoveryPlaces.filter((p) => !activeStopIds.has(p.id));
  const activeDayMeta = DAY_CONFIG[activeDay];

  return (
    <div className="right-workspace">
      <div className="map-stage" data-testid="map-container">
        <gmp-map
          ref={mapElRef}
          mapId="DEMO_MAP_ID"
          center={INITIAL_CENTER}
          zoom={INITIAL_ZOOM}
          internalUsageAttributionIds={ATTRIBUTION_IDS}
          style={MAP_STYLE}
        >
          {extraDiscoveryPlaces.map((place) => (
            <DiscoveryMarker
              key={`disc-${place.id}`}
              place={place}
              isSelected={selectedPlace?.id === place.id}
              onMarkerClick={handleMarkerClick}
            />
          ))}
          {activeStops.map((stop, idx) => (
            <StopMarker
              key={`stop-${activeDay}-${stop.id}`}
              place={stop}
              index={idx}
              day={activeDay}
              isSelected={selectedPlace?.id === stop.id}
              onMarkerClick={handleMarkerClick}
            />
          ))}
        </gmp-map>

        <div className="map-overlay-legend">
          <span
            className="map-day-pill"
            style={{
              backgroundColor: activeDayMeta.softBg,
              color: activeDayMeta.textColor,
              borderColor: activeDayMeta.borderColor,
            }}
          >
            <span className="map-day-dot" style={{ backgroundColor: activeDayMeta.color }} />
            {activeDayMeta.label} · {activeStops.length} {activeStops.length === 1 ? 'stop' : 'stops'}
          </span>
          <button
            type="button"
            className="map-fit-btn"
            onClick={handleFitRoute}
            title={`Fit ${destinationName} route in view`}
          >
            <Navigation size={13} />
            Fit View
          </button>
        </div>
      </div>

      <section
        className={`street-view-panel ${svExpanded ? 'is-expanded' : ''}`}
        data-testid="street-view-panel"
        aria-label="Street View preview"
      >
        <div className="sv-header">
          <div className="sv-header-left">
            <span className="sv-badge">
              <Eye size={13} />
              Street View
            </span>
            <span className="sv-place-name">
              {selectedPlace ? selectedPlace.name : 'Select a landmark or hotel to preview'}
            </span>
          </div>
          <div className="sv-header-right">
            {svStatus === 'ready' && (
              <span className="sv-heading-chip">
                <Compass size={12} />
                {svHeading}°
              </span>
            )}
            <button
              type="button"
              className="sv-toggle-btn"
              onClick={() => setSvExpanded((prev) => !prev)}
              aria-label={svExpanded ? 'Collapse Street View' : 'Expand Street View'}
            >
              {svExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              <span>{svExpanded ? 'Compact' : 'Expand'}</span>
            </button>
          </div>
        </div>

        <div className="sv-viewport-wrap">
          <div ref={svContainerRef} className="sv-canvas" />
          {svStatus !== 'ready' && (
            <div className="sv-status-overlay">
              {svStatus === 'loading' && <span>Loading 360° Street View panorama…</span>}
              {svStatus === 'idle' && (
                <span>
                  Click any itinerary stop, discovery card, or map pin to inspect Street View.
                </span>
              )}
              {svStatus === 'unavailable' && (
                <span>
                  Street View outdoor imagery is unavailable right next to{' '}
                  <strong>{selectedPlace?.name}</strong>. Select another stop to preview.
                </span>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function MapAndStreetViewWorkspace(props: MapAndStreetViewWorkspaceProps) {
  if (!props.hasApiKey) {
    return (
      <div className="right-workspace">
        <div className="map-stage map-unconfigured" data-testid="map-container">
          <div className="maps-error-card">
            <h3>Google Maps API Key Required</h3>
            <p className="maps-error-message">
              Add <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to <code>.env.local</code> to load
              the interactive 2D Map, numbered Advanced Markers, Routes API polylines, and Street
              View preview.
            </p>
            <a
              className="btn-primary"
              href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
              target="_blank"
              rel="noopener noreferrer"
            >
              Get a Free Maps Demo Key
            </a>
          </div>
        </div>
        <section className="street-view-panel" data-testid="street-view-panel">
          <div className="sv-header">
            <div className="sv-header-left">
              <span className="sv-badge">
                <Eye size={13} />
                Street View
              </span>
              <span className="sv-place-name">Waiting for Google Maps API key</span>
            </div>
          </div>
          <div className="sv-viewport-wrap">
            <div className="sv-status-overlay">
              <span>Street View panorama activates once your API key is configured.</span>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <MapsErrorBoundary title="Map workspace failed to load">
      <MapsLibraryLoader
        libraries={MAPS_LIBRARIES}
        fallback={
          <div className="right-workspace">
            <div className="map-stage map-loading-skeleton" data-testid="map-container">
              <div className="loading-pill">Loading Google Maps Platform…</div>
            </div>
            <section className="street-view-panel" data-testid="street-view-panel">
              <div className="sv-header">
                <div className="sv-header-left">
                  <span className="sv-badge">
                    <Eye size={13} />
                    Street View
                  </span>
                  <span className="sv-place-name">Initializing Street View…</span>
                </div>
              </div>
            </section>
          </div>
        }
      >
        <InteractiveMapAndStreetView
          destinationCenter={props.destinationCenter}
          destinationName={props.destinationName}
          activeDay={props.activeDay}
          activeStops={props.activeStops}
          discoveryPlaces={props.discoveryPlaces}
          selectedPlace={props.selectedPlace}
          route={props.route}
          travelMode={props.travelMode}
          onSelectPlace={props.onSelectPlace}
          onLibsReady={props.onLibsReady}
        />
      </MapsLibraryLoader>
    </MapsErrorBoundary>
  );
}
