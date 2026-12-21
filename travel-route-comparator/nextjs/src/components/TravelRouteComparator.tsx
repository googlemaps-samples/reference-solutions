'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Bike,
  Car,
  Clock,
  Footprints,
  Info,
  Leaf,
  MapPin,
  Mountain,
  Route as RouteIcon,
  ShieldAlert,
  TrainFront,
} from 'lucide-react';
import {
  MapsLibraryLoader,
  useMapsLibrary,
  type LibraryName,
} from '@googlemaps/react';
import { ElevationProfileChart } from '@/components/ElevationProfileChart';
import { MapsErrorBoundary } from '@/components/MapsErrorBoundary';
import { PlaceSearchInput } from '@/components/PlaceSearchInput';
import { RouteMapView } from '@/components/RouteMapView';
import {
  computeRoutesForMode,
  fetchElevationProfile,
  resolvePlaceByText,
} from '@/lib/route-client';
import { formatDistance, formatDuration } from '@/lib/polyline';
import type {
  ComputedRouteOption,
  ElevationProfileStats,
  ElevationSamplePoint,
  ModeComparisonSummary,
  PlaceSummary,
  RouteModifiersState,
  TravelMode,
} from '@/types/route';

const MAPS_LIBRARIES: LibraryName[] = [
  'core',
  'maps',
  'marker',
  'places',
  'routes',
  'elevation',
];

const SEED_ORIGIN_QUERY = 'Denver Union Station, Denver, CO';
const SEED_DESTINATION_QUERY = 'Chautauqua Park, Boulder, CO';

const ALL_MODES: TravelMode[] = ['DRIVE', 'BICYCLE', 'WALK', 'TRANSIT'];

const MODE_META: Record<
  TravelMode,
  { label: string; buttonId: string; shortLabel: string }
> = {
  DRIVE: { label: 'Driving', shortLabel: 'Drive', buttonId: 'mode-drive-btn' },
  BICYCLE: {
    label: 'Cycling',
    shortLabel: 'Cycle',
    buttonId: 'mode-bicycle-btn',
  },
  WALK: { label: 'Walking', shortLabel: 'Walk', buttonId: 'mode-walk-btn' },
  TRANSIT: {
    label: 'Transit',
    shortLabel: 'Transit',
    buttonId: 'mode-transit-btn',
  },
};

function ModeIcon({ mode, size = 16 }: { mode: TravelMode; size?: number }) {
  switch (mode) {
    case 'DRIVE':
      return <Car size={size} />;
    case 'BICYCLE':
      return <Bike size={size} />;
    case 'WALK':
      return <Footprints size={size} />;
    case 'TRANSIT':
      return <TrainFront size={size} />;
  }
}

function createInitialModeState(): Record<TravelMode, ModeComparisonSummary> {
  return {
    DRIVE: {
      mode: 'DRIVE',
      durationSeconds: null,
      distanceMeters: null,
      localizedDuration: '—',
      localizedDistance: '—',
      loading: false,
      error: null,
      routes: [],
    },
    BICYCLE: {
      mode: 'BICYCLE',
      durationSeconds: null,
      distanceMeters: null,
      localizedDuration: '—',
      localizedDistance: '—',
      loading: false,
      error: null,
      routes: [],
    },
    WALK: {
      mode: 'WALK',
      durationSeconds: null,
      distanceMeters: null,
      localizedDuration: '—',
      localizedDistance: '—',
      loading: false,
      error: null,
      routes: [],
    },
    TRANSIT: {
      mode: 'TRANSIT',
      durationSeconds: null,
      distanceMeters: null,
      localizedDuration: '—',
      localizedDistance: '—',
      loading: false,
      error: null,
      routes: [],
    },
  };
}

function formatRouteBadge(labels: string[], index: number): string {
  const hasDefault = labels.includes('DEFAULT_ROUTE');
  const hasEco = labels.includes('FUEL_EFFICIENT');
  if (hasDefault && hasEco) return 'Fastest & Eco';
  if (hasEco) return 'Eco-Friendly';
  if (hasDefault) return 'Recommended';
  return `Alternative ${index + 1}`;
}

