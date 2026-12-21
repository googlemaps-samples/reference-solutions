import { useEffect, useRef } from 'react';
import {
  AdvancedMarker,
  Circle,
  Map as GoogleMapView,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import type { MapMouseEvent } from '@vis.gl/react-google-maps';
import {
  ATTRIBUTION_ID,
  CATEGORY_META,
  INITIAL_PRESET,
  SEARCH_RADIUS_METERS,
} from '../constants/neighborhoods';
import type {
  CommunitySpot,
  DiscoveredPlace,
  LatLngPoint,
  ReverseGeocodeInfo,
} from '../types/places';

interface NeighborhoodMapProps {
  searchCenter: LatLngPoint;
  cameraRequestNonce: number;
  targetZoom: number;
  places: DiscoveredPlace[];
  selectedPlaceId: string | null;
  comparisonIds: string[];
  showRadiusCircle: boolean;
  reverseGeocodeInfo: ReverseGeocodeInfo | null;
  communitySpots: CommunitySpot[];
  selectedSpotId: string | null;
  onSelectPlace: (place: DiscoveredPlace) => void;
  onSelectCommunitySpot: (spot: CommunitySpot) => void;
  onMapClick: (latLng: LatLngPoint) => void;
}

function CameraController({
  center,
  zoom,
  requestNonce,
}: {
  center: LatLngPoint;
  zoom: number;
  requestNonce: number;
}) {
  const map = useMap();
  const prevNonceRef = useRef<number>(0);

  useEffect(() => {
    if (!map || requestNonce === prevNonceRef.current) return;
    prevNonceRef.current = requestNonce;
    map.panTo(center);
    map.setZoom(zoom);
  }, [map, center, zoom, requestNonce]);

  return null;
}

export function NeighborhoodMap({
  searchCenter,
  cameraRequestNonce,
  targetZoom,
  places,
  selectedPlaceId,
  comparisonIds,
  showRadiusCircle,
  reverseGeocodeInfo,
  communitySpots,
  selectedSpotId,
  onSelectPlace,
  onSelectCommunitySpot,
  onMapClick,
}: NeighborhoodMapProps) {
  const handleMapClick = (event: MapMouseEvent) => {
    const latLng = event.detail.latLng;
    if (!latLng) return;
    onMapClick({ lat: latLng.lat, lng: latLng.lng });
  };

  return (
    <div id="map-canvas" className="map-canvas-wrapper">
      <GoogleMapView
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={[ATTRIBUTION_ID]}
        defaultCenter={INITIAL_PRESET.center}
        defaultZoom={INITIAL_PRESET.zoom}
        gestureHandling="greedy"
        clickableIcons={false}
        draggableCursor="crosshair"
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={true}
        onClick={handleMapClick}
        style={{ width: '100%', height: '100%' }}
      >
        <CameraController
          center={searchCenter}
          zoom={targetZoom}
          requestNonce={cameraRequestNonce}
        />

        {showRadiusCircle && (
          <Circle
            center={searchCenter}
            radius={SEARCH_RADIUS_METERS}
            clickable={false}
            strokeColor="#2563eb"
            strokeOpacity={0.75}
            strokeWeight={2}
            fillColor="#3b82f6"
            fillOpacity={0.07}
          />
        )}

        <AdvancedMarker
          position={searchCenter}
          title="Active Neighborhood Search Center"
          zIndex={5}
        >
          <Pin
            background="#1d4ed8"
            borderColor="#1e3a8a"
            glyphColor="#ffffff"
            glyphText="•"
            scale={0.95}
          />
        </AdvancedMarker>

        {places.map((place) => {
          const meta = CATEGORY_META[place.category];
          const isSelected = place.id === selectedPlaceId;
          const isCompared = comparisonIds.includes(place.id);
          return (
            <AdvancedMarker
              key={place.id}
              position={place.location}
              title={place.displayName}
              zIndex={isSelected ? 120 : isCompared ? 60 : 20}
              onClick={() => onSelectPlace(place)}
            >
              <Pin
                background={meta.color}
                borderColor={isSelected ? '#111827' : meta.borderColor}
                glyphColor="#ffffff"
                glyphText={meta.glyphText}
                scale={isSelected ? 1.25 : isCompared ? 1.12 : 1}
              />
            </AdvancedMarker>
          );
        })}

        {communitySpots.map((spot) => {
          const isSelected = spot.id === selectedSpotId;
          return (
            <AdvancedMarker
              key={spot.id}
              position={spot.location}
              title={`Community Spot: ${spot.name}`}
              zIndex={isSelected ? 130 : 80}
              onClick={() => onSelectCommunitySpot(spot)}
            >
              <Pin
                background="#0f766e"
                borderColor={isSelected ? '#111827' : '#134e4a'}
                glyphColor="#ffffff"
                glyphText="★"
                scale={isSelected ? 1.25 : 1.05}
              />
            </AdvancedMarker>
          );
        })}

        {reverseGeocodeInfo && (
          <AdvancedMarker
            position={reverseGeocodeInfo.location}
            title={`Inspected Coordinates: ${reverseGeocodeInfo.formattedAddress}`}
            zIndex={140}
          >
            <Pin
              background="#0284c7"
              borderColor="#0c4a6e"
              glyphColor="#ffffff"
              glyphText="?"
              scale={1.18}
            />
          </AdvancedMarker>
        )}
      </GoogleMapView>

      <div className="map-legend-pill" aria-label="Map marker legend">
        <span className="legend-item">
          <span className="legend-dot" style={{ backgroundColor: '#d93025' }} />
          Restaurants
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ backgroundColor: '#b45309' }} />
          Cafes
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ backgroundColor: '#6d28d9' }} />
          Museums
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ backgroundColor: '#15803d' }} />
          Parks
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ backgroundColor: '#0f766e' }} />
          Community
        </span>
      </div>
    </div>
  );
}
