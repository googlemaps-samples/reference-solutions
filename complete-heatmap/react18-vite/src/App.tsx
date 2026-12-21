import { useCallback, useEffect, useRef, useState } from 'react';
import { APIProvider, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { DashboardLayout } from './components/DashboardLayout';
import {
  INCIDENT_TYPE_META,
  INITIAL_MIAMI_INCIDENTS,
  MIAMI_CENTER,
  MIAMI_FLOOD_ZONES,
} from './data/miamiHazards';
import type {
  DraftIncidentEnrichment,
  EmergencyShelter,
  EvacuationRouteState,
  FloodHazardZone,
  HazardIncident,
  HazardIncidentType,
  InfoWindowTarget,
  WeatherSnapshot,
} from './types/hazard';
import {
  checkRouteFloodIntersection,
  findContainingFloodZone,
  generateSafeBypassCandidates,
} from './utils/geometryAvoidance';
import { fetchCurrentWeather } from './utils/weatherApi';

function normalizePathPoints(
  rawPath?: Array<google.maps.LatLngAltitude | google.maps.LatLng | google.maps.LatLngLiteral>,
): google.maps.LatLngLiteral[] {
  if (!rawPath) return [];
  return rawPath.map((pt) => {
    if (typeof (pt as google.maps.LatLng).lat === 'function') {
      const ll = pt as google.maps.LatLng;
      return { lat: ll.lat(), lng: ll.lng() };
    }
    const lit = pt as { lat: number; lng: number };
    return { lat: lit.lat, lng: lit.lng };
  });
}

function mapPlaceToShelter(place: google.maps.places.Place): EmergencyShelter | null {
  if (!place.location) return null;
  const types = place.types ?? [];
  const name = place.displayName ?? 'Miami Emergency Facility';
  const lower = name.toLowerCase();
  const category =
    types.includes('hospital') || lower.includes('hospital') || lower.includes('medical')
      ? 'Hospital'
      : types.includes('community_center') ||
          lower.includes('community') ||
          lower.includes('center')
        ? 'Community Center'
        : 'Emergency Hub';

  return {
    id: place.id ?? `shelter-${name}`,
    name,
    formattedAddress: place.formattedAddress ?? 'Miami, FL',
    location: {
      lat: place.location.lat(),
      lng: place.location.lng(),
    },
    types,
    category,
    rating: place.rating ?? null,
    userRatingCount: place.userRatingCount ?? null,
    businessStatus: place.businessStatus ?? null,
  };
}

function approxDistSq(a: google.maps.LatLngLiteral, b: google.maps.LatLngLiteral): number {
  const dLat = a.lat - b.lat;
  const dLng = a.lng - b.lng;
  return dLat * dLat + dLng * dLng;
}

interface MiamiHazardPortalProps {
  apiKey: string;
}

function MiamiHazardPortal({ apiKey }: MiamiHazardPortalProps) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const geocodingLib = useMapsLibrary('geocoding');
  const elevationLib = useMapsLibrary('elevation');
  // Load geometry library so google.maps.geometry.poly.containsLocation is ready
  useMapsLibrary('geometry');

  const polygonLookupRef = useRef<Record<string, google.maps.Polygon>>({});
  const inFlightSeedRef = useRef<{ key: string; promise: Promise<EmergencyShelter[]> } | null>(null);
  const lastSeedKeyRef = useRef<string | null>(null);
  const clickSeqRef = useRef<number>(0);
  const routeSeqRef = useRef<number>(0);

  const [miamiWeather, setMiamiWeather] = useState<WeatherSnapshot | null>(null);
  const [incidents, setIncidents] = useState<HazardIncident[]>(INITIAL_MIAMI_INCIDENTS);
  const [shelters, setShelters] = useState<EmergencyShelter[]>([]);
  const [selectedShelterId, setSelectedShelterId] = useState<string | null>(null);
  const [draftIncident, setDraftIncident] = useState<DraftIncidentEnrichment | null>(null);
  const [selectedIncidentType, setSelectedIncidentType] =
    useState<HazardIncidentType>('STREET_FLOODING');
  const [lastSubmittedLabel, setLastSubmittedLabel] = useState<string | null>(null);
  const [activeRoute, setActiveRoute] = useState<EvacuationRouteState | null>(null);

  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showPolygons, setShowPolygons] = useState(true);
  const [avoidFlood, setAvoidFlood] = useState(true);
  const [searchQuery, setSearchQuery] = useState('hospital and community center in Miami, FL');
  const [loadingShelters, setLoadingShelters] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [findingShelter, setFindingShelter] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [infoTarget, setInfoTarget] = useState<InfoWindowTarget | null>(null);

  // Initial live Miami weather status for header pill
  useEffect(() => {
    let cancelled = false;
    void fetchCurrentWeather(apiKey, MIAMI_CENTER.lat, MIAMI_CENTER.lng).then((snapshot) => {
      if (!cancelled) {
        setMiamiWeather(snapshot);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [apiKey]);

  const executePlacesSearch = useCallback(
    async (queryText: string): Promise<EmergencyShelter[]> => {
      if (!placesLib) return [];

      const trimmed = queryText.trim();
      const queries =
        trimmed.toLowerCase() === 'hospital and community center in miami, fl'
          ? ['hospital in Miami, FL', 'community center in Miami, FL']
          : [trimmed || 'hospital and community center in Miami, FL'];

      const responses = await Promise.allSettled(
        queries.map((q) =>
          placesLib.Place.searchByText({
            textQuery: q,
            fields: [
              'id',
              'displayName',
              'formattedAddress',
              'location',
              'types',
              'rating',
              'userRatingCount',
              'businessStatus',
            ],
            locationBias: {
              north: 25.86,
              south: 25.69,
              east: -80.12,
              west: -80.29,
            },
            language: 'en-US',
            region: 'us',
            maxResultCount: queries.length > 1 ? 6 : 10,
          }),
        ),
      );

      const dedup: Record<string, EmergencyShelter> = {};
      for (const res of responses) {
        if (res.status === 'fulfilled') {
          for (const place of res.value.places) {
            const mapped = mapPlaceToShelter(place);
            if (mapped && !dedup[mapped.id]) {
              dedup[mapped.id] = mapped;
            }
          }
        }
      }

      return Object.values(dedup);
    },
    [placesLib],
  );

  // Seed nearby Miami hospitals & community centers once placesLib is ready (StrictMode-safe)
  useEffect(() => {
    if (!placesLib) return;
    const seedKey = 'miami-initial-shelters-v1';
    if (lastSeedKeyRef.current === seedKey) return;

    let cancelled = false;
    setLoadingShelters(true);
    setPlacesError(null);

    if (!inFlightSeedRef.current || inFlightSeedRef.current.key !== seedKey) {
      inFlightSeedRef.current = {
        key: seedKey,
        promise: executePlacesSearch('hospital and community center in Miami, FL'),
      };
    }

    inFlightSeedRef.current.promise
      .then((results) => {
        if (cancelled) return;
        lastSeedKeyRef.current = seedKey;
        setShelters(results);
        setLoadingShelters(false);
        if (results.length === 0) {
          setPlacesError('No Miami shelters returned by Places API (New).');
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        lastSeedKeyRef.current = seedKey;
        setLoadingShelters(false);
        setPlacesError(err instanceof Error ? err.message : 'Unable to query Places API (New).');
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, executePlacesSearch]);

  const handleSearchShelters = useCallback(async () => {
    if (!placesLib) return;
    setLoadingShelters(true);
    setPlacesError(null);
    try {
      const results = await executePlacesSearch(searchQuery);
      setShelters(results);
      if (results.length === 0) {
        setPlacesError('No matching Miami hospitals or community centers found.');
      }
    } catch (err) {
      setPlacesError(err instanceof Error ? err.message : 'Places search failed.');
    } finally {
      setLoadingShelters(false);
    }
  }, [placesLib, searchQuery, executePlacesSearch]);

  const computeEvacuationRoute = useCallback(
    async (
      shelter: EmergencyShelter,
      originOverride?: google.maps.LatLngLiteral,
      avoidFloodOverride?: boolean,
    ) => {
      if (!routesLib) return;

      const seq = ++routeSeqRef.current;
      const origin = originOverride ??
        (draftIncident ? { lat: draftIncident.lat, lng: draftIncident.lng } : MIAMI_CENTER);
      const shouldAvoid = avoidFloodOverride ?? avoidFlood;

      setSelectedShelterId(shelter.id);
      setActiveRoute({
        shelterId: shelter.id,
        shelterName: shelter.name,
        origin,
        destination: shelter.location,
        path: [],
        distanceMeters: 0,
        durationMillis: 0,
        avoidedFloodZones: true,
        intersectedZoneNames: [],
        bypassWaypointUsed: null,
        loading: true,
        error: null,
      });

      try {
        const directResponse = await routesLib.Route.computeRoutes({
          origin,
          destination: shelter.location,
          travelMode: 'DRIVING',
          fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues'],
        });

        if (seq !== routeSeqRef.current) return;

        const directRoute = directResponse.routes?.[0];
        if (!directRoute) {
          setActiveRoute((prev) =>
            prev
              ? { ...prev, loading: false, error: 'No driving route found to this shelter.' }
              : null,
          );
          return;
        }

        let chosenPath = normalizePathPoints(directRoute.path);
        let chosenDistance = directRoute.distanceMeters ?? 0;
        let chosenDuration = directRoute.durationMillis ?? 0;
        let intersection = checkRouteFloodIntersection(
          chosenPath,
          MIAMI_FLOOD_ZONES,
          polygonLookupRef.current,
        );
        let bypassUsed: google.maps.LatLngLiteral | null = null;

        if (shouldAvoid && intersection.intersects) {
          const midPt = {
            lat: (origin.lat + shelter.location.lat) / 2,
            lng: (origin.lng + shelter.location.lng) / 2,
          };
          const candidates = generateSafeBypassCandidates(
            origin,
            shelter.location,
            MIAMI_FLOOD_ZONES,
            polygonLookupRef.current,
          )
            .sort((a, b) => approxDistSq(a, midPt) - approxDistSq(b, midPt))
            .slice(0, 4);

          let bestCandidate: {
            path: google.maps.LatLngLiteral[];
            distanceMeters: number;
            durationMillis: number;
            intersection: ReturnType<typeof checkRouteFloodIntersection>;
            waypoint: google.maps.LatLngLiteral;
          } | null = null;

          for (const viaPoint of candidates) {
            try {
              const detourResponse = await routesLib.Route.computeRoutes({
                origin,
                destination: shelter.location,
                intermediates: [{ location: viaPoint, via: true }],
                travelMode: 'DRIVING',
                fields: ['path', 'distanceMeters', 'durationMillis'],
              });

              if (seq !== routeSeqRef.current) return;

              const detourRoute = detourResponse.routes?.[0];
              if (!detourRoute) continue;

              const detourPath = normalizePathPoints(detourRoute.path);
              const detourIntersection = checkRouteFloodIntersection(
                detourPath,
                MIAMI_FLOOD_ZONES,
                polygonLookupRef.current,
              );

              const candidateResult = {
                path: detourPath,
                distanceMeters: detourRoute.distanceMeters ?? 0,
                durationMillis: detourRoute.durationMillis ?? 0,
                intersection: detourIntersection,
                waypoint: viaPoint,
              };

              if (!detourIntersection.intersects) {
                bestCandidate = candidateResult;
                break;
              }

              if (
                !bestCandidate ||
                detourIntersection.intersectedZoneIds.length <
                  bestCandidate.intersection.intersectedZoneIds.length
              ) {
                bestCandidate = candidateResult;
              }
            } catch {
              // Try next safe perimeter candidate
            }
          }

          if (
            bestCandidate &&
            (!bestCandidate.intersection.intersects ||
              bestCandidate.intersection.intersectedZoneIds.length <
                intersection.intersectedZoneIds.length)
          ) {
            chosenPath = bestCandidate.path;
            chosenDistance = bestCandidate.distanceMeters;
            chosenDuration = bestCandidate.durationMillis;
            intersection = bestCandidate.intersection;
            bypassUsed = bestCandidate.waypoint;
          }
        }

        if (seq !== routeSeqRef.current) return;

        setActiveRoute({
          shelterId: shelter.id,
          shelterName: shelter.name,
          origin,
          destination: shelter.location,
          path: chosenPath,
          distanceMeters: chosenDistance,
          durationMillis: chosenDuration,
          avoidedFloodZones: !intersection.intersects,
          intersectedZoneNames: intersection.intersectedZoneNames,
          bypassWaypointUsed: bypassUsed,
          loading: false,
          error: null,
        });

        if (map && coreLib && chosenPath.length > 0) {
          const bounds = new coreLib.LatLngBounds();
          for (const pt of chosenPath) {
            bounds.extend(pt);
          }
          map.fitBounds(bounds, 64);
        }
      } catch (err) {
        if (seq !== routeSeqRef.current) return;
        setActiveRoute((prev) =>
          prev
            ? {
                ...prev,
                loading: false,
                error: err instanceof Error ? err.message : 'Routes API calculation failed.',
              }
            : null,
        );
      }
    },
    [routesLib, draftIncident, avoidFlood, map, coreLib],
  );

  // Enrich clicked map coordinates in parallel (Geocoding + Elevation + Weather)
  const enrichMapLocation = useCallback(
    async (latLng: google.maps.LatLngLiteral) => {
      const seq = ++clickSeqRef.current;
      const containingZone = findContainingFloodZone(
        latLng,
        MIAMI_FLOOD_ZONES,
        polygonLookupRef.current,
      );

      setLastSubmittedLabel(null);
      setDraftIncident({
        lat: latLng.lat,
        lng: latLng.lng,
        address: 'Resolving street address...',
        elevationMeters: null,
        weather: {
          available: false,
          conditionText: 'Fetching weather...',
          temperatureC: null,
          windSpeedKmh: null,
          windGustKmh: null,
          windDirection: '--',
          precipProbabilityPct: null,
          precipQpfMm: null,
          relativeHumidityPct: null,
        },
        loading: true,
        inFloodZone: containingZone?.name ?? null,
      });

      const geocodePromise = geocodingLib
        ? new geocodingLib.Geocoder().geocode({ location: latLng })
        : Promise.reject(new Error('Geocoding library not loaded'));

      const elevationPromise = elevationLib
        ? new elevationLib.ElevationService().getElevationForLocations({ locations: [latLng] })
        : Promise.reject(new Error('Elevation library not loaded'));

      const weatherPromise = fetchCurrentWeather(apiKey, latLng.lat, latLng.lng);

      const [geoRes, elevRes, weatherRes] = await Promise.allSettled([
        geocodePromise,
        elevationPromise,
        weatherPromise,
      ]);

      if (seq !== clickSeqRef.current) return;

      const resolvedAddress =
        geoRes.status === 'fulfilled' && geoRes.value.results?.[0]?.formatted_address
          ? geoRes.value.results[0].formatted_address
          : `${latLng.lat.toFixed(5)}, ${latLng.lng.toFixed(5)} (Miami, FL)`;

      const resolvedElevation =
        elevRes.status === 'fulfilled' && elevRes.value.results?.[0]
          ? elevRes.value.results[0].elevation
          : null;

      const resolvedWeather: WeatherSnapshot =
        weatherRes.status === 'fulfilled'
          ? weatherRes.value
          : {
              available: false,
              conditionText: 'Weather unavailable',
              temperatureC: null,
              windSpeedKmh: null,
              windGustKmh: null,
              windDirection: '--',
              precipProbabilityPct: null,
              precipQpfMm: null,
              relativeHumidityPct: null,
            };

      setDraftIncident({
        lat: latLng.lat,
        lng: latLng.lng,
        address: resolvedAddress,
        elevationMeters: resolvedElevation,
        weather: resolvedWeather,
        loading: false,
        inFloodZone: containingZone?.name ?? null,
      });
    },
    [apiKey, geocodingLib, elevationLib],
  );

  const handleMapPointClick = useCallback(
    (latLng: google.maps.LatLngLiteral) => {
      setInfoTarget(null);
      void enrichMapLocation(latLng);
    },
    [enrichMapLocation],
  );

  const handlePolygonClick = useCallback(
    (zone: FloodHazardZone, position: google.maps.LatLngLiteral) => {
      setInfoTarget({ kind: 'zone', zone, position });
      void enrichMapLocation(position);
    },
    [enrichMapLocation],
  );

  const handleSubmitIncidentReport = useCallback(() => {
    if (!draftIncident || draftIncident.loading) return;

    const meta = INCIDENT_TYPE_META[selectedIncidentType];
    const weatherSummary = draftIncident.weather.available
      ? `${draftIncident.weather.conditionText}${
          draftIncident.weather.windSpeedKmh !== null
            ? ` · Wind ${Math.round(draftIncident.weather.windSpeedKmh)} km/h`
            : ''
        }`
      : undefined;

    const newIncident: HazardIncident = {
      id: `user-inc-${Date.now()}`,
      lat: draftIncident.lat,
      lng: draftIncident.lng,
      weight: meta.defaultWeight,
      type: selectedIncidentType,
      label: meta.label,
      address: draftIncident.address,
      elevationMeters: draftIncident.elevationMeters,
      weatherSummary,
      reportedAt: 'Just now',
      isUserSubmitted: true,
    };

    setIncidents((prev) => [newIncident, ...prev]);
    setLastSubmittedLabel(`${meta.label} @ ${draftIncident.address}`);
  }, [draftIncident, selectedIncidentType]);

  const handleFindSafeShelter = useCallback(async () => {
    setFindingShelter(true);
    try {
      let availableShelters = shelters;
      if (availableShelters.length === 0 && placesLib) {
        availableShelters = await executePlacesSearch('hospital and community center in Miami, FL');
        setShelters(availableShelters);
      }

      if (availableShelters.length === 0) {
        setPlacesError('No emergency shelters available to route.');
        return;
      }

      const origin = draftIncident
        ? { lat: draftIncident.lat, lng: draftIncident.lng }
        : MIAMI_CENTER;

      // Prefer shelters outside active flood-hazard polygons, sorted by distance from origin
      const safeCandidates = availableShelters.filter(
        (s) =>
          findContainingFloodZone(s.location, MIAMI_FLOOD_ZONES, polygonLookupRef.current) === null,
      );
      const pool = safeCandidates.length > 0 ? safeCandidates : availableShelters;
      const best = [...pool].sort(
        (a, b) => approxDistSq(origin, a.location) - approxDistSq(origin, b.location),
      )[0];

      if (best) {
        await computeEvacuationRoute(best, origin, avoidFlood);
        setInfoTarget({ kind: 'shelter', shelter: best });
      }
    } finally {
      setFindingShelter(false);
    }
  }, [
    shelters,
    placesLib,
    executePlacesSearch,
    draftIncident,
    computeEvacuationRoute,
    avoidFlood,
  ]);

  const handleToggleAvoidFlood = useCallback(() => {
    const nextValue = !avoidFlood;
    setAvoidFlood(nextValue);
    if (selectedShelterId) {
      const target = shelters.find((s) => s.id === selectedShelterId);
      if (target) {
        void computeEvacuationRoute(target, undefined, nextValue);
      }
    }
  }, [avoidFlood, selectedShelterId, shelters, computeEvacuationRoute]);

  const handleAutocompletePlaceSelected = useCallback(
    (placeShelter: EmergencyShelter) => {
      setShelters((prev) => {
        if (prev.some((s) => s.id === placeShelter.id)) return prev;
        return [placeShelter, ...prev];
      });
      setInfoTarget({ kind: 'shelter', shelter: placeShelter });
      void computeEvacuationRoute(placeShelter);
    },
    [computeEvacuationRoute],
  );

  return (
    <DashboardLayout
      hasMapsKey={true}
      miamiWeather={miamiWeather}
      incidents={incidents}
      floodZones={MIAMI_FLOOD_ZONES}
      shelters={shelters}
      selectedShelterId={selectedShelterId}
      draftIncident={draftIncident}
      selectedIncidentType={selectedIncidentType}
      lastSubmittedLabel={lastSubmittedLabel}
      activeRoute={activeRoute}
      showHeatmap={showHeatmap}
      showPolygons={showPolygons}
      avoidFlood={avoidFlood}
      searchQuery={searchQuery}
      loadingShelters={loadingShelters}
      placesError={placesError}
      findingShelter={findingShelter}
      mobileSidebarOpen={mobileSidebarOpen}
      polygonLookupRef={polygonLookupRef}
      infoTarget={infoTarget}
      onToggleHeatmap={() => setShowHeatmap((v) => !v)}
      onTogglePolygons={() => setShowPolygons((v) => !v)}
      onToggleAvoidFlood={handleToggleAvoidFlood}
      onToggleMobileSidebar={() => setMobileSidebarOpen((v) => !v)}
      onSelectIncidentType={setSelectedIncidentType}
      onSubmitIncidentReport={handleSubmitIncidentReport}
      onSearchQueryChange={setSearchQuery}
      onSearchShelters={() => void handleSearchShelters()}
      onFindSafeShelter={() => void handleFindSafeShelter()}
      onSelectShelterAndRoute={(shelter) => void computeEvacuationRoute(shelter)}
      onAutocompletePlaceSelected={handleAutocompletePlaceSelected}
      onMapPointClick={handleMapPointClick}
      onPolygonClick={handlePolygonClick}
      onSetInfoTarget={setInfoTarget}
    />
  );
}

function MiamiHazardPortalOffline() {
  const dummyLookupRef = useRef<Record<string, google.maps.Polygon>>({});
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showPolygons, setShowPolygons] = useState(true);
  const [avoidFlood, setAvoidFlood] = useState(true);
  const [searchQuery, setSearchQuery] = useState('hospital and community center in Miami, FL');
  const [selectedType, setSelectedType] = useState<HazardIncidentType>('STREET_FLOODING');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  return (
    <DashboardLayout
      hasMapsKey={false}
      miamiWeather={null}
      incidents={INITIAL_MIAMI_INCIDENTS}
      floodZones={MIAMI_FLOOD_ZONES}
      shelters={[]}
      selectedShelterId={null}
      draftIncident={null}
      selectedIncidentType={selectedType}
      lastSubmittedLabel={null}
      activeRoute={null}
      showHeatmap={showHeatmap}
      showPolygons={showPolygons}
      avoidFlood={avoidFlood}
      searchQuery={searchQuery}
      loadingShelters={false}
      placesError={null}
      findingShelter={false}
      mobileSidebarOpen={mobileSidebarOpen}
      polygonLookupRef={dummyLookupRef}
      infoTarget={null}
      onToggleHeatmap={() => setShowHeatmap((v) => !v)}
      onTogglePolygons={() => setShowPolygons((v) => !v)}
      onToggleAvoidFlood={() => setAvoidFlood((v) => !v)}
      onToggleMobileSidebar={() => setMobileSidebarOpen((v) => !v)}
      onSelectIncidentType={setSelectedType}
      onSubmitIncidentReport={() => undefined}
      onSearchQueryChange={setSearchQuery}
      onSearchShelters={() => undefined}
      onFindSafeShelter={() => undefined}
      onSelectShelterAndRoute={() => undefined}
      onAutocompletePlaceSelected={() => undefined}
      onMapPointClick={() => undefined}
      onPolygonClick={() => undefined}
      onSetInfoTarget={() => undefined}
    />
  );
}

export function App() {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

  if (!apiKey) {
    return <MiamiHazardPortalOffline />;
  }

  return (
    <APIProvider apiKey={apiKey} language="en" region="US">
      <MiamiHazardPortal apiKey={apiKey} />
    </APIProvider>
  );
}

export default App;
