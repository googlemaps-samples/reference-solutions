import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  ArrowUpDown,
  Bike,
  Car,
  Compass,
  Footprints,
  Leaf,
  RefreshCw,
  Route as RouteIcon,
  ShieldAlert,
  TrainFront,
} from 'lucide-react';
import type {
  ComputedRouteOption,
  ElevationProfileStats,
  ElevationSamplePoint,
  ModeSummary,
  RoutePreferences,
  SelectedPlace,
  TravelModeKey,
} from '../types/route';
import {
  SEED_DESTINATION_QUERY,
  SEED_ORIGIN_QUERY,
  computeModeRoutes,
  fetchRouteElevationProfile,
  resolvePlaceByText,
} from '../services/routeService';
import { formatDistanceMetric } from '../utils/formatters';
import { PlaceAutocompleteField } from './PlaceAutocompleteField';
import { RouteMapView } from './RouteMapView';
import { ElevationProfilePanel } from './ElevationProfilePanel';

const ALL_MODES: {
  key: TravelModeKey;
  label: string;
  btnId: string;
  Icon: LucideIcon;
}[] = [
  { key: 'DRIVE', label: 'Driving', btnId: 'mode-drive-btn', Icon: Car },
  { key: 'BICYCLE', label: 'Cycling', btnId: 'mode-bicycle-btn', Icon: Bike },
  { key: 'WALK', label: 'Walking', btnId: 'mode-walk-btn', Icon: Footprints },
  { key: 'TRANSIT', label: 'Transit', btnId: 'mode-transit-btn', Icon: TrainFront },
];

