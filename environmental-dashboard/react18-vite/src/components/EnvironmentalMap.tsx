import { useCallback, useEffect, useRef } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  type MapMouseEvent,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type {
  ActiveLocation,
  MapDisplayType,
  SolarBuildingInsightsResponse,
} from '../types/environmental';

export const PHOENIX_SEED_CENTER = { lat: 33.4484, lng: -112.074 };
export const PHOENIX_SEED_ZOOM = 16;
export const PHOENIX_SEED_QUERY = 'Phoenix City Hall, Phoenix, AZ';

interface EnvironmentalMapProps {
  activeLocation: ActiveLocation;
  mapTypeId: MapDisplayType;
  showAqiLayer: boolean;
  solarData: SolarBuildingInsightsResponse | null;
  cameraRequest: {
    lat: number;
    lng: number;
    zoom?: number;
    viewport?: google.maps.LatLngBounds | null;
    nonce: number;
  } | null;
  onLocationChange: (location: ActiveLocation) => void;
  onSeedResolved: (location: ActiveLocation) => void;
}

function MapEffectsController({
  activeLocation,
  showAqiLayer,
  solarData,
  cameraRequest,
  onSeedResolved,
}: Pick<
  EnvironmentalMapProps,
  'activeLocation' | 'showAqiLayer' | 'solarData' | 'cameraRequest' | 'onSeedResolved'
>) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const placesLib = useMapsLibrary('places');

  const aqiOverlayRef = useRef<google.maps.ImageMapType | null>(null);
  const solarBoxRef = useRef<google.maps.Rectangle | null>(null);
  const seedFetchedRef = useRef(false);
  const onSeedResolvedRef = useRef(onSeedResolved);
  onSeedResolvedRef.current = onSeedResolved;

  // Resolve initial Phoenix City Hall query once via Places API (New) Place.searchByText
  useEffect(() => {
    if (!placesLib || seedFetchedRef.current) return;
    seedFetchedRef.current = true;

    let cancelled = false;
    void placesLib.Place.searchByText({
      textQuery: PHOENIX_SEED_QUERY,
      fields: ['id', 'displayName', 'formattedAddress', 'location'],
      maxResultCount: 1,
    })
      .then(({ places }) => {
        if (cancelled || !places || places.length === 0) return;
        const top = places[0];
        if (!top.location) return;
        onSeedResolvedRef.current({
          name: top.displayName || 'Phoenix City Hall',
          formattedAddress: top.formattedAddress || 'Phoenix, AZ',
          lat: top.location.lat(),
          lng: top.location.lng(),
          placeId: top.id,
          source: 'seed',
        });
      })
      .catch((err: unknown) => {
        console.warn('Seed place resolution fallback in use:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib]);

  // Camera pan/zoom updates from search or reset button
  useEffect(() => {
    if (!map || !cameraRequest) return;
    if (cameraRequest.viewport) {
      map.fitBounds(cameraRequest.viewport);
    } else {
      map.panTo({ lat: cameraRequest.lat, lng: cameraRequest.lng });
      if (typeof cameraRequest.zoom === 'number') {
        map.setZoom(cameraRequest.zoom);
      }
    }
  }, [map, cameraRequest]);

  // Toggle native ImageMapType US_AQI raster tile overlay without WebGL
  useEffect(() => {
    if (!map || !coreLib) return;

    const removeExistingOverlay = () => {
      const existing = aqiOverlayRef.current;
      if (!existing) return;
      const overlays = map.overlayMapTypes;
      for (let i = overlays.getLength() - 1; i >= 0; i -= 1) {
        if (overlays.getAt(i) === existing) {
          overlays.removeAt(i);
        }
      }
      aqiOverlayRef.current = null;
    };

    if (!showAqiLayer) {
      removeExistingOverlay();
      return;
    }

    const tileLayer = new google.maps.ImageMapType({
      name: 'US_AQI',
      tileSize: new coreLib.Size(256, 256),
      opacity: 0.58,
      getTileUrl: (coord, zoom) => {
        if (zoom < 0 || zoom > 16) return null;
        const maxTile = 1 << zoom;
        if (coord.y < 0 || coord.y >= maxTile) return null;
        const x = ((coord.x % maxTile) + maxTile) % maxTile;
        return `/api/air-quality/tiles?mapType=US_AQI&zoom=${zoom}&x=${x}&y=${coord.y}`;
      },
    });

    removeExistingOverlay();
    map.overlayMapTypes.insertAt(0, tileLayer);
    aqiOverlayRef.current = tileLayer;

    return () => {
      removeExistingOverlay();
    };
  }, [map, coreLib, showAqiLayer]);

  // Render Solar API building boundingBox highlight polygon/rectangle
  useEffect(() => {
    if (!map) return;

    if (solarBoxRef.current) {
      solarBoxRef.current.setMap(null);
      solarBoxRef.current = null;
    }

    const box = solarData?.boundingBox;
    if (!box?.sw || !box?.ne) return;

    const rectangle = new google.maps.Rectangle({
      map,
      clickable: false,
      bounds: {
        south: box.sw.latitude,
        west: box.sw.longitude,
        north: box.ne.latitude,
        east: box.ne.longitude,
      },
      strokeColor: '#d97706',
      strokeOpacity: 0.92,
      strokeWeight: 2,
      fillColor: '#f59e0b',
      fillOpacity: 0.2,
    });

    solarBoxRef.current = rectangle;

    return () => {
      rectangle.setMap(null);
      if (solarBoxRef.current === rectangle) {
        solarBoxRef.current = null;
      }
    };
  }, [map, solarData, activeLocation.lat, activeLocation.lng]);

  return null;
}

export function EnvironmentalMap({
  activeLocation,
  mapTypeId,
  showAqiLayer,
  solarData,
  cameraRequest,
  onLocationChange,
  onSeedResolved,
}: EnvironmentalMapProps) {
  const placesLib = useMapsLibrary('places');
  const geocodingLib = useMapsLibrary('geocoding');

  const handleMapClick = useCallback(
    async (event: MapMouseEvent) => {
      const latLng = event.detail.latLng;
      if (!latLng) return;

      const lat = latLng.lat;
      const lng = latLng.lng;
      const clickedPlaceId = event.detail.placeId;

      if (clickedPlaceId && placesLib) {
        try {
          const place = new placesLib.Place({ id: clickedPlaceId });
          await place.fetchFields({
            fields: ['id', 'displayName', 'formattedAddress', 'location'],
          });
          const resolvedLat = place.location?.lat() ?? lat;
          const resolvedLng = place.location?.lng() ?? lng;
          onLocationChange({
            name: place.displayName || 'Selected Building',
            formattedAddress: place.formattedAddress || `${resolvedLat.toFixed(4)}, ${resolvedLng.toFixed(4)}`,
            lat: resolvedLat,
            lng: resolvedLng,
            placeId: place.id,
            source: 'map-click',
          });
          return;
        } catch {
          // Fall through to reverse geocoding
        }
      }

      if (geocodingLib) {
        try {
          const geocoder = new geocodingLib.Geocoder();
          const result = await geocoder.geocode({ location: { lat, lng } });
          const first = result.results?.[0];
          if (first) {
            onLocationChange({
              name: first.address_components?.[0]?.short_name
                ? `${first.address_components[0].short_name} ${first.address_components[1]?.short_name ?? ''}`.trim()
                : 'Selected Rooftop',
              formattedAddress: first.formatted_address,
              lat,
              lng,
              placeId: first.place_id,
              source: 'map-click',
            });
            return;
          }
        } catch {
          // Fall through to coordinate label
        }
      }

      onLocationChange({
        name: 'Inspected Coordinates',
        formattedAddress: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        lat,
        lng,
        source: 'map-click',
      });
    },
    [placesLib, geocodingLib, onLocationChange],
  );

  return (
    <div className="map-pane" data-testid="map-container">
      <GoogleMap
        style={{ width: '100%', height: '100%' }}
        defaultCenter={PHOENIX_SEED_CENTER}
        defaultZoom={PHOENIX_SEED_ZOOM}
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}
        mapTypeId={mapTypeId}
        gestureHandling="greedy"
        clickableIcons={true}
        streetViewControl={false}
        fullscreenControl={false}
        mapTypeControl={false}
        onClick={handleMapClick}
      >
        <MapEffectsController
          activeLocation={activeLocation}
          showAqiLayer={showAqiLayer}
          solarData={solarData}
          cameraRequest={cameraRequest}
          onSeedResolved={onSeedResolved}
        />
        <AdvancedMarker
          position={{ lat: activeLocation.lat, lng: activeLocation.lng }}
          title={activeLocation.name}
        >
          <Pin
            background="#0f766e"
            borderColor="#042f2e"
            glyphColor="#ffffff"
          />
        </AdvancedMarker>
      </GoogleMap>

      <div className="map-hud-top">
        <span className="map-hud-pill">
          Click any building rooftop on the map to inspect local conditions &amp; solar potential
        </span>
      </div>

      {showAqiLayer && (
        <div className="map-aqi-legend" role="region" aria-label="US AQI heatmap legend">
          <div className="legend-title">US AQI Overlay</div>
          <div className="legend-scale">
            <span className="legend-chip aqi-good">0-50 Good</span>
            <span className="legend-chip aqi-mod">51-100 Mod</span>
            <span className="legend-chip aqi-usg">101-150 USG</span>
            <span className="legend-chip aqi-unhealthy">151+ Unhealthy</span>
          </div>
          <div className="legend-attribution">Air Quality tiles via Google Maps Platform</div>
        </div>
      )}
    </div>
  );
}
