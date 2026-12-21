import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary, type LibraryName } from '@googlemaps/react';
import {
  TerraDraw,
  TerraDrawPolygonMode,
  TerraDrawSelectMode,
} from 'terra-draw';
import { TerraDrawGoogleMapsAdapter } from 'terra-draw-google-maps-adapter';
import {
  AUSTIN_CENTER,
  DEFAULT_AUDIT_SEARCH_QUERY,
  INITIAL_ZOOM,
  SEEDED_GEOFENCES,
  WORKER_PRESETS,
} from '../data/austinGeofences';
import type {
  AuditSite,
  CheckInRecord,
  GeofenceZone,
  OptimizedStop,
  RouteSummaryMetrics,
  TerraDrawMode,
} from '../types';
import { OperationsSidebar } from './OperationsSidebar';

export const MAP_LIBRARIES: LibraryName[] = [
  'maps',
  'marker',
  'places',
  'routes',
  'geocoding',
  'geometry',
];

const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];
const MAP_ELEMENT_STYLE = { width: '100%', height: '100%' } as const;

const DRAWN_ZONE_COLORS = [
  { strokeColor: '#db2777', fillColor: '#f472b6' },
  { strokeColor: '#d97706', fillColor: '#fbbf24' },
  { strokeColor: '#059669', fillColor: '#34d399' },
];

function formatDistance(meters: number): string {
  const miles = meters / 1609.344;
  const km = meters / 1000;
  return `${miles.toFixed(1)} mi (${km.toFixed(1)} km)`;
}

