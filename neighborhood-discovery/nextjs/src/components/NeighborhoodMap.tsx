'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import {
  ATTRIBUTION_IDS,
  CATEGORY_META,
  COMMUNITY_SPOT_PIN,
  INITIAL_CENTER,
  INITIAL_ZOOM,
  INSPECTOR_PIN,
  SEARCH_RADIUS_METERS,
} from '@/lib/constants';
import type {
  CommunitySpot,
  LatLngPoint,
  NormalizedPlace,
} from '@/types/neighborhood';

const MAP_STYLE: React.CSSProperties = {
  width: '100%',
  height: '100%',
  display: 'block',
};

interface PlaceMarkerProps {
  place: NormalizedPlace;
  isSelected: boolean;
  isCompared: boolean;
  onSelect: (place: NormalizedPlace) => void;
}

function PlaceMarker({
  place,
  isSelected,
  isCompared,
  onSelect,
}: PlaceMarkerProps) {
  const { PinElement } = useMapsLibrary('marker');
  const markerRef = useRef<google.maps.marker.AdvancedMarkerElement>(null);
  const meta = CATEGORY_META[place.category];

  const position = useMemo(
    () => ({ lat: place.location.lat, lng: place.location.lng }),
    [place.location.lat, place.location.lng]
  );

  const pinElement = useMemo(() => {
    return new PinElement({
      background: meta.color,
      borderColor: meta.borderColor,
      glyphColor: meta.glyphColor,
      glyphText: meta.glyphText,
      scale: 1,
    });
  }, [PinElement, meta.borderColor, meta.color, meta.glyphColor, meta.glyphText]);

  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;
    marker.replaceChildren(pinElement);
  }, [pinElement]);

  useEffect(() => {
    pinElement.scale = isSelected ? 1.3 : isCompared ? 1.15 : 1;
    pinElement.borderColor = isSelected
      ? '#0F172A'
      : isCompared
        ? '#FACC15'
        : meta.borderColor;
  }, [isCompared, isSelected, meta.borderColor, pinElement]);

  const handleClick = useCallback(() => {
    onSelect(place);
  }, [onSelect, place]);

  return (
    <gmp-advanced-marker
      ref={markerRef}
      position={position}
      title={`${place.displayName} (${meta.singular})`}
      gmpClickable
      zIndex={isSelected ? 120 : isCompared ? 80 : 20}
      ongmp-click={handleClick}
    />
  );
}

interface CommunitySpotMarkerProps {
  spot: CommunitySpot;
  isSelected: boolean;
  onSelect: (spot: CommunitySpot) => void;
}

function CommunitySpotMarker({
  spot,
  isSelected,
  onSelect,
}: CommunitySpotMarkerProps) {
  const { PinElement } = useMapsLibrary('marker');
  const markerRef = useRef<google.maps.marker.AdvancedMarkerElement>(null);

  const position = useMemo(
    () => ({ lat: spot.location.lat, lng: spot.location.lng }),
    [spot.location.lat, spot.location.lng]
  );

  const pinElement = useMemo(() => {
    return new PinElement({
      background: COMMUNITY_SPOT_PIN.color,
      borderColor: COMMUNITY_SPOT_PIN.borderColor,
      glyphColor: COMMUNITY_SPOT_PIN.glyphColor,
      glyphText: COMMUNITY_SPOT_PIN.glyphText,
      scale: 1.1,
    });
  }, [PinElement]);

  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;
    marker.replaceChildren(pinElement);
  }, [pinElement]);

  useEffect(() => {
    pinElement.scale = isSelected ? 1.35 : 1.1;
    pinElement.borderColor = isSelected
      ? '#0F172A'
      : COMMUNITY_SPOT_PIN.borderColor;
  }, [isSelected, pinElement]);

  const handleClick = useCallback(() => {
    onSelect(spot);
  }, [onSelect, spot]);

  return (
    <gmp-advanced-marker
      ref={markerRef}
      position={position}
      title={`${spot.name} (Community Spot)`}
      gmpClickable
      zIndex={isSelected ? 130 : 90}
      ongmp-click={handleClick}
    />
  );
}

interface InspectorMarkerProps {
  location: LatLngPoint;
  addressLabel: string;
}

function InspectorMarker({ location, addressLabel }: InspectorMarkerProps) {
  const { PinElement } = useMapsLibrary('marker');
  const markerRef = useRef<google.maps.marker.AdvancedMarkerElement>(null);

  const position = useMemo(
    () => ({ lat: location.lat, lng: location.lng }),
    [location.lat, location.lng]
  );

  const pinElement = useMemo(() => {
    return new PinElement({
      background: INSPECTOR_PIN.color,
      borderColor: INSPECTOR_PIN.borderColor,
      glyphColor: INSPECTOR_PIN.glyphColor,
      glyphText: INSPECTOR_PIN.glyphText,
      scale: 1.25,
    });
  }, [PinElement]);

  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;
    marker.replaceChildren(pinElement);
  }, [pinElement]);

  return (
    <gmp-advanced-marker
      ref={markerRef}
      position={position}
      title={addressLabel || 'Clicked Map Location'}
      zIndex={150}
    />
  );
}

