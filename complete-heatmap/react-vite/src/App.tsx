import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MapsLibraryLoader,
  MapsSetup,
  useMapsLibraries,
  type LibraryName,
} from '@googlemaps/react';
import type { APIOptions } from '@googlemaps/js-api-loader';
import { HeaderBar } from './components/HeaderBar';
import { IncidentReporterCard } from './components/IncidentReporterCard';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { MiamiHazardMap } from './components/MiamiHazardMap';
import { RouteSummaryCard } from './components/RouteSummaryCard';
import { ShelterListCard } from './components/ShelterListCard';
import { INITIAL_INCIDENTS, MIAMI_CENTER } from './data/miamiHazards';
import { fetchCurrentWeather } from './services/weatherService';
import type {
  CivicIncident,
  EvacuationRouteSummary,
  HazardSeverity,
  HazardType,
  IncidentDraft,
  LatLngPoint,
  ShelterPlace,
  WeatherConditions,
} from './types/hazard';
import {
  detectRouteFloodIntersections,
  findContainingFloodZone,
  generateSafePerimeterCandidates,
  type FloodPolygonEntry,
} from './utils/geometry';

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';

const MAPS_OPTIONS: APIOptions = {
  key: API_KEY,
  v: 'weekly',
  solutionChannel: 'gmp_git_agentsamples_v1.0.0',
};

const LIBRARIES: LibraryName[] = [
  'core',
  'maps',
  'marker',
  'places',
  'routes',
  'geocoding',
  'elevation',
  'geometry',
];

const WORKSPACE_LIBS: [
  'core',
  'places',
  'routes',
  'geocoding',
  'elevation',
  'geometry',
] = ['core', 'places', 'routes', 'geocoding', 'elevation', 'geometry'];

const SEED_SHELTER_QUERY = 'hospital and community center in Miami, FL';

function getTodayHoursText(place: google.maps.places.Place): string | null {
  const descriptions = place.regularOpeningHours?.weekdayDescriptions;
  if (!descriptions || descriptions.length === 0) return null;
  const todayName = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date());
  const match = descriptions.find((d) => d.toLowerCase().startsWith(todayName.toLowerCase()));
  return match ?? descriptions[0];
}

function getSeverityWeight(severity: HazardSeverity): number {
  if (severity === 'Critical') return 11;
  if (severity === 'High') return 8.5;
  return 6;
}

interface HazardWorkspaceProps {
  showHeatmap: boolean;
  showPolygons: boolean;
  sidebarOpen: boolean;
  miamiWeather: WeatherConditions | null;
  onMiamiWeatherLoaded: (weather: WeatherConditions) => void;
  findShelterTrigger: number;
  onShelterLoadingChange: (loading: boolean) => void;
}

