'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  MapsLibraryLoader,
  useMapsLibraries,
  type LibraryName,
} from '@googlemaps/react';
import {
  TerraDraw,
  TerraDrawPolygonMode,
  TerraDrawSelectMode,
} from 'terra-draw';
import { TerraDrawGoogleMapsAdapter } from 'terra-draw-google-maps-adapter';
import {
  CheckCircle2,
  Compass,
  Hand,
  Lock,
  MapPin,
  MousePointer,
  Navigation,
  Pentagon,
  Route as RouteIcon,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { MapsErrorBoundary } from './MapsErrorBoundary';
import {
  ATTRIBUTION_IDS,
  AUSTIN_CENTER,
  DEFAULT_SITE_SEARCH_QUERY,
  PRE_SEEDED_GEOFENCES,
  WORKER_PRESETS,
  formatDistanceMeters,
  formatDurationSeconds,
  getPolygonCentroid,
  parseDurationString,
  type AuditSite,
  type ClockInRecord,
  type GeofenceZone,
  type LatLngPoint,
  type OptimizedRouteResult,
  type TerraDrawModeKey,
} from '@/lib/austin-data';

const LIBRARIES: LibraryName[] = [
  'core',
  'maps',
  'marker',
  'places',
  'routes',
  'geocoding',
  'geometry',
];

const INITIAL_CENTER = AUSTIN_CENTER;
const INITIAL_ZOOM = 12;

interface FieldOperationsWorkspaceProps {
  hasApiKey: boolean;
}

function extractLatLng(
  pos:
    | google.maps.LatLng
    | google.maps.LatLngLiteral
    | google.maps.LatLngAltitude
    | google.maps.LatLngAltitudeLiteral
    | null
    | undefined
): LatLngPoint | null {
  if (!pos) return null;
  if (typeof (pos as google.maps.LatLng).lat === 'function') {
    const ll = pos as google.maps.LatLng;
    return { lat: ll.lat(), lng: ll.lng() };
  }
  const lit = pos as google.maps.LatLngLiteral;
  if (typeof lit.lat === 'number' && typeof lit.lng === 'number') {
    return { lat: lit.lat, lng: lit.lng };
  }
  return null;
}

function buildInfoWindowContent(
  badge: string,
  title: string,
  subtitle: string,
  detail: string
): HTMLElement {
  const root = document.createElement('div');
  root.style.fontFamily =
    'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  root.style.maxWidth = '240px';
  root.style.padding = '2px 0';
  root.style.color = '#0f172a';

  const pill = document.createElement('div');
  pill.textContent = badge;
  pill.style.fontSize = '11px';
  pill.style.fontWeight = '700';
  pill.style.color = '#0369a1';
  pill.style.textTransform = 'uppercase';
  pill.style.letterSpacing = '0.04em';
  pill.style.marginBottom = '4px';

  const heading = document.createElement('div');
  heading.textContent = title;
  heading.style.fontSize = '14px';
  heading.style.fontWeight = '700';
  heading.style.marginBottom = '4px';

  const sub = document.createElement('div');
  sub.textContent = subtitle;
  sub.style.fontSize = '12px';
  sub.style.color = '#475569';
  sub.style.marginBottom = '4px';

  const meta = document.createElement('div');
  meta.textContent = detail;
  meta.style.fontSize = '11px';
  meta.style.color = '#64748b';

  root.appendChild(pill);
  root.appendChild(heading);
  root.appendChild(sub);
  root.appendChild(meta);
  return root;
}

export function FieldOperationsWorkspace({
  hasApiKey,
}: FieldOperationsWorkspaceProps) {
  if (!hasApiKey) {
    return <NoApiKeyWorkspace />;
  }

  return (
    <MapsErrorBoundary>
      <MapsLibraryLoader
        libraries={LIBRARIES}
        fallback={<WorkspaceLoadingSkeleton />}
      >
        <OperationsMapApp />
      </MapsLibraryLoader>
    </MapsErrorBoundary>
  );
}

function WorkspaceLoadingSkeleton() {
  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="header-brand">
          <div className="brand-icon">
            <ShieldCheck size={18} />
          </div>
          <div>
            <h1>Field Workforce Geofenced Attendance &amp; Site Audit Router</h1>
          </div>
        </div>
        <div className="header-badges">
          <span className="header-pill pill-neutral">Austin District · TX</span>
          <span className="header-pill pill-neutral">Loading Maps SDK…</span>
        </div>
      </header>
      <main className="workspace-split">
        <aside className="operations-sidebar">
          <div className="sidebar-card">
            <div className="skeleton-line wide" />
            <div className="skeleton-line" />
            <div className="skeleton-line short" />
          </div>
          <div className="sidebar-card">
            <div className="skeleton-line wide" />
            <div className="skeleton-line" />
          </div>
        </aside>
        <section className="map-stage">
          <div className="map-loading-overlay">
            Initializing Google Maps JS API, Terra Draw &amp; Austin Geofences…
          </div>
        </section>
      </main>
    </div>
  );
}