export const RouteComparatorApp: React.FC = () => {
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const elevationLib = useMapsLibrary('elevation');

  const [origin, setOrigin] = useState<SelectedPlace | null>(null);
  const [destination, setDestination] = useState<SelectedPlace | null>(null);
  const [seedLoading, setSeedLoading] = useState<boolean>(true);
  const [seedError, setSeedError] = useState<string | null>(null);

  // Cycling is initialized as the active map & elevation mode on load
  const [activeMode, setActiveMode] = useState<TravelModeKey>('BICYCLE');
  const [preferences, setPreferences] = useState<RoutePreferences>({
    avoidTolls: false,
    avoidHighways: false,
    ecoFriendly: true,
  });

  const [routesByCacheKey, setRoutesByCacheKey] = useState<
    Record<string, ComputedRouteOption[]>
  >({});
  const [modeErrors, setModeErrors] = useState<
    Partial<Record<TravelModeKey, string>>
  >({});
  const [modeLoading, setModeLoading] = useState<
    Partial<Record<TravelModeKey, boolean>>
  >({});
  const [selectedRouteIndex, setSelectedRouteIndex] = useState<number>(0);

  const [elevationProfile, setElevationProfile] =
    useState<ElevationProfileStats | null>(null);
  const [elevationLoading, setElevationLoading] = useState<boolean>(false);
  const [elevationError, setElevationError] = useState<string | null>(null);
  const [hoverSample, setHoverSample] = useState<ElevationSamplePoint | null>(
    null
  );
  const [placeInputError, setPlaceInputError] = useState<string | null>(null);

  // StrictMode-safe in-flight and latch refs
  const seedInFlightRef = useRef<Promise<[SelectedPlace, SelectedPlace]> | null>(
    null
  );
  const seedCompletedRef = useRef<boolean>(false);

  const inFlightRoutesRef = useRef<
    Record<string, Promise<ComputedRouteOption[]>>
  >({});
  const latchedRoutesRef = useRef<Record<string, boolean>>({});

  const inFlightElevRef = useRef<{
    key: string;
    promise: Promise<ElevationProfileStats | null>;
  } | null>(null);
  const latchedElevKeyRef = useRef<string>('');

  const [retryCounter, setRetryCounter] = useState<number>(0);

  // 1. Resolve seeded Denver & Boulder endpoints live via Places API (New)
  useEffect(() => {
    if (!placesLib || seedCompletedRef.current) return;
    let cancelled = false;

    const promise =
      seedInFlightRef.current ??
      Promise.all([
        resolvePlaceByText(placesLib, SEED_ORIGIN_QUERY),
        resolvePlaceByText(placesLib, SEED_DESTINATION_QUERY),
      ]);

    seedInFlightRef.current = promise;
    setSeedLoading(true);
    setSeedError(null);

    promise
      .then(([resolvedOrigin, resolvedDest]) => {
        if (cancelled) return;
        seedCompletedRef.current = true;
        setOrigin(resolvedOrigin);
        setDestination(resolvedDest);
        setSeedLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        seedCompletedRef.current = true;
        setSeedError(
          err instanceof Error
            ? err.message
            : 'Failed to resolve seeded Denver & Boulder locations.'
        );
        setSeedLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, retryCounter]);

  const endpointsKey =
    origin && destination
      ? `${origin.location.lat.toFixed(5)},${origin.location.lng.toFixed(5)}->${destination.location.lat.toFixed(5)},${destination.location.lng.toFixed(5)}`
      : '';

  const prefsKey = `${preferences.avoidTolls ? '1' : '0'}${preferences.avoidHighways ? '1' : '0'}${preferences.ecoFriendly ? '1' : '0'}`;

  const getModeCacheKey = useCallback(
    (mode: TravelModeKey) => {
      if (!endpointsKey) return '';
      return mode === 'DRIVE'
        ? `${endpointsKey}|${mode}|${prefsKey}|r${retryCounter}`
        : `${endpointsKey}|${mode}|r${retryCounter}`;
    },
    [endpointsKey, prefsKey, retryCounter]
  );

  // 2. Compute live Routes API responses for all 4 travel modes when endpoints or driving preferences change
  const activeCacheKey = getModeCacheKey(activeMode);
  const driveCacheKey = getModeCacheKey('DRIVE');
  const bicycleCacheKey = getModeCacheKey('BICYCLE');
  const walkCacheKey = getModeCacheKey('WALK');
  const transitCacheKey = getModeCacheKey('TRANSIT');

  useEffect(() => {
    if (!routesLib || !origin || !destination || !endpointsKey) return;

    let cancelled = false;

    const fetchMode = (mode: TravelModeKey, cacheKey: string) => {
      if (!cacheKey || latchedRoutesRef.current[cacheKey]) return;

      const existing = inFlightRoutesRef.current[cacheKey];
      const promise =
        existing ??
        computeModeRoutes(
          routesLib,
          origin,
          destination,
          mode,
          preferences
        );

      inFlightRoutesRef.current[cacheKey] = promise;
      setModeLoading((prev) => ({ ...prev, [mode]: true }));
      setModeErrors((prev) => ({ ...prev, [mode]: undefined }));

      promise
        .then((computed) => {
          if (cancelled) return;
          latchedRoutesRef.current[cacheKey] = true;
          setRoutesByCacheKey((prev) => ({ ...prev, [cacheKey]: computed }));
          setModeLoading((prev) => ({ ...prev, [mode]: false }));
        })
        .catch((err) => {
          if (cancelled) return;
          latchedRoutesRef.current[cacheKey] = true;
          const msg =
            err instanceof Error
              ? err.message
              : `Unable to compute ${mode.toLowerCase()} routes.`;
          setModeErrors((prev) => ({ ...prev, [mode]: msg }));
          setModeLoading((prev) => ({ ...prev, [mode]: false }));
        });
    };

    // Prioritize active mode first, then fill remaining comparative modes
    fetchMode(activeMode, activeCacheKey);
    const modePairs: [TravelModeKey, string][] = [
      ['DRIVE', driveCacheKey],
      ['BICYCLE', bicycleCacheKey],
      ['WALK', walkCacheKey],
      ['TRANSIT', transitCacheKey],
    ];
    for (const [m, ck] of modePairs) {
      if (m !== activeMode) {
        fetchMode(m, ck);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [
    routesLib,
    endpointsKey,
    activeMode,
    activeCacheKey,
    driveCacheKey,
    bicycleCacheKey,
    walkCacheKey,
    transitCacheKey,
  ]);

  const activeRoutes = useMemo(
    () => (activeCacheKey ? routesByCacheKey[activeCacheKey] ?? [] : []),
    [activeCacheKey, routesByCacheKey]
  );

  // Reset selected route & hover marker when route list changes
  useEffect(() => {
    setSelectedRouteIndex(0);
    setHoverSample(null);
  }, [activeCacheKey]);

  const selectedRoute = activeRoutes[selectedRouteIndex] ?? activeRoutes[0] ?? null;

  // 3. Query ElevationService.getElevationAlongPath (64 samples) for active Cycling/Walking route
  const isTrailMode = activeMode === 'BICYCLE' || activeMode === 'WALK';
  const elevRequestKey =
    isTrailMode && selectedRoute && selectedRoute.path.length >= 2
      ? `${selectedRoute.id}|r${retryCounter}`
      : '';

  useEffect(() => {
    if (!isTrailMode) {
      setElevationProfile(null);
      setElevationError(null);
      setElevationLoading(false);
      setHoverSample(null);
      return;
    }

    if (!elevationLib || !selectedRoute || !elevRequestKey) return;
    if (latchedElevKeyRef.current === elevRequestKey) return;

    let cancelled = false;
    const promise =
      inFlightElevRef.current?.key === elevRequestKey
        ? inFlightElevRef.current.promise
        : fetchRouteElevationProfile(
            elevationLib,
            selectedRoute.path,
            selectedRoute.distanceMeters,
            64
          );

    inFlightElevRef.current = { key: elevRequestKey, promise };
    setElevationLoading(true);
    setElevationError(null);
    setHoverSample(null);

    promise
      .then((stats) => {
        if (cancelled) return;
        latchedElevKeyRef.current = elevRequestKey;
        setElevationProfile(stats);
        setElevationLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        latchedElevKeyRef.current = elevRequestKey;
        setElevationError(
          err instanceof Error
            ? err.message
            : 'Elevation API could not sample this path.'
        );
        setElevationLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [elevationLib, isTrailMode, elevRequestKey, selectedRoute]);

  const modeSummaries: Record<TravelModeKey, ModeSummary> = useMemo(() => {
    const build = (mode: TravelModeKey, ck: string): ModeSummary => {
      const list = ck ? routesByCacheKey[ck] : undefined;
      const first = list?.[0];
      return {
        travelMode: mode,
        durationLabel: first?.durationLabel ?? null,
        distanceLabel: first?.distanceLabel ?? null,
        loading: Boolean(modeLoading[mode]),
        error: modeErrors[mode] ?? null,
      };
    };
    return {
      DRIVE: build('DRIVE', driveCacheKey),
      BICYCLE: build('BICYCLE', bicycleCacheKey),
      WALK: build('WALK', walkCacheKey),
      TRANSIT: build('TRANSIT', transitCacheKey),
    };
  }, [
    routesByCacheKey,
    modeLoading,
    modeErrors,
    driveCacheKey,
    bicycleCacheKey,
    walkCacheKey,
    transitCacheKey,
  ]);

  const handleSwapLocations = () => {
    if (!origin && !destination) return;
    setOrigin(destination);
    setDestination(origin);
    setPlaceInputError(null);
  };

  const handleRetry = () => {
    seedCompletedRef.current = false;
    seedInFlightRef.current = null;
    latchedElevKeyRef.current = '';
    inFlightElevRef.current = null;
    setRetryCounter((c) => c + 1);
  };

  const activeError = modeErrors[activeMode];
  const isActiveLoading = Boolean(modeLoading[activeMode]) || seedLoading;

  return (
    <div className="app-shell">
      {/* Top 64px Header Bar */}
      <header className="top-header">
        <div className="top-header__brand">
          <div className="brand-icon" aria-hidden="true">
            <Compass size={20} />
          </div>
          <div>
            <div className="brand-title-row">
              <h1 className="brand-title">
                Multi-Modal Commute &amp; Elevation Tracker
              </h1>
              <span className="corridor-badge">Denver ↔ Boulder</span>
            </div>
            <p className="brand-subtitle">
              Live Routes API comparison &amp; Front Range trail slope telemetry
            </p>
          </div>
        </div>

        <div className="top-header__right">
          {selectedRoute && (
            <div className="header-kpis" aria-label="Active route metrics">
              <div className="kpi-pill">
                <span className="kpi-pill__label">ETA</span>
                <strong>{selectedRoute.durationLabel}</strong>
              </div>
              <div className="kpi-pill">
                <span className="kpi-pill__label">Distance</span>
                <strong>{selectedRoute.distanceLabel}</strong>
              </div>
              {isTrailMode && elevationProfile && (
                <div className="kpi-pill kpi-pill--elev">
                  <span className="kpi-pill__label">Gain</span>
                  <strong>
                    +{Math.round(elevationProfile.totalGainFeet).toLocaleString()} ft
                  </strong>
                </div>
              )}
            </div>
          )}

          {isTrailMode && (
            <div
              className="beta-advisory"
              role="status"
              aria-label="Trail and path beta advisory"
            >
              <ShieldAlert size={14} />
              <span>
                <strong>Beta Path Advisory:</strong> Verify local trail, bike lane,
                and crossing conditions.
              </span>
            </div>
          )}
        </div>
      </header>

      {/* Split-Screen Workspace */}
      <div className="workspace-split">
        {/* Left Scrollable Sidebar (410px) */}
        <aside className="sidebar" aria-label="Route Controls and Comparison">
          {/* Origin & Destination Section */}
          <section className="sidebar-section">
            <div className="section-header-row">
              <h2 className="section-title">Origin &amp; Destination</h2>
              <button
                id="swap-locations-btn"
                data-testid="swap-locations-btn"
                type="button"
                className="swap-btn"
                onClick={handleSwapLocations}
                disabled={!origin || !destination}
                title="Swap origin and destination"
              >
                <ArrowUpDown size={14} />
                Swap
              </button>
            </div>

            {seedError && (
              <div className="inline-alert inline-alert--error">
                <AlertTriangle size={15} />
                <span>{seedError}</span>
                <button
                  type="button"
                  className="inline-retry-btn"
                  onClick={handleRetry}
                >
                  <RefreshCw size={12} />
                  Retry
                </button>
              </div>
            )}

            {placeInputError && (
              <div className="inline-alert inline-alert--warn">
                <AlertTriangle size={15} />
                <span>{placeInputError}</span>
              </div>
            )}

            <div className="places-stack">
              <PlaceAutocompleteField
                id="origin-autocomplete-input"
                label="Origin"
                badge="A"
                badgeTone="origin"
                placeholder="Search Denver / Boulder origin..."
                selectedPlace={origin}
                onPlaceSelect={(place) => {
                  setPlaceInputError(null);
                  setOrigin(place);
                }}
                onError={setPlaceInputError}
              />

              <PlaceAutocompleteField
                id="destination-autocomplete-input"
                label="Destination"
                badge="B"
                badgeTone="destination"
                placeholder="Search Denver / Boulder destination..."
                selectedPlace={destination}
                onPlaceSelect={(place) => {
                  setPlaceInputError(null);
                  setDestination(place);
                }}
                onError={setPlaceInputError}
              />
            </div>
          </section>

          {/* Multi-Modal Selector Bar */}
          <section className="sidebar-section">
            <div className="section-header-row">
              <h2 className="section-title">Travel Mode</h2>
              <span className="section-hint">Live comparative ETAs</span>
            </div>

            <div className="mode-grid" role="tablist" aria-label="Travel modes">
              {ALL_MODES.map(({ key, label, btnId, Icon }) => {
                const summary = modeSummaries[key];
                const isSelected = activeMode === key;
                return (
                  <button
                    key={key}
                    id={btnId}
                    data-testid={btnId}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`mode-card ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => setActiveMode(key)}
                  >
                    <div className="mode-card__top">
                      <Icon size={16} />
                      <span className="mode-card__name">{label}</span>
                    </div>
                    <div className="mode-card__eta">
                      {summary.loading ? (
                        <span className="mode-eta-loading">...</span>
                      ) : summary.durationLabel ? (
                        summary.durationLabel
                      ) : summary.error ? (
                        <span className="mode-eta-unavailable">N/A</span>
                      ) : (
                        '—'
                      )}
                    </div>
                    {summary.distanceLabel && (
                      <div className="mode-card__dist">
                        {summary.distanceLabel}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Route Modifiers */}
          <section className="sidebar-section">
            <div className="section-header-row">
              <h2 className="section-title">Route Preferences</h2>
              <span className="section-hint">
                {activeMode === 'DRIVE'
                  ? 'Active on Driving'
                  : 'Applied to Driving'}
              </span>
            </div>

            <div className="modifiers-row">
              <label
                className={`modifier-chip ${preferences.avoidTolls ? 'is-active' : ''}`}
                htmlFor="avoid-tolls-toggle"
              >
                <input
                  id="avoid-tolls-toggle"
                  data-testid="avoid-tolls-toggle"
                  type="checkbox"
                  checked={preferences.avoidTolls}
                  onChange={(e) =>
                    setPreferences((prev) => ({
                      ...prev,
                      avoidTolls: e.target.checked,
                    }))
                  }
                />
                <span>Avoid Tolls</span>
              </label>

              <label
                className={`modifier-chip ${preferences.avoidHighways ? 'is-active' : ''}`}
                htmlFor="avoid-highways-toggle"
              >
                <input
                  id="avoid-highways-toggle"
                  data-testid="avoid-highways-toggle"
                  type="checkbox"
                  checked={preferences.avoidHighways}
                  onChange={(e) =>
                    setPreferences((prev) => ({
                      ...prev,
                      avoidHighways: e.target.checked,
                    }))
                  }
                />
                <span>Avoid Highways</span>
              </label>

              <label
                className={`modifier-chip modifier-chip--eco ${
                  preferences.ecoFriendly ? 'is-active' : ''
                }`}
                htmlFor="eco-friendly-toggle"
              >
                <input
                  id="eco-friendly-toggle"
                  data-testid="eco-friendly-toggle"
                  type="checkbox"
                  checked={preferences.ecoFriendly}
                  onChange={(e) =>
                    setPreferences((prev) => ({
                      ...prev,
                      ecoFriendly: e.target.checked,
                    }))
                  }
                />
                <Leaf size={13} />
                <span>Eco-Friendly</span>
              </label>
            </div>
          </section>

          {/* Comparative Route Cards */}
          <section className="sidebar-section sidebar-section--grow">
            <div className="section-header-row">
              <h2 className="section-title">
                <RouteIcon size={15} />
                Route Options
              </h2>
              <span className="section-hint">
                {activeRoutes.length > 0
                  ? `${activeRoutes.length} route${activeRoutes.length > 1 ? 's' : ''}`
                  : 'Routes API'}
              </span>
            </div>

            {isActiveLoading && activeRoutes.length === 0 && (
              <div className="route-loading-box">
                <span className="spinner" />
                <span>Computing live Routes API paths...</span>
              </div>
            )}

            {!isActiveLoading && activeError && (
              <div className="inline-alert inline-alert--error">
                <AlertTriangle size={15} />
                <span>{activeError}</span>
                <button
                  type="button"
                  className="inline-retry-btn"
                  onClick={handleRetry}
                >
                  <RefreshCw size={12} />
                  Retry
                </button>
              </div>
            )}

            {!isActiveLoading && !activeError && activeRoutes.length === 0 && (
              <div className="route-empty-box">
                No {activeMode.toLowerCase()} routes were returned for this
                origin and destination. Try another mode or location.
              </div>
            )}

            <div
              id="route-cards-list"
              data-testid="route-cards-list"
              className="route-cards-list"
            >
              {activeRoutes.map((route, idx) => {
                const isSelected = idx === selectedRouteIndex;
                return (
                  <button
                    key={route.id}
                    id={`route-card-${idx}`}
                    data-testid={`route-card-${idx}`}
                    type="button"
                    className={`route-card ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => setSelectedRouteIndex(idx)}
                  >
                    <div
                      className="route-card__swatch"
                      style={{ backgroundColor: route.color }}
                      aria-hidden="true"
                    />
                    <div className="route-card__content">
                      <div className="route-card__top">
                        <span className="route-card__label">{route.label}</span>
                        <span className="route-card__eta">
                          {route.durationLabel}
                        </span>
                      </div>

                      <div className="route-card__meta">
                        <span>{route.distanceLabel}</span>
                        <span className="sep">•</span>
                        <span>{formatDistanceMetric(route.distanceMeters)}</span>
                        {route.fuelConsumptionLiters !== null && (
                          <>
                            <span className="sep">•</span>
                            <span>
                              {route.fuelConsumptionLiters.toFixed(1)} L est.
                            </span>
                          </>
                        )}
                      </div>

                      <div className="route-card__badges">
                        {route.isEcoFriendly && (
                          <span className="route-badge route-badge--eco">
                            <Leaf size={11} />
                            {route.fuelSavingLabel || 'Eco-Friendly'}
                          </span>
                        )}
                        {route.hasTolls && (
                          <span className="route-badge route-badge--toll">
                            {route.tollLabel || 'Tolls'}
                          </span>
                        )}
                        {!route.hasTolls && activeMode === 'DRIVE' && (
                          <span className="route-badge route-badge--neutral">
                            No tolls
                          </span>
                        )}
                      </div>

                      {route.warnings.length > 0 && (
                        <div className="route-card__warning">
                          <AlertTriangle size={12} />
                          <span>{route.warnings[0]}</span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </aside>

        {/* Right Workspace: Explicit-height Map + 210px Elevation Profile */}
        <main className="main-workspace">
          <RouteMapView
            origin={origin}
            destination={destination}
            activeMode={activeMode}
            routes={activeRoutes}
            selectedRouteIndex={selectedRouteIndex}
            hoverSample={hoverSample}
            onSelectRoute={setSelectedRouteIndex}
          />

          <ElevationProfilePanel
            activeMode={activeMode}
            profile={elevationProfile}
            loading={elevationLoading}
            error={elevationError}
            hoverSample={hoverSample}
            onHoverSample={setHoverSample}
            onSwitchMode={setActiveMode}
          />
        </main>
      </div>
    </div>
  );
};