function HazardWorkspace({
  showHeatmap,
  showPolygons,
  sidebarOpen,
  onMiamiWeatherLoaded,
  findShelterTrigger,
  onShelterLoadingChange,
}: HazardWorkspaceProps) {
  const [coreLib, placesLib, routesLib, geocodingLib, elevationLib, geometryLib] =
    useMapsLibraries(WORKSPACE_LIBS);

  const [incidents, setIncidents] = useState<CivicIncident[]>(INITIAL_INCIDENTS);
  const [selectedPoint, setSelectedPoint] = useState<LatLngPoint | null>(null);
  const [draft, setDraft] = useState<IncidentDraft | null>(null);
  const [lastSubmittedLabel, setLastSubmittedLabel] = useState<string | null>(null);

  const [shelters, setShelters] = useState<ShelterPlace[]>([]);
  const [sheltersLoading, setSheltersLoading] = useState(false);
  const [sheltersError, setSheltersError] = useState<string | null>(null);

  const [avoidFloodZones, setAvoidFloodZones] = useState(true);
  const [routeSummary, setRouteSummary] = useState<EvacuationRouteSummary | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const polygonEntriesRef = useRef<FloodPolygonEntry[]>([]);
  const [polygonsReadyCount, setPolygonsReadyCount] = useState(0);

  const geocoderRef = useRef<google.maps.Geocoder | null>(null);
  const elevatorRef = useRef<google.maps.ElevationService | null>(null);
  const enrichAbortRef = useRef<AbortController | null>(null);
  const initStartedRef = useRef(false);
  const initialRouteComputedRef = useRef(false);
  const lastHandledTriggerRef = useRef(0);

  useEffect(() => {
    geocoderRef.current = new geocodingLib.Geocoder();
    elevatorRef.current = new elevationLib.ElevationService();
  }, [geocodingLib, elevationLib]);

  const handlePolygonsReady = useCallback((entries: FloodPolygonEntry[]) => {
    polygonEntriesRef.current = entries;
    setPolygonsReadyCount((c) => c + 1);
  }, []);

  const searchEmergencyShelters = useCallback(
    async (query: string, originRef: LatLngPoint): Promise<ShelterPlace[]> => {
      setSheltersLoading(true);
      onShelterLoadingChange(true);
      setSheltersError(null);

      try {
        const { places } = await placesLib.Place.searchByText({
          textQuery: query,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'types',
            'rating',
            'userRatingCount',
            'businessStatus',
            'regularOpeningHours',
          ],
          locationBias: { center: originRef, radius: 10000 },
          maxResultCount: 10,
        });

        const mapped: ShelterPlace[] = (places ?? [])
          .filter((p) => Boolean(p.location))
          .map((p) => {
            const loc: LatLngPoint = {
              lat: p.location!.lat(),
              lng: p.location!.lng(),
            };
            const containingZone = findContainingFloodZone(
              loc,
              geometryLib.poly,
              polygonEntriesRef.current,
            );
            const distanceMeters = geometryLib.spherical.computeDistanceBetween(originRef, loc);

            return {
              id: p.id,
              name: p.displayName || 'Emergency Facility',
              address: p.formattedAddress || 'Miami, FL',
              location: loc,
              types: p.types ?? [],
              rating: typeof p.rating === 'number' ? p.rating : null,
              userRatingCount:
                typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
              businessStatus: p.businessStatus ? String(p.businessStatus) : null,
              hoursToday: getTodayHoursText(p),
              insideFloodZone: containingZone ? containingZone.name : null,
              distanceMeters,
              placeInstance: p,
            };
          })
          .sort((a, b) => {
            // Prioritize facilities outside active flood zones, then closest distance
            if (Boolean(a.insideFloodZone) !== Boolean(b.insideFloodZone)) {
              return a.insideFloodZone ? 1 : -1;
            }
            return a.distanceMeters - b.distanceMeters;
          });

        setShelters(mapped);
        return mapped;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to fetch nearby emergency shelters.';
        setSheltersError(message);
        return [];
      } finally {
        setSheltersLoading(false);
        onShelterLoadingChange(false);
      }
    },
    [placesLib, geometryLib, onShelterLoadingChange],
  );

  const computeEvacuationRoute = useCallback(
    async (
      origin: LatLngPoint,
      originLabel: string,
      shelter: ShelterPlace,
      avoidFlood: boolean,
    ) => {
      setRouteLoading(true);
      setRouteError(null);

      try {
        const primaryResponse = await routesLib.Route.computeRoutes({
          origin,
          destination: shelter.placeInstance,
          travelMode: 'DRIVING',
          routingPreference: 'TRAFFIC_AWARE',
          fields: ['path', 'distanceMeters', 'durationMillis'],
        });

        const primaryRoute = primaryResponse.routes?.[0];
        if (!primaryRoute || !primaryRoute.path || primaryRoute.path.length === 0) {
          setRouteError('No drivable evacuation route returned by Routes API.');
          return;
        }

        const primaryPath: LatLngPoint[] = primaryRoute.path.map((pt) => ({
          lat: pt.lat,
          lng: pt.lng,
        }));

        const entries = polygonEntriesRef.current;
        const primaryIntersections = detectRouteFloodIntersections(
          primaryPath,
          geometryLib.poly,
          entries,
        );

        let chosenPath = primaryPath;
        let chosenDistance = primaryRoute.distanceMeters ?? 0;
        let chosenDuration = primaryRoute.durationMillis ?? 0;
        let detourApplied = false;
        let bypassWaypoint: LatLngPoint | null = null;
        let remainingIntersections = primaryIntersections;

        if (avoidFlood && primaryIntersections.length > 0) {
          const candidates = generateSafePerimeterCandidates(
            origin,
            shelter.location,
            primaryIntersections,
            geometryLib.poly,
            entries,
          );

          let bestDetour: {
            path: LatLngPoint[];
            distance: number;
            duration: number;
            waypoint: LatLngPoint;
            intersections: string[];
          } | null = null;

          for (const candidate of candidates.slice(0, 5)) {
            try {
              const detourResponse = await routesLib.Route.computeRoutes({
                origin,
                destination: shelter.placeInstance,
                intermediates: [{ location: candidate, via: true }],
                travelMode: 'DRIVING',
                routingPreference: 'TRAFFIC_AWARE',
                fields: ['path', 'distanceMeters', 'durationMillis'],
              });

              const detourRoute = detourResponse.routes?.[0];
              if (!detourRoute?.path || detourRoute.path.length === 0) continue;

              const detourPath = detourRoute.path.map((pt) => ({
                lat: pt.lat,
                lng: pt.lng,
              }));
              const detourIntersections = detectRouteFloodIntersections(
                detourPath,
                geometryLib.poly,
                entries,
              );
              const dist = detourRoute.distanceMeters ?? Number.POSITIVE_INFINITY;
              const dur = detourRoute.durationMillis ?? 0;

              if (
                !bestDetour ||
                detourIntersections.length < bestDetour.intersections.length ||
                (detourIntersections.length === bestDetour.intersections.length &&
                  dist < bestDetour.distance)
              ) {
                bestDetour = {
                  path: detourPath,
                  distance: dist,
                  duration: dur,
                  waypoint: candidate,
                  intersections: detourIntersections,
                };
              }

              if (detourIntersections.length === 0) {
                break;
              }
            } catch {
              // Skip candidate if waypoint cannot snap to road network
            }
          }

          if (
            bestDetour &&
            bestDetour.intersections.length < primaryIntersections.length
          ) {
            chosenPath = bestDetour.path;
            chosenDistance = bestDetour.distance;
            chosenDuration = bestDetour.duration;
            detourApplied = true;
            bypassWaypoint = bestDetour.waypoint;
            remainingIntersections = bestDetour.intersections;
          }
        }

        setRouteSummary({
          originLabel,
          originLocation: origin,
          shelter,
          distanceMeters: chosenDistance,
          durationMillis: chosenDuration,
          avoidFloodEnabled: avoidFlood,
          detourApplied,
          intersectionsDetected: primaryIntersections,
          remainingFloodIntersections: remainingIntersections,
          bypassWaypoint,
          path: chosenPath,
        });
      } catch (err) {
        setRouteError(
          err instanceof Error ? err.message : 'Failed to compute evacuation route.',
        );
      } finally {
        setRouteLoading(false);
      }
    },
    [routesLib, geometryLib],
  );

  // Enrich clicked map coordinates (or autocompleted address) in parallel
  const inspectLocation = useCallback(
    async (point: LatLngPoint, presetAddress?: string) => {
      enrichAbortRef.current?.abort();
      const controller = new AbortController();
      enrichAbortRef.current = controller;

      setSelectedPoint(point);
      setLastSubmittedLabel(null);

      const containingZone = findContainingFloodZone(
        point,
        geometryLib.poly,
        polygonEntriesRef.current,
      );

      setDraft({
        location: point,
        address: presetAddress ?? 'Resolving street address...',
        addressLoading: !presetAddress,
        elevationMeters: null,
        elevationLoading: true,
        weather: null,
        weatherLoading: true,
        insideFloodZone: containingZone ? containingZone.name : null,
      });

      const geocodePromise = presetAddress
        ? Promise.resolve(presetAddress)
        : (geocoderRef.current ?? new geocodingLib.Geocoder())
            .geocode({ location: point })
            .then(
              (res) =>
                res.results?.[0]?.formatted_address ??
                `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`,
            );

      const elevationPromise = (
        elevatorRef.current ?? new elevationLib.ElevationService()
      )
        .getElevationForLocations({ locations: [point] })
        .then((res) =>
          typeof res.results?.[0]?.elevation === 'number'
            ? res.results[0].elevation
            : null,
        );

      const weatherPromise = fetchCurrentWeather(point.lat, point.lng, controller.signal);

      const [geocodeRes, elevationRes, weatherRes] = await Promise.allSettled([
        geocodePromise,
        elevationPromise,
        weatherPromise,
      ]);

      if (controller.signal.aborted) return;

      setDraft((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          address:
            geocodeRes.status === 'fulfilled'
              ? geocodeRes.value
              : `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`,
          addressLoading: false,
          elevationMeters:
            elevationRes.status === 'fulfilled' ? elevationRes.value : null,
          elevationLoading: false,
          weather:
            weatherRes.status === 'fulfilled'
              ? weatherRes.value
              : {
                  conditionText: 'Weather telemetry unavailable',
                  temperatureC: null,
                  temperatureF: null,
                  windSpeedKmh: null,
                  windGustKmh: null,
                  windDirectionCardinal: null,
                  precipProbabilityPct: null,
                  precipQuantityMm: null,
                  relativeHumidity: null,
                  thunderstormProbabilityPct: null,
                  status: 'unavailable',
                },
          weatherLoading: false,
        };
      });
    },
    [geocodingLib, elevationLib, geometryLib],
  );

  // Initial seed: Miami center weather + nearby hospitals & community centers
  useEffect(() => {
    if (polygonsReadyCount === 0 || initStartedRef.current) return;
    initStartedRef.current = true;

    void fetchCurrentWeather(MIAMI_CENTER.lat, MIAMI_CENTER.lng)
      .then((w) => {
        onMiamiWeatherLoaded(w);
      })
      .catch(() => {
        // Handled cleanly inside weatherService
      });

    void searchEmergencyShelters(SEED_SHELTER_QUERY, MIAMI_CENTER).then((found) => {
      if (!initialRouteComputedRef.current && found.length > 0) {
        initialRouteComputedRef.current = true;
        const bestSafeShelter = found.find((s) => !s.insideFloodZone) ?? found[0];
        void computeEvacuationRoute(
          MIAMI_CENTER,
          'Downtown Miami (Incident Zone Origin)',
          bestSafeShelter,
          true,
        );
      }
    });
  }, [polygonsReadyCount, onMiamiWeatherLoaded, searchEmergencyShelters, computeEvacuationRoute]);

  // Triggered when user clicks 'Find Safe Shelter' in HeaderBar
  useEffect(() => {
    if (findShelterTrigger === 0 || findShelterTrigger === lastHandledTriggerRef.current) {
      return;
    }
    lastHandledTriggerRef.current = findShelterTrigger;

    const origin = selectedPoint ?? MIAMI_CENTER;
    const originLabel =
      draft && !draft.addressLoading
        ? draft.address
        : selectedPoint
          ? `${selectedPoint.lat.toFixed(4)}, ${selectedPoint.lng.toFixed(4)}`
          : 'Downtown Miami (25.7743, -80.1937)';

    void (async () => {
      const currentShelters =
        shelters.length > 0
          ? shelters
          : await searchEmergencyShelters(SEED_SHELTER_QUERY, origin);
      if (currentShelters.length === 0) return;

      const sortedFromOrigin = [...currentShelters]
        .map((s) => ({
          ...s,
          distanceMeters: geometryLib.spherical.computeDistanceBetween(origin, s.location),
        }))
        .sort((a, b) => {
          if (Boolean(a.insideFloodZone) !== Boolean(b.insideFloodZone)) {
            return a.insideFloodZone ? 1 : -1;
          }
          return a.distanceMeters - b.distanceMeters;
        });

      setShelters(sortedFromOrigin);
      const target = sortedFromOrigin.find((s) => !s.insideFloodZone) ?? sortedFromOrigin[0];
      await computeEvacuationRoute(origin, originLabel, target, avoidFloodZones);
    })();
  }, [
    findShelterTrigger,
    selectedPoint,
    draft,
    shelters,
    geometryLib,
    searchEmergencyShelters,
    computeEvacuationRoute,
    avoidFloodZones,
  ]);

  const handleSubmitIncident = useCallback(
    (type: HazardType, severity: HazardSeverity, notes: string) => {
      if (!draft) return;

      const windStr =
        draft.weather?.status === 'live' && draft.weather.windSpeedKmh !== null
          ? `${draft.weather.windSpeedKmh} km/h ${draft.weather.windDirectionCardinal ?? ''}`.trim()
          : 'Unavailable';
      const precipStr =
        draft.weather?.status === 'live' && draft.weather.precipQuantityMm !== null
          ? `${draft.weather.precipQuantityMm} mm/h`
          : 'Unavailable';

      const newIncident: CivicIncident = {
        id: `user-${Date.now()}`,
        lat: draft.location.lat,
        lng: draft.location.lng,
        weight: getSeverityWeight(severity),
        type,
        severity,
        address: draft.address,
        elevationMeters: draft.elevationMeters,
        windSummary: windStr,
        precipSummary: precipStr,
        notes: notes || undefined,
        reportedAt: 'Just now',
        isUserReported: true,
      };

      setIncidents((prev) => [newIncident, ...prev]);
      setLastSubmittedLabel(`${type} (${severity}) at ${draft.address}`);
    },
    [draft],
  );

  const handleRouteToShelter = useCallback(
    (shelter: ShelterPlace) => {
      const origin = selectedPoint ?? MIAMI_CENTER;
      const originLabel =
        draft && !draft.addressLoading
          ? draft.address
          : selectedPoint
            ? `${selectedPoint.lat.toFixed(4)}, ${selectedPoint.lng.toFixed(4)}`
            : 'Downtown Miami (25.7743, -80.1937)';

      void computeEvacuationRoute(origin, originLabel, shelter, avoidFloodZones);
    },
    [selectedPoint, draft, computeEvacuationRoute, avoidFloodZones],
  );

  const handleToggleAvoidFloodZones = useCallback(() => {
    const nextValue = !avoidFloodZones;
    setAvoidFloodZones(nextValue);

    if (routeSummary) {
      void computeEvacuationRoute(
        routeSummary.originLocation,
        routeSummary.originLabel,
        routeSummary.shelter,
        nextValue,
      );
    }
  }, [avoidFloodZones, routeSummary, computeEvacuationRoute]);

  const handleSearchShelters = useCallback(
    (query: string) => {
      const origin = selectedPoint ?? MIAMI_CENTER;
      void searchEmergencyShelters(query, origin);
    },
    [selectedPoint, searchEmergencyShelters],
  );

  // Ensure coreLib reference is used cleanly
  void coreLib;

  return (
    <main className="workspace">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Civic Hazard Controls">
        <IncidentReporterCard
          draft={draft}
          onSelectAddressFromAutocomplete={inspectLocation}
          onSubmitIncident={handleSubmitIncident}
          incidentCount={incidents.length}
          lastSubmittedLabel={lastSubmittedLabel}
        />

        <RouteSummaryCard
          routeSummary={routeSummary}
          routeLoading={routeLoading}
          routeError={routeError}
          avoidFloodZones={avoidFloodZones}
          onToggleAvoidFloodZones={handleToggleAvoidFloodZones}
        />

        <ShelterListCard
          shelters={shelters}
          sheltersLoading={sheltersLoading}
          sheltersError={sheltersError}
          selectedShelterId={routeSummary?.shelter.id ?? null}
          onSearchShelters={handleSearchShelters}
          onRouteToShelter={handleRouteToShelter}
        />
      </aside>

      <MiamiHazardMap
        incidents={incidents}
        shelters={shelters}
        selectedPoint={selectedPoint}
        routeSummary={routeSummary}
        showHeatmap={showHeatmap}
        showPolygons={showPolygons}
        onMapClick={(pt) => {
          void inspectLocation(pt);
        }}
        onPolygonsReady={handlePolygonsReady}
        onSelectShelterForRoute={handleRouteToShelter}
      />
    </main>
  );
}

