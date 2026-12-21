import { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Circle,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Navigation, Wrench, Zap } from 'lucide-react';
import type {
  ActiveDispatchRoute,
  DispatchProvider,
  LatLngLiteral,
  RadiusKm,
} from '../types/dispatch';
import { DEFAULT_ZOOM, SEATTLE_CENTER } from '../utils/dispatchHelpers';

interface DispatchMapProps {
  driverLocation: LatLngLiteral;
  driverAddress: string;
  radiusKm: RadiusKm;
  providers: DispatchProvider[];
  selectedProvider: DispatchProvider | null;
  activeRoute: ActiveDispatchRoute | null;
  onDriverLocationChange: (nextLocation: LatLngLiteral) => void;
  onSelectProvider: (provider: DispatchProvider) => void;
  onMapCenterCapture: (center: LatLngLiteral) => void;
}

export function DispatchMap({
  driverLocation,
  driverAddress,
  radiusKm,
  providers,
  selectedProvider,
  activeRoute,
  onDriverLocationChange,
  onSelectProvider,
  onMapCenterCapture,
}: DispatchMapProps) {
  const map = useMap();
  const coreLibrary = useMapsLibrary('core');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const markerMapRef = useRef<
    Record<string, google.maps.marker.AdvancedMarkerElement | null>
  >({});

  const [infoWindowProviderId, setInfoWindowProviderId] = useState<
    string | null
  >(null);
  const [infoWindowAnchor, setInfoWindowAnchor] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  // Sync selected provider to InfoWindow anchor when selected from sidebar or map
  useEffect(() => {
    if (!selectedProvider) {
      setInfoWindowProviderId(null);
      setInfoWindowAnchor(null);
      return;
    }
    setInfoWindowProviderId(selectedProvider.id);
    setInfoWindowAnchor(markerMapRef.current[selectedProvider.id] ?? null);
  }, [selectedProvider]);

  // Draw and clean up active route polylines imperatively via useRef
  useEffect(() => {
    for (const line of polylinesRef.current) {
      line.setMap(null);
    }
    polylinesRef.current = [];

    if (!map || !activeRoute) {
      return;
    }

    const strokeColor =
      activeRoute.category === 'ev_charging' ? '#0d9488' : '#2563eb';

    const created = activeRoute.route.createPolylines({
      polylineOptions: {
        strokeColor,
        strokeWeight: 6,
        strokeOpacity: 0.92,
        zIndex: 50,
      },
    });

    for (const line of created) {
      line.setMap(map);
    }
    polylinesRef.current = created;

    if (activeRoute.route.viewport) {
      map.fitBounds(activeRoute.route.viewport, 60);
    } else if (coreLibrary && activeRoute.route.path?.length) {
      const bounds = new coreLibrary.LatLngBounds();
      for (const pt of activeRoute.route.path) {
        bounds.extend(pt);
      }
      map.fitBounds(bounds, 60);
    }

    return () => {
      for (const line of polylinesRef.current) {
        line.setMap(null);
      }
      polylinesRef.current = [];
    };
  }, [map, coreLibrary, activeRoute]);

  const infoProvider =
    providers.find((p) => p.id === infoWindowProviderId) ?? null;

  return (
    <div id="map-container" data-testid="map-container" className="map-pane">
      <GoogleMap
        defaultCenter={SEATTLE_CENTER}
        defaultZoom={DEFAULT_ZOOM}
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}
        gestureHandling="greedy"
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={false}
        style={{ width: '100%', height: '100%' }}
        onCameraChanged={(event) => {
          onMapCenterCapture(event.detail.center);
        }}
        onClick={(event) => {
          if (event.detail.latLng) {
            onDriverLocationChange({
              lat: event.detail.latLng.lat,
              lng: event.detail.latLng.lng,
            });
          }
        }}
      >
        <Circle
          center={driverLocation}
          radius={radiusKm * 1000}
          strokeColor="#0284c7"
          strokeOpacity={0.7}
          strokeWeight={2}
          fillColor="#0ea5e9"
          fillOpacity={0.08}
          clickable={false}
        />

        <AdvancedMarker
          position={driverLocation}
          draggable={true}
          zIndex={1000}
          title={`Driver Breakdown Location: ${driverAddress}`}
          onDragEnd={(event) => {
            if (event.latLng) {
              onDriverLocationChange({
                lat: event.latLng.lat(),
                lng: event.latLng.lng(),
              });
            }
          }}
        >
          <Pin
            background="#ea580c"
            borderColor="#9a3412"
            glyphColor="#ffffff"
            scale={1.25}
          >
            <Navigation size={15} />
          </Pin>
        </AdvancedMarker>

        {providers.map((provider) => {
          const isEv = provider.category === 'ev_charging';
          const isSelected = selectedProvider?.id === provider.id;

          return (
            <AdvancedMarker
              key={provider.id}
              ref={(el) => {
                markerMapRef.current[provider.id] = el;
              }}
              position={provider.location}
              clickable={true}
              zIndex={isSelected ? 500 : 100}
              title={provider.displayName}
              onClick={() => {
                setInfoWindowProviderId(provider.id);
                setInfoWindowAnchor(markerMapRef.current[provider.id] ?? null);
                onSelectProvider(provider);
              }}
            >
              <Pin
                background={isEv ? '#059669' : '#2563eb'}
                borderColor={isEv ? '#065f46' : '#1e40af'}
                glyphColor="#ffffff"
                scale={isSelected ? 1.2 : 1}
              >
                {isEv ? <Zap size={14} /> : <Wrench size={14} />}
              </Pin>
            </AdvancedMarker>
          );
        })}

        {infoProvider && (
          <InfoWindow
            anchor={infoWindowAnchor ?? undefined}
            position={infoWindowAnchor ? undefined : infoProvider.location}
            onCloseClick={() => {
              setInfoWindowProviderId(null);
              setInfoWindowAnchor(null);
            }}
          >
            <div className="map-infowindow">
              <div className="iw-category">
                {infoProvider.category === 'ev_charging'
                  ? 'EV Fast Charging'
                  : 'Auto Repair Provider'}
              </div>
              <div className="iw-title">{infoProvider.displayName}</div>
              <div className="iw-address">{infoProvider.formattedAddress}</div>
              <div className="iw-metrics">
                {infoProvider.durationText && (
                  <span className="iw-eta">{infoProvider.durationText}</span>
                )}
                {infoProvider.distanceText && (
                  <span>{infoProvider.distanceText}</span>
                )}
                {infoProvider.rating !== null && (
                  <span>★ {infoProvider.rating.toFixed(1)}</span>
                )}
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      <div className="map-floating-legend" aria-label="Map Legend">
        <span className="legend-item">
          <span className="legend-dot dot-driver" />
          Driver Pin (Drag or click map)
        </span>
        <span className="legend-item">
          <span className="legend-dot dot-ev" />
          EV Charging
        </span>
        <span className="legend-item">
          <span className="legend-dot dot-repair" />
          Auto Repair
        </span>
      </div>
    </div>
  );
}
