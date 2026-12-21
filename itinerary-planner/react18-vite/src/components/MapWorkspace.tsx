import { useEffect, useRef } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary
} from '@vis.gl/react-google-maps';
import { Eye, Plus, Star } from 'lucide-react';
import { DAY_CONFIG, GMP_ATTRIBUTION_ID } from '../data/presets';
import { getTodayHoursLine } from '../services/placesService';
import type {
  ActiveDestination,
  DayId,
  DayRouteResult,
  PlaceItem
} from '../types/itinerary';
import { StreetViewPanel } from './StreetViewPanel';

interface MapWorkspaceProps {
  hasApiKey: boolean;
  destination: ActiveDestination;
  activeDay: DayId;
  activeDayStops: PlaceItem[];
  discoveryResults: PlaceItem[];
  routeResult: DayRouteResult | null;
  selectedPlace: PlaceItem | null;
  infoWindowPlace: PlaceItem | null;
  onSelectMarker: (place: PlaceItem) => void;
  onCloseInfoWindow: () => void;
  onInspectStreetView: (place: PlaceItem) => void;
  onAddStop: (day: DayId, place: PlaceItem) => void;
}

interface RouteOverlayProps {
  routeResult: DayRouteResult | null;
  activeDay: DayId;
  activeDayStops: PlaceItem[];
  destination: ActiveDestination;
}

function MapRouteAndCameraController({
  routeResult,
  activeDay,
  activeDayStops,
  destination
}: RouteOverlayProps) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const mapsLib = useMapsLibrary('maps');
  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const lastCameraKeyRef = useRef<string>('');

  const dayColor = DAY_CONFIG[activeDay].color;
  const pathKey = routeResult?.path?.length
    ? `${activeDay}:${routeResult.path.length}:${routeResult.totalDistanceMeters}:${dayColor}`
    : `${activeDay}:empty`;

  // Render active day polyline imperatively in useRef
  useEffect(() => {
    if (!map || !mapsLib) {
      return;
    }

    if (!polylineRef.current) {
      polylineRef.current = new mapsLib.Polyline({
        map,
        geodesic: true,
        strokeOpacity: 0.9,
        strokeWeight: 5
      });
    }

    const polyline = polylineRef.current;
    const path = routeResult?.path ?? [];

    if (path.length >= 2) {
      polyline.setOptions({
        strokeColor: dayColor,
        strokeOpacity: 0.9,
        strokeWeight: 5,
        icons: [
          {
            icon: {
              path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
              scale: 2.8,
              strokeColor: '#FFFFFF',
              fillColor: dayColor,
              fillOpacity: 1
            },
            offset: '24px',
            repeat: '110px'
          }
        ]
      });
      polyline.setPath(path);
      polyline.setMap(map);
    } else {
      polyline.setMap(null);
    }
  }, [map, mapsLib, pathKey, dayColor, routeResult]);

  useEffect(() => {
    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, []);

  // Fit bounds smoothly when destination or active day stops change
  const stopIdsKey = activeDayStops.map((s) => s.id).join('|');
  const destinationKey = `${destination.name}:${destination.center.lat.toFixed(4)},${destination.center.lng.toFixed(4)}`;
  const cameraKey = `${destinationKey}#${activeDay}#${stopIdsKey}`;

  useEffect(() => {
    if (!map || !coreLib) {
      return;
    }
    if (lastCameraKeyRef.current === cameraKey) {
      return;
    }
    lastCameraKeyRef.current = cameraKey;

    if (activeDayStops.length >= 2) {
      const bounds = new coreLib.LatLngBounds();
      activeDayStops.forEach((s) => bounds.extend(s.location));
      map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
    } else if (activeDayStops.length === 1) {
      map.panTo(activeDayStops[0].location);
      map.setZoom(14);
    } else if (destination.viewport) {
      map.fitBounds(destination.viewport);
    } else {
      map.panTo(destination.center);
      map.setZoom(destination.zoom);
    }
  }, [map, coreLib, cameraKey, activeDayStops, destination]);

  return null;
}

