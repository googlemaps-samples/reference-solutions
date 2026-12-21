import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Shuffle,
  Sparkles,
  Truck,
  Waypoints,
} from 'lucide-react';
import {
  ATTRIBUTION_IDS,
  CENTRAL_DEPOT,
  DALLAS_LOCATION_BIAS,
  FALLBACK_CORRIDOR_ANCHORS,
  FLEET_VEHICLES,
  INITIAL_CENTER,
  SEED_PLACES_QUERY,
  US_REGION_CODES,
} from '../data/fleetData';
import type {
  DispatchComputation,
  DispatchLegSummary,
  FleetVehicle,
  LatLngPoint,
  LogisticsHub,
  RoadSnapAnalysis,
  RouteMatrixEntry,
  SnappedPointItem,
  StatusFilter,
} from '../types/telematics';
import { FleetVehicleMarker } from './FleetVehicleMarker';
import { HubStopMarker } from './HubStopMarker';

function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '—';
  const totalMin = Math.max(1, Math.round(seconds / 60));
  if (totalMin < 60) return `${totalMin} min`;
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

function formatDistanceMiles(meters: number | null): string {
  if (meters === null || !Number.isFinite(meters)) return '—';
  const miles = meters / 1609.344;
  return `${miles.toFixed(1)} mi`;
}

function buildInfoWindowContent(
  title: string,
  subtitle: string,
  detailLines: string[],
): HTMLElement {
  const container = document.createElement('div');
  container.className = 'gmp-infowindow-body';

  const heading = document.createElement('div');
  heading.className = 'gmp-infowindow-title';
  heading.textContent = title;
  container.appendChild(heading);

  const sub = document.createElement('div');
  sub.className = 'gmp-infowindow-sub';
  sub.textContent = subtitle;
  container.appendChild(sub);

  for (const line of detailLines) {
    const row = document.createElement('div');
    row.className = 'gmp-infowindow-row';
    row.textContent = line;
    container.appendChild(row);
  }

  return container;
}

