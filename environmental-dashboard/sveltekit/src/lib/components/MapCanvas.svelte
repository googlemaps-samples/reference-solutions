<script lang="ts">
  import { onMount } from 'svelte';
  import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
  import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
  import type { BaseMapType, SelectedLocation, SolarLatLng } from '#lib/types/environmental';

  interface Props {
    location: SelectedLocation;
    mapType: BaseMapType;
    aqiOverlayEnabled: boolean;
    solarBoundingBox: { sw: SolarLatLng; ne: SolarLatLng } | null;
    autocompleteHost: HTMLDivElement | null;
    onSelectLocation: (loc: SelectedLocation, options?: { skipPan?: boolean }) => void;
    onApiKeyStatus: (hasKey: boolean) => void;
  }

  let {
    location,
    mapType,
    aqiOverlayEnabled,
    solarBoundingBox,
    autocompleteHost,
    onSelectLocation,
    onApiKeyStatus
  }: Props = $props();

  let mapElement: HTMLDivElement | null = null;
  let map = $state<google.maps.Map | null>(null);
  let marker = $state<google.maps.marker.AdvancedMarkerElement | null>(null);
  let solarRectangle = $state<google.maps.Rectangle | null>(null);
  let aqiTileLayer = $state<google.maps.ImageMapType | null>(null);
  let mapError = $state<string | null>(null);
  let missingKey = $state(false);
  let lastPannedCoords = $state<string>('');

  onMount(() => {
    let disposed = false;
    const apiKey = PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? '';

    if (!apiKey || apiKey === 'your_google_maps_api_key_here') {
      missingKey = true;
      onApiKeyStatus(false);
      return;
    }

    onApiKeyStatus(true);

    async function initMap() {
      if (!mapElement) return;
      try {
        setOptions({
          key: apiKey,
          v: 'weekly',
          language: 'en',
          region: 'US'
        });

        const [mapsLib, markerLib, placesLib, geocodingLib, coreLib] = await Promise.all([
          importLibrary('maps'),
          importLibrary('marker'),
          importLibrary('places'),
          importLibrary('geocoding'),
          importLibrary('core')
        ]);

        if (disposed || !mapElement) return;

        const { Map, ImageMapType, Rectangle } = mapsLib;
        const { AdvancedMarkerElement, PinElement } = markerLib;
        const { PlaceAutocompleteElement } = placesLib;
        const { Geocoder } = geocodingLib;
        const { Size } = coreLib;

        const initialCenter = { lat: location.lat, lng: location.lng };
        lastPannedCoords = `${location.lat.toFixed(5)},${location.lng.toFixed(5)}`;

        const mapInstance = new Map(mapElement, {
          center: initialCenter,
          zoom: 16,
          mapId: 'DEMO_MAP_ID',
          mapTypeId: mapType,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          clickableIcons: true,
          draggableCursor: 'crosshair',
          internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
        });

        const pin = new PinElement({
          background: '#0f766e',
          borderColor: '#ffffff',
          glyphColor: '#ffffff',
          scale: 1.15
        });

        const markerInstance = new AdvancedMarkerElement({
          map: mapInstance,
          position: initialCenter,
          title: location.name,
          content: pin
        });

        const aqiOverlay = new ImageMapType({
          name: 'US AQI',
          minZoom: 0,
          maxZoom: 16,
          tileSize: new Size(256, 256),
          opacity: 0.65,
          getTileUrl: (coord, zoom) => {
            if (zoom < 0 || zoom > 16) return '';
            const tileRange = 1 << zoom;
            if (coord.y < 0 || coord.y >= tileRange) return '';
            const x = ((coord.x % tileRange) + tileRange) % tileRange;
            return `/api/air-quality/tiles?mapType=US_AQI&zoom=${zoom}&x=${x}&y=${coord.y}`;
          }
        });

        const rect = new Rectangle({
          strokeColor: '#f59e0b',
          strokeOpacity: 0.9,
          strokeWeight: 2,
          fillColor: '#fbbf24',
          fillOpacity: 0.22,
          clickable: false,
          map: null
        });

        const geocoder = new Geocoder();

        mapInstance.addListener('click', async (event: google.maps.MapMouseEvent) => {
          if (!event.latLng) return;
          const lat = event.latLng.lat();
          const lng = event.latLng.lng();

          lastPannedCoords = `${lat.toFixed(5)},${lng.toFixed(5)}`;
          markerInstance.position = { lat, lng };

          let resolvedName = 'Selected Building / Coordinate';
          let resolvedAddress = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
          let placeId: string | undefined;

          try {
            const { results } = await geocoder.geocode({ location: { lat, lng } });
            if (results?.[0]) {
              resolvedAddress = results[0].formatted_address ?? resolvedAddress;
              resolvedName =
                results[0].address_components?.[0]?.short_name &&
                results[0].address_components?.[1]?.short_name
                  ? `${results[0].address_components[0].short_name} ${results[0].address_components[1].short_name}`
                  : resolvedAddress.split(',')[0] ?? resolvedName;
              placeId = results[0].place_id;
            }
          } catch {
            // Keep coordinate fallback if reverse geocoding is unavailable
          }

          onSelectLocation(
            {
              name: resolvedName,
              formattedAddress: resolvedAddress,
              lat,
              lng,
              placeId,
              source: 'map-click'
            },
            { skipPan: true }
          );
        });

        if (autocompleteHost) {
          const autocomplete = new PlaceAutocompleteElement({
            locationBias: initialCenter
          });

          autocomplete.addEventListener('gmp-select', async ({ placePrediction }) => {
            const place = placePrediction.toPlace();
            await place.fetchFields({
              fields: ['id', 'displayName', 'formattedAddress', 'location', 'viewport']
            });
            if (!place.location) return;
            const lat = place.location.lat();
            const lng = place.location.lng();
            lastPannedCoords = `${lat.toFixed(5)},${lng.toFixed(5)}`;
            markerInstance.position = { lat, lng };

            if (place.viewport) {
              mapInstance.fitBounds(place.viewport);
            } else {
              mapInstance.panTo({ lat, lng });
              mapInstance.setZoom(17);
            }

            onSelectLocation(
              {
                name: place.displayName ?? 'Selected Location',
                formattedAddress: place.formattedAddress ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
                lat,
                lng,
                placeId: place.id,
                source: 'autocomplete'
              },
              { skipPan: true }
            );
          });

          autocompleteHost.replaceChildren(autocomplete);
        }

        map = mapInstance;
        marker = markerInstance;
        aqiTileLayer = aqiOverlay;
        solarRectangle = rect;
      } catch (err) {
        if (!disposed) {
          mapError =
            err instanceof Error ? err.message : 'Unable to initialize Google Maps JavaScript API.';
        }
      }
    }

    void initMap();

    return () => {
      disposed = true;
    };
  });

  $effect(() => {
    if (!map || !marker) return;
    const coordKey = `${location.lat.toFixed(5)},${location.lng.toFixed(5)}`;
    marker.position = { lat: location.lat, lng: location.lng };
    marker.title = location.name;
    if (coordKey !== lastPannedCoords) {
      lastPannedCoords = coordKey;
      map.panTo({ lat: location.lat, lng: location.lng });
      if (location.source === 'seed') {
        map.setZoom(16);
      }
    }
  });

  $effect(() => {
    if (!map) return;
    map.setMapTypeId(mapType);
  });

  $effect(() => {
    if (!map || !aqiTileLayer) return;
    map.overlayMapTypes.clear();
    if (aqiOverlayEnabled) {
      map.overlayMapTypes.push(aqiTileLayer);
    }
  });

  $effect(() => {
    if (!map || !solarRectangle) return;
    if (solarBoundingBox) {
      solarRectangle.setBounds({
        south: solarBoundingBox.sw.latitude,
        west: solarBoundingBox.sw.longitude,
        north: solarBoundingBox.ne.latitude,
        east: solarBoundingBox.ne.longitude
      });
      solarRectangle.setMap(map);
    } else {
      solarRectangle.setMap(null);
    }
  });