export function MapWorkspace({
  hasApiKey,
  destination,
  activeDay,
  activeDayStops,
  discoveryResults,
  routeResult,
  selectedPlace,
  infoWindowPlace,
  onSelectMarker,
  onCloseInfoWindow,
  onInspectStreetView,
  onAddStop
}: MapWorkspaceProps) {
  const dayConfig = DAY_CONFIG[activeDay];
  const activeStopIdSet = new Set(activeDayStops.map((s) => s.id));
  const secondaryDiscoveryPlaces = discoveryResults.filter(
    (p) => !activeStopIdSet.has(p.id)
  );

  const infoTodayHours = infoWindowPlace
    ? getTodayHoursLine(infoWindowPlace.weekdayDescriptions)
    : null;

  return (
    <main className="workspace">
      <div className="map-stage" data-testid="map-container">
        {hasApiKey ? (
          <>
            <GoogleMap
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
              defaultCenter={destination.center}
              defaultZoom={destination.zoom}
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={true}
              fullscreenControl={true}
              style={{ width: '100%', height: '100%' }}
            >
              <MapRouteAndCameraController
                routeResult={routeResult}
                activeDay={activeDay}
                activeDayStops={activeDayStops}
                destination={destination}
              />

              {/* Secondary discovery markers not currently in the active day */}
              {secondaryDiscoveryPlaces.map((place) => {
                const isSelected = selectedPlace?.id === place.id;
                return (
                  <AdvancedMarker
                    key={`disc-${place.id}`}
                    position={place.location}
                    title={place.displayName}
                    zIndex={isSelected ? 30 : 10}
                    clickable={true}
                    onClick={() => onSelectMarker(place)}
                  >
                    <Pin
                      background={isSelected ? '#334155' : '#64748B'}
                      borderColor="#FFFFFF"
                      glyphColor="#FFFFFF"
                      scale={isSelected ? 1.05 : 0.8}
                    />
                  </AdvancedMarker>
                );
              })}

              {/* Numbered day-colored Advanced Markers for active day stops */}
              {activeDayStops.map((stop, index) => {
                const isSelected = selectedPlace?.id === stop.id;
                return (
                  <AdvancedMarker
                    key={`day-${activeDay}-${stop.id}`}
                    position={stop.location}
                    title={`${index + 1}. ${stop.displayName}`}
                    zIndex={isSelected ? 100 : 50 + (activeDayStops.length - index)}
                    clickable={true}
                    onClick={() => onSelectMarker(stop)}
                  >
                    <Pin
                      background={dayConfig.color}
                      borderColor={dayConfig.borderColor}
                      glyphColor="#FFFFFF"
                      glyphText={String(index + 1)}
                      scale={isSelected ? 1.2 : 1.05}
                    />
                  </AdvancedMarker>
                );
              })}

              {infoWindowPlace && (
                <InfoWindow
                  position={infoWindowPlace.location}
                  onCloseClick={onCloseInfoWindow}
                  pixelOffset={[0, -34]}
                >
                  <div className="map-infowindow">
                    {infoWindowPlace.photoUrl && (
                      <img
                        src={infoWindowPlace.photoUrl}
                        alt={infoWindowPlace.displayName}
                        className="iw-photo"
                      />
                    )}
                    <h3 className="iw-title">{infoWindowPlace.displayName}</h3>
                    {infoWindowPlace.rating !== null && (
                      <div className="iw-rating">
                        <Star size={12} fill="#F59E0B" color="#F59E0B" />
                        <span>{infoWindowPlace.rating.toFixed(1)}</span>
                        {infoWindowPlace.userRatingCount !== null && (
                          <span className="iw-count">
                            ({infoWindowPlace.userRatingCount.toLocaleString()})
                          </span>
                        )}
                      </div>
                    )}
                    {infoWindowPlace.formattedAddress && (
                      <p className="iw-address">
                        {infoWindowPlace.formattedAddress}
                      </p>
                    )}
                    {infoTodayHours && (
                      <p className="iw-hours">{infoTodayHours}</p>
                    )}
                    <div className="iw-actions">
                      {!activeStopIdSet.has(infoWindowPlace.id) && (
                        <button
                          type="button"
                          className="iw-btn iw-btn-primary"
                          onClick={() => onAddStop(activeDay, infoWindowPlace)}
                        >
                          <Plus size={12} />
                          <span>Add to {dayConfig.label}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="iw-btn"
                        onClick={() => onInspectStreetView(infoWindowPlace)}
                      >
                        <Eye size={12} />
                        <span>Street View</span>
                      </button>
                    </div>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>

            <div className="map-legend-chip" aria-hidden="true">
              <span
                className="legend-dot"
                style={{ backgroundColor: dayConfig.color }}
              />
              <span>
                {dayConfig.label} Route ({activeDayStops.length} stops)
              </span>
            </div>
          </>
        ) : (
          <div className="missing-key-overlay">
            <div className="missing-key-card">
              <h2>Google Maps API Key Required</h2>
              <p>
                Create a <code>.env.local</code> file in{' '}
                <code>react18-vite/</code> and set{' '}
                <code>VITE_GOOGLE_MAPS_API_KEY</code> to load the interactive
                map, Places API (New), Routes API, and Street View.
              </p>
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                target="_blank"
                rel="noopener noreferrer"
                className="demo-key-link"
              >
                Get a Free Google Maps Demo Key
              </a>
            </div>
          </div>
        )}
      </div>

      <StreetViewPanel
        inspectedPlace={selectedPlace ?? activeDayStops[0] ?? null}
        fallbackLocation={{
          lat: destination.center.lat,
          lng: destination.center.lng,
          name: destination.name
        }}
        hasApiKey={hasApiKey}
        onFocusOnMap={(place) => onSelectMarker(place)}
      />
    </main>
  );
}
