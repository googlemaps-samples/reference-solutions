import { useEffect, useRef } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import { Crosshair, MapPin } from 'lucide-react';
import {
  ATTRIBUTION_IDS,
  CATEGORY_META,
  INITIAL_CENTER,
  INITIAL_ZOOM,
  ORDERED_CATEGORIES,
  SEARCH_RADIUS_METERS,
} from '../constants/london';
import type { CommunitySpot, NormalizedPlace } from '../types/neighborhood';
import { CommunitySpotMarker, PlaceMarker } from './PlaceMarker';

export interface CameraFocusTarget {
  position: google.maps.LatLngLiteral;
  zoom?: number;
  seq: number;
}

interface NeighborhoodMapProps {
  searchCenter: google.maps.LatLngLiteral;
  focusTarget: CameraFocusTarget | null;
  places: NormalizedPlace[];
  selectedPlaceId: string | null;
  compareIds: string[];
  communitySpots: CommunitySpot[];
  reverseGeocodePosition: google.maps.LatLngLiteral | null;
  showRadiusCircle: boolean;
  onSelectPlace: (placeId: string) => void;
  onSelectCommunitySpot: (spot: CommunitySpot) => void;
  onMapClick: (position: google.maps.LatLngLiteral) => void;
}

export function NeighborhoodMap({
  searchCenter,
  focusTarget,
  places,
  selectedPlaceId,
  compareIds,
  communitySpots,
  reverseGeocodePosition,
  showRadiusCircle,
  onSelectPlace,
  onSelectCommunitySpot,
  onMapClick,
}: NeighborhoodMapProps) {
  const mapsLib = useMapsLibrary('maps');
  useMapsLibrary('marker');

  const mapRef = useRef<google.maps.MapElement | null>(null);
  const circleRef = useRef<google.maps.Circle | null>(null);
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;

  const initialShowRadiusRef = useRef(showRadiusCircle);
  initialShowRadiusRef.current = showRadiusCircle;

  const initialCenterRef = useRef(searchCenter);
  initialCenterRef.current = searchCenter;

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    let clickListener: google.maps.MapsEventListener | null = null;

    const attachMap = () => {
      if (cancelled) return;
      const innerMap = mapRef.current?.innerMap;
      if (!innerMap) {
        rafId = requestAnimationFrame(attachMap);
        return;
      }

      innerMap.setOptions({
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
        clickableIcons: true,
      });

      circleRef.current = new mapsLib.Circle({
        map: initialShowRadiusRef.current ? innerMap : null,
        center: initialCenterRef.current,
        radius: SEARCH_RADIUS_METERS,
        strokeColor: '#2563EB',
        strokeOpacity: 0.65,
        strokeWeight: 2,
        fillColor: '#3B82F6',
        fillOpacity: 0.08,
        clickable: false,
      });

      clickListener = innerMap.addListener(
        'click',
        (event: google.maps.MapMouseEvent) => {
          if (!event.latLng) return;
          if (
            'placeId' in event &&
            typeof (event as google.maps.IconMouseEvent).stop === 'function'
          ) {
            (event as google.maps.IconMouseEvent).stop();
          }
          onMapClickRef.current({
            lat: event.latLng.lat(),
            lng: event.latLng.lng(),
          });
        },
      );
    };

    attachMap();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      clickListener?.remove();
      circleRef.current?.setMap(null);
      circleRef.current = null;
    };
  }, [mapsLib]);

  const centerLat = searchCenter.lat;
  const centerLng = searchCenter.lng;

  useEffect(() => {
    const circle = circleRef.current;
    const innerMap = mapRef.current?.innerMap;
    if (!circle || !innerMap) return;
    circle.setCenter({ lat: centerLat, lng: centerLng });
    circle.setMap(showRadiusCircle ? innerMap : null);
  }, [centerLat, centerLng, showRadiusCircle]);

  useEffect(() => {
    if (!focusTarget) return;
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;
    innerMap.panTo(focusTarget.position);
    if (typeof focusTarget.zoom === 'number') {
      innerMap.setZoom(focusTarget.zoom);
    }
  }, [focusTarget]);

  return (
    <div className="map-canvas-wrap">
      <gmp-map
        ref={mapRef}
        id="map-canvas"
        data-testid="map-canvas"
        mapId="DEMO_MAP_ID"
        center={INITIAL_CENTER}
        zoom={INITIAL_ZOOM}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={{ width: '100%', height: '100%' }}
      >
        {places.map((place) => (
          <PlaceMarker
            key={place.id}
            place={place}
            isSelected={selectedPlaceId === place.id}
            isCompared={compareIds.includes(place.id)}
            onSelect={onSelectPlace}
          />
        ))}

        {communitySpots.map((spot) => (
          <CommunitySpotMarker
            key={spot.id}
            spot={spot}
            isSelected={false}
            onSelect={onSelectCommunitySpot}
          />
        ))}

        {reverseGeocodePosition && (
          <gmp-advanced-marker
            position={reverseGeocodePosition}
            title="Selected Map Location"
            zIndex={260}
          >
            <div className="reverse-pin">
              <Crosshair size={16} strokeWidth={2.5} />
            </div>
          </gmp-advanced-marker>
        )}
      </gmp-map>

      <div className="map-overlay-legend" aria-label="Map marker legend">
        {ORDERED_CATEGORIES.map((cat) => {
          const meta = CATEGORY_META[cat];
          return (
            <span key={cat} className="legend-item">
              <span
                className="legend-dot"
                style={{ backgroundColor: meta.color }}
              />
              <span>{meta.label}</span>
            </span>
          );
        })}
        <span className="legend-item">
          <span className="legend-dot legend-dot--community" />
          <span>Community Spots</span>
        </span>
      </div>

      <div className="map-click-hint">
        <MapPin size={13} />
        <span>Click anywhere on the map to reverse-geocode &amp; pin a spot</span>
      </div>
    </div>
  );
}