function NoApiKeyWorkspace() {
  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="header-brand">
          <div className="brand-icon">
            <ShieldCheck size={18} />
          </div>
          <div>
            <h1>Field Workforce Geofenced Attendance &amp; Site Audit Router</h1>
          </div>
        </div>
        <div className="header-badges">
          <span className="header-pill pill-neutral">Austin District · TX</span>
          <span className="header-pill pill-warn">API Key Required</span>
        </div>
      </header>
      <main className="workspace-split">
        <aside className="operations-sidebar">
          <section className="sidebar-card">
            <div className="card-header">
              <h2>1. Worker GPS &amp; Attendance</h2>
            </div>
            <p className="muted-hint">
              Configure <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in{' '}
              <code>.env.local</code> to activate live geofence containment,
              reverse geocoding, and verified clock-in.
            </p>
          </section>
          <section className="sidebar-card">
            <div className="card-header">
              <h2>2. Pre-Seeded Austin Zones</h2>
            </div>
            <ul className="zone-list" id="geofence-list">
              {PRE_SEEDED_GEOFENCES.map((zone) => (
                <li key={zone.id} className="zone-item">
                  <span
                    className="zone-dot"
                    style={{ backgroundColor: zone.color }}
                  />
                  <div className="zone-meta">
                    <strong>{zone.name}</strong>
                    <span>
                      {zone.siteCode} · {zone.district}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </aside>
        <section className="map-stage" id="map-container">
          <div className="map-fallback-card">
            <div className="map-fallback-inner">
              <h2>Google Maps API Key Not Configured</h2>
              <p>
                Copy <code>.env.example</code> to <code>.env.local</code> and
                set <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> with a free
                Maps Demo Key or Google Cloud API key.
              </p>
              <a
                className="btn btn-primary"
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                target="_blank"
                rel="noreferrer"
              >
                Get Free Maps Demo Key
              </a>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function OperationsMapApp() {
  useMapsLibraries(LIBRARIES);

  const mapRef = useRef<google.maps.MapElement>(null);
  const preSeededPolygonsRef = useRef<Map<string, google.maps.Polygon>>(
    new Map()
  );
  const routePolylineRef = useRef<google.maps.Polyline | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const drawRef = useRef<TerraDraw | null>(null);
  const hasSeededSitesRef = useRef(false);
  const geocodeReqIdRef = useRef(0);
  const routeReqIdRef = useRef(0);

  const [mapReady, setMapReady] = useState(false);
  const [drawReady, setDrawReady] = useState(false);
  const [drawMode, setDrawMode] = useState<TerraDrawModeKey>('static');

  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    WORKER_PRESETS[0].id
  );
  const [workerPosition, setWorkerPosition] = useState<LatLngPoint>(
    WORKER_PRESETS[0].position
  );
  const [workerAddress, setWorkerAddress] = useState<string>(
    'Resolving worker street address…'
  );
  const [addressLoading, setAddressLoading] = useState<boolean>(false);

  const [drawnZones, setDrawnZones] = useState<GeofenceZone[]>([]);
  const [clockInRecords, setClockInRecords] = useState<ClockInRecord[]>([]);

  const [siteQuery, setSiteQuery] = useState<string>(DEFAULT_SITE_SEARCH_QUERY);
  const [sitesLoading, setSitesLoading] = useState<boolean>(false);
  const [sitesError, setSitesError] = useState<string | null>(null);
  const [auditSites, setAuditSites] = useState<AuditSite[]>([]);

  const [routeLoading, setRouteLoading] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [optimizedRoute, setOptimizedRoute] =
    useState<OptimizedRouteResult | null>(null);

  const allZones = useMemo(
    () => [...PRE_SEEDED_GEOFENCES, ...drawnZones],
    [drawnZones]
  );

  // Evaluate worker GPS containment against pre-seeded and supervisor-drawn geofences
  const matchedZone = useMemo<GeofenceZone | null>(() => {
    if (typeof google === 'undefined' || !google.maps?.geometry?.poly) {
      return null;
    }

    for (const zone of allZones) {
      const existingPoly = preSeededPolygonsRef.current.get(zone.id);
      if (existingPoly) {
        if (
          google.maps.geometry.poly.containsLocation(
            workerPosition,
            existingPoly
          )
        ) {
          return zone;
        }
      } else if (zone.paths.length >= 3) {
        const tempPoly = new google.maps.Polygon({ paths: zone.paths });
        if (
          google.maps.geometry.poly.containsLocation(workerPosition, tempPoly)
        ) {
          return zone;
        }
      }
    }

    return null;
  }, [allZones, workerPosition, mapReady]);

  const isInsideGeofence = matchedZone !== null;
  const latestClockIn = clockInRecords[0] ?? null;

  const syncDrawnZonesFromSnapshot = useCallback(
    (snapshot: ReturnType<TerraDraw['getSnapshot']>) => {
      const polygons: GeofenceZone[] = [];
      let index = 1;

      for (const feature of snapshot) {
        if (
          feature.geometry.type !== 'Polygon' ||
          feature.properties?.currentlyDrawing
        ) {
          continue;
        }

        const outerRing = (feature.geometry.coordinates[0] ?? []) as number[][];
        if (outerRing.length < 4) continue;

        const paths: LatLngPoint[] = outerRing
          .slice(0, -1)
          .map((coord: number[]) => ({
            lng: Number(coord[0]),
            lat: Number(coord[1]),
          }));

        if (paths.length < 3) continue;

        polygons.push({
          id: String(feature.id ?? `drawn-${index}`),
          name: `Custom Audit Zone #${index}`,
          siteCode: `SUP-${String(index).padStart(2, '0')}`,
          district: 'Supervisor Drawn',
          source: 'supervisor-drawn',
          color: '#4f46e5',
          paths,
        });
        index += 1;
      }

      setDrawnZones(polygons);
    },
    []
  );

  // Initialize pre-seeded polygons, InfoWindow, and Terra Draw on innerMap
  useEffect(() => {
    const mapElement = mapRef.current;
    const innerMap = mapElement?.innerMap;
    if (!innerMap) return;

    let disposed = false;
    let projectionListener: google.maps.MapsEventListener | null = null;

    if (!infoWindowRef.current) {
      infoWindowRef.current = new google.maps.InfoWindow();
    }

    // Mount pre-seeded Austin geofence polygons
    for (const zone of PRE_SEEDED_GEOFENCES) {
      if (!preSeededPolygonsRef.current.has(zone.id)) {
        const polygon = new google.maps.Polygon({
          paths: zone.paths,
          strokeColor: zone.color,
          strokeOpacity: 0.9,
          strokeWeight: 2,
          fillColor: zone.color,
          fillOpacity: 0.16,
          clickable: true,
          map: innerMap,
        });
        polygon.addListener('click', (event: google.maps.PolyMouseEvent) => {
          if (!infoWindowRef.current || !event.latLng) return;
          infoWindowRef.current.setContent(
            buildInfoWindowContent(
              zone.siteCode,
              zone.name,
              zone.district,
              'Pre-seeded attendance perimeter'
            )
          );
          infoWindowRef.current.setPosition(event.latLng);
          infoWindowRef.current.open({ map: innerMap });
        });
        preSeededPolygonsRef.current.set(zone.id, polygon);
      }
    }

    setMapReady(true);

    const startTerraDraw = () => {
      if (disposed || drawRef.current) return;

      const draw = new TerraDraw({
        adapter: new TerraDrawGoogleMapsAdapter({
          map: innerMap,
          lib: google.maps,
          coordinatePrecision: 9,
          forwardMapElementEvents: true,
          isolatedData: true,
        }),
        modes: [
          new TerraDrawPolygonMode({
            editable: true,
            styles: {
              fillColor: '#4f46e5',
              fillOpacity: 0.24,
              outlineColor: '#4338ca',
              outlineWidth: 2.5,
              closingPointColor: '#4f46e5',
              closingPointWidth: 5,
              closingPointOutlineColor: '#ffffff',
              closingPointOutlineWidth: 2,
            },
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
                    deletable: true,
                  },
                },
              },
            },
          }),
        ],
      });

      draw.on('ready', () => {
        if (!disposed) {
          setDrawReady(true);
        }
      });

      draw.on('change', () => {
        if (!disposed) {
          syncDrawnZonesFromSnapshot(draw.getSnapshot());
        }
      });

      draw.on('finish', () => {
        if (!disposed) {
          syncDrawnZonesFromSnapshot(draw.getSnapshot());
        }
      });

      draw.start();
      drawRef.current = draw;
    };

    if (innerMap.getProjection()) {
      startTerraDraw();
    } else {
      projectionListener = google.maps.event.addListenerOnce(
        innerMap,
        'projection_changed',
        startTerraDraw
      );
    }

    return () => {
      disposed = true;
      if (projectionListener) {
        projectionListener.remove();
      }
      if (drawRef.current) {
        try {
          drawRef.current.stop();
        } catch {
          // Ignore adapter teardown errors during fast unmount
        }
        drawRef.current = null;
      }
      setDrawReady(false);

      preSeededPolygonsRef.current.forEach((poly) => poly.setMap(null));
      preSeededPolygonsRef.current.clear();

      if (routePolylineRef.current) {
        routePolylineRef.current.setMap(null);
        routePolylineRef.current = null;
      }
    };
  }, [syncDrawnZonesFromSnapshot]);

  // Highlight whichever pre-seeded geofence currently contains the worker
  useEffect(() => {
    for (const zone of PRE_SEEDED_GEOFENCES) {
      const poly = preSeededPolygonsRef.current.get(zone.id);
      if (!poly) continue;
      const isMatched = matchedZone?.id === zone.id;
      poly.setOptions({
        strokeColor: isMatched ? '#059669' : zone.color,
        strokeWeight: isMatched ? 3 : 2,
        fillColor: isMatched ? '#10b981' : zone.color,
        fillOpacity: isMatched ? 0.28 : 0.14,
      });
    }
  }, [matchedZone]);

  // Reverse-geocode worker coordinates via /api/geocode/reverse with Maps JS SDK fallback
  const workerLatKey = workerPosition.lat.toFixed(6);
  const workerLngKey = workerPosition.lng.toFixed(6);

  useEffect(() => {
    const lat = Number(workerLatKey);
    const lng = Number(workerLngKey);
    const reqId = ++geocodeReqIdRef.current;
    const controller = new AbortController();

    setAddressLoading(true);

    async function resolveAddress() {
      try {
        const res = await fetch(
          `/api/geocode/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            result?: { formattedAddress?: string } | null;
          };
          if (reqId === geocodeReqIdRef.current) {
            setWorkerAddress(
              data.result?.formattedAddress ||
                `${lat.toFixed(5)}, ${lng.toFixed(5)} (Austin, TX)`
            );
            setAddressLoading(false);
          }
          return;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }

      // Fallback to Maps JS Geocoding library if server proxy encounters referrer restriction
      try {
        const { Geocoder } = (await google.maps.importLibrary(
          'geocoding'
        )) as google.maps.GeocodingLibrary;
        const geocoder = new Geocoder();
        const geoResult = await geocoder.geocode({ location: { lat, lng } });
        if (reqId === geocodeReqIdRef.current) {
          setWorkerAddress(
            geoResult.results[0]?.formatted_address ||
              `${lat.toFixed(5)}, ${lng.toFixed(5)} (Austin, TX)`
          );
        }
      } catch {
        if (reqId === geocodeReqIdRef.current) {
          setWorkerAddress(
            `Coordinates ${lat.toFixed(5)}, ${lng.toFixed(5)} (Address lookup unavailable)`
          );
        }
      } finally {
        if (reqId === geocodeReqIdRef.current) {
          setAddressLoading(false);
        }
      }
    }

    void resolveAddress();

    return () => {
      controller.abort();
    };
  }, [workerLatKey, workerLngKey]);

  const computeAndRenderRoute = useCallback(
    async (sitesToRoute: AuditSite[], originPoint: LatLngPoint) => {
      const activeSites = sitesToRoute.filter((site) => site.selected);
      if (activeSites.length < 1) {
        setOptimizedRoute(null);
        if (routePolylineRef.current) {
          routePolylineRef.current.setMap(null);
          routePolylineRef.current = null;
        }
        return;
      }

      const reqId = ++routeReqIdRef.current;
      setRouteLoading(true);
      setRouteError(null);

      const innerMap = mapRef.current?.innerMap;

      const applyRouteResult = (result: OptimizedRouteResult) => {
        if (reqId !== routeReqIdRef.current) return;
        setOptimizedRoute(result);

        if (innerMap && result.encodedPolyline) {
          const decodedPath = google.maps.geometry.encoding.decodePath(
            result.encodedPolyline
          );
          if (routePolylineRef.current) {
            routePolylineRef.current.setMap(null);
          }
          routePolylineRef.current = new google.maps.Polyline({
            path: decodedPath,
            strokeColor: '#2563eb',
            strokeOpacity: 0.92,
            strokeWeight: 5,
            geodesic: true,
            map: innerMap,
          });
        }
      };

      // Try server-side BFF Routes API v2 proxy first
      try {
        const response = await fetch('/api/routes/compute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin: originPoint,
            destination: originPoint,
            intermediates: activeSites.map((s) => s.location),
          }),
        });

        if (response.ok) {
          const data = (await response.json()) as {
            route?: {
              optimizedIntermediateWaypointIndex?: number[];
              distanceMeters?: number;
              duration?: string;
              polyline?: { encodedPolyline?: string };
              legs?: Array<{
                distanceMeters?: number;
                duration?: string;
              }>;
            };
          };

          if (data.route) {
            const indices =
              data.route.optimizedIntermediateWaypointIndex &&
              data.route.optimizedIntermediateWaypointIndex.length ===
                activeSites.length
                ? data.route.optimizedIntermediateWaypointIndex
                : activeSites.map((_, idx) => idx);

            const orderedSites = indices
              .map((idx) => activeSites[idx])
              .filter((site): site is AuditSite => Boolean(site));

            const legs = (data.route.legs ?? []).map((leg) => ({
              distanceMeters: leg.distanceMeters ?? 0,
              durationSeconds: parseDurationString(leg.duration),
            }));

            applyRouteResult({
              encodedPolyline: data.route.polyline?.encodedPolyline ?? '',
              totalDistanceMeters: data.route.distanceMeters ?? 0,
              totalDurationSeconds: parseDurationString(data.route.duration),
              optimizedOrderIndices: indices,
              orderedSites,
              legs,
              source: 'bff-routes-v2',
            });
            if (reqId === routeReqIdRef.current) {
              setRouteLoading(false);
            }
            return;
          }
        }
      } catch {
        // Fall through to Maps JS Route.computeRoutes
      }

      // Fallback to Maps JS Routes library (`Route.computeRoutes`)
      try {
        const { Route } = (await google.maps.importLibrary(
          'routes'
        )) as google.maps.RoutesLibrary;
        const { routes } = await Route.computeRoutes({
          origin: originPoint,
          destination: originPoint,
          intermediates: activeSites.map((s) => ({
            location: s.location,
          })),
          travelMode: 'DRIVING',
          routingPreference: 'TRAFFIC_AWARE',
          optimizeWaypointOrder: activeSites.length > 1,
          fields: [
            'optimizedIntermediateWaypointIndices',
            'distanceMeters',
            'durationMillis',
            'path',
            'legs',
          ],
        });

        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          throw new Error('No drivable route found.');
        }

        const rawIndices = primaryRoute.optimizedIntermediateWaypointIndices;
        const indices =
          rawIndices && rawIndices.length === activeSites.length
            ? rawIndices
            : activeSites.map((_, idx) => idx);

        const orderedSites = indices
          .map((idx) => activeSites[idx])
          .filter((site): site is AuditSite => Boolean(site));

        const pathPoints = primaryRoute.path ?? [];
        const encoded =
          pathPoints.length > 0 && google.maps.geometry?.encoding
            ? google.maps.geometry.encoding.encodePath(pathPoints)
            : '';

        const legs = (primaryRoute.legs ?? []).map((leg) => ({
          distanceMeters: leg.distanceMeters ?? 0,
          durationSeconds: Math.round((leg.durationMillis ?? 0) / 1000),
        }));

        if (reqId !== routeReqIdRef.current) return;
        setOptimizedRoute({
          encodedPolyline: encoded,
          totalDistanceMeters: primaryRoute.distanceMeters ?? 0,
          totalDurationSeconds: Math.round(
            (primaryRoute.durationMillis ?? 0) / 1000
          ),
          optimizedOrderIndices: indices,
          orderedSites,
          legs,
          source: 'js-sdk-routes',
        });

        if (innerMap && pathPoints.length > 0) {
          if (routePolylineRef.current) {
            routePolylineRef.current.setMap(null);
          }
          routePolylineRef.current = new google.maps.Polyline({
            path: pathPoints,
            strokeColor: '#2563eb',
            strokeOpacity: 0.92,
            strokeWeight: 5,
            geodesic: true,
            map: innerMap,
          });
        }
      } catch (err) {
        if (reqId === routeReqIdRef.current) {
          setRouteError(
            err instanceof Error
              ? err.message
              : 'Unable to compute driving route.'
          );
        }
      } finally {
        if (reqId === routeReqIdRef.current) {
          setRouteLoading(false);
        }
      }
    },
    []
  );

  const searchAuditSites = useCallback(
    async (queryText: string, originForAutoRoute: LatLngPoint) => {
      const trimmed = queryText.trim() || DEFAULT_SITE_SEARCH_QUERY;
      setSitesLoading(true);
      setSitesError(null);

      let discovered: AuditSite[] = [];

      // Primary: server-side BFF Places API (New) proxy
      try {
        const response = await fetch('/api/places/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            textQuery: trimmed,
            maxResultCount: 5,
            center: AUSTIN_CENTER,
          }),
        });

        if (response.ok) {
          const data = (await response.json()) as {
            places?: Array<{
              id: string;
              name: string;
              address: string;
              category: string;
              location: LatLngPoint;
            }>;
          };
          discovered = (data.places ?? []).map((p) => ({
            ...p,
            selected: true,
          }));
        }
      } catch {
        // Fall through to Maps JS Places fallback
      }

      // Fallback: Maps JS SDK Place.searchByText
      if (discovered.length === 0) {
        try {
          const { Place } = (await google.maps.importLibrary(
            'places'
          )) as google.maps.PlacesLibrary;
          const { places } = await Place.searchByText({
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
              radius: 15000,
            },
            maxResultCount: 5,
          });

          discovered = places
            .filter((p) => p.location)
            .map((p, idx) => ({
              id: p.id || `js-place-${idx}`,
              name: p.displayName || `Austin Site #${idx + 1}`,
              address: p.formattedAddress || 'Austin, TX',
              category: p.primaryTypeDisplayName || 'Retail Store',
              location: {
                lat: p.location!.lat(),
                lng: p.location!.lng(),
              },
              selected: true,
            }));
        } catch (err) {
          setSitesError(
            err instanceof Error
              ? err.message
              : 'Unable to fetch Austin audit sites.'
          );
        }
      }

      setAuditSites(discovered);
      setSitesLoading(false);

      if (discovered.length > 0) {
        await computeAndRenderRoute(discovered, originForAutoRoute);
      }
    },
    [computeAndRenderRoute]
  );

  // Seed initial live Austin audit sites & optimized route once map is ready
  useEffect(() => {
    if (!mapReady || hasSeededSitesRef.current) return;
    hasSeededSitesRef.current = true;
    void searchAuditSites(DEFAULT_SITE_SEARCH_QUERY, WORKER_PRESETS[0].position);
  }, [mapReady, searchAuditSites]);

  // Terra Draw toolbar actions (synced across map overlay + sidebar)
  const handleSetDrawMode = useCallback(
    (mode: TerraDrawModeKey) => {
      const draw = drawRef.current;
      if (!draw || !drawReady) {
        setDrawMode(mode);
        return;
      }
      try {
        draw.setMode(mode);
        setDrawMode(mode);
      } catch {
        setDrawMode('static');
      }
    },
    [drawReady]
  );

  const handleClearDrawnZones = useCallback(() => {
    const draw = drawRef.current;
    if (draw) {
      draw.clear();
    }
    setDrawnZones([]);
    handleSetDrawMode('static');
  }, [handleSetDrawMode]);

  const handleRemoveDrawnZone = useCallback((zoneId: string) => {
    const draw = drawRef.current;
    if (draw && draw.hasFeature(zoneId)) {
      draw.removeFeatures([zoneId]);
    }
  }, []);

  const handleFocusZone = useCallback((zone: GeofenceZone) => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;
    const centroid = getPolygonCentroid(zone.paths);
    innerMap.panTo(centroid);
    if ((innerMap.getZoom() ?? 12) < 13) {
      innerMap.setZoom(13);
    }
  }, []);

  const handleWorkerPresetChange = useCallback(
    (presetId: string) => {
      setSelectedPresetId(presetId);
      const preset = WORKER_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setWorkerPosition(preset.position);
      mapRef.current?.innerMap?.panTo(preset.position);
    },
    []
  );

  const handleWorkerMarkerDragEnd = useCallback(
    (event: Event) => {
      const marker = event.currentTarget as google.maps.marker.AdvancedMarkerElement;
      const nextPos = extractLatLng(marker?.position);
      if (!nextPos) return;
      setSelectedPresetId('custom');
      setWorkerPosition(nextPos);
    },
    []
  );

  const handleWorkerMarkerClick = useCallback(
    (event: google.maps.marker.AdvancedMarkerClickEvent) => {
      const innerMap = mapRef.current?.innerMap;
      const marker = event.currentTarget as google.maps.marker.AdvancedMarkerElement;
      if (!innerMap || !infoWindowRef.current || !marker) return;

      infoWindowRef.current.setContent(
        buildInfoWindowContent(
          isInsideGeofence ? 'Inside Geofence' : 'Outside Geofence',
          'Field Auditor GPS Position',
          workerAddress,
          `${workerPosition.lat.toFixed(5)}, ${workerPosition.lng.toFixed(5)}`
        )
      );
      infoWindowRef.current.open({ anchor: marker, map: innerMap });
    },
    [isInsideGeofence, workerAddress, workerPosition]
  );

  const handleClockIn = useCallback(() => {
    if (!matchedZone) return;
    const record: ClockInRecord = {
      id: `checkin-${Date.now()}`,
      timestampIso: new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      zoneName: matchedZone.name,
      address: workerAddress,
      position: workerPosition,
    };
    setClockInRecords((prev) => [record, ...prev.slice(0, 4)]);
  }, [matchedZone, workerAddress, workerPosition]);

  const handleSiteSearchSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      void searchAuditSites(siteQuery, workerPosition);
    },
    [searchAuditSites, siteQuery, workerPosition]
  );

  const handleToggleSiteSelection = useCallback((siteId: string) => {
    setAuditSites((prev) =>
      prev.map((site) =>
        site.id === siteId ? { ...site, selected: !site.selected } : site
      )
    );
  }, []);

  const handleOptimizeRouteClick = useCallback(() => {
    void computeAndRenderRoute(auditSites, workerPosition);
  }, [auditSites, computeAndRenderRoute, workerPosition]);

  const displayedStops = useMemo(() => {
    if (optimizedRoute && optimizedRoute.orderedSites.length > 0) {
      return optimizedRoute.orderedSites;
    }
    return auditSites.filter((s) => s.selected);
  }, [auditSites, optimizedRoute]);

  const handleStopMarkerClick = useCallback(
    (
      stop: AuditSite,
      orderNumber: number,
      event: google.maps.marker.AdvancedMarkerClickEvent
    ) => {
      const innerMap = mapRef.current?.innerMap;
      const marker = event.currentTarget as google.maps.marker.AdvancedMarkerElement;
      if (!innerMap || !infoWindowRef.current || !marker) return;

      const leg = optimizedRoute?.legs[orderNumber - 1];
      const legSummary = leg
        ? `Leg ${orderNumber}: ${formatDistanceMeters(leg.distanceMeters)} · ${formatDurationSeconds(leg.durationSeconds)}`
        : stop.category;

      infoWindowRef.current.setContent(
        buildInfoWindowContent(
          `Audit Stop #${orderNumber}`,
          stop.name,
          stop.address,
          legSummary
        )
      );
      infoWindowRef.current.open({ anchor: marker, map: innerMap });
    },
    [optimizedRoute]
  );

  const handleFocusStop = useCallback((stop: AuditSite) => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;
    innerMap.panTo(stop.location);
  }, []);

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="header-brand">
          <div className="brand-icon">
            <ShieldCheck size={18} />
          </div>
          <div className="brand-copy">
            <h1>Field Workforce Geofenced Attendance &amp; Site Audit Router</h1>
          </div>
        </div>

        <div className="header-badges">
          <span className="header-pill pill-neutral">
            <Compass size={13} />
            Austin District · TX
          </span>
          <span className="header-pill pill-info">
            <Pentagon size={13} />
            {allZones.length} Geofence{allZones.length === 1 ? '' : 's'}
          </span>
          <span
            className={`header-pill ${
              isInsideGeofence ? 'pill-success' : 'pill-warn'
            }`}
          >
            {isInsideGeofence ? (
              <CheckCircle2 size={13} />
            ) : (
              <Lock size={13} />
            )}
            {isInsideGeofence ? 'Clock-In Eligible' : 'Clock-In Locked'}
          </span>
          <span className="header-pill pill-neutral">
            <RouteIcon size={13} />
            {optimizedRoute
              ? `${formatDistanceMeters(optimizedRoute.totalDistanceMeters)} · ${formatDurationSeconds(optimizedRoute.totalDurationSeconds)}`
              : 'Route Ready'}
          </span>
        </div>
      </header>

      <main className="workspace-split">
        <aside className="operations-sidebar">
          {/* Card 1: Worker GPS & Geofenced Attendance */}
          <section className="sidebar-card">
            <div className="card-header">
              <div className="card-title-row">
                <UserCheck size={16} className="card-icon icon-emerald" />
                <h2>Worker GPS &amp; Geofenced Attendance</h2>
              </div>
              <span
                id="geofence-status-badge"
                data-testid="geofence-status-badge"
                className={`status-pill ${
                  isInsideGeofence ? 'status-inside' : 'status-outside'
                }`}
              >
                {isInsideGeofence
                  ? `Inside · ${matchedZone.siteCode}`
                  : 'Outside All Zones'}
              </span>
            </div>

            <label htmlFor="worker-preset-select" className="field-label">
              Simulated Worker GPS Position (or drag marker)
            </label>
            <select
              id="worker-preset-select"
              data-testid="worker-preset-select"
              className="select-input"
              value={selectedPresetId}
              onChange={(e) => handleWorkerPresetChange(e.target.value)}
            >
              {WORKER_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
              {selectedPresetId === 'custom' && (
                <option value="custom">
                  Custom Dragged Position ({workerPosition.lat.toFixed(4)},{' '}
                  {workerPosition.lng.toFixed(4)})
                </option>
              )}
            </select>

            <div className="address-box">
              <div className="address-label">
                <MapPin size={13} />
                <span>Reverse-Geocoded Street Address</span>
              </div>
              <p
                id="worker-address"
                data-testid="worker-address"
                className="address-value"
              >
                {addressLoading ? 'Resolving Austin street address…' : workerAddress}
              </p>
              <span className="coord-readout">
                Lat {workerPosition.lat.toFixed(5)}, Lng{' '}
                {workerPosition.lng.toFixed(5)}
              </span>
            </div>

            <div className="clockin-row">
              <div
                id="verified-clockin-badge"
                data-testid="verified-clockin-badge"
                className={`verified-badge ${
                  isInsideGeofence ? 'verified-unlocked' : 'verified-locked'
                }`}
              >
                {isInsideGeofence ? (
                  <ShieldCheck size={16} />
                ) : (
                  <Lock size={16} />
                )}
                <div>
                  <strong>
                    {isInsideGeofence
                      ? 'Verified Clock-In Eligible'
                      : 'Verified Clock-In Locked'}
                  </strong>
                  <span>
                    {isInsideGeofence
                      ? `Confirmed inside ${matchedZone.name}`
                      : 'Move inside a geofence zone to unlock'}
                  </span>
                </div>
              </div>

              <button
                id="clockin-action-btn"
                data-testid="clockin-action-btn"
                type="button"
                className={`btn ${
                  isInsideGeofence ? 'btn-emerald' : 'btn-disabled'
                }`}
                disabled={!isInsideGeofence}
                onClick={handleClockIn}
              >
                Verified Clock-In
              </button>
            </div>

            {latestClockIn && (
              <div className="checkin-confirmation" role="status">
                <CheckCircle2 size={14} />
                <span>
                  Clocked in at <strong>{latestClockIn.timestampIso}</strong> ·{' '}
                  {latestClockIn.zoneName}
                </span>
              </div>
            )}
          </section>

          {/* Card 2: Geofence Zones & Terra Draw Controls */}
          <section className="sidebar-card">
            <div className="card-header">
              <div className="card-title-row">
                <Pentagon size={16} className="card-icon icon-indigo" />
                <h2>Geofence Zones &amp; Terra Draw</h2>
              </div>
              <span className="count-tag">{allZones.length} active</span>
            </div>

            <div className="draw-actions-row">
              <button
                id="draw-polygon-btn"
                data-testid="draw-polygon-btn"
                type="button"
                className={`btn btn-sm ${
                  drawMode === 'polygon' ? 'btn-indigo' : 'btn-outline'
                }`}
                onClick={() => handleSetDrawMode('polygon')}
              >
                <Pentagon size={13} />
                Draw Polygon
              </button>
              <button
                id="select-mode-btn"
                data-testid="select-mode-btn"
                type="button"
                className={`btn btn-sm ${
                  drawMode === 'select' ? 'btn-indigo' : 'btn-outline'
                }`}
                onClick={() => handleSetDrawMode('select')}
              >
                <MousePointer size={13} />
                Select / Edit
              </button>
              <button
                id="clear-drawn-btn"
                data-testid="clear-drawn-btn"
                type="button"
                className="btn btn-sm btn-outline-danger"
                disabled={drawnZones.length === 0}
                onClick={handleClearDrawnZones}
              >
                <Trash2 size={13} />
                Clear Drawn
              </button>
            </div>

            <ul id="geofence-list" data-testid="geofence-list" className="zone-list">
              {allZones.map((zone) => {
                const isMatched = matchedZone?.id === zone.id;
                return (
                  <li
                    key={zone.id}
                    className={`zone-item ${isMatched ? 'zone-item-active' : ''}`}
                  >
                    <button
                      type="button"
                      className="zone-focus-btn"
                      onClick={() => handleFocusZone(zone)}
                    >
                      <span
                        className="zone-dot"
                        style={{
                          backgroundColor: isMatched ? '#059669' : zone.color,
                        }}
                      />
                      <div className="zone-meta">
                        <strong>{zone.name}</strong>
                        <span>
                          {zone.siteCode} · {zone.district}
                        </span>
                      </div>
                    </button>
                    {isMatched && (
                      <span className="zone-inside-tag">ACTIVE</span>
                    )}
                    {zone.source === 'supervisor-drawn' && (
                      <button
                        type="button"
                        className="icon-remove-btn"
                        aria-label={`Remove ${zone.name}`}
                        onClick={() => handleRemoveDrawnZone(zone.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Card 3: Multi-Stop Audit Router */}
          <section className="sidebar-card">
            <div className="card-header">
              <div className="card-title-row">
                <Navigation size={16} className="card-icon icon-blue" />
                <h2>Multi-Stop Audit Router</h2>
              </div>
              <span className="count-tag">Routes v2</span>
            </div>

            <form className="search-row" onSubmit={handleSiteSearchSubmit}>
              <input
                id="site-search-input"
                data-testid="site-search-input"
                type="text"
                className="text-input"
                value={siteQuery}
                onChange={(e) => setSiteQuery(e.target.value)}
                placeholder="Search Austin audit sites…"
                aria-label="Search Austin audit sites"
              />
              <button
                id="site-search-btn"
                data-testid="site-search-btn"
                type="submit"
                className="btn btn-sm btn-outline"
                disabled={sitesLoading}
              >
                <Search size={13} />
                {sitesLoading ? 'Searching…' : 'Find'}
              </button>
            </form>

            <div className="route-controls-row">
              <button
                id="optimize-route-btn"
                data-testid="optimize-route-btn"
                type="button"
                className="btn btn-primary btn-full"
                disabled={routeLoading || auditSites.filter((s) => s.selected).length === 0}
                onClick={handleOptimizeRouteClick}
              >
                <RouteIcon size={14} />
                {routeLoading
                  ? 'Optimizing Stop Sequence…'
                  : 'Optimize Multi-Stop Route'}
              </button>
            </div>

            <div
              id="route-summary"
              data-testid="route-summary"
              className="route-summary-box"
            >
              {routeError ? (
                <span className="error-text">{routeError}</span>
              ) : optimizedRoute ? (
                <>
                  <div>
                    <span className="summary-label">Total Route</span>
                    <strong>
                      {formatDistanceMeters(optimizedRoute.totalDistanceMeters)}
                    </strong>
                  </div>
                  <div>
                    <span className="summary-label">Drive ETA</span>
                    <strong>
                      {formatDurationSeconds(
                        optimizedRoute.totalDurationSeconds
                      )}
                    </strong>
                  </div>
                  <div>
                    <span className="summary-label">Stops</span>
                    <strong>{optimizedRoute.orderedSites.length}</strong>
                  </div>
                </>
              ) : (
                <span className="muted-hint">
                  {sitesLoading
                    ? 'Fetching Austin audit sites…'
                    : 'Select audit sites and click Optimize Multi-Stop Route.'}
                </span>
              )}
            </div>

            {sitesError && <p className="error-text">{sitesError}</p>}

            <ol
              id="audit-stops-list"
              data-testid="audit-stops-list"
              className="stops-list"
            >
              {displayedStops.map((stop, index) => {
                const leg = optimizedRoute?.legs[index];
                return (
                  <li key={stop.id} className="stop-item">
                    <input
                      type="checkbox"
                      checked={stop.selected}
                      onChange={() => handleToggleSiteSelection(stop.id)}
                      aria-label={`Include ${stop.name}`}
                    />
                    <span className="stop-badge">{index + 1}</span>
                    <button
                      type="button"
                      className="stop-details-btn"
                      onClick={() => handleFocusStop(stop)}
                    >
                      <strong>{stop.name}</strong>
                      <span>{stop.address}</span>
                      {leg && (
                        <span className="stop-leg-meta">
                          Leg {index + 1}:{' '}
                          {formatDistanceMeters(leg.distanceMeters)} ·{' '}
                          {formatDurationSeconds(leg.durationSeconds)}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        </aside>

        <section className="map-stage" aria-label="Austin Geofencing & Route Map">
          {/* Top-left floating Terra Draw toolbar */}
          <div
            id="terra-draw-toolbar"
            data-testid="terra-draw-toolbar"
            className="terra-toolbar"
            role="toolbar"
            aria-label="Terra Draw Geofence Drawing Tools"
          >
            <button
              type="button"
              className={`toolbar-btn ${
                drawMode === 'static' ? 'toolbar-btn-active' : ''
              }`}
              onClick={() => handleSetDrawMode('static')}
              title="Pan & inspect map"
            >
              <Hand size={14} />
              <span>Pan</span>
            </button>
            <button
              type="button"
              className={`toolbar-btn ${
                drawMode === 'polygon' ? 'toolbar-btn-active' : ''
              }`}
              onClick={() => handleSetDrawMode('polygon')}
              title="Draw new polygon geofence"
            >
              <Pentagon size={14} />
              <span>Draw Geofence</span>
            </button>
            <button
              type="button"
              className={`toolbar-btn ${
                drawMode === 'select' ? 'toolbar-btn-active' : ''
              }`}
              onClick={() => handleSetDrawMode('select')}
              title="Select or edit drawn geofence vertices"
            >
              <MousePointer size={14} />
              <span>Edit</span>
            </button>
            <button
              type="button"
              className="toolbar-btn toolbar-btn-danger"
              disabled={drawnZones.length === 0}
              onClick={handleClearDrawnZones}
              title="Clear supervisor-drawn polygons"
            >
              <Trash2 size={14} />
              <span>Clear</span>
            </button>
          </div>

          {drawMode === 'polygon' && (
            <div className="draw-instruction-toast">
              Click map vertices to outline a new geofence polygon. Click the
              first point or double-click to finish.
            </div>
          )}

          <gmp-map
            id="map-container"
            data-testid="map-container"
            ref={mapRef}
            mapId="DEMO_MAP_ID"
            center={INITIAL_CENTER}
            zoom={INITIAL_ZOOM}
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            style={{ height: '100%', width: '100%' }}
          >
            {/* Worker GPS Advanced Marker */}
            <gmp-advanced-marker
              position={workerPosition}
              title="Simulated Field Worker GPS"
              gmpClickable
              gmpDraggable
              ongmp-click={handleWorkerMarkerClick}
              ongmp-dragend={handleWorkerMarkerDragEnd}
            >
              <div
                className={`worker-marker-pin ${
                  isInsideGeofence ? 'worker-inside' : 'worker-outside'
                }`}
              >
                <span className="worker-pulse" />
                <span>WORKER</span>
              </div>
            </gmp-advanced-marker>

            {/* Ordered Audit Stop Advanced Markers */}
            {displayedStops.map((stop, idx) => (
              <gmp-advanced-marker
                key={stop.id}
                position={stop.location}
                title={`Stop ${idx + 1}: ${stop.name}`}
                gmpClickable
                ongmp-click={(e) => handleStopMarkerClick(stop, idx + 1, e)}
              >
                <div className="audit-stop-pin">{idx + 1}</div>
              </gmp-advanced-marker>
            ))}
          </gmp-map>

          <div className="map-legend">
            <span className="legend-item">
              <i className="legend-swatch swatch-preseeded" />
              Pre-seeded Zone
            </span>
            <span className="legend-item">
              <i className="legend-swatch swatch-active" />
              Active Check-In Zone
            </span>
            <span className="legend-item">
              <i className="legend-swatch swatch-drawn" />
              Drawn Zone
            </span>
            <span className="legend-item">
              <i className="legend-swatch swatch-route" />
              Optimized Route
            </span>
          </div>
        </section>
      </main>
    </div>
  );
}