function formatDuration(millis: number | null | undefined): string {
  if (!millis || !Number.isFinite(millis)) {
    return 'N/A';
  }
  const totalMinutes = Math.max(1, Math.round(millis / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  return remMinutes > 0 ? `${hours}h ${remMinutes}m` : `${hours}h`;
}

function buildInfoWindowContent(
  heading: string,
  lines: string[],
  badgeText?: string,
  badgeTone: 'success' | 'info' | 'warning' = 'info',
): HTMLDivElement {
  const container = document.createElement('div');
  container.className = 'map-infowindow';

  if (badgeText) {
    const badge = document.createElement('div');
    badge.className = `map-infowindow-badge map-infowindow-badge--${badgeTone}`;
    badge.textContent = badgeText;
    container.appendChild(badge);
  }

  const title = document.createElement('div');
  title.className = 'map-infowindow-title';
  title.textContent = heading;
  container.appendChild(title);

  for (const line of lines) {
    const row = document.createElement('div');
    row.className = 'map-infowindow-line';
    row.textContent = line;
    container.appendChild(row);
  }

  return container;
}

interface MapWorkspaceProps {
  onHeaderTelemetryChange?: (telemetry: {
    activeZoneCount: number;
    isVerifiedEligible: boolean;
    activeZoneName: string | null;
    routeSummaryLabel: string;
  }) => void;
}

export function MapWorkspace({ onHeaderTelemetryChange }: MapWorkspaceProps) {
  const mapsLib = useMapsLibrary('maps');
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const geocodingLib = useMapsLibrary('geocoding');
  const geometryLib = useMapsLibrary('geometry');

  const mapElementRef = useRef<google.maps.MapElement>(null);
  const seededPolygonsRef = useRef<Map<string, google.maps.Polygon>>(new Map());
  const routePolylinesRef = useRef<google.maps.Polyline[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const terraDrawRef = useRef<TerraDraw | null>(null);

  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    WORKER_PRESETS[0].id,
  );
  const [workerPosition, setWorkerPosition] =
    useState<google.maps.LatLngLiteral>(WORKER_PRESETS[0].position);
  const [workerAddress, setWorkerAddress] = useState<string>(
    'Resolving Austin street address...',
  );
  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);
  const [lastCheckIn, setLastCheckIn] = useState<CheckInRecord | null>(null);

  const [drawMode, setDrawMode] = useState<TerraDrawMode>('static');
  const drawModeRef = useRef<TerraDrawMode>('static');
  drawModeRef.current = drawMode;

  const [drawnZones, setDrawnZones] = useState<GeofenceZone[]>([]);

  const [searchQuery, setSearchQuery] = useState<string>(
    DEFAULT_AUDIT_SEARCH_QUERY,
  );
  const [discoveredSites, setDiscoveredSites] = useState<AuditSite[]>([]);
  const [isSearchingSites, setIsSearchingSites] = useState<boolean>(false);
  const [placesError, setPlacesError] = useState<string | null>(null);

  const [optimizedStops, setOptimizedStops] = useState<OptimizedStop[]>([]);
  const [routeSummary, setRouteSummary] = useState<RouteSummaryMetrics | null>(
    null,
  );
  const [isComputingRoute, setIsComputingRoute] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  // Refs for StrictMode-safe initial fetch and stale-response guarding
  const placesInFlightRef = useRef<Promise<void> | null>(null);
  const routeRequestIdRef = useRef<number>(0);
  const didInitialBootstrapRef = useRef<boolean>(false);
  const mapClickListenerRef = useRef<google.maps.MapsEventListener | null>(null);

  const allZones = useMemo(
    () => [...SEEDED_GEOFENCES, ...drawnZones],
    [drawnZones],
  );

  // Evaluate geofence containment using google.maps.geometry.poly.containsLocation
  const activeZone = useMemo<GeofenceZone | null>(() => {
    const point = new google.maps.LatLng(workerPosition.lat, workerPosition.lng);

    for (const zone of allZones) {
      if (zone.paths.length < 3) continue;
      const storedPoly = seededPolygonsRef.current.get(zone.id);
      const poly = storedPoly ?? new google.maps.Polygon({ paths: zone.paths });
      if (geometryLib.poly.containsLocation(point, poly)) {
        return zone;
      }
    }
    return null;
  }, [allZones, geometryLib, workerPosition]);

  // Sync top header bar telemetry
  useEffect(() => {
    onHeaderTelemetryChange?.({
      activeZoneCount: allZones.length,
      isVerifiedEligible: activeZone !== null,
      activeZoneName: activeZone?.name ?? null,
      routeSummaryLabel: routeSummary
        ? `${routeSummary.distanceLabel} · ${routeSummary.durationLabel}`
        : 'Route pending',
    });
  }, [activeZone, allZones.length, onHeaderTelemetryChange, routeSummary]);

  // Initialize shared InfoWindow, pre-seeded geofence polygons, and map click-to-move-worker
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap) return;

    if (!infoWindowRef.current) {
      infoWindowRef.current = new mapsLib.InfoWindow();
    }

    // Render pre-seeded Austin geofence polygons
    for (const zone of SEEDED_GEOFENCES) {
      if (seededPolygonsRef.current.has(zone.id)) continue;
      const polygon = new mapsLib.Polygon({
        paths: zone.paths,
        strokeColor: zone.strokeColor,
        strokeOpacity: 0.92,
        strokeWeight: 2,
        fillColor: zone.fillColor,
        fillOpacity: 0.18,
        clickable: true,
        map: innerMap,
      });

      polygon.addListener('click', (event: google.maps.MapMouseEvent) => {
        if (drawModeRef.current === 'static' && event.latLng) {
          setSelectedPresetId('custom');
          setWorkerPosition({
            lat: event.latLng.lat(),
            lng: event.latLng.lng(),
          });
        }
      });

      seededPolygonsRef.current.set(zone.id, polygon);
    }

    // Allow clicking on map in Pan/Inspect mode to test custom GPS coordinates
    mapClickListenerRef.current = innerMap.addListener(
      'click',
      (event: google.maps.MapMouseEvent) => {
        if (drawModeRef.current !== 'static' || !event.latLng) {
          return;
        }
        setSelectedPresetId('custom');
        setWorkerPosition({
          lat: event.latLng.lat(),
          lng: event.latLng.lng(),
        });
      },
    );

    const polygonsMap = seededPolygonsRef.current;
    return () => {
      mapClickListenerRef.current?.remove();
      mapClickListenerRef.current = null;
      for (const poly of polygonsMap.values()) {
        poly.setMap(null);
      }
      polygonsMap.clear();
      for (const line of routePolylinesRef.current) {
        line.setMap(null);
      }
      routePolylinesRef.current = [];
      infoWindowRef.current?.close();
    };
  }, [mapsLib]);

  // Highlight active geofence polygon styling when worker enters/exits
  useEffect(() => {
    for (const zone of SEEDED_GEOFENCES) {
      const poly = seededPolygonsRef.current.get(zone.id);
      if (!poly) continue;
      const isActive = activeZone?.id === zone.id;
      poly.setOptions({
        strokeWeight: isActive ? 3.5 : 2,
        fillOpacity: isActive ? 0.34 : 0.16,
      });
    }
  }, [activeZone]);

  // Mount Terra Draw on innerMap with TerraDrawGoogleMapsAdapter
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap) return;

    let disposed = false;
    let drawInstance: TerraDraw | null = null;
    let projListener: google.maps.MapsEventListener | null = null;

    const syncDrawnSnapshot = (draw: TerraDraw) => {
      const snapshot = draw.getSnapshot();
      const nextZones: GeofenceZone[] = [];

      let customIndex = 1;
      for (const feature of snapshot) {
        if (feature.geometry.type !== 'Polygon') continue;
        const outerRing = feature.geometry.coordinates?.[0];
        if (!outerRing || outerRing.length < 4) continue;

        const palette =
          DRAWN_ZONE_COLORS[(customIndex - 1) % DRAWN_ZONE_COLORS.length];
        const paths = outerRing
          .slice(0, -1)
          .map((coord: number[]) => ({ lat: coord[1], lng: coord[0] }));

        if (paths.length < 3) continue;

        nextZones.push({
          id: `drawn-${String(feature.id)}`,
          name: `Supervisor Zone #${customIndex}`,
          district: 'Custom Drawn Geofence',
          source: 'drawn',
          strokeColor: palette.strokeColor,
          fillColor: palette.fillColor,
          paths,
        });
        customIndex += 1;
      }

      setDrawnZones(nextZones);
    };

    const startTerraDraw = () => {
      if (disposed || drawInstance) return;

      const adapter = new TerraDrawGoogleMapsAdapter({
        lib: google.maps,
        map: innerMap,
        coordinatePrecision: 9,
        isolatedData: true,
        forwardMapElementEvents: true,
      });

      const draw = new TerraDraw({
        adapter,
        modes: [
          new TerraDrawPolygonMode({
            styles: {
              fillColor: '#db2777',
              fillOpacity: 0.24,
              outlineColor: '#be185d',
              outlineWidth: 2,
              closingPointColor: '#111827',
              closingPointWidth: 4,
              closingPointOutlineColor: '#ffffff',
              closingPointOutlineWidth: 2,
            },
          }),
          new TerraDrawSelectMode({
            flags: {
              polygon: {
                feature: {
                  draggable: true,
                  rotateable: false,
                  coordinates: {
                    midpoints: true,
                    draggable: true,
                    deletable: true,
                  },
                },
              },
            },
          }),
        ],
      });

      draw.on('change', () => {
        if (!disposed) {
          syncDrawnSnapshot(draw);
        }
      });

      draw.on('finish', () => {
        if (!disposed) {
          syncDrawnSnapshot(draw);
        }
      });

      draw.start();
      if (drawModeRef.current !== 'static') {
        draw.setMode(drawModeRef.current);
      }
      drawInstance = draw;
      terraDrawRef.current = draw;
    };

    if (innerMap.getProjection()) {
      startTerraDraw();
    } else {
      projListener = google.maps.event.addListenerOnce(
        innerMap,
        'projection_changed',
        startTerraDraw,
      );
    }

    return () => {
      disposed = true;
      projListener?.remove();
      if (drawInstance) {
        try {
          drawInstance.stop();
        } catch {
          // Ignore teardown errors if map already detached
        }
      }
      terraDrawRef.current = null;
    };
  }, []);

  // Keep Terra Draw mode synced with UI state
  const handleSetDrawMode = useCallback((nextMode: TerraDrawMode) => {
    setDrawMode(nextMode);
    drawModeRef.current = nextMode;
    const draw = terraDrawRef.current;
    if (draw && draw.enabled) {
      draw.setMode(nextMode);
    }
  }, []);

  const handleClearDrawnZones = useCallback(() => {
    const draw = terraDrawRef.current;
    if (draw && draw.enabled) {
      draw.clear();
    }
    setDrawnZones([]);
    setDrawMode('static');
    drawModeRef.current = 'static';
    if (draw && draw.enabled) {
      draw.setMode('static');
    }
  }, []);

  // Reverse-geocode worker coordinates whenever workerPosition changes
  const workerCoordKey = `${workerPosition.lat.toFixed(6)},${workerPosition.lng.toFixed(6)}`;

  useEffect(() => {
    let cancelled = false;
    const [latStr, lngStr] = workerCoordKey.split(',');
    const location = { lat: Number(latStr), lng: Number(lngStr) };

    setIsGeocoding(true);
    setGeocodeError(null);

    const geocoder = new geocodingLib.Geocoder();
    geocoder
      .geocode({ location })
      .then(({ results }) => {
        if (cancelled) return;
        const primary = results?.[0];
        setWorkerAddress(
          primary?.formatted_address ??
            `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)} (Austin, TX)`,
        );
        setIsGeocoding(false);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message =
          error instanceof Error
            ? error.message
            : 'Reverse geocoding unavailable';
        setGeocodeError(message);
        setWorkerAddress(
          `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`,
        );
        setIsGeocoding(false);
      });

    return () => {
      cancelled = true;
    };
  }, [geocodingLib, workerCoordKey]);

  // Compute optimized multi-stop route via Route.computeRoutes (optimizeWaypointOrder: true)
  const computeOptimizedRoute = useCallback(
    async (sitesToRoute: AuditSite[], originPos: google.maps.LatLngLiteral) => {
      // Clear previous polylines immediately
      for (const poly of routePolylinesRef.current) {
        poly.setMap(null);
      }
      routePolylinesRef.current = [];

      if (sitesToRoute.length === 0) {
        setOptimizedStops([]);
        setRouteSummary(null);
        return;
      }

      const requestId = ++routeRequestIdRef.current;
      setIsComputingRoute(true);
      setRouteError(null);

      try {
        const request: google.maps.routes.ComputeRoutesRequest =
          sitesToRoute.length === 1
            ? {
                origin: originPos,
                destination: sitesToRoute[0].location,
                travelMode: 'DRIVING',
                routingPreference: 'TRAFFIC_AWARE',
                fields: ['path', 'distanceMeters', 'durationMillis', 'legs'],
              }
            : {
                origin: originPos,
                destination: originPos,
                intermediates: sitesToRoute.map((site) => ({
                  location: site.location,
                })),
                travelMode: 'DRIVING',
                routingPreference: 'TRAFFIC_AWARE',
                optimizeWaypointOrder: true,
                fields: [
                  'path',
                  'optimizedIntermediateWaypointIndices',
                  'distanceMeters',
                  'durationMillis',
                  'legs',
                ],
              };

        const { routes } = await routesLib.Route.computeRoutes(request);
        if (requestId !== routeRequestIdRef.current) return;

        const route = routes?.[0];
        if (!route) {
          setRouteError('No driving route returned for selected Austin sites.');
          setIsComputingRoute(false);
          return;
        }

        const innerMap = mapElementRef.current?.innerMap;
        if (innerMap) {
          const polylines = route.createPolylines({
            polylineOptions: {
              strokeColor: '#2563eb',
              strokeOpacity: 0.9,
              strokeWeight: 5,
            },
          });
          for (const line of polylines) {
            line.setMap(innerMap);
          }
          routePolylinesRef.current = polylines;
        }

        const rawIndices =
          sitesToRoute.length === 1
            ? [0]
            : route.optimizedIntermediateWaypointIndices &&
                route.optimizedIntermediateWaypointIndices.length ===
                  sitesToRoute.length
              ? route.optimizedIntermediateWaypointIndices
              : sitesToRoute.map((_, idx) => idx);

        const legs = route.legs ?? [];
        const orderedStops: OptimizedStop[] = rawIndices.map(
          (originalIndex, orderIndex) => {
            const site = sitesToRoute[originalIndex];
            const leg = legs[orderIndex];
            return {
              order: orderIndex + 1,
              site,
              legDistanceText:
                leg?.localizedValues?.distance ??
                (leg?.distanceMeters
                  ? `${(leg.distanceMeters / 1609.344).toFixed(1)} mi`
                  : '—'),
              legDurationText:
                leg?.localizedValues?.duration ??
                formatDuration(leg?.durationMillis),
            };
          },
        );

        const totalMeters = route.distanceMeters ?? 0;
        const totalMillis = route.durationMillis ?? 0;

        setOptimizedStops(orderedStops);
        setRouteSummary({
          totalDistanceMeters: totalMeters,
          totalDurationMillis: totalMillis,
          distanceLabel: formatDistance(totalMeters),
          durationLabel: formatDuration(totalMillis),
          stopCount: orderedStops.length,
          optimizedOrderIndices: rawIndices,
        });
      } catch (error: unknown) {
        if (requestId !== routeRequestIdRef.current) return;
        const message =
          error instanceof Error
            ? error.message
            : 'Routes API failed to compute optimized route.';
        setRouteError(message);
      } finally {
        if (requestId === routeRequestIdRef.current) {
          setIsComputingRoute(false);
        }
      }
    },
    [routesLib],
  );

  // Discover live Austin audit sites via Place.searchByText
  const searchAustinAuditSites = useCallback(
    async (queryText: string, autoOptimize = true) => {
      const trimmed = queryText.trim();
      if (!trimmed) return;

      if (placesInFlightRef.current) {
        await placesInFlightRef.current;
      }

      const task = (async () => {
        setIsSearchingSites(true);
        setPlacesError(null);

        try {
          const { places } = await placesLib.Place.searchByText({
            textQuery: trimmed,
            fields: [
              'id',
              'displayName',
              'formattedAddress',
              'location',
              'primaryTypeDisplayName',
            ],
            locationBias: {
              center: AUSTIN_CENTER,
              radius: 16000,
            },
            maxResultCount: 6,
            language: 'en-US',
            region: 'us',
          });

          const mappedSites: AuditSite[] = places
            .filter((place) => place.location != null)
            .slice(0, 5)
            .map((place, index) => ({
              id: place.id || `place-${index}`,
              name: place.displayName ?? `Austin Site #${index + 1}`,
              formattedAddress:
                place.formattedAddress ?? 'Austin, TX',
              primaryType: place.primaryTypeDisplayName ?? 'Audit Location',
              location: {
                lat: place.location!.lat(),
                lng: place.location!.lng(),
              },
              selected: true,
            }));

          setDiscoveredSites(mappedSites);

          if (mappedSites.length === 0) {
            setPlacesError(
              `No places found for "${trimmed}". Try another Austin query.`,
            );
            setOptimizedStops([]);
            setRouteSummary(null);
            return;
          }

          if (autoOptimize) {
            await computeOptimizedRoute(mappedSites, WORKER_PRESETS[0].position);
          }
        } catch (error: unknown) {
          const message =
            error instanceof Error
              ? error.message
              : 'Places Text Search failed.';
          setPlacesError(message);
        } finally {
          setIsSearchingSites(false);
          placesInFlightRef.current = null;
        }
      })();

      placesInFlightRef.current = task;
      await task;
    },
    [computeOptimizedRoute, placesLib],
  );

  // Initial seed: load live Austin retail stores and compute initial optimized route once
  useEffect(() => {
    if (didInitialBootstrapRef.current) return;
    didInitialBootstrapRef.current = true;
    void searchAustinAuditSites(DEFAULT_AUDIT_SEARCH_QUERY, true);
  }, [searchAustinAuditSites]);

  const handleSelectPreset = useCallback((presetId: string) => {
    const preset = WORKER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    setWorkerPosition(preset.position);
    mapElementRef.current?.innerMap?.panTo(preset.position);
  }, []);

  const handleClockIn = useCallback(() => {
    if (!activeZone) return;
    setLastCheckIn({
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      zoneName: activeZone.name,
      address: workerAddress,
      coordinates: workerPosition,
    });
  }, [activeZone, workerAddress, workerPosition]);

  const handleFocusZone = useCallback((zone: GeofenceZone) => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap || zone.paths.length === 0) return;
    const bounds = new google.maps.LatLngBounds();
    for (const pt of zone.paths) {
      bounds.extend(pt);
    }
    innerMap.fitBounds(bounds, 72);
  }, []);

  const handleToggleSiteSelection = useCallback((siteId: string) => {
    setDiscoveredSites((prev) =>
      prev.map((site) =>
        site.id === siteId ? { ...site, selected: !site.selected } : site,
      ),
    );
  }, []);

  const handleAddPlaceFromAutocomplete = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'primaryTypeDisplayName',
          ],
        });
        if (!place.location) return;

        const addedSite: AuditSite = {
          id: place.id || `custom-place-${Date.now()}`,
          name: place.displayName ?? 'Selected Audit Site',
          formattedAddress: place.formattedAddress ?? 'Austin, TX',
          primaryType: place.primaryTypeDisplayName ?? 'Audit Location',
          location: {
            lat: place.location.lat(),
            lng: place.location.lng(),
          },
          selected: true,
        };

        const exists = discoveredSites.some((s) => s.id === addedSite.id);
        const nextSites = exists
          ? discoveredSites.map((s) =>
              s.id === addedSite.id ? { ...s, selected: true } : s,
            )
          : [addedSite, ...discoveredSites];

        setDiscoveredSites(nextSites);
        mapElementRef.current?.innerMap?.panTo(addedSite.location);

        const selected = nextSites.filter((s) => s.selected);
        void computeOptimizedRoute(selected, workerPosition);
      } catch (error: unknown) {
        const message =
          error instanceof Error
            ? error.message
            : 'Unable to fetch selected place details.';
        setPlacesError(message);
      }
    },
    [computeOptimizedRoute, discoveredSites, workerPosition],
  );

  const handleOptimizeRoute = useCallback(() => {
    const selected = discoveredSites.filter((s) => s.selected);
    void computeOptimizedRoute(selected, workerPosition);
  }, [computeOptimizedRoute, discoveredSites, workerPosition]);

  const handleFocusStop = useCallback((stop: OptimizedStop) => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap) return;
    innerMap.panTo(stop.site.location);
    if ((innerMap.getZoom() ?? 12) < 13) {
      innerMap.setZoom(13);
    }

    const markerEl = document.querySelector<google.maps.marker.AdvancedMarkerElement>(
      `gmp-advanced-marker[data-stop-id="${CSS.escape(stop.site.id)}"]`,
    );

    if (infoWindowRef.current) {
      const content = buildInfoWindowContent(
        `Stop #${stop.order}: ${stop.site.name}`,
        [
          stop.site.formattedAddress,
          `${stop.site.primaryType}`,
          `Leg: ${stop.legDistanceText} · ${stop.legDurationText}`,
        ],
        'OPTIMIZED AUDIT STOP',
        'info',
      );
      infoWindowRef.current.setContent(content);
      infoWindowRef.current.open({
        map: innerMap,
        anchor: markerEl ?? undefined,
        shouldFocus: false,
      });
    }
  }, []);

  const handleWorkerMarkerClick = useCallback(
    (event: google.maps.marker.AdvancedMarkerClickEvent) => {
      const innerMap = mapElementRef.current?.innerMap;
      const anchor =
        event.currentTarget as google.maps.marker.AdvancedMarkerElement | null;
      if (!innerMap || !infoWindowRef.current || !anchor) return;

      const content = buildInfoWindowContent(
        'Field Auditor GPS Position',
        [
          workerAddress,
          `Coords: ${workerPosition.lat.toFixed(5)}, ${workerPosition.lng.toFixed(5)}`,
          activeZone
            ? `Inside Geofence: ${activeZone.name}`
            : 'Outside all active geofence zones',
        ],
        activeZone ? 'VERIFIED CLOCK-IN READY' : 'CLOCK-IN LOCKED',
        activeZone ? 'success' : 'warning',
      );
      infoWindowRef.current.setContent(content);
      infoWindowRef.current.open({
        map: innerMap,
        anchor,
        shouldFocus: false,
      });
    },
    [activeZone, workerAddress, workerPosition],
  );

  const handleStopMarkerClick = useCallback(
    (event: google.maps.marker.AdvancedMarkerClickEvent) => {
      const innerMap = mapElementRef.current?.innerMap;
      const anchor =
        event.currentTarget as google.maps.marker.AdvancedMarkerElement | null;
      if (!innerMap || !infoWindowRef.current || !anchor) return;

      const stopId = anchor.dataset.stopId;
      const stop = optimizedStops.find((s) => s.site.id === stopId);
      if (!stop) return;

      const content = buildInfoWindowContent(
        `Stop #${stop.order}: ${stop.site.name}`,
        [
          stop.site.formattedAddress,
          stop.site.primaryType,
          `Leg: ${stop.legDistanceText} (${stop.legDurationText})`,
        ],
        'OPTIMIZED AUDIT STOP',
        'info',
      );
      infoWindowRef.current.setContent(content);
      infoWindowRef.current.open({
        map: innerMap,
        anchor,
        shouldFocus: false,
      });
    },
    [optimizedStops],
  );

  return (
    <div className="workspace">
      <OperationsSidebar
        presets={WORKER_PRESETS}
        selectedPresetId={selectedPresetId}
        onSelectPreset={handleSelectPreset}
        workerPosition={workerPosition}
        activeZone={activeZone}
        workerAddress={workerAddress}
        isGeocoding={isGeocoding}
        geocodeError={geocodeError}
        lastCheckIn={lastCheckIn}
        onClockIn={handleClockIn}
        drawMode={drawMode}
        onSetDrawMode={handleSetDrawMode}
        onClearDrawnZones={handleClearDrawnZones}
        allZones={allZones}
        drawnZoneCount={drawnZones.length}
        onFocusZone={handleFocusZone}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchSites={(q) => void searchAustinAuditSites(q, true)}
        isSearchingSites={isSearchingSites}
        placesError={placesError}
        discoveredSites={discoveredSites}
        onToggleSiteSelection={handleToggleSiteSelection}
        onAddPlaceFromAutocomplete={handleAddPlaceFromAutocomplete}
        onOptimizeRoute={handleOptimizeRoute}
        isComputingRoute={isComputingRoute}
        routeError={routeError}
        optimizedStops={optimizedStops}
        routeSummary={routeSummary}
        onFocusStop={handleFocusStop}
      />

      <main className="map-pane" aria-label="Interactive Austin Operations Map">
        {/* Top-left floating Terra Draw Toolbar */}
        <div
          id="terra-draw-toolbar"
          className="terra-draw-toolbar"
          role="toolbar"
          aria-label="Terra Draw Geofence Toolbar"
        >
          <span className="toolbar-title">Geofence Draw</span>
          <button
            id="draw-polygon-btn"
            type="button"
            className={`toolbar-btn ${
              drawMode === 'polygon' ? 'toolbar-btn--active' : ''
            }`}
            onClick={() =>
              handleSetDrawMode(drawMode === 'polygon' ? 'static' : 'polygon')
            }
          >
            Draw Polygon
          </button>
          <button
            id="select-mode-btn"
            type="button"
            className={`toolbar-btn ${
              drawMode === 'select' ? 'toolbar-btn--active' : ''
            }`}
            onClick={() =>
              handleSetDrawMode(drawMode === 'select' ? 'static' : 'select')
            }
          >
            Select / Edit
          </button>
          <button
            id="pan-mode-btn"
            type="button"
            className={`toolbar-btn ${
              drawMode === 'static' ? 'toolbar-btn--active' : ''
            }`}
            onClick={() => handleSetDrawMode('static')}
          >
            Pan / Test GPS
          </button>
          <button
            id="clear-drawn-btn"
            type="button"
            className="toolbar-btn toolbar-btn--danger"
            disabled={drawnZones.length === 0}
            onClick={handleClearDrawnZones}
          >
            Clear Drawn
          </button>
        </div>

        <div id="map-container" className="map-container">
          <gmp-map
            ref={mapElementRef}
            center={AUSTIN_CENTER}
            zoom={INITIAL_ZOOM}
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            style={MAP_ELEMENT_STYLE}
          >
            {/* Simulated Field Worker Marker */}
            <gmp-advanced-marker
              position={workerPosition}
              title="Simulated Field Worker GPS"
              gmpClickable
              ongmp-click={handleWorkerMarkerClick}
            >
              <div
                className={`worker-pin ${
                  activeZone ? 'worker-pin--inside' : 'worker-pin--outside'
                }`}
              >
                <span className="worker-pin-dot" />
                <span className="worker-pin-label">
                  {activeZone ? 'Worker · Verified' : 'Worker · Outside'}
                </span>
              </div>
            </gmp-advanced-marker>

            {/* Numbered Optimized Audit Stop Markers */}
            {optimizedStops.map((stop) => (
              <gmp-advanced-marker
                key={stop.site.id}
                data-stop-id={stop.site.id}
                position={stop.site.location}
                title={`Stop #${stop.order}: ${stop.site.name}`}
                gmpClickable
                ongmp-click={handleStopMarkerClick}
              >
                <div className="audit-pin">
                  <span className="audit-pin-num">{stop.order}</span>
                  <span className="audit-pin-name">{stop.site.name}</span>
                </div>
              </gmp-advanced-marker>
            ))}
          </gmp-map>
        </div>
      </main>
    </div>
  );
}
