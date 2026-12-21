import { useCallback, useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import {
  ATTRIBUTION_IDS,
  DAY_META,
  INITIAL_TOKYO_CENTER,
  INITIAL_ZOOM,
} from '../constants/maps';
import type {
  ComputedDayRoute,
  DestinationPreset,
  ItineraryDayId,
  PlaceCardItem,
} from '../types/itinerary';

const MAP_ELEMENT_STYLE: CSSProperties = {
  width: '100%',
  height: '100%',
  display: 'block',
};

interface MapWorkspaceProps {
  destination: DestinationPreset;
  activeDay: ItineraryDayId;
  stops: PlaceCardItem[];
  activeRoute: ComputedDayRoute | null;
  selectedPlace: PlaceCardItem | null;
  onSelectPlace: (place: PlaceCardItem) => void;
  onInnerMapReady: (innerMap: google.maps.Map) => void;
}

export function MapWorkspace({
  destination,
  activeDay,
  stops,
  activeRoute,
  selectedPlace,
  onSelectPlace,
  onInnerMapReady,
}: MapWorkspaceProps) {
  const mapElementRef = useRef<google.maps.MapElement>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const lastFitKeyRef = useRef<string>('');

  const { InfoWindow } = useMapsLibrary('maps');
  const { LatLngBounds } = useMapsLibrary('core');

  const dayMeta = DAY_META[activeDay];

  // Map lookup for stable marker click callback without inline closures
  const markerLookup = useMemo(() => {
    const map = new Map<string, { place: PlaceCardItem; stopNumber: number | null }>();
    stops.forEach((stop, index) => {
      map.set(stop.id, { place: stop, stopNumber: index + 1 });
    });
    if (selectedPlace && !map.has(selectedPlace.id)) {
      map.set(selectedPlace.id, { place: selectedPlace, stopNumber: null });
    }
    return map;
  }, [stops, selectedPlace]);

  const markerLookupRef = useRef(markerLookup);
  markerLookupRef.current = markerLookup;

  const onSelectPlaceRef = useRef(onSelectPlace);
  onSelectPlaceRef.current = onSelectPlace;

  // Expose innerMap once mounted and set clean UI options
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap) return;
    innerMap.setOptions({
      mapTypeControl: false,
      fullscreenControl: true,
      streetViewControl: true,
      gestureHandling: 'greedy',
    });
    onInnerMapReady(innerMap);
  }, [onInnerMapReady]);

  // Draw active day's Routes API polyline(s) on innerMap
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap) return;

    // Clear previous polylines
    polylinesRef.current.forEach((poly) => poly.setMap(null));
    polylinesRef.current = [];

    if (!activeRoute || activeRoute.routes.length === 0) {
      return;
    }

    const created: google.maps.Polyline[] = [];
    for (const routeObj of activeRoute.routes) {
      const routePolylines = routeObj.createPolylines({
        polylineOptions: {
          strokeColor: dayMeta.color,
          strokeOpacity: 0.92,
          strokeWeight: 5,
        },
      });
      for (const poly of routePolylines) {
        poly.setMap(innerMap);
        created.push(poly);
      }
    }

    polylinesRef.current = created;

    return () => {
      created.forEach((poly) => poly.setMap(null));
    };
  }, [activeRoute, dayMeta.color]);

  // Fit bounds when destination, active day, or stop list changes (primitive key prevents camera snap-back)
  const fitKey = `${destination.id}:${activeDay}:${stops.map((s) => s.id).join(',')}`;
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap || lastFitKeyRef.current === fitKey) return;
    lastFitKeyRef.current = fitKey;

    if (stops.length === 0) {
      innerMap.panTo(destination.center);
      innerMap.setZoom(destination.zoom);
      return;
    }

    if (stops.length === 1) {
      innerMap.panTo(stops[0].location);
      innerMap.setZoom(14);
      return;
    }

    const bounds = new LatLngBounds();
    for (const stop of stops) {
      bounds.extend(stop.location);
    }
    innerMap.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
  }, [fitKey, destination.center, destination.zoom, stops, LatLngBounds]);

  // Pan gently when user inspects a discovery place outside the active day stops
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap || !selectedPlace) return;
    const isInActiveStops = stops.some((s) => s.id === selectedPlace.id);
    if (!isInActiveStops) {
      innerMap.panTo(selectedPlace.location);
    }
  }, [selectedPlace, stops]);

  const handleMarkerClick = useCallback(
    (event: google.maps.marker.AdvancedMarkerClickEvent) => {
      const markerEl = event.currentTarget as HTMLElement | null;
      const placeId = markerEl?.dataset?.placeId;
      if (!placeId) return;

      const entry = markerLookupRef.current.get(placeId);
      if (!entry) return;

      onSelectPlaceRef.current(entry.place);

      const innerMap = mapElementRef.current?.innerMap;
      if (!innerMap || !markerEl) return;

      if (!infoWindowRef.current) {
        infoWindowRef.current = new InfoWindow();
      }

      // Build InfoWindow content safely via DOM APIs (zero innerHTML)
      const container = document.createElement('div');
      container.className = 'map-infowindow';

      const heading = document.createElement('div');
      heading.className = 'map-infowindow-title';
      heading.textContent =
        entry.stopNumber !== null
          ? `#${entry.stopNumber} · ${entry.place.displayName}`
          : entry.place.displayName;
      container.appendChild(heading);

      if (entry.place.primaryTypeDisplayName || entry.place.rating !== null) {
        const sub = document.createElement('div');
        sub.className = 'map-infowindow-meta';
        const parts: string[] = [];
        if (entry.place.primaryTypeDisplayName) {
          parts.push(entry.place.primaryTypeDisplayName);
        }
        if (entry.place.rating !== null) {
          parts.push(`★ ${entry.place.rating.toFixed(1)}`);
        }
        sub.textContent = parts.join(' · ');
        container.appendChild(sub);
      }

      if (entry.place.formattedAddress) {
        const addr = document.createElement('div');
        addr.className = 'map-infowindow-address';
        addr.textContent = entry.place.formattedAddress;
        container.appendChild(addr);
      }

      infoWindowRef.current.setContent(container);
      infoWindowRef.current.open({
        map: innerMap,
        anchor: markerEl as unknown as google.maps.marker.AdvancedMarkerElement,
      });
    },
    [InfoWindow],
  );

  const showPreviewPin =
    selectedPlace !== null && !stops.some((stop) => stop.id === selectedPlace.id);

  return (
    <div className="map-pane" data-testid="map-container">
      <gmp-map
        ref={mapElementRef}
        mapId="DEMO_MAP_ID"
        center={INITIAL_TOKYO_CENTER}
        zoom={INITIAL_ZOOM}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={MAP_ELEMENT_STYLE}
      >
        {stops.map((stop, index) => {
          const isSelected = selectedPlace?.id === stop.id;
          return (
            <gmp-advanced-marker
              key={`${activeDay}-${stop.id}`}
              data-place-id={stop.id}
              position={stop.location}
              title={`${dayMeta.label} Stop ${index + 1}: ${stop.displayName}`}
              zIndex={isSelected ? 200 : 100 - index}
              gmpClickable
              ongmp-click={handleMarkerClick}
            >
              <div
                className={`numbered-pin ${isSelected ? 'is-selected' : ''}`}
                style={{
                  backgroundColor: dayMeta.color,
                  borderColor: isSelected ? '#0F172A' : '#FFFFFF',
                }}
              >
                <span className="numbered-pin-index">{index + 1}</span>
              </div>
            </gmp-advanced-marker>
          );
        })}

        {showPreviewPin && selectedPlace && (
          <gmp-advanced-marker
            key={`preview-${selectedPlace.id}`}
            data-place-id={selectedPlace.id}
            position={selectedPlace.location}
            title={`Preview: ${selectedPlace.displayName}`}
            zIndex={250}
            gmpClickable
            ongmp-click={handleMarkerClick}
          >
            <div className="preview-pin">
              <span>Preview</span>
            </div>
          </gmp-advanced-marker>
        )}
      </gmp-map>

      <div className="map-legend-overlay" aria-hidden="true">
        <span className="legend-dot" style={{ backgroundColor: dayMeta.color }} />
        <span>
          {dayMeta.label} Route ({stops.length} {stops.length === 1 ? 'stop' : 'stops'})
        </span>
      </div>
    </div>
  );
}