</script>

<div class="map-pane">
  <div class="map-canvas" data-testid="map-container" bind:this={mapElement}></div>

  {#if missingKey}
    <div class="map-overlay-notice">
      <h2 style="margin: 0 0 8px; font-size: 1rem; color: #0f172a;">
        Google Maps API Key Required
      </h2>
      <p style="margin: 0 0 10px; font-size: 0.84rem; color: #475569; line-height: 1.5;">
        Add <code>PUBLIC_GOOGLE_MAPS_API_KEY</code> to a local <code>.env</code> file (see
        <code>.env.example</code>) and restart the server to render the interactive map and live
        Weather, Air Quality, Pollen, and Solar APIs.
      </p>
      <p style="margin: 0; font-size: 0.8rem; color: #64748b; line-height: 1.45;">
        For zero-billing prototyping, mint a free Maps Demo Key at
        <a
          href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
          target="_blank"
          rel="noopener noreferrer"
          style="color: #0f766e; font-weight: 600;"
        >
          mapsplatform.google.com/maps-demo-key
        </a>.
      </p>
    </div>
  {:else if mapError}
    <div class="map-overlay-notice">
      <h2 style="margin: 0 0 8px; font-size: 1rem; color: #991b1b;">Map Initialization Issue</h2>
      <p style="margin: 0; font-size: 0.84rem; color: #475569; line-height: 1.5;">{mapError}</p>
    </div>
  {/if}

  <div class="map-hud">
    {#if aqiOverlayEnabled}
      <div class="aqi-legend">
        <span>US AQI</span>
        <span>Good</span>
        <span class="aqi-gradient-bar" aria-hidden="true"></span>
        <span>Hazardous</span>
      </div>
    {/if}
    <div class="map-hud-pill">
      <span>Click any building rooftop on the map to inspect local Weather, AQI, Pollen & Solar potential</span>
    </div>
  </div>
</div>
