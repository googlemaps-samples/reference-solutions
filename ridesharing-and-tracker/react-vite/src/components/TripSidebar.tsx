import {
  ArrowUpDown,
  Car,
  CheckCircle2,
  Clock,
  Fuel,
  Gauge,
  Leaf,
  Navigation,
  Pause,
  Play,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import {
  formatDistance,
  formatDuration,
  formatEtaCountdown,
} from '../services/rideshareApi';
import type {
  CandidateDriver,
  ComputedRouteOption,
  DriverSimulationState,
  EcoSavingsSummary,
  EmissionType,
  FareEstimate,
  FareTierId,
  ResolvedPlace,
  RouteVariant,
} from '../types/rideshare';
import { PlaceAutocompleteInput } from './PlaceAutocompleteInput';

interface TripSidebarProps {
  pickup: ResolvedPlace | null;
  dropoff: ResolvedPlace | null;
  onPickupSelect: (place: ResolvedPlace) => void;
  onDropoffSelect: (place: ResolvedPlace) => void;
  onSwapLocations: () => void;
  emissionType: EmissionType;
  onEmissionTypeChange: (next: EmissionType) => void;
  fastestRoute: ComputedRouteOption | null;
  ecoRoute: ComputedRouteOption | null;
  selectedRouteVariant: RouteVariant;
  onSelectRouteVariant: (variant: RouteVariant) => void;
  ecoSavings: EcoSavingsSummary | null;
  fares: FareEstimate[];
  selectedFareTier: FareTierId;
  onSelectFareTier: (tier: FareTierId) => void;
  candidateDrivers: CandidateDriver[];
  simulation: DriverSimulationState;
  onDispatchDriver: () => void;
  onToggleSimulation: () => void;
  isLoadingRoutes: boolean;
  routeError: string | null;
}

function formatFuelMetric(
  microliters: number | null,
  emissionType: EmissionType,
): string {
  if (microliters === null || microliters <= 0) return '—';
  const liters = microliters / 1_000_000;
  if (emissionType === 'ELECTRIC') {
    const kwh = liters * 8.9;
    return `${kwh.toFixed(1)} kWh eq.`;
  }
  const gallons = liters * 0.264172;
  return `${gallons.toFixed(2)} gal (${liters.toFixed(1)} L)`;
}

export function TripSidebar({
  pickup,
  dropoff,
  onPickupSelect,
  onDropoffSelect,
  onSwapLocations,
  emissionType,
  onEmissionTypeChange,
  fastestRoute,
  ecoRoute,
  selectedRouteVariant,
  onSelectRouteVariant,
  ecoSavings,
  fares,
  selectedFareTier,
  onSelectFareTier,
  candidateDrivers,
  simulation,
  onDispatchDriver,
  onToggleSimulation,
  isLoadingRoutes,
  routeError,
}: TripSidebarProps) {
  const isDispatched = simulation.phase !== 'idle';

  return (
    <aside className="sidebar" aria-label="Trip planning and live dispatch">
      {/* 1. Trip Planner */}
      <section className="panel-section">
        <div className="section-header-row">
          <h2 className="section-title">Trip Planner</h2>
          <button
            type="button"
            className="btn-icon-ghost"
            data-testid="swap-locations-btn"
            onClick={onSwapLocations}
            disabled={isLoadingRoutes || !pickup || !dropoff}
            title="Swap pickup and drop-off locations"
          >
            <ArrowUpDown size={14} />
            Swap
          </button>
        </div>

        <div className="autocomplete-stack">
          <PlaceAutocompleteInput
            testId="pickup-autocomplete"
            label="Pickup"
            dotTone="pickup"
            selectedPlace={pickup}
            placeholder="Search Los Angeles pickup..."
            onPlaceSelected={onPickupSelect}
          />
          <PlaceAutocompleteInput
            testId="dropoff-autocomplete"
            label="Drop-off"
            dotTone="dropoff"
            selectedPlace={dropoff}
            placeholder="Search Los Angeles drop-off..."
            onPlaceSelected={onDropoffSelect}
          />
        </div>

        {routeError && (
          <div className="inline-alert" role="alert">
            {routeError}
          </div>
        )}
      </section>

      {/* 2. Fastest vs. Eco-Friendly Route Comparison */}
      <section className="panel-section">
        <div className="section-header-row">
          <h2 className="section-title">Route Comparison</h2>
          <label className="emission-select-wrap">
            <span className="sr-only">Vehicle emission type</span>
            <select
              data-testid="emission-type-select"
              className="emission-select"
              value={emissionType}
              onChange={(e) =>
                onEmissionTypeChange(e.target.value as EmissionType)
              }
            >
              <option value="GASOLINE">Gasoline</option>
              <option value="HYBRID">Hybrid</option>
              <option value="ELECTRIC">Electric (EV)</option>
            </select>
          </label>
        </div>

        {isLoadingRoutes && !fastestRoute ? (
          <div className="skeleton-card">Computing traffic-aware &amp; eco routes...</div>
        ) : (
          <div className="route-cards-grid">
            <button
              type="button"
              data-testid="route-option-fastest"
              className={`route-card ${
                selectedRouteVariant === 'fastest' ? 'is-selected is-fastest' : ''
              }`}
              onClick={() => onSelectRouteVariant('fastest')}
              disabled={!fastestRoute}
            >
              <div className="route-card-top">
                <span className="route-card-badge badge-fastest">
                  <Gauge size={12} /> Fastest Traffic
                </span>
                <span className="route-card-duration">
                  {fastestRoute?.durationText ?? '—'}
                </span>
              </div>
              <div className="route-card-meta">
                <span>{fastestRoute?.distanceText ?? '—'}</span>
                <span>
                  <Fuel size={12} />{' '}
                  {formatFuelMetric(
                    fastestRoute?.fuelConsumptionMicroliters ?? null,
                    emissionType,
                  )}
                </span>
              </div>
              {fastestRoute &&
                fastestRoute.durationSeconds > fastestRoute.staticDurationSeconds && (
                  <div className="route-traffic-note">
                    Includes{' '}
                    {formatDuration(
                      fastestRoute.durationSeconds -
                        fastestRoute.staticDurationSeconds,
                    )}{' '}
                    live LA traffic
                  </div>
                )}
            </button>

            <button
              type="button"
              data-testid="route-option-eco"
              className={`route-card ${
                selectedRouteVariant === 'eco' ? 'is-selected is-eco' : ''
              }`}
              onClick={() => onSelectRouteVariant('eco')}
              disabled={!ecoRoute}
            >
              <div className="route-card-top">
                <span className="route-card-badge badge-eco">
                  <Leaf size={12} /> Eco-Friendly
                </span>
                <span className="route-card-duration">
                  {ecoRoute?.durationText ?? '—'}
                </span>
              </div>
              <div className="route-card-meta">
                <span>{ecoRoute?.distanceText ?? '—'}</span>
                <span>
                  <Zap size={12} />{' '}
                  {formatFuelMetric(
                    ecoRoute?.fuelConsumptionMicroliters ?? null,
                    emissionType,
                  )}
                </span>
              </div>
              {ecoRoute?.sameAsFastest && (
                <div className="route-traffic-note">
                  Fastest route is already the most fuel-efficient option
                </div>
              )}
            </button>
          </div>
        )}

        <div className="eco-savings-banner" data-testid="eco-savings-banner">
          <div className="eco-banner-icon">
            <Sparkles size={16} />
          </div>
          <div className="eco-banner-copy">
            {ecoSavings && ecoSavings.fuelSavedLiters > 0.001 ? (
              <>
                <strong>
                  Save {ecoSavings.fuelSavedPercent}%{' '}
                  {emissionType === 'ELECTRIC' ? 'energy' : 'fuel'} (
                  {emissionType === 'ELECTRIC'
                    ? `${ecoSavings.energySavedKwh.toFixed(1)} kWh`
                    : `${ecoSavings.fuelSavedLiters.toFixed(2)} L`}
                  )
                </strong>
                <span>
                  Est. {ecoSavings.co2SavedGrams} g CO2 reduced
                  {ecoSavings.timeDeltaSeconds > 30
                    ? ` · +${formatDuration(ecoSavings.timeDeltaSeconds)} travel time`
                    : ' · virtually same arrival time'}
                </span>
              </>
            ) : (
              <>
                <strong>Optimal Fuel-Efficiency Matched</strong>
                <span>
                  Current traffic-aware route already minimizes{' '}
                  {emissionType === 'ELECTRIC' ? 'battery draw' : 'fuel burn'}
                </span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* 3. Transparent Fare Estimator */}
      <section className="panel-section">
        <div className="section-header-row">
          <h2 className="section-title">Transparent Fare Estimates</h2>
          <span className="section-caption">Live distance &amp; time</span>
        </div>

        <div className="fare-list">
          {fares.map((tier) => {
            const isSelected = selectedFareTier === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                data-testid={`fare-tier-${tier.id}`}
                className={`fare-card ${isSelected ? 'is-selected' : ''} ${
                  tier.id === 'green' ? 'is-green-tier' : ''
                }`}
                onClick={() => onSelectFareTier(tier.id)}
              >
                <div className="fare-card-header">
                  <div>
                    <div className="fare-name-row">
                      <span className="fare-name">{tier.name}</span>
                      {tier.badge && (
                        <span
                          className={`fare-badge ${
                            tier.id === 'green' ? 'fare-badge-green' : ''
                          }`}
                        >
                          {tier.badge}
                        </span>
                      )}
                    </div>
                    <p className="fare-subtitle">{tier.subtitle}</p>
                  </div>
                  <div className="fare-price-col">
                    <span className="fare-price">${tier.totalUsd.toFixed(2)}</span>
                    <span className="fare-eta">{tier.etaMinutes} min away</span>
                  </div>
                </div>

                <div className="fare-breakdown">
                  <span>Base ${tier.baseFareUsd.toFixed(2)}</span>
                  <span>Dist ${tier.distanceFareUsd.toFixed(2)}</span>
                  <span>Time ${tier.timeFareUsd.toFixed(2)}</span>
                  <span>Fee ${tier.bookingFeeUsd.toFixed(2)}</span>
                </div>

                {tier.co2SavingsCallout && (
                  <div className="fare-eco-callout">
                    <Leaf size={12} /> {tier.co2SavingsCallout}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Live Driver Dispatch & ETA Tracker */}
      <section className="panel-section">
        <div className="section-header-row">
          <h2 className="section-title">Live Driver Dispatch</h2>
          <span className="section-caption">
            {candidateDrivers.length} nearby vehicles
          </span>
        </div>

        <div className="dispatch-actions">
          <button
            type="button"
            className="btn-primary"
            data-testid="dispatch-driver-btn"
            onClick={onDispatchDriver}
            disabled={isLoadingRoutes || !fastestRoute}
          >
            <Navigation size={15} />
            {isDispatched ? 'Re-dispatch Closest Driver' : 'Dispatch Closest Driver'}
          </button>

          <button
            type="button"
            className="btn-secondary"
            data-testid="toggle-simulation-btn"
            onClick={onToggleSimulation}
            disabled={!isDispatched || simulation.phase === 'completed'}
          >
            {simulation.isPaused ? <Play size={15} /> : <Pause size={15} />}
            {simulation.isPaused ? 'Resume' : 'Pause'}
          </button>
        </div>

        <div className="driver-telemetry-card" data-testid="driver-live-eta">
          {simulation.dispatchedDriver ? (
            <>
              <div className="driver-profile-row">
                <div className="driver-avatar">
                  <Car size={18} />
                </div>
                <div className="driver-meta">
                  <div className="driver-name-row">
                    <strong>{simulation.dispatchedDriver.name}</strong>
                    <span className="driver-rating">
                      <Star size={12} fill="currentColor" />{' '}
                      {simulation.dispatchedDriver.rating.toFixed(2)}
                    </span>
                  </div>
                  <span className="driver-vehicle">
                    {simulation.dispatchedDriver.vehicleModel} ·{' '}
                    <code>{simulation.dispatchedDriver.licensePlate}</code>
                  </span>
                </div>
                <span className="driver-tier-pill">
                  {simulation.dispatchedDriver.vehicleType}
                </span>
              </div>

              <div className="telemetry-metrics-grid">
                <div className="telemetry-metric">
                  <span className="metric-label">Status</span>
                  <strong className="metric-value">
                    {simulation.phase === 'approaching_pickup' &&
                      'En route to pickup'}
                    {simulation.phase === 'arrived_pickup' &&
                      'Arrived at pickup'}
                    {simulation.phase === 'en_route_dropoff' &&
                      'En route to drop-off'}
                    {simulation.phase === 'completed' && (
                      <span className="done-inline">
                        <CheckCircle2 size={13} /> Trip completed
                      </span>
                    )}
                    {simulation.phase === 'idle' && 'Matched & standing by'}
                  </strong>
                </div>
                <div className="telemetry-metric">
                  <span className="metric-label">Live ETA</span>
                  <strong className="metric-value tabular-nums">
                    <Clock size={13} />{' '}
                    {simulation.phase === 'completed'
                      ? '0s'
                      : formatEtaCountdown(simulation.remainingEtaSeconds)}
                  </strong>
                </div>
                <div className="telemetry-metric">
                  <span className="metric-label">Remaining</span>
                  <strong className="metric-value tabular-nums">
                    {simulation.phase === 'completed'
                      ? '0 ft'
                      : formatDistance(simulation.remainingDistanceMeters)}
                  </strong>
                </div>
              </div>

              <div className="progress-track" aria-hidden="true">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.min(100, simulation.progressPercent)}%` }}
                />
              </div>
            </>
          ) : (
            <div className="driver-empty-state">
              Evaluating candidate drivers via Route Matrix...
            </div>
          )}

          {candidateDrivers.length > 0 && (
            <div className="candidate-matrix-list">
              <div className="candidate-matrix-title">
                Route Matrix Pickup Proximity
              </div>
              {candidateDrivers.map((drv, idx) => (
                <div
                  key={drv.id}
                  className={`candidate-row ${
                    idx === 0 ? 'is-closest' : ''
                  }`}
                >
                  <span>
                    {idx === 0 ? '★ ' : ''}
                    {drv.name} ({drv.vehicleModel})
                  </span>
                  <span className="tabular-nums">
                    {drv.matrixDurationSeconds !== undefined
                      ? `${formatDuration(drv.matrixDurationSeconds)} · ${formatDistance(
                          drv.matrixDistanceMeters ?? 0,
                        )}`
                      : 'Calculating...'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </aside>
  );
}