function formatTollSummary(route: ComputedRouteOption): string | null {
  const prices = route.tollInfo?.estimatedPrice;
  if (!prices || prices.length === 0) return null;
  const first = prices[0];
  const units = Number(first.units ?? 0);
  const nanos = Number(first.nanos ?? 0) / 1e9;
  const amount = units + nanos;
  if (!Number.isFinite(amount) || amount <= 0) return 'Toll road';
  const currency = first.currencyCode === 'USD' ? '$' : `${first.currencyCode ?? ''} `;
  return `Est. toll ${currency}${amount.toFixed(2)}`;
}

function formatFuelSummary(microliters?: number): string | null {
  if (!microliters || !Number.isFinite(microliters) || microliters <= 0) {
    return null;
  }
  const liters = microliters / 1_000_000;
  const gallons = liters * 0.264172;
  return `~${gallons.toFixed(2)} gal (${liters.toFixed(1)} L)`;
}

function ComparatorWorkspace() {
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const elevationLib = useMapsLibrary('elevation');

  const [origin, setOrigin] = useState<PlaceSummary | null>(null);
  const [destination, setDestination] = useState<PlaceSummary | null>(null);
  const [seeding, setSeeding] = useState(true);
  const [seedError, setSeedError] = useState<string | null>(null);

  const [activeMode, setActiveMode] = useState<TravelMode>('BICYCLE');
  const [modifiers, setModifiers] = useState<RouteModifiersState>({
    avoidTolls: false,
    avoidHighways: false,
    ecoFriendly: false,
  });

  const [modeSummaries, setModeSummaries] = useState<
    Record<TravelMode, ModeComparisonSummary>
  >(createInitialModeState);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);

  const [elevationStats, setElevationStats] =
    useState<ElevationProfileStats | null>(null);
  const [elevationLoading, setElevationLoading] = useState(false);
  const [elevationError, setElevationError] = useState<string | null>(null);
  const [hoverSample, setHoverSample] = useState<ElevationSamplePoint | null>(null);

  const placesLibRef = useRef(placesLib);
  placesLibRef.current = placesLib;
  const routesLibRef = useRef(routesLib);
  routesLibRef.current = routesLib;
  const elevationLibRef = useRef(elevationLib);
  elevationLibRef.current = elevationLib;

  const seedStartedRef = useRef(false);
  const routeRequestSeqRef = useRef(0);
  const driveModifierSeqRef = useRef(0);
  const elevationSeqRef = useRef(0);

  // Seed Denver Union Station & Chautauqua Park live via Places API (New)
  useEffect(() => {
    if (seedStartedRef.current) return;
    seedStartedRef.current = true;

    let cancelled = false;
    setSeeding(true);
    setSeedError(null);

    Promise.all([
      resolvePlaceByText(SEED_ORIGIN_QUERY, placesLibRef.current),
      resolvePlaceByText(SEED_DESTINATION_QUERY, placesLibRef.current),
    ])
      .then(([resolvedOrigin, resolvedDest]) => {
        if (cancelled) return;
        setOrigin(resolvedOrigin);
        setDestination(resolvedDest);
        setSeeding(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setSeedError(
          err instanceof Error
            ? err.message
            : 'Unable to resolve seeded Denver and Boulder places.',
        );
        setSeeding(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Recompute all 4 travel modes when origin/destination coordinates change
  const originLat = origin?.location.lat ?? null;
  const originLng = origin?.location.lng ?? null;
  const destLat = destination?.location.lat ?? null;
  const destLng = destination?.location.lng ?? null;

  const modifiersRef = useRef(modifiers);
  modifiersRef.current = modifiers;

  useEffect(() => {
    if (
      originLat === null ||
      originLng === null ||
      destLat === null ||
      destLng === null
    ) {
      return;
    }

    const originPt = { lat: originLat, lng: originLng };
    const destPt = { lat: destLat, lng: destLng };
    const seq = ++routeRequestSeqRef.current;

    setSelectedRouteIndex(0);
    setHoverSample(null);
    setModeSummaries((prev) => {
      const next = { ...prev };
      for (const mode of ALL_MODES) {
        next[mode] = { ...prev[mode], loading: true, error: null };
      }
      return next;
    });

    for (const mode of ALL_MODES) {
      computeRoutesForMode(
        originPt,
        destPt,
        mode,
        modifiersRef.current,
        routesLibRef.current,
      )
        .then((routes) => {
          if (routeRequestSeqRef.current !== seq) return;
          const primary = routes[0];
          setModeSummaries((prev) => ({
            ...prev,
            [mode]: {
              mode,
              durationSeconds: primary ? primary.durationSeconds : null,
              distanceMeters: primary ? primary.distanceMeters : null,
              localizedDuration: primary
                ? primary.localizedDuration || formatDuration(primary.durationSeconds)
                : 'No route',
              localizedDistance: primary
                ? primary.localizedDistance || formatDistance(primary.distanceMeters)
                : '—',
              loading: false,
              error: primary ? null : `No ${mode.toLowerCase()} route available.`,
              routes,
            },
          }));
        })
        .catch((err) => {
          if (routeRequestSeqRef.current !== seq) return;
          setModeSummaries((prev) => ({
            ...prev,
            [mode]: {
              ...prev[mode],
              loading: false,
              error:
                err instanceof Error
                  ? err.message
                  : `Failed to compute ${mode.toLowerCase()} route.`,
              routes: [],
            },
          }));
        });
    }
  }, [originLat, originLng, destLat, destLng]);

  // Recompute DRIVE routes whenever route modifiers change (Avoid Tolls / Highways / Eco)
  const avoidTolls = modifiers.avoidTolls;
  const avoidHighways = modifiers.avoidHighways;
  const ecoFriendly = modifiers.ecoFriendly;
  const hasMountedModifiersRef = useRef(false);

  useEffect(() => {
    if (!hasMountedModifiersRef.current) {
      hasMountedModifiersRef.current = true;
      return;
    }
    if (
      originLat === null ||
      originLng === null ||
      destLat === null ||
      destLng === null
    ) {
      return;
    }

    const originPt = { lat: originLat, lng: originLng };
    const destPt = { lat: destLat, lng: destLng };
    const seq = ++driveModifierSeqRef.current;

    if (activeMode === 'DRIVE') {
      setSelectedRouteIndex(0);
    }

    setModeSummaries((prev) => ({
      ...prev,
      DRIVE: { ...prev.DRIVE, loading: true, error: null },
    }));

    computeRoutesForMode(
      originPt,
      destPt,
      'DRIVE',
      { avoidTolls, avoidHighways, ecoFriendly },
      routesLibRef.current,
    )
      .then((routes) => {
        if (driveModifierSeqRef.current !== seq) return;
        const primary = routes[0];
        setModeSummaries((prev) => ({
          ...prev,
          DRIVE: {
            mode: 'DRIVE',
            durationSeconds: primary ? primary.durationSeconds : null,
            distanceMeters: primary ? primary.distanceMeters : null,
            localizedDuration: primary
              ? primary.localizedDuration || formatDuration(primary.durationSeconds)
              : 'No route',
            localizedDistance: primary
              ? primary.localizedDistance || formatDistance(primary.distanceMeters)
              : '—',
            loading: false,
            error: primary ? null : 'No driving route matches current modifiers.',
            routes,
          },
        }));
      })
      .catch((err) => {
        if (driveModifierSeqRef.current !== seq) return;
        setModeSummaries((prev) => ({
          ...prev,
          DRIVE: {
            ...prev.DRIVE,
            loading: false,
            error:
              err instanceof Error
                ? err.message
                : 'Failed to recompute driving route.',
          },
        }));
      });
  }, [avoidTolls, avoidHighways, ecoFriendly, originLat, originLng, destLat, destLng]);

  const activeSummary = modeSummaries[activeMode];
  const activeRoutes = activeSummary.routes;
  const activeRoute = activeRoutes[selectedRouteIndex] ?? activeRoutes[0] ?? null;
  const activeRoutePolyline = activeRoute?.encodedPolyline ?? '';
  const activeRouteDistance = activeRoute?.distanceMeters ?? 0;

  // Query Elevation API for 64 samples along active Cycling or Walking route
  useEffect(() => {
    setHoverSample(null);

    if (activeMode !== 'BICYCLE' && activeMode !== 'WALK') {
      setElevationStats(null);
      setElevationError(null);
      setElevationLoading(false);
      return;
    }

    if (!activeRoute || activeRoute.path.length < 2) {
      setElevationStats(null);
      setElevationError(null);
      setElevationLoading(false);
      return;
    }

    const seq = ++elevationSeqRef.current;
    setElevationLoading(true);
    setElevationError(null);

    fetchElevationProfile(
      activeRoutePolyline,
      activeRoute.path,
      activeRouteDistance,
      elevationLibRef.current,
    )
      .then((stats) => {
        if (elevationSeqRef.current !== seq) return;
        setElevationStats(stats);
        setElevationLoading(false);
      })
      .catch((err) => {
        if (elevationSeqRef.current !== seq) return;
        setElevationError(
          err instanceof Error ? err.message : 'Unable to fetch elevation profile.',
        );
        setElevationLoading(false);
      });
  }, [activeMode, activeRoutePolyline, activeRouteDistance]);

  const handleSwapLocations = useCallback(() => {
    setOrigin((prevOrigin) => {
      setDestination(prevOrigin);
      return destination;
    });
  }, [destination]);

  const handleModeChange = useCallback((mode: TravelMode) => {
    setActiveMode(mode);
    setSelectedRouteIndex(0);
    setHoverSample(null);
  }, []);

  const handleToggleModifier = useCallback(
    (key: keyof RouteModifiersState) => {
      setModifiers((prev) => ({
        ...prev,
        [key]: !prev[key],
      }));
    },
    [],
  );

  const handleSwitchToTrailMode = useCallback(() => {
    setActiveMode('BICYCLE');
    setSelectedRouteIndex(0);
  }, []);

  const isTrailMode = activeMode === 'BICYCLE' || activeMode === 'WALK';

  const headerGainLabel = useMemo(() => {
    if (!isTrailMode || !elevationStats) return null;
    return `+${Math.round(elevationStats.totalGainMeters)} m gain`;
  }, [isTrailMode, elevationStats]);

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar-brand">
          <div className="brand-mark" aria-hidden="true">
            <Mountain size={19} />
          </div>
          <div>
            <h1>Multi-Modal Commute &amp; Elevation Tracker</h1>
            <p className="brand-subtitle">
              Denver – Boulder Front Range Corridor
            </p>
          </div>
        </div>

        <div className="top-bar-kpis">
          {activeRoute ? (
            <>
              <span className="header-kpi">
                <Clock size={14} />
                {activeRoute.localizedDuration}
              </span>
              <span className="header-kpi">
                <RouteIcon size={14} />
                {activeRoute.localizedDistance}
              </span>
            </>
          ) : (
            <span className="header-kpi">
              <Clock size={14} />
              {seeding ? 'Resolving endpoints…' : 'Computing routes…'}
            </span>
          )}

          {headerGainLabel && (
            <span className="header-kpi header-kpi--accent">
              <Mountain size={14} />
              {headerGainLabel}
            </span>
          )}

          {isTrailMode && (
            <span
              className="beta-advisory-pill"
              title="Walking and cycling directions are in beta. Always verify bike lanes, trails, and crossings on-site."
            >
              <ShieldAlert size={14} />
              Beta Trail Advisory: Verify path &amp; sidewalk conditions
            </span>
          )}
        </div>
      </header>

      <div className="workspace">
        <aside className="sidebar" aria-label="Route Controls and Comparison">
          {seedError && (
            <div className="alert-banner alert-banner--error" role="alert">
              <Info size={16} />
              <span>{seedError}</span>
            </div>
          )}

          <section className="panel-card">
            <div className="panel-section-title">
              <MapPin size={15} />
              <span>Origin &amp; Destination</span>
            </div>

            <div className="waypoints-stack">
              <PlaceSearchInput
                inputId="origin-autocomplete-input"
                label="Origin"
                badgeText="A"
                badgeVariant="origin"
                placeholder="Search origin in Denver / Boulder…"
                selectedPlace={origin}
                resolving={seeding}
                onPlaceSelect={setOrigin}
              />

              <div className="swap-row">
                <div className="swap-divider" />
                <button
                  id="swap-locations-btn"
                  type="button"
                  className="swap-btn"
                  onClick={handleSwapLocations}
                  disabled={!origin || !destination}
                  title="Swap origin and destination"
                  aria-label="Swap origin and destination"
                >
                  <ArrowUpDown size={14} />
                  Swap
                </button>
                <div className="swap-divider" />
              </div>

              <PlaceSearchInput
                inputId="destination-autocomplete-input"
                label="Destination"
                badgeText="B"
                badgeVariant="destination"
                placeholder="Search destination or trailhead…"
                selectedPlace={destination}
                resolving={seeding}
                onPlaceSelect={setDestination}
              />
            </div>
          </section>

          <section className="panel-card">
            <div className="panel-section-title">
              <Clock size={15} />
              <span>Travel Mode Comparison</span>
            </div>

            <div className="mode-grid" role="tablist" aria-label="Travel modes">
              {ALL_MODES.map((mode) => {
                const meta = MODE_META[mode];
                const summary = modeSummaries[mode];
                const isActive = activeMode === mode;

                return (
                  <button
                    key={mode}
                    id={meta.buttonId}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`mode-btn ${isActive ? 'mode-btn--active' : ''}`}
                    onClick={() => handleModeChange(mode)}
                  >
                    <div className="mode-btn-top">
                      <ModeIcon mode={mode} size={15} />
                      <span>{meta.shortLabel}</span>
                    </div>
                    <div className="mode-btn-eta">
                      {summary.loading ? '…' : summary.localizedDuration}
                    </div>
                    <div className="mode-btn-dist">
                      {summary.loading ? 'Loading' : summary.localizedDistance}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel-card">
            <div className="panel-section-title-row">
              <div className="panel-section-title">
                <Leaf size={15} />
                <span>Driving Route Preferences</span>
              </div>
              {activeMode !== 'DRIVE' && (
                <span className="panel-hint-tag">Applies to Drive</span>
              )}
            </div>

            <div className="modifiers-row">
              <button
                id="avoid-tolls-toggle"
                type="button"
                aria-pressed={modifiers.avoidTolls}
                className={`modifier-toggle ${
                  modifiers.avoidTolls ? 'modifier-toggle--active' : ''
                }`}
                onClick={() => handleToggleModifier('avoidTolls')}
              >
                Avoid Tolls
              </button>

              <button
                id="avoid-highways-toggle"
                type="button"
                aria-pressed={modifiers.avoidHighways}
                className={`modifier-toggle ${
                  modifiers.avoidHighways ? 'modifier-toggle--active' : ''
                }`}
                onClick={() => handleToggleModifier('avoidHighways')}
              >
                Avoid Highways
              </button>

              <button
                id="eco-friendly-toggle"
                type="button"
                aria-pressed={modifiers.ecoFriendly}
                className={`modifier-toggle modifier-toggle--eco ${
                  modifiers.ecoFriendly ? 'modifier-toggle--active' : ''
                }`}
                onClick={() => handleToggleModifier('ecoFriendly')}
              >
                <Leaf size={13} />
                Eco-Friendly
              </button>
            </div>

            {modifiers.ecoFriendly && (
              <p className="eco-preview-note">
                Includes Google Routes API Eco-Friendly (FUEL_EFFICIENT) reference
                route &amp; fuel estimates (Preview).
              </p>
            )}
          </section>

          <section className="panel-card panel-card--grow">
            <div className="panel-section-title-row">
              <div className="panel-section-title">
                <RouteIcon size={15} />
                <span>{MODE_META[activeMode].label} Route Options</span>
              </div>
              <span className="route-count-pill">
                {activeRoutes.length}{' '}
                {activeRoutes.length === 1 ? 'route' : 'routes'}
              </span>
            </div>

            {activeSummary.loading ? (
              <div className="routes-loading-box">
                <div className="spinner" aria-hidden="true" />
                <span>Computing {MODE_META[activeMode].label.toLowerCase()} routes…</span>
              </div>
            ) : activeSummary.error ? (
              <div className="alert-banner alert-banner--error" role="alert">
                <Info size={15} />
                <span>{activeSummary.error}</span>
              </div>
            ) : (
              <div id="route-cards-list" className="route-cards-list">
                {activeRoutes.map((route) => {
                  const isSelected = route.index === selectedRouteIndex;
                  const tollLabel = formatTollSummary(route);
                  const fuelLabel = formatFuelSummary(
                    route.fuelConsumptionMicroliters,
                  );

                  return (
                    <button
                      key={route.index}
                      id={`route-card-${route.index}`}
                      type="button"
                      className={`route-card ${isSelected ? 'route-card--selected' : ''}`}
                      onClick={() => setSelectedRouteIndex(route.index)}
                    >
                      <div className="route-card-top">
                        <span
                          className="route-color-swatch"
                          style={{ backgroundColor: route.color }}
                          aria-hidden="true"
                        />
                        <span className="route-badge">
                          {formatRouteBadge(route.routeLabels, route.index)}
                        </span>
                        <span className="route-eta">{route.localizedDuration}</span>
                      </div>

                      <div className="route-card-meta">
                        <span>{route.localizedDistance}</span>
                        {tollLabel && <span className="meta-pill meta-pill--toll">{tollLabel}</span>}
                        {fuelLabel && <span className="meta-pill meta-pill--eco">{fuelLabel}</span>}
                      </div>

                      {route.warnings.length > 0 && (
                        <p className="route-warning-text">
                          {route.warnings[0]}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </aside>

        <main className="map-column">
          <RouteMapView
            origin={origin}
            destination={destination}
            travelMode={activeMode}
            routes={activeRoutes}
            selectedRouteIndex={selectedRouteIndex}
            hoverSample={hoverSample}
            onSelectRoute={setSelectedRouteIndex}
          />

          <ElevationProfileChart
            travelMode={activeMode}
            stats={elevationStats}
            loading={elevationLoading}
            error={elevationError}
            activeRouteColor={activeRoute?.color ?? '#0284c7'}
            onHoverSample={setHoverSample}
            onSwitchToTrailMode={handleSwitchToTrailMode}
          />
        </main>
      </div>
    </div>
  );
}

export function TravelRouteComparator({
  missingApiKey,
}: {
  missingApiKey: boolean;
}) {
  if (missingApiKey) {
    return (
      <div className="missing-key-shell">
        <div className="missing-key-card">
          <Mountain size={32} className="elevation-icon" />
          <h1>Google Maps API Key Required</h1>
          <p>
            Set <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in your{' '}
            <code>.env.local</code> file to launch the Denver – Boulder
            Multi-Modal Commute Comparator &amp; Trail Elevation Tracker.
          </p>
          <p className="missing-key-sub">
            Need a free prototyping key with no billing setup? Mint a{' '}
            <a
              href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
              target="_blank"
              rel="noreferrer"
            >
              Google Maps Demo Key
            </a>{' '}
            and restart the server.
          </p>
        </div>
      </div>
    );
  }

  return (
    <MapsErrorBoundary>
      <MapsLibraryLoader
        libraries={MAPS_LIBRARIES}
        fallback={
          <div className="loader-splash">
            <div className="spinner" aria-hidden="true" />
            <span>Loading Google Maps Platform Workspace…</span>
          </div>
        }
      >
        <ComparatorWorkspace />
      </MapsLibraryLoader>
    </MapsErrorBoundary>
  );
}
