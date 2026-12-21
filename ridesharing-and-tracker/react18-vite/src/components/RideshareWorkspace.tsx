import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  ArrowUpDown,
  Car,
  CheckCircle2,
  Clock,
  Leaf,
  Navigation,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  computeFastestAndEcoRoutes,
  computeSingleApproachRoute,
  evaluateCandidateDriversMatrix,
  searchPlaceText,
} from '../services/gmpApi';
import type {
  DispatchedDriverState,
  DualRouteComparison,
  EmissionType,
  ResolvedPlace,
  RideTierId,
  RouteOptionKind,
} from '../types/rideshare';
import {
  calculateFareEstimates,
  CANDIDATE_DRIVERS,
  computeEcoComparison,
  formatCurrency,
  formatDistanceMiles,
  formatDuration,
  microlitersToDisplay,
  SEED_DROPOFF_QUERY,
  SEED_PICKUP_QUERY,
} from '../utils/faresAndEco';
import { useDriverAnimation } from '../hooks/useDriverAnimation';
import { PlaceAutocompleteInput } from './PlaceAutocompleteInput';
import { RideshareMapCanvas } from './RideshareMapCanvas';

export function RideshareWorkspace() {
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const geometryLib = useMapsLibrary('geometry');

  const [pickup, setPickup] = useState<ResolvedPlace | null>(null);
  const [dropoff, setDropoff] = useState<ResolvedPlace | null>(null);
  const [emissionType, setEmissionType] = useState<EmissionType>('HYBRID');
  const [selectedRouteKind, setSelectedRouteKind] = useState<RouteOptionKind>('fastest');
  const [selectedTier, setSelectedTier] = useState<RideTierId>('green');

  const [routes, setRoutes] = useState<DualRouteComparison | null>(null);
  const [dispatched, setDispatched] = useState<DispatchedDriverState | null>(null);
  const [dispatchToken, setDispatchToken] = useState<number>(0);

  const [isLoadingSeed, setIsLoadingSeed] = useState<boolean>(true);
  const [isLoadingRoutes, setIsLoadingRoutes] = useState<boolean>(false);
  const [isDispatching, setIsDispatching] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // StrictMode-safe request deduplication refs
  const seedInFlightRef = useRef<{ done: boolean; promise: Promise<void> | null }>({
    done: false,
    promise: null,
  });
  const routeInFlightRef = useRef<{
    key: string;
    promise: Promise<DualRouteComparison> | null;
  }>({ key: '', promise: null });
  const lastRouteKeyRef = useRef<string>('');

  const dispatchInFlightRef = useRef<{
    key: string;
    promise: Promise<DispatchedDriverState> | null;
  }>({ key: '', promise: null });
  const lastDispatchKeyRef = useRef<string>('');

  // 1. Resolve pre-seeded Los Angeles locations on initial load
  useEffect(() => {
    if (!placesLib) return;
    if (seedInFlightRef.current.done) return;

    let cancelled = false;

    const runSeed = async () => {
      try {
        setIsLoadingSeed(true);
        setErrorBanner(null);

        if (!seedInFlightRef.current.promise) {
          seedInFlightRef.current.promise = (async () => {
            const [resolvedPickup, resolvedDropoff] = await Promise.all([
              searchPlaceText(SEED_PICKUP_QUERY, placesLib),
              searchPlaceText(SEED_DROPOFF_QUERY, placesLib),
            ]);
            if (!cancelled) {
              setPickup(resolvedPickup);
              setDropoff(resolvedDropoff);
              seedInFlightRef.current.done = true;
            }
          })();
        }

        await seedInFlightRef.current.promise;
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Failed to resolve initial Los Angeles pickup and drop-off locations.';
          setErrorBanner(msg);
          seedInFlightRef.current.promise = null;
        }
      } finally {
        if (!cancelled) {
          setIsLoadingSeed(false);
        }
      }
    };

    void runSeed();

    return () => {
      cancelled = true;
    };
  }, [placesLib]);

  // 2. Compute Fastest vs. Eco-Friendly routes whenever locations or emissionType change
  const pickupLat = pickup?.location.lat ?? null;
  const pickupLng = pickup?.location.lng ?? null;
  const dropoffLat = dropoff?.location.lat ?? null;
  const dropoffLng = dropoff?.location.lng ?? null;
  const hasGeoAndRoutes = Boolean(geometryLib && routesLib);

  const routeRequestKey =
    pickupLat != null &&
    pickupLng != null &&
    dropoffLat != null &&
    dropoffLng != null &&
    hasGeoAndRoutes
      ? `${pickupLat.toFixed(5)},${pickupLng.toFixed(5)}->${dropoffLat.toFixed(5)},${dropoffLng.toFixed(5)}|${emissionType}`
      : '';

  useEffect(() => {
    if (
      !routeRequestKey ||
      pickupLat == null ||
      pickupLng == null ||
      dropoffLat == null ||
      dropoffLng == null
    ) {
      return;
    }
    if (lastRouteKeyRef.current === routeRequestKey) return;

    let cancelled = false;

    const runRoutes = async () => {
      setIsLoadingRoutes(true);
      setErrorBanner(null);

      try {
        if (
          routeInFlightRef.current.key !== routeRequestKey ||
          !routeInFlightRef.current.promise
        ) {
          routeInFlightRef.current = {
            key: routeRequestKey,
            promise: computeFastestAndEcoRoutes(
              { lat: pickupLat, lng: pickupLng },
              { lat: dropoffLat, lng: dropoffLng },
              emissionType,
              geometryLib,
              routesLib,
            ),
          };
        }

        const comparison = await routeInFlightRef.current.promise;
        if (!cancelled) {
          lastRouteKeyRef.current = routeRequestKey;
          setRoutes(comparison);
        }
      } catch (err) {
        if (!cancelled) {
          lastRouteKeyRef.current = routeRequestKey;
          const msg = err instanceof Error ? err.message : 'Unable to compute trip routes.';
          setErrorBanner(msg);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingRoutes(false);
        }
      }
    };

    void runRoutes();

    return () => {
      cancelled = true;
    };
  }, [
    routeRequestKey,
    pickupLat,
    pickupLng,
    dropoffLat,
    dropoffLng,
    emissionType,
    geometryLib,
    routesLib,
  ]);

  // 3. Evaluate nearby candidate drivers via computeRouteMatrix and dispatch closest driver
  const triggerDispatch = useCallback(
    async (force = false) => {
      if (
        pickupLat == null ||
        pickupLng == null ||
        !geometryLib ||
        !routesLib
      ) {
        return;
      }

      const dispatchKey = `${pickupLat.toFixed(5)},${pickupLng.toFixed(5)}`;
      if (!force && lastDispatchKeyRef.current === dispatchKey) {
        return;
      }

      setIsDispatching(true);
      try {
        if (
          force ||
          dispatchInFlightRef.current.key !== dispatchKey ||
          !dispatchInFlightRef.current.promise
        ) {
          const pickupCoord = { lat: pickupLat, lng: pickupLng };
          dispatchInFlightRef.current = {
            key: dispatchKey,
            promise: (async () => {
              const matrixResults = await evaluateCandidateDriversMatrix(
                CANDIDATE_DRIVERS,
                pickupCoord,
                geometryLib,
              );
              const bestMatch = matrixResults[0];
              const driver =
                CANDIDATE_DRIVERS.find((d) => d.id === bestMatch?.driverId) ??
                CANDIDATE_DRIVERS[0];

              const approachRoute = await computeSingleApproachRoute(
                driver.startLocation,
                pickupCoord,
                geometryLib,
                routesLib,
              );

              return {
                driver,
                matrixResults,
                approachRoute,
              };
            })(),
          };
        }

        const result = await dispatchInFlightRef.current.promise;
        lastDispatchKeyRef.current = dispatchKey;
        setDispatched(result);
        setDispatchToken((t) => t + 1);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to dispatch driver.';
        setErrorBanner(msg);
      } finally {
        setIsDispatching(false);
      }
    },
    [pickupLat, pickupLng, geometryLib, routesLib],
  );

  useEffect(() => {
    if (pickupLat == null || pickupLng == null || !routes || !geometryLib || !routesLib) {
      return;
    }
    const dispatchKey = `${pickupLat.toFixed(5)},${pickupLng.toFixed(5)}`;
    if (lastDispatchKeyRef.current === dispatchKey) return;
    void triggerDispatch(false);
  }, [pickupLat, pickupLng, routes, geometryLib, routesLib, triggerDispatch]);

  const activeTripRoute = useMemo(() => {
    if (!routes) return null;
    if (routes.sameRoute) return routes.fastest;
    return selectedRouteKind === 'eco' ? routes.eco : routes.fastest;
  }, [routes, selectedRouteKind]);

  const { telemetry, togglePlayPause } = useDriverAnimation(
    dispatched?.approachRoute ?? null,
    activeTripRoute,
    dispatchToken,
  );

  const ecoSummary = useMemo(() => {
    if (!routes) return null;
    return computeEcoComparison(routes.fastest, routes.eco, emissionType, routes.sameRoute);
  }, [routes, emissionType]);

  const fareEstimates = useMemo(() => {
    if (!activeTripRoute || !ecoSummary) return [];
    return calculateFareEstimates(
      activeTripRoute.distanceMeters,
      activeTripRoute.durationSeconds,
      ecoSummary,
    );
  }, [activeTripRoute, ecoSummary]);

  const handleSwapLocations = () => {
    if (!pickup || !dropoff) return;
    const nextPickup = dropoff;
    const nextDropoff = pickup;
    lastRouteKeyRef.current = '';
    lastDispatchKeyRef.current = '';
    setPickup(nextPickup);
    setDropoff(nextDropoff);
  };

  const handleRetry = () => {
    lastRouteKeyRef.current = '';
    lastDispatchKeyRef.current = '';
    seedInFlightRef.current = { done: false, promise: null };
    setErrorBanner(null);
    if (!pickup || !dropoff) {
      setIsLoadingSeed(true);
    } else {
      void triggerDispatch(true);
    }
  };

  const statusBadgeText = useMemo(() => {
    if (isLoadingSeed) return 'Resolving LA Trip';
    if (isLoadingRoutes || isDispatching) return 'Calculating Routes';
    if (telemetry.phase === 'to_pickup') return 'Driver En Route to Pickup';
    if (telemetry.phase === 'on_trip') return 'Trip in Progress';
    if (telemetry.phase === 'arrived') return 'Arrived at Drop-off';
    return 'Ready to Dispatch';
  }, [isLoadingSeed, isLoadingRoutes, isDispatching, telemetry.phase]);

  return (
    <div className="app-shell">
      {/* 56px Top Header */}
      <header className="top-header">
        <div className="header-brand">
          <div className="brand-mark" aria-hidden="true">
            <Navigation size={18} strokeWidth={2.4} />
          </div>
          <div>
            <h1 className="brand-title">LA RidePulse</h1>
            <span className="brand-subtitle">Booking · Eco Routing · Live Dispatch</span>
          </div>
        </div>

        <div className="header-trip-summary">
          {pickup && dropoff ? (
            <span>
              <strong>{pickup.displayName}</strong>
              <span className="summary-arrow"> → </span>
              <strong>{dropoff.displayName}</strong>
              {activeTripRoute && (
                <span className="summary-metrics">
                  {' '}
                  · {activeTripRoute.distanceText} · {activeTripRoute.durationText}
                </span>
              )}
            </span>
          ) : (
            <span>Los Angeles Metro · Initializing trip...</span>
          )}
        </div>

        <div className={`dispatch-status-pill phase-${telemetry.phase}`}>
          <span className="status-dot" />
          <span>{statusBadgeText}</span>
        </div>
      </header>

      {/* Full-viewport split workspace */}
      <div className="split-workspace">
        {/* Scrollable 400px Left Control & Telemetry Sidebar */}
        <aside className="control-sidebar" aria-label="Trip controls and telemetry">
          {errorBanner && (
            <div className="error-banner" role="alert">
              <div className="error-banner-text">{errorBanner}</div>
              <button type="button" className="retry-btn" onClick={handleRetry}>
                <RefreshCw size={13} />
                Retry
              </button>
            </div>
          )}

          {/* 1. Trip Planner */}
          <section className="panel-card">
            <div className="panel-header">
              <h2 className="panel-title">Trip Planner</h2>
              <button
                type="button"
                data-testid="swap-locations-btn"
                className="icon-action-btn"
                onClick={handleSwapLocations}
                disabled={!pickup || !dropoff}
                title="Swap pickup and drop-off locations"
              >
                <ArrowUpDown size={14} />
                <span>Swap</span>
              </button>
            </div>

            <div className="trip-inputs-stack">
              <PlaceAutocompleteInput
                testId="pickup-autocomplete"
                label="Pickup"
                placeholder="Search pickup in Los Angeles"
                selectedPlace={pickup}
                seedValue="Union Station, Los Angeles"
                accentColor="#2563eb"
                onPlaceSelect={(place) => {
                  lastRouteKeyRef.current = '';
                  lastDispatchKeyRef.current = '';
                  setPickup(place);
                }}
                onSelectionError={setErrorBanner}
              />

              <PlaceAutocompleteInput
                testId="dropoff-autocomplete"
                label="Drop-off"
                placeholder="Search destination in Los Angeles"
                selectedPlace={dropoff}
                seedValue="Santa Monica Pier"
                accentColor="#059669"
                onPlaceSelect={(place) => {
                  lastRouteKeyRef.current = '';
                  setDropoff(place);
                }}
                onSelectionError={setErrorBanner}
              />
            </div>
          </section>

          {/* 2. Fastest vs. Eco-Friendly Route Comparison */}
          <section className="panel-card">
            <div className="panel-header">
              <h2 className="panel-title">Route Comparison</h2>
              <label className="emission-select-wrap">
                <span className="sr-only">Vehicle Emission Type</span>
                <select
                  data-testid="emission-type-select"
                  className="emission-select"
                  value={emissionType}
                  onChange={(e) => setEmissionType(e.target.value as EmissionType)}
                >
                  <option value="HYBRID">Hybrid Vehicle</option>
                  <option value="ELECTRIC">Electric (EV)</option>
                  <option value="GASOLINE">Gasoline</option>
                </select>
              </label>
            </div>

            <div className="route-options-grid">
              <button
                type="button"
                data-testid="route-option-fastest"
                className={`route-option-card ${selectedRouteKind === 'fastest' ? 'active-fastest' : ''}`}
                onClick={() => setSelectedRouteKind('fastest')}
                disabled={!routes}
              >
                <div className="route-card-top">
                  <span className="route-badge badge-fastest">
                    <Zap size={12} />
                    Fastest
                  </span>
                  <span className="route-eta">
                    {routes ? routes.fastest.durationText : '—'}
                  </span>
                </div>
                <div className="route-card-metrics">
                  <span>{routes ? routes.fastest.distanceText : '—'}</span>
                  <span className="dot-sep">·</span>
                  <span>
                    {routes
                      ? microlitersToDisplay(
                          routes.fastest.fuelConsumptionMicroliters,
                          emissionType,
                        )
                      : '—'}
                  </span>
                </div>
                <div className="route-card-sub">TRAFFIC_AWARE_OPTIMAL</div>
              </button>

              <button
                type="button"
                data-testid="route-option-eco"
                className={`route-option-card ${selectedRouteKind === 'eco' ? 'active-eco' : ''}`}
                onClick={() => setSelectedRouteKind('eco')}
                disabled={!routes}
              >
                <div className="route-card-top">
                  <span className="route-badge badge-eco">
                    <Leaf size={12} />
                    Eco-Friendly
                  </span>
                  <span className="route-eta">
                    {routes ? routes.eco.durationText : '—'}
                  </span>
                </div>
                <div className="route-card-metrics">
                  <span>{routes ? routes.eco.distanceText : '—'}</span>
                  <span className="dot-sep">·</span>
                  <span>
                    {routes
                      ? microlitersToDisplay(
                          routes.eco.fuelConsumptionMicroliters,
                          emissionType,
                        )
                      : '—'}
                  </span>
                </div>
                <div className="route-card-sub">FUEL_EFFICIENT</div>
              </button>
            </div>

            <div className="eco-savings-banner" data-testid="eco-savings-banner">
              <div className="eco-banner-icon" aria-hidden="true">
                <Leaf size={16} />
              </div>
              <div className="eco-banner-copy">
                <div className="eco-banner-headline">
                  {ecoSummary
                    ? ecoSummary.headline
                    : 'Computing live fuel & energy comparison...'}
                </div>
                <div className="eco-banner-detail">
                  {ecoSummary
                    ? ecoSummary.detail
                    : 'Evaluating traffic-aware fastest vs. fuel-efficient corridors.'}
                </div>
              </div>
            </div>
          </section>

          {/* 3. Transparent Fare Estimator */}
          <section className="panel-card">
            <div className="panel-header">
              <h2 className="panel-title">Fare Estimates</h2>
              <span className="panel-meta">
                {activeTripRoute
                  ? `${activeTripRoute.distanceText} · ${activeTripRoute.durationText}`
                  : 'Calculating...'}
              </span>
            </div>

            <div className="fare-tiers-stack">
              {fareEstimates.map((tier) => {
                const isSelected = selectedTier === tier.tierId;
                return (
                  <button
                    key={tier.tierId}
                    type="button"
                    data-testid={`fare-tier-${tier.tierId}`}
                    className={`fare-tier-card ${isSelected ? 'selected' : ''} ${
                      tier.tierId === 'green' ? 'tier-green' : ''
                    }`}
                    onClick={() => {
                      setSelectedTier(tier.tierId);
                      if (tier.tierId === 'green' && routes && !routes.sameRoute) {
                        setSelectedRouteKind('eco');
                      }
                    }}
                  >
                    <div className="fare-tier-main">
                      <div className="fare-tier-left">
                        <div className="fare-tier-title-row">
                          <span className="fare-tier-title">{tier.title}</span>
                          {tier.tierId === 'green' && (
                            <span className="green-pill">
                              <Sparkles size={10} />
                              Eco
                            </span>
                          )}
                        </div>
                        <div className="fare-tier-subtitle">{tier.subtitle}</div>
                      </div>
                      <div className="fare-tier-price">{formatCurrency(tier.totalFare)}</div>
                    </div>

                    {tier.ecoCallout && (
                      <div className="fare-eco-callout">{tier.ecoCallout}</div>
                    )}

                    <div className="fare-breakdown-row">
                      <span>Base {formatCurrency(tier.baseFare)}</span>
                      <span>+ Dist {formatCurrency(tier.distanceCharge)}</span>
                      <span>+ Time {formatCurrency(tier.timeCharge)}</span>
                      <span>+ Fee {formatCurrency(tier.bookingFee)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Live Driver Dispatch & ETA Tracker */}
          <section className="panel-card">
            <div className="panel-header">
              <h2 className="panel-title">Live Driver Dispatch</h2>
              <span className="panel-meta">Closest via Route Matrix</span>
            </div>

            <div className="driver-telemetry-box" data-testid="driver-live-eta">
              {dispatched ? (
                <>
                  <div className="driver-identity-row">
                    <div className="driver-avatar" aria-hidden="true">
                      <Car size={18} />
                    </div>
                    <div className="driver-info">
                      <div className="driver-name-row">
                        <strong>{dispatched.driver.name}</strong>
                        <span className="driver-rating">★ {dispatched.driver.rating.toFixed(2)}</span>
                        <span className="driver-emission-chip">
                          {dispatched.driver.emissionType}
                        </span>
                      </div>
                      <div className="driver-vehicle-line">
                        {dispatched.driver.vehicleModel} · Plate {dispatched.driver.licensePlate} ·{' '}
                        {dispatched.driver.neighborhood}
                      </div>
                    </div>
                  </div>

                  <div className="driver-eta-grid">
                    <div className="eta-metric">
                      <span className="eta-metric-label">
                        <Clock size={12} />
                        {telemetry.phase === 'to_pickup'
                          ? 'Pickup ETA'
                          : telemetry.phase === 'on_trip'
                            ? 'Drop-off ETA'
                            : 'Trip Status'}
                      </span>
                      <strong className="eta-metric-value">
                        {telemetry.phase === 'arrived'
                          ? 'Arrived'
                          : formatDuration(telemetry.remainingEtaSeconds)}
                      </strong>
                    </div>

                    <div className="eta-metric">
                      <span className="eta-metric-label">
                        <ShieldCheck size={12} />
                        Remaining Distance
                      </span>
                      <strong className="eta-metric-value">
                        {telemetry.phase === 'arrived'
                          ? '0 ft'
                          : formatDistanceMiles(telemetry.remainingDistanceMeters)}
                      </strong>
                    </div>
                  </div>

                  <div className="progress-track" aria-hidden="true">
                    <div
                      className={`progress-fill phase-${telemetry.phase}`}
                      style={{ width: `${telemetry.progressPercent}%` }}
                    />
                  </div>

                  <div className="driver-phase-caption">
                    {telemetry.phase === 'to_pickup' &&
                      `Approaching ${pickup?.displayName ?? 'pickup'} (${telemetry.progressPercent}%)`}
                    {telemetry.phase === 'on_trip' &&
                      `En route to ${dropoff?.displayName ?? 'drop-off'} via ${
                        selectedRouteKind === 'eco' && !routes?.sameRoute ? 'Eco' : 'Fastest'
                      } route (${telemetry.progressPercent}%)`}
                    {telemetry.phase === 'arrived' && (
                      <span className="arrived-msg">
                        <CheckCircle2 size={14} /> Passenger arrived safely at{' '}
                        {dropoff?.displayName ?? 'destination'}.
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <div className="driver-loading">
                  Evaluating nearby LA candidate vehicles with Route Matrix...
                </div>
              )}
            </div>

            <div className="dispatch-actions-row">
              <button
                type="button"
                data-testid="dispatch-driver-btn"
                className="primary-btn"
                onClick={() => void triggerDispatch(true)}
                disabled={!pickup || !routes || isDispatching}
              >
                <RefreshCw size={14} />
                <span>{dispatched ? 'Re-Dispatch Closest' : 'Dispatch Driver'}</span>
              </button>

              <button
                type="button"
                data-testid="toggle-simulation-btn"
                className="secondary-btn"
                onClick={togglePlayPause}
                disabled={
                  !dispatched ||
                  telemetry.phase === 'idle' ||
                  telemetry.phase === 'arrived'
                }
              >
                {telemetry.isPlaying ? (
                  <>
                    <Pause size={14} />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play size={14} />
                    <span>Resume</span>
                  </>
                )}
              </button>
            </div>
          </section>
        </aside>

        {/* Flex-1 Interactive Google Map Canvas */}
        <RideshareMapCanvas
          pickup={pickup}
          dropoff={dropoff}
          routes={routes}
          selectedRouteKind={selectedRouteKind}
          onSelectRouteKind={setSelectedRouteKind}
          candidateDrivers={CANDIDATE_DRIVERS}
          dispatched={dispatched}
          driverPosition={telemetry.position}
          driverHeading={telemetry.heading}
          simulationPhase={telemetry.phase}
        />
      </div>
    </div>
  );
}