export function App() {
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showPolygons, setShowPolygons] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [miamiWeather, setMiamiWeather] = useState<WeatherConditions | null>(null);
  const [shelterLoading, setShelterLoading] = useState(false);
  const [findShelterTrigger, setFindShelterTrigger] = useState(0);

  const hasApiKey = Boolean(API_KEY && API_KEY !== 'your_google_maps_api_key_here');

  return (
    <div className="app-shell">
      <MapsSetup options={MAPS_OPTIONS} />

      <HeaderBar
        miamiWeather={miamiWeather}
        showHeatmap={showHeatmap}
        onToggleHeatmap={() => setShowHeatmap((v) => !v)}
        showPolygons={showPolygons}
        onTogglePolygons={() => setShowPolygons((v) => !v)}
        onFindSafeShelter={() => setFindShelterTrigger((n) => n + 1)}
        shelterLoading={shelterLoading}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
      />

      {!hasApiKey ? (
        <div className="missing-key-banner" role="alert">
          <div className="missing-key-card">
            <h2>Google Maps API Key Required</h2>
            <p>
              Set <code>VITE_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code> (copied from{' '}
              <code>.env.example</code>) to load the Miami Hazard Map, Places API (New), Routes API,
              Geocoding, Elevation, and Weather services.
            </p>
            <p>
              You can get a free zero-billing key at{' '}
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                target="_blank"
                rel="noreferrer"
              >
                Google Maps Platform Demo Key
              </a>
              .
            </p>
          </div>
        </div>
      ) : (
        <MapsErrorBoundary>
          <MapsLibraryLoader
            libraries={LIBRARIES}
            fallback={
              <div className="workspace-loading">
                <div className="spinner" />
                <p>Initializing Google Maps Platform hazard layers &amp; routing engine...</p>
              </div>
            }
          >
            <HazardWorkspace
              showHeatmap={showHeatmap}
              showPolygons={showPolygons}
              sidebarOpen={sidebarOpen}
              miamiWeather={miamiWeather}
              onMiamiWeatherLoaded={setMiamiWeather}
              findShelterTrigger={findShelterTrigger}
              onShelterLoadingChange={setShelterLoading}
            />
          </MapsLibraryLoader>
        </MapsErrorBoundary>
      )}
    </div>
  );
}

export default App;