export interface CameraCommand {
  center: LatLngPoint;
  zoom?: number;
  seq: number;
}

interface NeighborhoodMapProps {
  places: NormalizedPlace[];
  communitySpots: CommunitySpot[];
  selectedPlaceId: string | null;
  selectedSpotId: string | null;
  comparedIds: string[];
  searchCenter: LatLngPoint;
  showRadiusCircle: boolean;
  inspectorLocation: LatLngPoint | null;
  inspectorAddress: string;
  cameraCommand: CameraCommand | null;
  onSelectPlace: (place: NormalizedPlace) => void;
  onSelectCommunitySpot: (spot: CommunitySpot) => void;
  onMapClick: (location: LatLngPoint) => void;
}

export function NeighborhoodMap({
  places,
  communitySpots,
  selectedPlaceId,
  selectedSpotId,
  comparedIds,
  searchCenter,
  showRadiusCircle,
  inspectorLocation,
  inspectorAddress,
  cameraCommand,
  onSelectPlace,
  onSelectCommunitySpot,
  onMapClick,
}: NeighborhoodMapProps) {
  const mapsLib = useMapsLibrary('maps');
  const mapRef = useRef<google.maps.MapElement>(null);
  const circleRef = useRef<google.maps.Circle | null>(null);
  const onMapClickRef = useRef(onMapClick);

  useEffect(() => {
    onMapClickRef.current = onMapClick;
  }, [onMapClick]);

  // Attach map click listener for reverse geocoding anywhere on the map
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    const listener = innerMap.addListener(
      'click',
      (event: google.maps.MapMouseEvent) => {
        if (!event.latLng) return;
        onMapClickRef.current({
          lat: event.latLng.lat(),
          lng: event.latLng.lng(),
        });
      }
    );

    return () => {
      listener.remove();
    };
  }, [mapsLib]);

  // Manage 5km search radius Circle overlay
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    if (!circleRef.current) {
      circleRef.current = new mapsLib.Circle({
        map: showRadiusCircle ? innerMap : null,
        center: { lat: searchCenter.lat, lng: searchCenter.lng },
        radius: SEARCH_RADIUS_METERS,
        strokeColor: '#4338CA',
        strokeOpacity: 0.6,
        strokeWeight: 1.75,
        fillColor: '#4338CA',
        fillOpacity: 0.06,
        clickable: false,
      });
    } else {
      circleRef.current.setCenter({
        lat: searchCenter.lat,
        lng: searchCenter.lng,
      });
      circleRef.current.setMap(showRadiusCircle ? innerMap : null);
    }
  }, [mapsLib, searchCenter.lat, searchCenter.lng, showRadiusCircle]);

  // Cleanup Circle on unmount
  useEffect(() => {
    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
    };
  }, []);

  // Imperatively pan/zoom camera when presets, search, or cards request a camera move
  useEffect(() => {
    if (!cameraCommand) return;
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    innerMap.panTo({
      lat: cameraCommand.center.lat,
      lng: cameraCommand.center.lng,
    });
    if (typeof cameraCommand.zoom === 'number') {
      innerMap.setZoom(cameraCommand.zoom);
    }
  }, [cameraCommand]);

  const comparedSet = useMemo(() => new Set(comparedIds), [comparedIds]);

  return (
    <div className="relative h-full w-full min-h-[360px]">
      <gmp-map
        ref={mapRef}
        id="map-canvas"
        data-testid="map-canvas"
        center={INITIAL_CENTER}
        zoom={INITIAL_ZOOM}
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={MAP_STYLE}
      >
        {places.map((place) => (
          <PlaceMarker
            key={place.id}
            place={place}
            isSelected={place.id === selectedPlaceId}
            isCompared={comparedSet.has(place.id)}
            onSelect={onSelectPlace}
          />
        ))}

        {communitySpots.map((spot) => (
          <CommunitySpotMarker
            key={spot.id}
            spot={spot}
            isSelected={spot.id === selectedSpotId}
            onSelect={onSelectCommunitySpot}
          />
        ))}

        {inspectorLocation && (
          <InspectorMarker
            location={inspectorLocation}
            addressLabel={inspectorAddress}
          />
        )}
      </gmp-map>

      {/* Subtle Floating Map Legend & Click Hint */}
      <div className="pointer-events-none absolute bottom-4 left-4 z-10 hidden flex-col gap-1.5 sm:flex">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/90 bg-white/95 px-3 py-2 text-[11px] font-medium text-slate-700 shadow-md backdrop-blur-xs">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
            Restaurants
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0F766E]" />
            Cafes
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#4338CA]" />
            Museums
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#15803D]" />
            Parks
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#BE123C]" />
            Community
          </span>
          <span className="ml-1 border-l border-slate-200 pl-2 text-slate-500">
            Click anywhere on map to reverse-geocode
          </span>
        </div>
      </div>
    </div>
  );
}
