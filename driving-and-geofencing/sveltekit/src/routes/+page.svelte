<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
  import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
  import { TerraDraw, TerraDrawPolygonMode, TerraDrawSelectMode } from 'terra-draw';
  import { TerraDrawGoogleMapsAdapter } from 'terra-draw-google-maps-adapter';
  import {
    AUSTIN_CENTER,
    INITIAL_ZOOM,
    SEED_SEARCH_QUERY,
    SEEDED_GEOFENCES,
    WORKER_GPS_PRESETS,
    formatDistance,
    formatDurationMs,
    getPolygonCentroid,
    type AuditStop,
    type ClockInLogEntry,
    type GeofenceZone,
    type LatLngPoint,
    type RouteSummaryData
  } from '../lib/austinData';

  const ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

  type DrawMode = 'static' | 'polygon' | 'select';

  let mapContainer: HTMLDivElement | undefined = $state();
  let autocompleteHost: HTMLDivElement | undefined = $state();

  let selectedPresetId = $state<string>(WORKER_GPS_PRESETS[0].id);
  let workerPosition = $state<LatLngPoint>({ ...WORKER_GPS_PRESETS[0].position });
  let workerAddress = $state<string>('Resolving street address...');
  let insideZone = $state<GeofenceZone | null>(null);
  let lastZoneId = $state<string | null>(null);
  let transitionStatus = $state<string>('Evaluating geofence boundary...');

  let drawnGeofences = $state<GeofenceZone[]>([]);
  let drawMode = $state<DrawMode>('static');

  let searchQuery = $state<string>(SEED_SEARCH_QUERY);
  let auditStops = $state<AuditStop[]>([]);
  let routeSummary = $state<RouteSummaryData | null>(null);
  let clockInLogs = $state<ClockInLogEntry[]>([]);

  let mapsReady = $state<boolean>(false);
  let isSearching = $state<boolean>(false);
  let isRouting = $state<boolean>(false);
  let mapError = $state<string | null>(null);

  const allGeofences = $derived<GeofenceZone[]>([...SEEDED_GEOFENCES, ...drawnGeofences]);
  const clockInEligible = $derived<boolean>(insideZone !== null);
  const currentPreset = $derived(
    WORKER_GPS_PRESETS.find((p) => p.id === selectedPresetId) ?? WORKER_GPS_PRESETS[0]
  );

  // Imperative Google Maps & Terra Draw handles (non-reactive runtime objects)
  let mapInstance: google.maps.Map | null = null;
  let infoWindowInstance: google.maps.InfoWindow | null = null;
  let geocoderInstance: google.maps.Geocoder | null = null;
  let workerMarker: google.maps.marker.AdvancedMarkerElement | null = null;
  let stopMarkers: google.maps.marker.AdvancedMarkerElement[] = [];
  let routePolylines: google.maps.Polyline[] = [];
  let seededPolygonMap = new Map<string, google.maps.Polygon>();
  let terraDrawInstance: TerraDraw | null = null;

  let AdvancedMarkerElementCtor: typeof google.maps.marker.AdvancedMarkerElement | null = null;
  let PinElementCtor: typeof google.maps.marker.PinElement | null = null;
  let PlaceCtor: typeof google.maps.places.Place | null = null;
  let RouteCtor: typeof google.maps.routes.Route | null = null;
  let LatLngBoundsCtor: typeof google.maps.LatLngBounds | null = null;

  function buildInfoWindowNode(title: string, lines: string[]): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.style.maxWidth = '240px';
    wrapper.style.fontFamily = 'Inter, system-ui, sans-serif';
    wrapper.style.color = '#0f172a';

    const heading = document.createElement('div');
    heading.style.fontWeight = '700';
    heading.style.fontSize = '13px';
    heading.style.marginBottom = '4px';
    heading.textContent = title;
    wrapper.appendChild(heading);

    for (const line of lines) {
      const p = document.createElement('div');
      p.style.fontSize = '12px';
      p.style.color = '#475569';
      p.style.lineHeight = '1.35';
      p.textContent = line;
      wrapper.appendChild(p);
    }

    return wrapper;
  }

  function updateWorkerMarkerVisual(isInside: boolean, zoneName: string | null) {
    if (!workerMarker || !PinElementCtor) return;
    workerMarker.position = workerPosition;
    workerMarker.title = isInside
      ? `Worker GPS — Inside ${zoneName ?? 'Geofence'}`
      : 'Worker GPS — Outside Geofence';

    const pin = new PinElementCtor({
      glyphText: 'W',
      background: isInside ? '#15803d' : '#dc2626',
      borderColor: '#ffffff',
      glyphColor: '#ffffff',
      scale: 1.15
    });
    workerMarker.replaceChildren(pin);
  }

  function evaluateWorkerGeofence() {
    if (!mapsReady || typeof google === 'undefined' || !google.maps?.geometry?.poly) {
      return;
    }

    const point = new google.maps.LatLng(workerPosition.lat, workerPosition.lng);
    let matchedZone: GeofenceZone | null = null;

    // Evaluate pre-seeded polygons first
    for (const zone of SEEDED_GEOFENCES) {
      const poly = seededPolygonMap.get(zone.id);
      if (poly && google.maps.geometry.poly.containsLocation(point, poly)) {
        matchedZone = zone;
        break;
      }
    }

    // Evaluate supervisor-drawn Terra Draw polygons
    if (!matchedZone) {
      for (const zone of drawnGeofences) {
        if (zone.coordinates.length < 3) continue;
        const tempPoly = new google.maps.Polygon({ paths: zone.coordinates });
        if (google.maps.geometry.poly.containsLocation(point, tempPoly)) {
          matchedZone = zone;
          break;
        }
      }
    }

    const prevId = lastZoneId;
    const nextId = matchedZone ? matchedZone.id : null;

    if (nextId && nextId !== prevId) {
      transitionStatus = `Entry detected: ${matchedZone!.name}`;
    } else if (!nextId && prevId) {
      transitionStatus = 'Exit detected: Worker left active geofence';
    } else if (matchedZone) {
      transitionStatus = `Active inside ${matchedZone.name}`;
    } else {
      transitionStatus = 'Outside all active site geofences';
    }

    lastZoneId = nextId;
    insideZone = matchedZone;
    updateWorkerMarkerVisual(matchedZone !== null, matchedZone?.name ?? null);
  }

  async function reverseGeocodeWorker(coords: LatLngPoint) {
    if (!geocoderInstance) return;
    workerAddress = 'Resolving street address...';
    try {
      const { results } = await geocoderInstance.geocode({ location: coords });
      if (results && results.length > 0 && results[0].formatted_address) {
        workerAddress = results[0].formatted_address;
      } else {
        workerAddress = `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)} (Austin, TX)`;
      }
    } catch {
      workerAddress = `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)} (Reverse geocode unavailable)`;
    }
  }

  async function setWorkerLocation(coords: LatLngPoint, presetId?: string) {
    if (presetId) {
      selectedPresetId = presetId;
    } else {
      selectedPresetId = 'custom';
    }
    workerPosition = { ...coords };
    evaluateWorkerGeofence();
    await reverseGeocodeWorker(coords);
  }

  function handlePresetChange(event: Event) {
    const target = event.currentTarget as HTMLSelectElement;
    const preset = WORKER_GPS_PRESETS.find((p) => p.id === target.value);
    if (!preset) return;
    void setWorkerLocation(preset.position, preset.id);
    if (mapInstance) {
      mapInstance.panTo(preset.position);
    }
  }

  function recordVerifiedClockIn() {
    if (!insideZone) return;
    const now = new Date();
    const entry: ClockInLogEntry = {
      id: `log-${now.getTime()}`,
      timestamp: now.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      }),
      workerName: currentPreset.workerName,
      zoneName: insideZone.name,
      address: workerAddress
    };
    clockInLogs = [entry, ...clockInLogs].slice(0, 5);
  }

  function syncDrawnGeofencesFromTerraDraw() {
    if (!terraDrawInstance) return;
    const snapshot = terraDrawInstance.getSnapshot();
    const polygons = snapshot.filter(
      (feature) =>
        feature.geometry.type === 'Polygon' &&
        !feature.properties?.currentlyDrawing &&
        Array.isArray(feature.geometry.coordinates?.[0]) &&
        feature.geometry.coordinates[0].length >= 4
    );

    drawnGeofences = polygons.map((feature, index) => {
      const ring = feature.geometry.coordinates[0] as number[][];
      // Drop closing duplicate vertex for Google Maps Polygon paths
      const openRing = ring.length > 3 ? ring.slice(0, -1) : ring;
      return {
        id: `drawn-${String(feature.id ?? index)}`,
        name: `Supervisor Zone #${index + 1}`,
        siteCode: `CUSTOM-${index + 1}`,
        source: 'drawn' as const,
        color: '#0f766e',
        coordinates: openRing.map(([lng, lat]) => ({ lat, lng }))
      };
    });

    evaluateWorkerGeofence();
  }

  function setTerraDrawMode(nextMode: DrawMode) {
    if (!terraDrawInstance) return;
    const targetMode: DrawMode = drawMode === nextMode && nextMode !== 'static' ? 'static' : nextMode;
    terraDrawInstance.setMode(targetMode);
    drawMode = targetMode;
  }

  function clearDrawnGeofences() {
    if (!terraDrawInstance) return;
    terraDrawInstance.clear();
    drawnGeofences = [];
    if (drawMode !== 'static') {
      terraDrawInstance.setMode('static');
      drawMode = 'static';
    }
    evaluateWorkerGeofence();
  }

  function focusZone(zone: GeofenceZone) {
    if (!mapInstance) return;
    const centroid = getPolygonCentroid(zone.coordinates);
    mapInstance.panTo(centroid);
    if ((mapInstance.getZoom() ?? INITIAL_ZOOM) < 14) {
      mapInstance.setZoom(14);
    }
    if (infoWindowInstance) {
      infoWindowInstance.setContent(
        buildInfoWindowNode(zone.name, [
          `Site Code: ${zone.siteCode}`,
          `Type: ${zone.source === 'seeded' ? 'Pre-seeded client geofence' : 'Supervisor-drawn geofence'}`,
          `Vertices: ${zone.coordinates.length}`
        ])
      );
      infoWindowInstance.setPosition(centroid);
      infoWindowInstance.open({ map: mapInstance, shouldFocus: false });
    }
  }

  function clearRouteGraphics() {
    for (const polyline of routePolylines) {
      polyline.setMap(null);
    }
    routePolylines = [];

    for (const marker of stopMarkers) {
      marker.map = null;
    }
    stopMarkers = [];
  }

  function renderAuditStopMarkers(stops: AuditStop[]) {
    if (!mapInstance || !AdvancedMarkerElementCtor || !PinElementCtor) return;

    for (const marker of stopMarkers) {
      marker.map = null;
    }
    stopMarkers = [];

    stops.forEach((stop, index) => {
      const pin = new PinElementCtor!({
        glyphText: String(index + 1),
        background: '#1d4ed8',
        borderColor: '#ffffff',
        glyphColor: '#ffffff'
      });

      const marker = new AdvancedMarkerElementCtor!({
        map: mapInstance!,
        position: stop.location,
        title: `Stop ${index + 1}: ${stop.displayName}`,
        content: pin
      });

      marker.addListener('click', () => {
        if (!infoWindowInstance || !mapInstance) return;
        const lines = [stop.formattedAddress];
        if (stop.legDistanceMeters !== undefined || stop.legDurationMillis !== undefined) {
          lines.push(
            `Leg ${index + 1}: ${formatDistance(stop.legDistanceMeters)} • ${formatDurationMs(stop.legDurationMillis)}`
          );
        }
        infoWindowInstance.setContent(
          buildInfoWindowNode(`Stop #${index + 1}: ${stop.displayName}`, lines)
        );
        infoWindowInstance.open({ map: mapInstance, anchor: marker, shouldFocus: false });
      });

      stopMarkers.push(marker);
    });
  }

  async function computeOptimizedAuditRoute(fitBoundsToRoute = false) {
    if (!RouteCtor || !mapInstance || auditStops.length === 0) {
      clearRouteGraphics();
      routeSummary = null;
      return;
    }

    isRouting = true;
    try {
      const origin = workerPosition;
      const stopsSnapshot = [...auditStops];

      if (stopsSnapshot.length === 1) {
        const { routes } = await RouteCtor.computeRoutes({
          origin,
          destination: stopsSnapshot[0].location,
          travelMode: 'DRIVING',
          routingPreference: 'TRAFFIC_AWARE',
          fields: ['path', 'distanceMeters', 'durationMillis', 'legs', 'localizedValues'],
          internalUsageAttributionIds: [ATTRIBUTION_ID]
        });

        clearRouteGraphics();
        if (routes && routes.length > 0) {
          const primaryRoute = routes[0];
          const polylines = primaryRoute.createPolylines({
            polylineOptions: {
              strokeColor: '#2563eb',
              strokeOpacity: 0.9,
              strokeWeight: 5
            }
          });
          polylines.forEach((p) => p.setMap(mapInstance));
          routePolylines = polylines;

          const leg = primaryRoute.legs?.[0];
          const updatedStops: AuditStop[] = [
            {
              ...stopsSnapshot[0],
              legDistanceMeters: leg?.distanceMeters ?? primaryRoute.distanceMeters,
              legDurationMillis: leg?.durationMillis ?? primaryRoute.durationMillis ?? undefined
            }
          ];
          auditStops = updatedStops;
          renderAuditStopMarkers(updatedStops);

          routeSummary = {
            totalDistanceText:
              primaryRoute.localizedValues?.distance ?? formatDistance(primaryRoute.distanceMeters),
            totalDurationText:
              primaryRoute.localizedValues?.duration ?? formatDurationMs(primaryRoute.durationMillis),
            stopCount: updatedStops.length,
            optimizedOrderIndices: [0]
          };
        }
        return;
      }

      // Multi-stop optimization: optimize intermediate waypoints while anchoring final stop
      const intermediateStops = stopsSnapshot.slice(0, -1);
      const finalStop = stopsSnapshot[stopsSnapshot.length - 1];

      const { routes } = await RouteCtor.computeRoutes({
        origin,
        intermediates: intermediateStops.map((stop) => ({
          location: stop.location,
          vehicleStopover: true
        })),
        destination: finalStop.location,
        travelMode: 'DRIVING',
        optimizeWaypointOrder: true,
        routingPreference: 'TRAFFIC_AWARE',
        fields: [
          'path',
          'distanceMeters',
          'durationMillis',
          'optimizedIntermediateWaypointIndices',
          'legs',
          'localizedValues'
        ],
        internalUsageAttributionIds: [ATTRIBUTION_ID]
      });

      clearRouteGraphics();

      if (!routes || routes.length === 0) {
        routeSummary = null;
        renderAuditStopMarkers(stopsSnapshot);
        return;
      }

      const primaryRoute = routes[0];
      const polylines = primaryRoute.createPolylines({
        polylineOptions: {
          strokeColor: '#2563eb',
          strokeOpacity: 0.9,
          strokeWeight: 5
        }
      });
      polylines.forEach((p) => p.setMap(mapInstance));
      routePolylines = polylines;

      const optimizedIndices =
        primaryRoute.optimizedIntermediateWaypointIndices &&
        primaryRoute.optimizedIntermediateWaypointIndices.length === intermediateStops.length
          ? primaryRoute.optimizedIntermediateWaypointIndices
          : intermediateStops.map((_, idx) => idx);

      const orderedIntermediates = optimizedIndices.map((idx) => intermediateStops[idx]);
      const orderedStops = [...orderedIntermediates, finalStop].map((stop, idx) => {
        const leg = primaryRoute.legs?.[idx];
        return {
          ...stop,
          legDistanceMeters: leg?.distanceMeters ?? undefined,
          legDurationMillis: leg?.durationMillis ?? undefined
        };
      });

      auditStops = orderedStops;
      renderAuditStopMarkers(orderedStops);

      routeSummary = {
        totalDistanceText:
          primaryRoute.localizedValues?.distance ?? formatDistance(primaryRoute.distanceMeters),
        totalDurationText:
          primaryRoute.localizedValues?.duration ?? formatDurationMs(primaryRoute.durationMillis),
        stopCount: orderedStops.length,
        optimizedOrderIndices: optimizedIndices
      };

      if (fitBoundsToRoute && LatLngBoundsCtor && primaryRoute.path && primaryRoute.path.length > 0) {
        const bounds = new LatLngBoundsCtor();
        bounds.extend(workerPosition);
        for (const pt of primaryRoute.path) {
          bounds.extend(pt);
        }
        mapInstance.fitBounds(bounds, 48);
      }
    } catch (err) {
      mapError = `Route optimization error: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      isRouting = false;
    }
  }

  async function searchAuditSites(queryText: string) {
    if (!PlaceCtor || !queryText.trim()) return;
    isSearching = true;
    try {
      const { places } = await PlaceCtor.searchByText({
        textQuery: queryText.trim(),
        fields: ['id', 'displayName', 'formattedAddress', 'location', 'primaryTypeDisplayName'],
        locationBias: { center: AUSTIN_CENTER, radius: 15000 },
        maxResultCount: 5,
        language: 'en-US',
        region: 'us'
      });

      const stops: AuditStop[] = (places ?? [])
        .filter((p) => p.location != null)
        .map((p, idx) => ({
          id: p.id ?? `site-${idx}`,
          displayName: p.displayName ?? `Austin Audit Site ${idx + 1}`,
          formattedAddress: p.formattedAddress ?? 'Austin, TX',
          primaryType: p.primaryTypeDisplayName ?? 'Retail Store',
          location: {
            lat: p.location!.lat(),
            lng: p.location!.lng()
          }
        }));

      auditStops = stops;
      if (stops.length > 0) {
        await computeOptimizedAuditRoute(false);
      } else {
        clearRouteGraphics();
        routeSummary = null;
      }
    } catch (err) {
      mapError = `Places search error: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      isSearching = false;
    }
  }

  function handleSearchSubmit(event: Event) {
    event.preventDefault();
    void searchAuditSites(searchQuery);
  }

  function focusAuditStop(stop: AuditStop, idx: number) {
    if (!mapInstance) return;
    mapInstance.panTo(stop.location);
    if ((mapInstance.getZoom() ?? INITIAL_ZOOM) < 14) {
      mapInstance.setZoom(14);
    }
    const marker = stopMarkers[idx];
    if (marker && infoWindowInstance) {
      const lines = [stop.formattedAddress];
      if (stop.legDistanceMeters !== undefined || stop.legDurationMillis !== undefined) {
        lines.push(
          `Leg ${idx + 1}: ${formatDistance(stop.legDistanceMeters)} • ${formatDurationMs(stop.legDurationMillis)}`
        );
      }
      infoWindowInstance.setContent(
        buildInfoWindowNode(`Stop #${idx + 1}: ${stop.displayName}`, lines)
      );
      infoWindowInstance.open({ map: mapInstance, anchor: marker, shouldFocus: false });
    }
  }

  onMount(async () => {
    const apiKey = PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
    if (!apiKey || apiKey === 'your_google_maps_api_key_here') {
      mapError =
        'PUBLIC_GOOGLE_MAPS_API_KEY is not configured. Copy .env.example to .env and add a Google Maps API key or free Maps Demo Key.';
      return;
    }

    if (!mapContainer) return;

    try {
      setOptions({
        key: apiKey,
        v: 'weekly',
        language: 'en-US',
        region: 'US'
      });

      const [
        { Map, InfoWindow },
        { AdvancedMarkerElement, PinElement },
        { Place, PlaceAutocompleteElement },
        { Route },
        { Geocoder },
        _geometryLib,
        { LatLngBounds }
      ] = await Promise.all([
        importLibrary('maps'),
        importLibrary('marker'),
        importLibrary('places'),
        importLibrary('routes'),
        importLibrary('geocoding'),
        importLibrary('geometry'),
        importLibrary('core')
      ]);

      AdvancedMarkerElementCtor = AdvancedMarkerElement;
      PinElementCtor = PinElement;
      PlaceCtor = Place;
      RouteCtor = Route;
      LatLngBoundsCtor = LatLngBounds;
      geocoderInstance = new Geocoder();
      infoWindowInstance = new InfoWindow();

      mapInstance = new Map(mapContainer, {
        center: AUSTIN_CENTER,
        zoom: INITIAL_ZOOM,
        mapId: 'DEMO_MAP_ID',
        internalUsageAttributionIds: [ATTRIBUTION_ID],
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true
      });

      // Render 3 pre-seeded Austin client site geofence polygons
      for (const zone of SEEDED_GEOFENCES) {
        const polygon = new google.maps.Polygon({
          paths: zone.coordinates,
          strokeColor: zone.color,
          strokeOpacity: 0.9,
          strokeWeight: 2,
          fillColor: zone.color,
          fillOpacity: 0.18,
          clickable: true,
          map: mapInstance
        });

        polygon.addListener('click', (event: google.maps.PolyMouseEvent) => {
          if (drawMode !== 'static') return;
          if (infoWindowInstance && mapInstance) {
            infoWindowInstance.setContent(
              buildInfoWindowNode(zone.name, [
                `Site Code: ${zone.siteCode}`,
                'Pre-seeded client geofence perimeter'
              ])
            );
            infoWindowInstance.setPosition(event.latLng ?? getPolygonCentroid(zone.coordinates));
            infoWindowInstance.open({ map: mapInstance, shouldFocus: false });
          }
        });

        seededPolygonMap.set(zone.id, polygon);
      }

      // Mount worker AdvancedMarkerElement
      const initialPin = new PinElement({
        glyphText: 'W',
        background: '#15803d',
        borderColor: '#ffffff',
        glyphColor: '#ffffff',
        scale: 1.15
      });
      workerMarker = new AdvancedMarkerElement({
        map: mapInstance,
        position: workerPosition,
        title: 'Simulated Field Worker GPS',
        content: initialPin
      });
      workerMarker.addListener('click', () => {
        if (!infoWindowInstance || !mapInstance || !workerMarker) return;
        infoWindowInstance.setContent(
          buildInfoWindowNode(currentPreset.workerName, [
            insideZone ? `Status: INSIDE ${insideZone.name}` : 'Status: OUTSIDE ALL ZONES',
            `Address: ${workerAddress}`
          ])
        );
        infoWindowInstance.open({ map: mapInstance, anchor: workerMarker, shouldFocus: false });
      });

      // Allow clicking map in static inspect mode to place custom worker GPS coordinates
      mapInstance.addListener('click', (event: google.maps.MapMouseEvent) => {
        if (drawMode !== 'static' || !event.latLng) return;
        void setWorkerLocation({
          lat: event.latLng.lat(),
          lng: event.latLng.lng()
        });
      });

      // Initialize Terra Draw on projection_changed (or immediately if projection exists)
      const setupTerraDraw = () => {
        if (!mapInstance || terraDrawInstance) return;
        terraDrawInstance = new TerraDraw({
          adapter: new TerraDrawGoogleMapsAdapter({
            map: mapInstance,
            lib: google.maps,
            coordinatePrecision: 9
          }),
          modes: [
            new TerraDrawPolygonMode({
              editable: true,
              styles: {
                fillColor: '#0f766e',
                fillOpacity: 0.25,
                outlineColor: '#0f766e',
                outlineWidth: 2
              }
            }),
            new TerraDrawSelectMode({
              flags: {
                polygon: {
                  feature: {
                    draggable: true,
                    rotateable: true,
                    coordinates: {
                      midpoints: true,
                      draggable: true,
                      deletable: true
                    }
                  }
                }
              }
            })
          ]
        });

        terraDrawInstance.start();
        terraDrawInstance.on('change', () => {
          syncDrawnGeofencesFromTerraDraw();
        });
        terraDrawInstance.on('finish', () => {
          syncDrawnGeofencesFromTerraDraw();
        });
      };

      if (mapInstance.getProjection()) {
        setupTerraDraw();
      } else {
        google.maps.event.addListenerOnce(mapInstance, 'projection_changed', setupTerraDraw);
      }

      // Mount PlaceAutocompleteElement imperatively with gmp-select listener
      if (autocompleteHost) {
        const autocompleteEl = new PlaceAutocompleteElement({
          includedRegionCodes: ['us'],
          locationBias: { center: AUSTIN_CENTER, radius: 25000 },
          internalUsageAttributionIds: [ATTRIBUTION_ID]
        });
        autocompleteEl.addEventListener('gmp-select', async (event) => {
          const selectEvent = event as google.maps.places.PlacePredictionSelectEvent;
          const place = selectEvent.placePrediction?.toPlace();
          if (!place) return;
          await place.fetchFields({
            fields: ['id', 'displayName', 'formattedAddress', 'location', 'primaryTypeDisplayName']
          });
          if (!place.location) return;

          const newStop: AuditStop = {
            id: place.id ?? `custom-${Date.now()}`,
            displayName: place.displayName ?? 'Selected Austin Store',
            formattedAddress: place.formattedAddress ?? 'Austin, TX',
            primaryType: place.primaryTypeDisplayName ?? 'Store',
            location: {
              lat: place.location.lat(),
              lng: place.location.lng()
            }
          };

          if (!auditStops.some((s) => s.id === newStop.id)) {
            auditStops = [...auditStops, newStop];
            await computeOptimizedAuditRoute(true);
          } else {
            mapInstance?.panTo(newStop.location);
          }
        });
        autocompleteHost.replaceChildren(autocompleteEl);
      }

      mapsReady = true;
      evaluateWorkerGeofence();
      void reverseGeocodeWorker(workerPosition);
      void searchAuditSites(SEED_SEARCH_QUERY);
    } catch (err) {
      mapError = `Google Maps initialization failed: ${err instanceof Error ? err.message : String(err)}`;
    }
  });

  onDestroy(() => {
    try {
      terraDrawInstance?.stop();
    } catch {
      // Ignore cleanup errors if map already torn down
    }
    clearRouteGraphics();
    for (const poly of seededPolygonMap.values()) {
      poly.setMap(null);
    }
    seededPolygonMap.clear();
    if (workerMarker) {
      workerMarker.map = null;
    }
  });
