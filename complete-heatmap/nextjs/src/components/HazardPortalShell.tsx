'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MapsLibraryLoader } from '@googlemaps/react';
import {
  CloudLightning,
  ExternalLink,
  Flame,
  KeyRound,
  Layers,
  Menu,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { CivicControlSidebar } from '@/components/CivicControlSidebar';
import { HazardMapCanvas } from '@/components/HazardMapCanvas';
import { MapsErrorBoundary } from '@/components/MapsErrorBoundary';
import {
  buildBypassWaypointCandidates,
  detectIntersectedZones,
  findContainingZone,
  formatDurationLabel,
  haversineMeters,
  parseDurationSeconds,
} from '@/lib/geo-avoidance';
import {
  FLOOD_HAZARD_ZONES,
  INITIAL_HAZARD_INCIDENTS,
  MAPS_LIBRARIES,
  MIAMI_CENTER,
  SEED_SHELTER_QUERY,
} from '@/lib/miami-hazards';
import type {
  EmergencyShelter,
  EnrichedLocationTelemetry,
  EvacuationRouteSummary,
  HazardIncident,
  IncidentCategory,
  LatLngPoint,
  RouteStepSummary,
  WeatherTelemetry,
} from '@/types/hazard';

interface HazardPortalShellProps {
  hasApiKey: boolean;
}

interface RawPlaceResult {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  types?: string[];
  rating?: number;
  userRatingCount?: number;
  businessStatus?: string;
}

interface RawRouteResult {
  distanceMeters?: number;
  duration?: string;
  polyline?: { encodedPolyline?: string };
  routeLabels?: string[];
  legs?: Array<{
    steps?: Array<{
      navigationInstruction?: { instructions?: string };
      distanceMeters?: number;
    }>;
  }>;
}

function decodeEncodedPolylineFallback(encoded: string): LatLngPoint[] {
  const points: LatLngPoint[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}

export function HazardPortalShell({ hasApiKey }: HazardPortalShellProps) {
  const [incidents, setIncidents] = useState<HazardIncident[]>(INITIAL_HAZARD_INCIDENTS);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showPolygons, setShowPolygons] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [selectedLocation, setSelectedLocation] = useState<LatLngPoint>(MIAMI_CENTER);
  const [miamiHeaderWeather, setMiamiHeaderWeather] = useState<WeatherTelemetry | null>(null);
  const [telemetry, setTelemetry] = useState<EnrichedLocationTelemetry>({
    lat: MIAMI_CENTER.lat,
    lng: MIAMI_CENTER.lng,
    address: 'Downtown Miami, FL 33130',
    placeId: null,
    elevationMeters: null,
    elevationResolution: null,
    insideFloodZone: null,
    weather: null,
    errors: [],
    loading: hasApiKey,
  });

  const [incidentCategory, setIncidentCategory] = useState<IncidentCategory>('Street Flooding');
  const [incidentSeverity, setIncidentSeverity] = useState<number>(4);
  const [incidentNotes, setIncidentNotes] = useState<string>('');
  const [lastSubmittedId, setLastSubmittedId] = useState<string | null>(null);

  const [shelterQuery, setShelterQuery] = useState<string>(SEED_SHELTER_QUERY);
  const [shelters, setShelters] = useState<EmergencyShelter[]>([]);
  const [sheltersLoading, setSheltersLoading] = useState<boolean>(false);
  const [sheltersError, setSheltersError] = useState<string | null>(null);
  const [selectedShelterId, setSelectedShelterId] = useState<string | null>(null);

  const [avoidFloodZones, setAvoidFloodZones] = useState<boolean>(true);
  const [routeSummary, setRouteSummary] = useState<EvacuationRouteSummary | null>(null);
  const [routeLoading, setRouteLoading] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  // Refs for geometry library & request deduplication across StrictMode
  const polyLibRef = useRef<typeof google.maps.geometry.poly | null>(null);
  const encodingLibRef = useRef<typeof google.maps.geometry.encoding | null>(null);
  const polygonMapRef = useRef<Map<string, google.maps.Polygon>>(new Map());
  const enrichAbortRef = useRef<AbortController | null>(null);
  const initialBootstrappedRef = useRef<boolean>(false);
  const selectedShelterRef = useRef<EmergencyShelter | null>(null);

  const decodePath = useCallback((encoded: string): LatLngPoint[] => {
    if (encodingLibRef.current) {
      return encodingLibRef.current
        .decodePath(encoded)
        .map((pt) => ({ lat: pt.lat(), lng: pt.lng() }));
    }
    return decodeEncodedPolylineFallback(encoded);
  }, []);

  const enrichCoordinates = useCallback(
    async (coords: LatLngPoint, isInitialMiamiLookup = false) => {
      if (!hasApiKey) return;

      enrichAbortRef.current?.abort();
      const controller = new AbortController();
      enrichAbortRef.current = controller;

      const containedZone = findContainingZone(
        coords,
        FLOOD_HAZARD_ZONES,
        polyLibRef.current,
        polygonMapRef.current,
      );

      setTelemetry((prev) => ({
        ...prev,
        lat: coords.lat,
        lng: coords.lng,
        insideFloodZone: containedZone,
        errors: [],
        loading: true,
      }));
      setLastSubmittedId(null);

      try {
        const qs = `lat=${encodeURIComponent(coords.lat)}&lng=${encodeURIComponent(coords.lng)}`;
        const [geoRes, elevRes, weatherRes] = await Promise.all([
          fetch(`/api/geocode/reverse?${qs}`, { signal: controller.signal }),
          fetch(`/api/elevation?${qs}`, { signal: controller.signal }),
          fetch(`/api/weather/current?${qs}`, { signal: controller.signal }),
        ]);

        if (controller.signal.aborted) return;

        const errors: string[] = [];
        let address = `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
        let placeId: string | null = null;
        if (geoRes.ok) {
          const geoJson = await geoRes.json();
          address = geoJson.formattedAddress ?? address;
          placeId = geoJson.placeId ?? null;
        } else {
          const errBody = await geoRes.json().catch(() => ({}));
          errors.push(errBody?.error ?? `Reverse geocoding error (${geoRes.status})`);
        }

        let elevationMeters: number | null = null;
        let elevationResolution: number | null = null;
        if (elevRes.ok) {
          const elevJson = await elevRes.json();
          elevationMeters =
            typeof elevJson.elevationMeters === 'number' ? elevJson.elevationMeters : null;
          elevationResolution =
            typeof elevJson.resolutionMeters === 'number' ? elevJson.resolutionMeters : null;
        } else {
          const errBody = await elevRes.json().catch(() => ({}));
          errors.push(errBody?.error ?? `Elevation API error (${elevRes.status})`);
        }

        let weather: WeatherTelemetry | null = null;
        if (weatherRes.ok) {
          const weatherJson = await weatherRes.json();
          weather = weatherJson.telemetry ?? null;
          if (isInitialMiamiLookup && weather) {
            setMiamiHeaderWeather(weather);
          }
        } else {
          const errBody = await weatherRes.json().catch(() => ({}));
          errors.push(errBody?.error ?? `Weather API error (${weatherRes.status})`);
        }

        setTelemetry({
          lat: coords.lat,
          lng: coords.lng,
          address,
          placeId,
          elevationMeters,
          elevationResolution,
          insideFloodZone: containedZone,
          weather,
          errors,
          loading: false,
        });
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setTelemetry((prev) => ({
          ...prev,
          loading: false,
          errors: [err instanceof Error ? err.message : 'Telemetry lookup failed.'],
        }));
      }
    },
    [hasApiKey],
  );

  const computeEvacuationRoute = useCallback(
    async (origin: LatLngPoint, shelter: EmergencyShelter, avoidFlood: boolean) => {
      if (!hasApiKey) return;
      selectedShelterRef.current = shelter;
      setSelectedShelterId(shelter.id);
      setRouteLoading(true);
      setRouteError(null);

      const parseRouteCandidate = (
        route: RawRouteResult,
        bypassDetourApplied: boolean,
        viaWaypoints: LatLngPoint[],
      ): EvacuationRouteSummary | null => {
        const encoded = route.polyline?.encodedPolyline;
        if (!encoded) return null;
        const decodedPath = decodePath(encoded);
        const hits = detectIntersectedZones(
          decodedPath,
          FLOOD_HAZARD_ZONES,
          polyLibRef.current,
          polygonMapRef.current,
        );
        const durationSeconds = parseDurationSeconds(route.duration);
        const steps: RouteStepSummary[] = [];
        for (const leg of route.legs ?? []) {
          for (const st of leg.steps ?? []) {
            if (st.navigationInstruction?.instructions) {
              steps.push({
                instruction: st.navigationInstruction.instructions,
                distanceMeters: st.distanceMeters ?? 0,
              });
            }
          }
        }

        return {
          shelter,
          origin,
          encodedPolyline: encoded,
          decodedPath,
          distanceMeters: route.distanceMeters ?? 0,
          durationSeconds,
          durationLabel: formatDurationLabel(durationSeconds),
          avoidFloodEnabled: avoidFlood,
          intersectsFloodZone: hits.length > 0,
          intersectedZones: hits.map((h) => h.name),
          bypassDetourApplied,
          viaWaypoints,
          routeLabels: route.routeLabels ?? [],
          steps,
        };
      };

      try {
        const baseRes = await fetch('/api/routes/compute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin,
            destination: { lat: shelter.lat, lng: shelter.lng },
            travelMode: 'DRIVE',
            computeAlternativeRoutes: true,
          }),
        });

        const baseJson = await baseRes.json();
        if (!baseRes.ok) {
          setRouteError(baseJson?.error ?? `Routes API error (${baseRes.status})`);
          setRouteLoading(false);
          return;
        }

        const rawRoutes: RawRouteResult[] = Array.isArray(baseJson?.routes)
          ? baseJson.routes
          : [];
        const parsedCandidates = rawRoutes
          .map((r) => parseRouteCandidate(r, false, []))
          .filter((r): r is EvacuationRouteSummary => r !== null);

        if (parsedCandidates.length === 0) {
          setRouteError('No drivable evacuation route returned for this shelter.');
          setRouteLoading(false);
          return;
        }

        if (!avoidFlood) {
          setRouteSummary(parsedCandidates[0]);
          setRouteLoading(false);
          return;
        }

        // 1. Check if any returned route already avoids all flood-hazard polygons
        const cleanDirect = parsedCandidates.find((r) => !r.intersectsFloodZone);
        if (cleanDirect) {
          setRouteSummary(cleanDirect);
          setRouteLoading(false);
          return;
        }

        // 2. Otherwise compute safe perimeter via-waypoints around intersected zones
        const primaryHits = detectIntersectedZones(
          parsedCandidates[0].decodedPath,
          FLOOD_HAZARD_ZONES,
          polyLibRef.current,
          polygonMapRef.current,
        );

        const waypointSets = buildBypassWaypointCandidates(
          origin,
          { lat: shelter.lat, lng: shelter.lng },
          primaryHits,
          FLOOD_HAZARD_ZONES,
          polyLibRef.current,
          polygonMapRef.current,
        );

        let bestDetour: EvacuationRouteSummary | null = null;
        for (const wpList of waypointSets) {
          const detourRes = await fetch('/api/routes/compute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              origin,
              destination: { lat: shelter.lat, lng: shelter.lng },
              intermediates: wpList.map((wp) => ({ lat: wp.lat, lng: wp.lng, via: true })),
              travelMode: 'DRIVE',
              computeAlternativeRoutes: false,
            }),
          });

          if (!detourRes.ok) continue;
          const detourJson = await detourRes.json();
          const detourRoute = Array.isArray(detourJson?.routes) ? detourJson.routes[0] : null;
          if (!detourRoute) continue;

          const parsed = parseRouteCandidate(detourRoute, true, wpList);
          if (!parsed) continue;

          if (!parsed.intersectsFloodZone) {
            bestDetour = parsed;
            break;
          }
          if (!bestDetour) {
            bestDetour = parsed;
          }
        }

        setRouteSummary(bestDetour ?? parsedCandidates[0]);
        setRouteLoading(false);
      } catch (err) {
        setRouteError(err instanceof Error ? err.message : 'Route computation failed.');
        setRouteLoading(false);
      }
    },
    [hasApiKey, decodePath],
  );

  const searchEmergencyShelters = useCallback(
    async (
      originCoords: LatLngPoint,
      queryOverride?: string,
      autoRouteFirst = false,
    ) => {
      if (!hasApiKey) return;
      setSheltersLoading(true);
      setSheltersError(null);

      try {
        const res = await fetch('/api/places/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            textQuery: (queryOverride ?? shelterQuery).trim() || SEED_SHELTER_QUERY,
            lat: originCoords.lat,
            lng: originCoords.lng,
            radiusMeters: 9000,
            pageSize: 10,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          setSheltersError(data?.error ?? `Places API error (${res.status})`);
          setSheltersLoading(false);
          return;
        }

        const rawPlaces: RawPlaceResult[] = Array.isArray(data?.places) ? data.places : [];
        const mapped: EmergencyShelter[] = rawPlaces
          .filter((p) => p.location?.latitude !== undefined && p.location?.longitude !== undefined)
          .map((p, idx) => {
            const lat = Number(p.location!.latitude);
            const lng = Number(p.location!.longitude);
            const types = p.types ?? [];
            const nameText = p.displayName?.text ?? `Emergency Shelter #${idx + 1}`;
            const isHospital =
              types.includes('hospital') ||
              types.includes('emergency_room') ||
              nameText.toLowerCase().includes('hospital') ||
              nameText.toLowerCase().includes('medical');
            const isCommunity =
              types.includes('community_center') ||
              nameText.toLowerCase().includes('community') ||
              nameText.toLowerCase().includes('center');

            const insideZone = Boolean(
              findContainingZone(
                { lat, lng },
                FLOOD_HAZARD_ZONES,
                polyLibRef.current,
                polygonMapRef.current,
              ),
            );

            const categoryLabel: EmergencyShelter['categoryLabel'] = isHospital
              ? 'Hospital'
              : isCommunity
                ? 'Community Center'
                : 'Emergency Shelter';

            return {
              id: p.id ?? `shelter-${idx}`,
              name: nameText,
              address: p.formattedAddress ?? 'Miami, FL',
              lat,
              lng,
              types,
              categoryLabel,
              rating: typeof p.rating === 'number' ? p.rating : null,
              userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
              businessStatus: p.businessStatus ?? null,
              distanceMetersFromOrigin: haversineMeters(originCoords, { lat, lng }),
              insideFloodZone: insideZone,
            };
          })
          .sort((a, b) => {
            // Prefer shelters outside active flood zones, then closest
            if (a.insideFloodZone !== b.insideFloodZone) {
              return a.insideFloodZone ? 1 : -1;
            }
            return a.distanceMetersFromOrigin - b.distanceMetersFromOrigin;
          });

        setShelters(mapped);
        setSheltersLoading(false);

        if (autoRouteFirst && mapped.length > 0) {
          const safeCandidate = mapped.find((s) => !s.insideFloodZone) ?? mapped[0];
          await computeEvacuationRoute(originCoords, safeCandidate, avoidFloodZones);
        }
      } catch (err) {
        setSheltersError(err instanceof Error ? err.message : 'Shelter search failed.');
        setSheltersLoading(false);
      }
    },
    [hasApiKey, shelterQuery, avoidFloodZones, computeEvacuationRoute],
  );

  // Initial load: enrich Miami center + fetch nearby hospitals & community centers
  useEffect(() => {
    if (!hasApiKey || initialBootstrappedRef.current) return;
    initialBootstrappedRef.current = true;
    void enrichCoordinates(MIAMI_CENTER, true);
    void searchEmergencyShelters(MIAMI_CENTER, SEED_SHELTER_QUERY, false);
  }, [hasApiKey, enrichCoordinates, searchEmergencyShelters]);

  const handleMapClick = useCallback(
    (coords: LatLngPoint) => {
      setSelectedLocation(coords);
      void enrichCoordinates(coords, false);
    },
    [enrichCoordinates],
  );

  const handleSubmitIncident = useCallback(() => {
    const newId = `inc-user-${Date.now()}`;
    const windSummary =
      telemetry.weather?.windSpeedKmh !== null && telemetry.weather
        ? `${telemetry.weather.windSpeedKmh} km/h ${telemetry.weather.windDirectionCardinal ?? ''}`.trim()
        : null;
    const precipitationSummary =
      telemetry.weather?.precipitationQpfMm !== null && telemetry.weather
        ? `${telemetry.weather.precipitationQpfMm} mm/hr`
        : null;

    const newIncident: HazardIncident = {
      id: newId,
      lat: telemetry.lat,
      lng: telemetry.lng,
      category: incidentCategory,
      severity: incidentSeverity,
      address: telemetry.address,
      elevationMeters: telemetry.elevationMeters,
      windSummary,
      precipitationSummary,
      notes: incidentNotes.trim() || undefined,
      reportedAt: new Date().toISOString(),
      isUserSubmitted: true,
    };

    setIncidents((prev) => [newIncident, ...prev]);
    setIncidentNotes('');
    setLastSubmittedId(newId);
  }, [telemetry, incidentCategory, incidentSeverity, incidentNotes]);

  const handleFindSafeShelterClick = useCallback(() => {
    void searchEmergencyShelters(selectedLocation, shelterQuery, true);
    setMobileSidebarOpen(true);
  }, [selectedLocation, shelterQuery, searchEmergencyShelters]);

  const handleToggleAvoidFlood = useCallback(
    (next: boolean) => {
      setAvoidFloodZones(next);
      if (selectedShelterRef.current) {
        void computeEvacuationRoute(selectedLocation, selectedShelterRef.current, next);
      }
    },
    [selectedLocation, computeEvacuationRoute],
  );

  const handleGeometryReady = useCallback(
    (
      polyLib: typeof google.maps.geometry.poly,
      encodingLib: typeof google.maps.geometry.encoding,
      polygonMap: Map<string, google.maps.Polygon>,
    ) => {
      polyLibRef.current = polyLib;
      encodingLibRef.current = encodingLib;
      polygonMapRef.current = polygonMap;
    },
    [],
  );

  const handleRouteToShelter = useCallback(
    (shelter: EmergencyShelter) => {
      void computeEvacuationRoute(selectedLocation, shelter, avoidFloodZones);
    },
    [selectedLocation, avoidFloodZones, computeEvacuationRoute],
  );

  const activeWeatherPill = miamiHeaderWeather ?? telemetry.weather;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Top Header Bar (56px fixed height) */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/95 px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen((v) => !v)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-200 lg:hidden"
            aria-label="Toggle control panel"
          >
            {mobileSidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>

          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-500/20 text-rose-400">
            <ShieldAlert className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold tracking-tight text-white sm:text-base">
              Miami Civic Hazard &amp; Safe Shelter Portal
            </h1>
            <p className="hidden truncate text-[11px] text-slate-400 sm:block">
              Disaster Flood Heatmap • Citizen Incident Reporter • Flood-Bypass Evacuation Router
            </p>
          </div>
        </div>

        {/* Live Weather Pill + Layer Toggles + Primary CTA */}
        <div className="flex shrink-0 items-center gap-2">
          {activeWeatherPill && (
            <div className="hidden items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-[11px] font-medium text-sky-200 xl:flex">
              <CloudLightning className="h-3.5 w-3.5 text-sky-400" />
              <span>Miami: {activeWeatherPill.conditionText}</span>
              {activeWeatherPill.windSpeedKmh !== null && (
                <span className="text-sky-300">• {activeWeatherPill.windSpeedKmh} km/h</span>
              )}
              {activeWeatherPill.precipitationPercent !== null && (
                <span className="text-cyan-300">
                  • {activeWeatherPill.precipitationPercent}% precip
                </span>
              )}
            </div>
          )}

          <button
            id="layer-toggle-heatmap"
            data-testid="layer-toggle-heatmap"
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            aria-pressed={showHeatmap}
            className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition sm:inline-flex ${
              showHeatmap
                ? 'border-orange-500/50 bg-orange-500/15 text-orange-200'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            Heatmap
          </button>

          <button
            id="layer-toggle-polygons"
            data-testid="layer-toggle-polygons"
            type="button"
            onClick={() => setShowPolygons((v) => !v)}
            aria-pressed={showPolygons}
            className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition sm:inline-flex ${
              showPolygons
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Flood Zones
          </button>

          <button
            id="find-shelter-btn"
            data-testid="find-shelter-btn"
            type="button"
            onClick={handleFindSafeShelterClick}
            disabled={!hasApiKey || sheltersLoading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 shadow-md transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Find Safe Shelter
          </button>
        </div>
      </header>

      {/* Main Split-Screen Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left Control Sidebar */}
        <aside
          className={`${
            mobileSidebarOpen ? 'fixed inset-y-14 left-0 z-30 flex w-full max-w-md' : 'hidden'
          } min-h-0 shrink-0 flex-col overflow-y-auto border-r border-slate-800 bg-slate-950 lg:static lg:flex lg:w-[400px]`}
        >
          {/* Mobile Layer Toggles */}
          <div className="flex gap-2 border-b border-slate-800 p-3 sm:hidden">
            <button
              type="button"
              onClick={() => setShowHeatmap((v) => !v)}
              className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                showHeatmap
                  ? 'border-orange-500/50 bg-orange-500/15 text-orange-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              Heatmap: {showHeatmap ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => setShowPolygons((v) => !v)}
              className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                showPolygons
                  ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              Flood Zones: {showPolygons ? 'On' : 'Off'}
            </button>
          </div>

          <CivicControlSidebar
            telemetry={telemetry}
            incidentCategory={incidentCategory}
            incidentSeverity={incidentSeverity}
            incidentNotes={incidentNotes}
            onIncidentCategoryChange={setIncidentCategory}
            onIncidentSeverityChange={setIncidentSeverity}
            onIncidentNotesChange={setIncidentNotes}
            onSubmitIncident={handleSubmitIncident}
            lastSubmittedId={lastSubmittedId}
            totalIncidentCount={incidents.length}
            routeSummary={routeSummary}
            routeLoading={routeLoading}
            routeError={routeError}
            avoidFloodZones={avoidFloodZones}
            onToggleAvoidFlood={handleToggleAvoidFlood}
            shelters={shelters}
            sheltersLoading={sheltersLoading}
            sheltersError={sheltersError}
            shelterQuery={shelterQuery}
            onShelterQueryChange={setShelterQuery}
            onSearchShelters={(q) => void searchEmergencyShelters(selectedLocation, q, false)}
            selectedShelterId={selectedShelterId}
            onRouteToShelter={handleRouteToShelter}
          />
        </aside>

        {/* Right Interactive Map Canvas */}
        <main className="relative min-h-[540px] min-w-0 flex-1 overflow-hidden">
          {!hasApiKey ? (
            <div className="flex h-full w-full items-center justify-center bg-slate-900 p-6">
              <div className="max-w-lg rounded-2xl border border-amber-500/40 bg-slate-950/95 p-6 shadow-2xl">
                <div className="flex items-center gap-2.5 text-amber-400">
                  <KeyRound className="h-6 w-6" />
                  <h2 className="text-base font-semibold text-white">
                    Google Maps API Key Required
                  </h2>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                  Set <code className="rounded bg-slate-800 px-1.5 py-0.5 text-sky-300">NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in{' '}
                  <code className="rounded bg-slate-800 px-1.5 py-0.5 text-sky-300">.env.local</code> and restart the server to load the interactive Miami hazard map, Places shelter search, and Routes API evacuation routing.
                </p>
                <div className="mt-4 rounded-lg border border-slate-800 bg-slate-900/90 p-3 text-xs text-slate-300">
                  <div className="font-semibold text-white">Free Prototyping Option: Maps Demo Key</div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    No credit card or billing account needed for prototyping. Sign in with a Google account to generate a free Maps Demo Key:
                  </p>
                  <a
                    href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 font-semibold text-sky-400 hover:text-sky-300"
                  >
                    Open Maps Demo Key Portal
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <MapsErrorBoundary>
              <MapsLibraryLoader
                libraries={MAPS_LIBRARIES}
                fallback={
                  <div className="flex h-full w-full items-center justify-center bg-slate-900 text-sm text-slate-300">
                    Loading Google Maps Platform libraries...
                  </div>
                }
              >
                <HazardMapCanvas
                  incidents={incidents}
                  floodZones={FLOOD_HAZARD_ZONES}
                  shelters={shelters}
                  selectedLocation={selectedLocation}
                  selectedShelterId={selectedShelterId}
                  activeRoute={routeSummary}
                  showHeatmap={showHeatmap}
                  showPolygons={showPolygons}
                  onMapClick={handleMapClick}
                  onShelterSelect={handleRouteToShelter}
                  onGeometryReady={handleGeometryReady}
                />
              </MapsLibraryLoader>
            </MapsErrorBoundary>
          )}
        </main>
      </div>
    </div>
  );
}