export function TelematicsDashboard() {
  const coreLib = useMapsLibrary('core');
  const mapsLib = useMapsLibrary('maps');
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const geometryLib = useMapsLibrary('geometry');

  const [innerMap, setInnerMap] = useState<google.maps.Map | null>(null);
  const handleMapElementRef = useCallback(
    (el: google.maps.MapElement | null) => {
      setInnerMap(el?.innerMap ?? null);
    },
    [],
  );

  // Fleet state
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    FLEET_VEHICLES[0].id,
  );
  const [showTrafficLayer, setShowTrafficLayer] = useState<boolean>(false);

  // Roads API snap state
  const [snapToRoadsEnabled, setSnapToRoadsEnabled] = useState<boolean>(true);
  const [snapLoading, setSnapLoading] = useState<boolean>(false);
  const [snapAnalysis, setSnapAnalysis] = useState<RoadSnapAnalysis | null>(
    null,
  );

  // Hubs & Multi-stop dispatch state
  const [hubs, setHubs] = useState<LogisticsHub[]>(FALLBACK_CORRIDOR_ANCHORS);
  const [placesStatus, setPlacesStatus] = useState<string>(
    'Discovering Dallas logistics hubs via Places API (New)...',
  );
  const [optimizeWaypoints, setOptimizeWaypoints] = useState<boolean>(true);
  const [dispatchLoading, setDispatchLoading] = useState<boolean>(false);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [dispatchResult, setDispatchResult] =
    useState<DispatchComputation | null>(null);

  // Imperative overlay refs (never stored in useState)
  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);
  const rawTracePolylineRef = useRef<google.maps.Polyline | null>(null);
  const snappedPolylineRef = useRef<google.maps.Polyline | null>(null);
  const dispatchPolylinesRef = useRef<google.maps.Polyline[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  // In-flight & cache refs to prevent StrictMode double calls or retry storms
  const placesFetchedRef = useRef<boolean>(false);
  const placesInFlightRef = useRef<Promise<void> | null>(null);
  const snapCacheRef = useRef<Record<string, RoadSnapAnalysis>>({});
  const initialDispatchDoneRef = useRef<boolean>(false);

  const statusCounts = useMemo(() => {
    let enRoute = 0;
    let delayed = 0;
    let idle = 0;
    for (const v of FLEET_VEHICLES) {
      if (v.status === 'en-route') enRoute += 1;
      else if (v.status === 'delayed') delayed += 1;
      else idle += 1;
    }
    return {
      all: FLEET_VEHICLES.length,
      'en-route': enRoute,
      delayed,
      idle,
    };
  }, []);

  const filteredVehicles = useMemo(() => {
    if (statusFilter === 'all') return FLEET_VEHICLES;
    return FLEET_VEHICLES.filter((v) => v.status === statusFilter);
  }, [statusFilter]);

  const selectedVehicle = useMemo(
    () =>
      FLEET_VEHICLES.find((v) => v.id === selectedVehicleId) ??
      FLEET_VEHICLES[0],
    [selectedVehicleId],
  );

  const selectedHubs = useMemo(
    () => hubs.filter((h) => h.selected),
    [hubs],
  );

  // Ensure a filtered list keeps a valid selection if user switches filter
  useEffect(() => {
    if (
      filteredVehicles.length > 0 &&
      !filteredVehicles.some((v) => v.id === selectedVehicleId)
    ) {
      setSelectedVehicleId(filteredVehicles[0].id);
    }
  }, [filteredVehicles, selectedVehicleId]);

  // Configure distraction-free logistics vector map options
  useEffect(() => {
    if (!innerMap) return;
    innerMap.setOptions({
      clickableIcons: false,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
    });
  }, [innerMap]);

  // TrafficLayer lifecycle
  useEffect(() => {
    if (!innerMap) return;
    if (showTrafficLayer) {
      if (!trafficLayerRef.current) {
        trafficLayerRef.current = new mapsLib.TrafficLayer();
      }
      trafficLayerRef.current.setMap(innerMap);
    } else {
      trafficLayerRef.current?.setMap(null);
    }
    return () => {
      trafficLayerRef.current?.setMap(null);
    };
  }, [innerMap, showTrafficLayer, mapsLib]);

  // Discover real Dallas logistics hubs on load using Places API (New)
  useEffect(() => {
    if (placesFetchedRef.current || placesInFlightRef.current) return;

    const runSearch = async () => {
      try {
        const { places } = await placesLib.Place.searchByText({
          textQuery: SEED_PLACES_QUERY,
          locationBias: DALLAS_LOCATION_BIAS,
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
          maxResultCount: 5,
        });

        const discovered: LogisticsHub[] = [];
        for (const place of places) {
          if (!place.location) continue;
          const loc = place.location.toJSON();
          discovered.push({
            id: place.id || `hub-${discovered.length + 1}`,
            placeId: place.id,
            name: place.displayName || 'Dallas Logistics Hub',
            address: place.formattedAddress || 'Dallas, TX',
            position: { lat: loc.lat, lng: loc.lng },
            source: 'places',
            selected: discovered.length < 3,
          });
        }

        if (discovered.length > 0) {
          setHubs(discovered);
          setPlacesStatus(
            `Loaded ${discovered.length} live Dallas logistics hubs via Places API (New)`,
          );
        } else {
          setPlacesStatus(
            'Using Dallas corridor hub anchors (no Places results returned)',
          );
        }
      } catch {
        setPlacesStatus(
          'Using Dallas corridor hub anchors (Places API live search unavailable)',
        );
      } finally {
        placesFetchedRef.current = true;
        placesInFlightRef.current = null;
      }
    };

    placesInFlightRef.current = runSearch();
  }, [placesLib]);

  const openVehicleInfoWindow = useCallback(
    (vehicle: FleetVehicle) => {
      if (!innerMap) return;
      if (!infoWindowRef.current) {
        infoWindowRef.current = new mapsLib.InfoWindow();
      }
      const statusText =
        vehicle.status === 'en-route'
          ? 'En Route'
          : vehicle.status === 'delayed'
            ? 'Delayed'
            : 'Idle';
      const content = buildInfoWindowContent(
        `${vehicle.callsign} • ${statusText}`,
        `${vehicle.vehicleType} (${vehicle.driver})`,
        [
          `Speed: ${vehicle.speedMph} mph • ${vehicle.corridorName}`,
          `Next Stop: ${vehicle.nextStop}`,
          `ETA: ${vehicle.etaText}`,
        ],
      );
      infoWindowRef.current.setContent(content);
      infoWindowRef.current.setPosition(vehicle.position);
      infoWindowRef.current.open({
        map: innerMap,
        shouldFocus: false,
      });
    },
    [innerMap, mapsLib],
  );

  const handleSelectVehicle = useCallback(
    (vehicleId: string) => {
      setSelectedVehicleId(vehicleId);
      const vehicle = FLEET_VEHICLES.find((v) => v.id === vehicleId);
      if (vehicle && innerMap) {
        innerMap.panTo(vehicle.position);
        openVehicleInfoWindow(vehicle);
      }
    },
    [innerMap, openVehicleInfoWindow],
  );

  const handleSelectHubMarker = useCallback(
    (hub: LogisticsHub) => {
      if (!innerMap) return;
      if (!infoWindowRef.current) {
        infoWindowRef.current = new mapsLib.InfoWindow();
      }
      const content = buildInfoWindowContent(
        hub.name,
        hub.source === 'depot' ? 'Central Dispatch Depot' : 'Dallas Drop-Off Hub',
        [hub.address],
      );
      infoWindowRef.current.setContent(content);
      infoWindowRef.current.setPosition(hub.position);
      infoWindowRef.current.open({
        map: innerMap,
        shouldFocus: false,
      });
    },
    [innerMap, mapsLib],
  );

  // Snap selected vehicle's noisy GPS breadcrumbs via Roads API proxy (/api/roads/snap)
  useEffect(() => {
    let cancelled = false;

    const runSnap = async () => {
      const cached = snapCacheRef.current[selectedVehicle.id];
      if (cached) {
        setSnapAnalysis(cached);
        return;
      }

      setSnapLoading(true);
      try {
        const res = await fetch('/api/roads/snap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path: selectedVehicle.rawGpsBreadcrumbs,
            interpolate: true,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          snappedPoints?: SnappedPointItem[];
          warningMessage?: string | null;
          error?: string;
        };

        if (cancelled) return;

        if (data.ok && Array.isArray(data.snappedPoints) && data.snappedPoints.length > 0) {
          const snappedPath: LatLngPoint[] = data.snappedPoints.map((pt) => ({
            lat: pt.location.latitude,
            lng: pt.location.longitude,
          }));
          const uniqueSegments = new Set(
            data.snappedPoints.map((pt) => pt.placeId).filter(Boolean),
          ).size;

          const offsets: number[] = [];
          for (const pt of data.snappedPoints) {
            if (typeof pt.originalIndex === 'number') {
              const rawPt = selectedVehicle.rawGpsBreadcrumbs[pt.originalIndex];
              if (rawPt) {
                const dist = geometryLib.spherical.computeDistanceBetween(
                  rawPt,
                  { lat: pt.location.latitude, lng: pt.location.longitude },
                );
                offsets.push(dist);
              }
            }
          }
          const meanOffset =
            offsets.length > 0
              ? offsets.reduce((sum, val) => sum + val, 0) / offsets.length
              : 0;

          const analysis: RoadSnapAnalysis = {
            vehicleId: selectedVehicle.id,
            rawCount: selectedVehicle.rawGpsBreadcrumbs.length,
            snappedCount: snappedPath.length,
            uniqueRoadSegments: uniqueSegments,
            meanOffsetMeters: Math.round(meanOffset * 10) / 10,
            snappedPath,
            warningMessage: data.warningMessage ?? null,
            errorMessage: null,
            sourceLabel: 'Roads API (v1/snapToRoads)',
          };
          snapCacheRef.current[selectedVehicle.id] = analysis;
          setSnapAnalysis(analysis);
        } else {
          const fallbackAnalysis: RoadSnapAnalysis = {
            vehicleId: selectedVehicle.id,
            rawCount: selectedVehicle.rawGpsBreadcrumbs.length,
            snappedCount: 0,
            uniqueRoadSegments: 0,
            meanOffsetMeters: 0,
            snappedPath: [],
            warningMessage: null,
            errorMessage:
              data.error ?? 'Roads API Snap to Roads did not return snapped points.',
            sourceLabel: 'Unavailable',
          };
          setSnapAnalysis(fallbackAnalysis);
        }
      } catch {
        if (!cancelled) {
          setSnapAnalysis({
            vehicleId: selectedVehicle.id,
            rawCount: selectedVehicle.rawGpsBreadcrumbs.length,
            snappedCount: 0,
            uniqueRoadSegments: 0,
            meanOffsetMeters: 0,
            snappedPath: [],
            warningMessage: null,
            errorMessage: 'Unable to reach /api/roads/snap proxy endpoint.',
            sourceLabel: 'Unavailable',
          });
        }
      } finally {
        if (!cancelled) {
          setSnapLoading(false);
        }
      }
    };

    void runSnap();
    return () => {
      cancelled = true;
    };
  }, [selectedVehicle, geometryLib]);

  // Render Raw GPS trace (dashed amber) and Road-Snapped path (solid cyan-blue) on innerMap
  useEffect(() => {
    if (!innerMap) return;

    rawTracePolylineRef.current?.setMap(null);
    snappedPolylineRef.current?.setMap(null);

    const rawLine = new mapsLib.Polyline({
      path: selectedVehicle.rawGpsBreadcrumbs,
      geodesic: true,
      strokeOpacity: 0,
      strokeWeight: 3,
      zIndex: 30,
      icons: [
        {
          icon: {
            path: 'M 0,-1 0,1',
            strokeOpacity: 0.95,
            strokeColor: '#d97706',
            strokeWeight: 3,
            scale: 3,
          },
          offset: '0',
          repeat: '12px',
        },
      ],
    });
    rawLine.setMap(innerMap);
    rawTracePolylineRef.current = rawLine;

    if (
      snapToRoadsEnabled &&
      snapAnalysis &&
      snapAnalysis.vehicleId === selectedVehicle.id &&
      snapAnalysis.snappedPath.length > 0
    ) {
      const snappedLine = new mapsLib.Polyline({
        path: snapAnalysis.snappedPath,
        geodesic: true,
        strokeColor: '#0284c7',
        strokeOpacity: 0.95,
        strokeWeight: 5,
        zIndex: 35,
      });
      snappedLine.setMap(innerMap);
      snappedPolylineRef.current = snappedLine;
    }

    return () => {
      rawTracePolylineRef.current?.setMap(null);
      snappedPolylineRef.current?.setMap(null);
    };
  }, [innerMap, mapsLib, selectedVehicle, snapToRoadsEnabled, snapAnalysis]);

  // Compute multi-stop dispatch corridor route + hub-to-stop travel-time matrix
  const computeDispatchAndMatrix = useCallback(
    async (fitToRoute: boolean) => {
      if (!innerMap) return;
      if (selectedHubs.length === 0) {
        setDispatchError('Select at least one drop-off hub to compute a dispatch corridor.');
        return;
      }

      setDispatchLoading(true);
      setDispatchError(null);

      try {
        const canOptimize = optimizeWaypoints && selectedHubs.length > 1;
        const fields = [
          'path',
          'distanceMeters',
          'durationMillis',
          'legs',
          'localizedValues',
        ];
        if (canOptimize) {
          fields.push('optimizedIntermediateWaypointIndices');
        }

        const intermediates: google.maps.routes.Waypoint[] = selectedHubs.map(
          (hub) => ({
            location: hub.position,
            vehicleStopover: true,
          }),
        );

        const { routes } = await routesLib.Route.computeRoutes({
          origin: CENTRAL_DEPOT.position,
          destination: CENTRAL_DEPOT.position,
          intermediates,
          travelMode: 'DRIVING',
          routingPreference: 'TRAFFIC_AWARE',
          optimizeWaypointOrder: canOptimize,
          fields,
        });

        // Clear prior dispatch polylines
        for (const poly of dispatchPolylinesRef.current) {
          poly.setMap(null);
        }
        dispatchPolylinesRef.current = [];

        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          setDispatchError('Routes API returned no feasible dispatch route.');
          setDispatchLoading(false);
          return;
        }

        const newPolylines = primaryRoute.createPolylines({
          polylineOptions: {
            strokeColor: '#059669',
            strokeOpacity: 0.86,
            strokeWeight: 5,
            zIndex: 15,
          },
        });
        for (const poly of newPolylines) {
          poly.setMap(innerMap);
        }
        dispatchPolylinesRef.current = newPolylines;

        if (fitToRoute && primaryRoute.path && primaryRoute.path.length > 0) {
          const bounds = new coreLib.LatLngBounds();
          for (const pt of primaryRoute.path) {
            bounds.extend(pt);
          }
          innerMap.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
        }

        const optIndices = primaryRoute.optimizedIntermediateWaypointIndices;
        const orderedHubs =
          canOptimize && optIndices && optIndices.length === selectedHubs.length
            ? optIndices.map((idx) => selectedHubs[idx])
            : selectedHubs;

        const stopSequence = [
          CENTRAL_DEPOT.name,
          ...orderedHubs.map((h) => h.name),
          CENTRAL_DEPOT.name,
        ];

        const legs: DispatchLegSummary[] = (primaryRoute.legs ?? []).map(
          (leg, idx) => ({
            index: idx + 1,
            fromLabel: stopSequence[idx] ?? `Stop ${idx}`,
            toLabel: stopSequence[idx + 1] ?? `Stop ${idx + 1}`,
            distanceMeters: leg.distanceMeters ?? 0,
            durationSeconds: Math.round((leg.durationMillis ?? 0) / 1000),
          }),
        );

        // Compute Hub-to-Stop Matrix via RouteMatrix.computeRouteMatrix, with clean fallback
        let matrixRows: RouteMatrixEntry[] = [];
        let matrixSource: DispatchComputation['matrixSource'] =
          'RouteMatrix.computeRouteMatrix';

        try {
          const { matrix } = await routesLib.RouteMatrix.computeRouteMatrix({
            origins: [CENTRAL_DEPOT.position],
            destinations: orderedHubs.map((h) => h.position),
            travelMode: 'DRIVING',
            routingPreference: 'TRAFFIC_AWARE',
            fields: ['condition', 'distanceMeters', 'durationMillis'],
          });

          const firstRow = matrix.rows?.[0];
          if (firstRow?.items && firstRow.items.length === orderedHubs.length) {
            matrixRows = firstRow.items.map((item, idx) => ({
              originLabel: 'Central Depot',
              destinationId: orderedHubs[idx].id,
              destinationLabel: orderedHubs[idx].name,
              distanceMeters: item.distanceMeters ?? null,
              durationSeconds:
                typeof item.durationMillis === 'number'
                  ? Math.round(item.durationMillis / 1000)
                  : null,
              condition: item.condition ?? 'ROUTE_EXISTS',
            }));
          }
        } catch {
          // RouteMatrix may not be enabled on Demo Keys; fall back to pairwise Route.computeRoutes
          matrixSource = 'Route.computeRoutes legs';
          const pairwise = await Promise.all(
            orderedHubs.map(async (hub) => {
              try {
                const res = await routesLib.Route.computeRoutes({
                  origin: CENTRAL_DEPOT.position,
                  destination: hub.position,
                  travelMode: 'DRIVING',
                  fields: ['distanceMeters', 'durationMillis'],
                });
                const r = res.routes?.[0];
                return {
                  originLabel: 'Central Depot',
                  destinationId: hub.id,
                  destinationLabel: hub.name,
                  distanceMeters: r?.distanceMeters ?? null,
                  durationSeconds:
                    typeof r?.durationMillis === 'number'
                      ? Math.round(r.durationMillis / 1000)
                      : null,
                  condition: r ? 'ROUTE_EXISTS' : 'ROUTE_NOT_FOUND',
                } satisfies RouteMatrixEntry;
              } catch {
                return {
                  originLabel: 'Central Depot',
                  destinationId: hub.id,
                  destinationLabel: hub.name,
                  distanceMeters: null,
                  durationSeconds: null,
                  condition: 'UNAVAILABLE',
                } satisfies RouteMatrixEntry;
              }
            }),
          );
          matrixRows = pairwise;
        }

        setDispatchResult({
          totalDistanceMeters: primaryRoute.distanceMeters ?? 0,
          totalDurationSeconds: Math.round(
            (primaryRoute.durationMillis ?? 0) / 1000,
          ),
          orderedStopLabels: orderedHubs.map((h) => h.name),
          legs,
          matrixRows,
          optimizedOrderApplied: Boolean(
            canOptimize && optIndices && optIndices.length === selectedHubs.length,
          ),
          matrixSource,
        });
      } catch (err) {
        setDispatchError(
          err instanceof Error
            ? err.message
            : 'Routes API failed to compute multi-stop corridor.',
        );
      } finally {
        setDispatchLoading(false);
      }
    },
    [innerMap, selectedHubs, optimizeWaypoints, routesLib, coreLib],
  );

  // Trigger initial dispatch route calculation once map & places settle
  useEffect(() => {
    if (!innerMap || initialDispatchDoneRef.current) return;
    if (selectedHubs.length === 0) return;
    initialDispatchDoneRef.current = true;
    void computeDispatchAndMatrix(false);
  }, [innerMap, selectedHubs, computeDispatchAndMatrix]);

  // Cleanup dispatch polylines on unmount
  useEffect(() => {
    return () => {
      for (const poly of dispatchPolylinesRef.current) {
        poly.setMap(null);
      }
      dispatchPolylinesRef.current = [];
    };
  }, []);

  // PlaceAutocompleteElement selection handler
  const handlePlaceSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
        });
        if (!place.location) return;
        const loc = place.location.toJSON();
        const newHub: LogisticsHub = {
          id: place.id || `custom-${Date.now()}`,
          placeId: place.id,
          name: place.displayName || 'Custom Dallas Stop',
          address: place.formattedAddress || 'Dallas, TX',
          position: { lat: loc.lat, lng: loc.lng },
          source: 'autocomplete',
          selected: true,
        };

        setHubs((prev) => {
          if (prev.some((h) => h.id === newHub.id)) {
            return prev.map((h) =>
              h.id === newHub.id ? { ...h, selected: true } : h,
            );
          }
          return [...prev, newHub];
        });

        if (innerMap) {
          innerMap.panTo(newHub.position);
          handleSelectHubMarker(newHub);
        }
      } catch {
        setDispatchError('Could not fetch details for the selected place.');
      }
    },
    [innerMap, handleSelectHubMarker],
  );

  const handleToggleHubSelection = useCallback((hubId: string) => {
    setHubs((prev) =>
      prev.map((h) => (h.id === hubId ? { ...h, selected: !h.selected } : h)),
    );
  }, []);

  const orderedHubIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    if (dispatchResult) {
      dispatchResult.orderedStopLabels.forEach((label, idx) => {
        if (!map.has(label)) map.set(label, idx + 1);
      });
    } else {
      selectedHubs.forEach((h, idx) => map.set(h.name, idx + 1));
    }
    return map;
  }, [dispatchResult, selectedHubs]);

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar-brand">
          <div className="brand-badge" aria-hidden="true">
            <Navigation size={17} strokeWidth={2.4} />
          </div>
          <div>
            <h1 className="brand-title">Dallas Fleet Telematics &amp; Dispatch</h1>
            <p className="brand-subtitle">
              Live Road-Snapped GPS &amp; Multi-Stop Corridor Routing
            </p>
          </div>
        </div>

        <div className="top-bar-controls">
          <div className="status-filters" role="group" aria-label="Fleet status filters">
            <button
              type="button"
              data-testid="status-filter-all"
              className={`filter-pill ${statusFilter === 'all' ? 'filter-pill--active' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              All <span className="pill-count">{statusCounts.all}</span>
            </button>
            <button
              type="button"
              data-testid="status-filter-en-route"
              className={`filter-pill filter-pill--en-route ${
                statusFilter === 'en-route' ? 'filter-pill--active' : ''
              }`}
              onClick={() => setStatusFilter('en-route')}
            >
              <span className="status-dot status-dot--en-route" />
              En Route <span className="pill-count">{statusCounts['en-route']}</span>
            </button>
            <button
              type="button"
              data-testid="status-filter-delayed"
              className={`filter-pill filter-pill--delayed ${
                statusFilter === 'delayed' ? 'filter-pill--active' : ''
              }`}
              onClick={() => setStatusFilter('delayed')}
            >
              <span className="status-dot status-dot--delayed" />
              Delayed <span className="pill-count">{statusCounts.delayed}</span>
            </button>
            <button
              type="button"
              data-testid="status-filter-idle"
              className={`filter-pill filter-pill--idle ${
                statusFilter === 'idle' ? 'filter-pill--active' : ''
              }`}
              onClick={() => setStatusFilter('idle')}
            >
              <span className="status-dot status-dot--idle" />
              Idle <span className="pill-count">{statusCounts.idle}</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="traffic-layer-toggle"
            aria-pressed={showTrafficLayer}
            className={`traffic-toggle ${showTrafficLayer ? 'traffic-toggle--on' : ''}`}
            onClick={() => setShowTrafficLayer((prev) => !prev)}
          >
            <Layers size={15} />
            Traffic
          </button>

          <div
            data-testid="place-autocomplete-container"
            className="autocomplete-wrap"
          >
            <gmp-place-autocomplete
              placeholder="Search Dallas hub to add stop..."
              includedRegionCodes={US_REGION_CODES}
              locationBias={DALLAS_LOCATION_BIAS}
              style={{ colorScheme: 'light' }}
              ongmp-select={handlePlaceSelect}
            />
          </div>
        </div>
      </header>

      <main className="workspace">
        <aside className="sidebar" aria-label="Fleet telemetry and dispatch controls">
          <section className="panel-section">
            <div className="panel-header">
              <h2 className="panel-title">
                <Truck size={15} />
                Active Fleet ({filteredVehicles.length})
              </h2>
              <span className="panel-tag">Dallas Metro</span>
            </div>

            <div data-testid="fleet-vehicle-list" className="vehicle-list">
              {filteredVehicles.map((vehicle) => {
                const isSelected = vehicle.id === selectedVehicle.id;
                return (
                  <button
                    key={vehicle.id}
                    type="button"
                    className={`vehicle-card ${isSelected ? 'vehicle-card--selected' : ''}`}
                    onClick={() => handleSelectVehicle(vehicle.id)}
                  >
                    <div className="vehicle-card-top">
                      <div>
                        <span className="vehicle-callsign">{vehicle.callsign}</span>
                        <span className="vehicle-meta">
                          {vehicle.vehicleType} • {vehicle.driver}
                        </span>
                      </div>
                      <span className={`status-badge status-badge--${vehicle.status}`}>
                        {vehicle.status === 'en-route'
                          ? 'En Route'
                          : vehicle.status === 'delayed'
                            ? 'Delayed'
                            : 'Idle'}
                      </span>
                    </div>

                    <div className="vehicle-card-metrics">
                      <span className="metric-item">
                        <Activity size={13} />
                        <strong>{vehicle.speedMph} mph</strong>
                      </span>
                      <span className="metric-item">
                        <MapPin size={13} />
                        {vehicle.nextStop}
                      </span>
                      <span className="metric-item metric-eta">
                        <Clock size={13} />
                        {vehicle.etaText}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section
            data-testid="raw-vs-snapped-panel"
            className="panel-section"
          >
            <div className="panel-header">
              <h2 className="panel-title">
                <Waypoints size={15} />
                GPS Trace &amp; Roads API Snap
              </h2>
              <button
                type="button"
                data-testid="snap-to-roads-toggle"
                aria-pressed={snapToRoadsEnabled}
                className={`toggle-chip ${snapToRoadsEnabled ? 'toggle-chip--on' : ''}`}
                onClick={() => setSnapToRoadsEnabled((prev) => !prev)}
              >
                {snapToRoadsEnabled ? 'Snapped On' : 'Raw Only'}
              </button>
            </div>

            <div className="snap-summary-card">
              <div className="snap-vehicle-row">
                <span className="snap-label">Active Trace</span>
                <span className="snap-value">
                  {selectedVehicle.callsign} ({selectedVehicle.corridorName})
                </span>
              </div>

              <div className="snap-metrics-grid">
                <div className="mini-stat">
                  <span className="mini-stat-label">Raw Breadcrumbs</span>
                  <span className="mini-stat-value">
                    {selectedVehicle.rawGpsBreadcrumbs.length} pts
                  </span>
                </div>
                <div className="mini-stat">
                  <span className="mini-stat-label">Road-Snapped</span>
                  <span className="mini-stat-value">
                    {snapLoading
                      ? 'Snapping...'
                      : snapAnalysis && snapAnalysis.snappedCount > 0
                        ? `${snapAnalysis.snappedCount} pts`
                        : '0 pts'}
                  </span>
                </div>
                <div className="mini-stat">
                  <span className="mini-stat-label">Road Segments</span>
                  <span className="mini-stat-value">
                    {snapAnalysis ? snapAnalysis.uniqueRoadSegments : 0}
                  </span>
                </div>
                <div className="mini-stat">
                  <span className="mini-stat-label">Mean Snap Offset</span>
                  <span className="mini-stat-value">
                    {snapAnalysis && snapAnalysis.snappedCount > 0
                      ? `${snapAnalysis.meanOffsetMeters} m`
                      : '—'}
                  </span>
                </div>
              </div>

              <div className="trace-legend-row">
                <span className="trace-chip">
                  <span className="trace-swatch trace-swatch--raw" />
                  Raw GPS Breadcrumbs
                </span>
                <span className="trace-chip">
                  <span className="trace-swatch trace-swatch--snapped" />
                  Roads API Snapped
                </span>
              </div>

              {snapAnalysis?.errorMessage && (
                <p className="inline-notice inline-notice--warn">
                  <AlertCircle size={13} />
                  {snapAnalysis.errorMessage}
                </p>
              )}
            </div>
          </section>

          <section
            data-testid="dispatch-matrix-panel"
            className="panel-section"
          >
            <div className="panel-header">
              <h2 className="panel-title">
                <RouteIcon size={15} />
                Multi-Stop Dispatch &amp; Matrix
              </h2>
              <button
                type="button"
                data-testid="optimize-waypoints-toggle"
                aria-pressed={optimizeWaypoints}
                className={`toggle-chip ${optimizeWaypoints ? 'toggle-chip--on' : ''}`}
                onClick={() => setOptimizeWaypoints((prev) => !prev)}
              >
                <Shuffle size={12} />
                {optimizeWaypoints ? 'Optimize On' : 'Fixed Order'}
              </button>
            </div>

            <p className="places-status-note">{placesStatus}</p>

            <div className="hub-selector-list">
              <div className="hub-item hub-item--depot">
                <span className="hub-seq-badge hub-seq-badge--depot">D</span>
                <div className="hub-item-info">
                  <span className="hub-item-name">{CENTRAL_DEPOT.name}</span>
                  <span className="hub-item-addr">{CENTRAL_DEPOT.address}</span>
                </div>
              </div>

              {hubs.map((hub) => {
                const seqNum = orderedHubIndexMap.get(hub.name);
                return (
                  <label key={hub.id} className="hub-item">
                    <input
                      type="checkbox"
                      checked={hub.selected}
                      onChange={() => handleToggleHubSelection(hub.id)}
                    />
                    <span className="hub-seq-badge">
                      {hub.selected && seqNum ? seqNum : '•'}
                    </span>
                    <div className="hub-item-info">
                      <span className="hub-item-name">{hub.name}</span>
                      <span className="hub-item-addr">{hub.address}</span>
                    </div>
                  </label>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="calculate-dispatch-route-btn"
              className="btn-dispatch"
              disabled={dispatchLoading || selectedHubs.length === 0}
              onClick={() => void computeDispatchAndMatrix(true)}
            >
              <Sparkles size={15} />
              {dispatchLoading
                ? 'Computing Corridor & Matrix...'
                : `Compute Dispatch (${selectedHubs.length} Stops)`}
            </button>

            {dispatchError && (
              <p className="inline-notice inline-notice--warn">
                <AlertCircle size={13} />
                {dispatchError}
              </p>
            )}

            {dispatchResult && (
              <div className="dispatch-results">
                <div className="dispatch-totals">
                  <div className="mini-stat">
                    <span className="mini-stat-label">Loop Distance</span>
                    <span className="mini-stat-value">
                      {formatDistanceMiles(dispatchResult.totalDistanceMeters)}
                    </span>
                  </div>
                  <div className="mini-stat">
                    <span className="mini-stat-label">Total Drive ETA</span>
                    <span className="mini-stat-value">
                      {formatDuration(dispatchResult.totalDurationSeconds)}
                    </span>
                  </div>
                </div>

                {dispatchResult.optimizedOrderApplied && (
                  <p className="inline-notice inline-notice--ok">
                    <CheckCircle2 size={13} />
                    Waypoint order optimized via Routes API
                  </p>
                )}

                <div className="matrix-table-wrap">
                  <div className="matrix-caption">
                    Depot-to-Hub Travel Matrix ({dispatchResult.matrixSource})
                  </div>
                  <table className="matrix-table">
                    <thead>
                      <tr>
                        <th>Hub</th>
                        <th>Dist</th>
                        <th>ETA</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dispatchResult.matrixRows.map((row) => (
                        <tr key={row.destinationId}>
                          <td className="matrix-hub-cell">{row.destinationLabel}</td>
                          <td>{formatDistanceMiles(row.distanceMeters)}</td>
                          <td>{formatDuration(row.durationSeconds)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="legs-list">
                  <div className="matrix-caption">Corridor Leg Sequence</div>
                  {dispatchResult.legs.map((leg) => (
                    <div key={leg.index} className="leg-row">
                      <span className="leg-idx">L{leg.index}</span>
                      <span className="leg-route">
                        {leg.fromLabel.slice(0, 18)} &rarr; {leg.toLabel.slice(0, 18)}
                      </span>
                      <span className="leg-stats">
                        {formatDistanceMiles(leg.distanceMeters)} ·{' '}
                        {formatDuration(leg.durationSeconds)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </aside>

        <section className="map-pane" aria-label="Dallas logistics map">
          <div data-testid="map-container" className="map-container">
            <gmp-map
              ref={handleMapElementRef}
              center={INITIAL_CENTER}
              zoom={12}
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={ATTRIBUTION_IDS}
              style={{ width: '100%', height: '100%' }}
            >
              {filteredVehicles.map((vehicle) => (
                <FleetVehicleMarker
                  key={vehicle.id}
                  vehicle={vehicle}
                  isSelected={vehicle.id === selectedVehicle.id}
                  onSelect={handleSelectVehicle}
                />
              ))}

              <HubStopMarker
                hub={CENTRAL_DEPOT}
                sequenceLabel="D"
                isDepot
                onSelectHub={handleSelectHubMarker}
              />

              {selectedHubs.map((hub, idx) => (
                <HubStopMarker
                  key={hub.id}
                  hub={hub}
                  sequenceLabel={String(orderedHubIndexMap.get(hub.name) ?? idx + 1)}
                  onSelectHub={handleSelectHubMarker}
                />
              ))}
            </gmp-map>
          </div>

          <div className="map-legend" aria-label="Map legend">
            <div className="legend-item">
              <span className="status-dot status-dot--en-route" />
              En Route
            </div>
            <div className="legend-item">
              <span className="status-dot status-dot--delayed" />
              Delayed
            </div>
            <div className="legend-item">
              <span className="status-dot status-dot--idle" />
              Idle
            </div>
            <div className="legend-item">
              <span className="trace-swatch trace-swatch--raw" />
              Raw GPS
            </div>
            <div className="legend-item">
              <span className="trace-swatch trace-swatch--snapped" />
              Snapped
            </div>
            <div className="legend-item">
              <span className="trace-swatch trace-swatch--dispatch" />
              Dispatch
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