</script>

<div class="app-shell">
  <header class="top-header">
    <div class="header-left">
      <div class="brand-mark" aria-hidden="true">FG</div>
      <h1 class="header-title">Field Workforce Geofenced Attendance &amp; Site Audit Router</h1>
      <span class="district-badge">Austin District • Central TX</span>
    </div>

    <div class="header-metrics">
      <span class="header-pill">{allGeofences.length} Active Zones</span>
      <span class="header-pill {clockInEligible ? 'eligible' : 'locked'}">
        {clockInEligible ? 'Clock-In Eligible' : 'Clock-In Locked'}
      </span>
      <span class="header-pill">
        {routeSummary
          ? `${routeSummary.totalDistanceText} • ${routeSummary.totalDurationText}`
          : 'Route Pending'}
      </span>
    </div>
  </header>

  <main class="workspace">
    <aside class="sidebar" aria-label="Operations Sidebar">
      <!-- Card 1: Worker GPS & Geofenced Attendance -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">1. Worker GPS &amp; Attendance</h2>
          <span class="coords-text">
            {workerPosition.lat.toFixed(4)}, {workerPosition.lng.toFixed(4)}
          </span>
        </div>

        <div>
          <label class="field-label" for="worker-preset-select">Simulated Worker GPS Position</label>
          <select
            id="worker-preset-select"
            class="select-input"
            value={selectedPresetId}
            onchange={handlePresetChange}
          >
            {#each WORKER_GPS_PRESETS as preset (preset.id)}
              <option value={preset.id}>{preset.label}</option>
            {/each}
            {#if selectedPresetId === 'custom'}
              <option value="custom">Custom Map Coordinate (Clicked)</option>
            {/if}
          </select>
        </div>

        <div class="status-row">
          <span
            id="geofence-status-badge"
            class="badge {insideZone ? 'badge-inside' : 'badge-outside'}"
          >
            {insideZone ? `INSIDE • ${insideZone.name}` : 'OUTSIDE ALL ZONES'}
          </span>

          <span
            id="verified-clockin-badge"
            class="badge {clockInEligible ? 'badge-inside' : 'badge-locked'}"
          >
            {clockInEligible ? 'Verified Clock-In Unlocked' : 'Verified Clock-In Locked'}
          </span>
        </div>

        <p class="muted-note">{transitionStatus}</p>

        <div class="info-box">
          <span class="info-box-label">Reverse-Geocoded Street Address</span>
          <span id="worker-address" class="info-box-value">{workerAddress}</span>
        </div>

        <button
          id="clockin-action-btn"
          type="button"
          class="btn btn-success"
          disabled={!clockInEligible}
          onclick={recordVerifiedClockIn}
        >
          {clockInEligible
            ? `Record Verified Clock-In (${insideZone?.siteCode})`
            : 'Clock-In Locked — Move Worker Inside Geofence'}
        </button>

        {#if clockInLogs.length > 0}
          <ul class="log-list" aria-label="Verified Clock-In Log">
            {#each clockInLogs as log (log.id)}
              <li class="log-item">
                <strong>{log.timestamp}</strong> — Verified at <strong>{log.zoneName}</strong> ({log.address})
              </li>
            {/each}
          </ul>
        {/if}
      </section>

      <!-- Card 2: Geofence Zones & Terra Draw Controls -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">2. Geofence Zones &amp; Terra Draw</h2>
          <span class="coords-text">{drawnGeofences.length} Custom</span>
        </div>

        <div class="btn-row">
          <button
            type="button"
            data-testid="sidebar-draw-polygon-btn"
            class="btn {drawMode === 'polygon' ? 'btn-active' : 'btn-primary'}"
            disabled={!mapsReady}
            onclick={() => setTerraDrawMode('polygon')}
          >
            {drawMode === 'polygon' ? 'Drawing Polygon...' : 'Draw Polygon'}
          </button>

          <button
            type="button"
            data-testid="sidebar-select-mode-btn"
            class="btn {drawMode === 'select' ? 'btn-active' : ''}"
            disabled={!mapsReady}
            onclick={() => setTerraDrawMode('select')}
          >
            Select / Edit
          </button>

          <button
            type="button"
            data-testid="sidebar-clear-drawn-btn"
            class="btn btn-danger"
            disabled={!mapsReady || drawnGeofences.length === 0}
            onclick={clearDrawnGeofences}
          >
            Clear Drawn
          </button>
        </div>

        <p class="muted-note">
          {#if drawMode === 'polygon'}
            Click vertices on the map and close the shape to create a new geofence polygon.
          {:else if drawMode === 'select'}
            Click a drawn polygon on the map to drag, rotate, or adjust its vertices.
          {:else}
            Map click inspects zones or repositions simulated worker GPS.
          {/if}
        </p>

        <div id="geofence-list" class="zone-list" role="list">
          {#each allGeofences as zone (zone.id)}
            <button
              type="button"
              class="zone-item {insideZone?.id === zone.id ? 'active-zone' : ''}"
              onclick={() => focusZone(zone)}
            >
              <span class="zone-dot" style="background-color: {zone.color};"></span>
              <span class="zone-meta">
                <span class="zone-name">{zone.name}</span>
                <span class="zone-sub">
                  {zone.siteCode} • {zone.coordinates.length} vertices •
                  {zone.source === 'seeded' ? 'Pre-seeded' : 'Terra Draw'}
                </span>
              </span>
              <span class="zone-tag {insideZone?.id === zone.id ? 'inside' : ''}">
                {insideZone?.id === zone.id ? 'WORKER HERE' : zone.source === 'seeded' ? 'CLIENT' : 'CUSTOM'}
              </span>
            </button>
          {/each}
        </div>
      </section>

      <!-- Card 3: Multi-Stop Audit Router -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">3. Multi-Stop Audit Router</h2>
          <span class="coords-text">{auditStops.length} Stops</span>
        </div>

        <form class="search-row" onsubmit={handleSearchSubmit}>
          <input
            id="site-search-input"
            class="text-input"
            type="text"
            bind:value={searchQuery}
            placeholder="Search Austin audit sites..."
            aria-label="Search Austin audit sites"
          />
          <button
            id="site-search-btn"
            type="submit"
            class="btn btn-primary"
            disabled={!mapsReady || isSearching}
          >
            {isSearching ? 'Searching...' : 'Search'}
          </button>
        </form>

        <div>
          <span class="field-label">Add Individual Store via Place Autocomplete</span>
          <div bind:this={autocompleteHost} class="autocomplete-slot"></div>
        </div>

        <div class="btn-row">
          <button
            id="optimize-route-btn"
            type="button"
            class="btn btn-primary"
            style="width: 100%;"
            disabled={!mapsReady || isRouting || auditStops.length === 0}
            onclick={() => computeOptimizedAuditRoute(true)}
          >
            {isRouting ? 'Optimizing Waypoints...' : 'Optimize Multi-Stop Driving Route'}
          </button>
        </div>

        <div id="route-summary" class="route-summary-box">
          {#if routeSummary}
            <span>Optimized ({routeSummary.stopCount} stops)</span>
            <span>{routeSummary.totalDistanceText} • {routeSummary.totalDurationText}</span>
          {:else}
            <span>Optimized Route</span>
            <span>Search or add sites to compute</span>
          {/if}
        </div>

        <ol id="audit-stops-list" class="stops-list">
          {#each auditStops as stop, index (stop.id)}
            <li>
              <button
                type="button"
                class="stop-item"
                style="width: 100%; text-align: left; cursor: pointer; font-family: inherit;"
                onclick={() => focusAuditStop(stop, index)}
              >
                <span class="stop-number">{index + 1}</span>
                <span class="stop-details">
                  <span class="stop-title">{stop.displayName}</span>
                  <span class="stop-address">{stop.formattedAddress}</span>
                  {#if stop.legDistanceMeters !== undefined || stop.legDurationMillis !== undefined}
                    <span class="stop-leg">
                      Leg {index + 1}: {formatDistance(stop.legDistanceMeters)} • {formatDurationMs(stop.legDurationMillis)}
                    </span>
                  {/if}
                </span>
              </button>
            </li>
          {/each}
        </ol>
      </section>
    </aside>

    <!-- Right Map Canvas -->
    <section class="map-canvas" aria-label="Interactive Austin Operations Map">
      <div id="terra-draw-toolbar" class="terra-draw-toolbar">
        <span class="toolbar-label">Terra Draw</span>
        <button
          id="draw-polygon-btn"
          type="button"
          class="btn {drawMode === 'polygon' ? 'btn-active' : 'btn-primary'}"
          disabled={!mapsReady}
          onclick={() => setTerraDrawMode('polygon')}
        >
          Draw Polygon
        </button>
        <button
          id="select-mode-btn"
          type="button"
          class="btn {drawMode === 'select' ? 'btn-active' : ''}"
          disabled={!mapsReady}
          onclick={() => setTerraDrawMode('select')}
        >
          Select / Edit
        </button>
        <button
          id="clear-drawn-btn"
          type="button"
          class="btn btn-danger"
          disabled={!mapsReady || drawnGeofences.length === 0}
          onclick={clearDrawnGeofences}
        >
          Clear Drawn
        </button>
      </div>

      <div id="map-container" bind:this={mapContainer} class="map-container"></div>

      {#if mapError}
        <div class="map-banner" role="alert">
          <strong>Configuration / API Notice:</strong> {mapError}
        </div>
      {/if}
    </section>
  </main>
</div>
