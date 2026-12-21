import { Clock, Navigation, Pause, Play, RotateCcw, Truck } from 'lucide-react';
import type {
  ComputedDeliveryRoute,
  CourierState,
  DeliveryTierInfo,
  ZoneEligibilityResult,
} from '../types/delivery';
import { formatCurrencyUsd, formatStageLabel } from '../utils/geo';

interface DeliveryDispatchPanelProps {
  route: ComputedDeliveryRoute | null;
  tier: DeliveryTierInfo | null;
  eligibility: ZoneEligibilityResult;
  courier: CourierState;
  isRouting: boolean;
  routeError: string | null;
  onPlaceOrder: () => void;
  onToggleCourierSimulation: () => void;
  onResetSimulation: () => void;
}

const MILESTONES = [
  { key: 'preparing', label: 'Kitchen Prep', threshold: 0 },
  { key: 'picked_up', label: 'Picked Up', threshold: 0.08 },
  { key: 'en_route', label: 'En Route', threshold: 0.25 },
  { key: 'arriving', label: 'Arriving', threshold: 0.85 },
  { key: 'delivered', label: 'Delivered', threshold: 1 },
] as const;

export function DeliveryDispatchPanel({
  route,
  tier,
  eligibility,
  courier,
  isRouting,
  routeError,
  onPlaceOrder,
  onToggleCourierSimulation,
  onResetSimulation,
}: DeliveryDispatchPanelProps) {
  const isOrderActive = courier.stage !== 'checkout';
  const progressPct = Math.round(courier.progress * 100);

  return (
    <section className="panel-card" aria-labelledby="dispatch-heading">
      <div className="card-header">
        <div className="card-title-group">
          <span className="step-badge">2</span>
          <div>
            <h2 id="dispatch-heading" className="card-title">
              Tiered Fee, ETA &amp; Live Courier
            </h2>
            <p className="card-subtitle">
              Routes API traffic-aware pricing &amp; real-time polyline dispatch
            </p>
          </div>
        </div>
      </div>

      {routeError && (
        <div className="alert alert-error" role="alert">
          <span>{routeError}</span>
        </div>
      )}

      <div data-testid="delivery-fee-eta-summary" className="fee-eta-grid">
        <div className="kpi-box">
          <span className="kpi-label">Delivery Fee</span>
          <strong className="kpi-value">
            {isRouting
              ? '…'
              : tier?.feeUsd !== null && tier?.feeUsd !== undefined
                ? formatCurrencyUsd(tier.feeUsd)
                : 'N/A'}
          </strong>
          <span className="kpi-note">{tier?.tierLabel ?? 'Awaiting route'}</span>
        </div>

        <div className="kpi-box">
          <span className="kpi-label">Road Distance</span>
          <strong className="kpi-value">
            {isRouting
              ? '…'
              : route
                ? `${route.distanceKm.toFixed(2)} km`
                : '—'}
          </strong>
          <span className="kpi-note">
            {route?.localizedDistance ?? '8.0 km max road cap'}
          </span>
        </div>

        <div className="kpi-box">
          <span className="kpi-label">Traffic ETA</span>
          <strong className="kpi-value">
            {isRouting
              ? '…'
              : route
                ? `${route.totalEtaMinutes} min`
                : '—'}
          </strong>
          <span className="kpi-note">
            {route
              ? `12 min prep + ${route.durationMinutes} min drive`
              : 'Traffic-aware'}
          </span>
        </div>
      </div>

      {route && route.steps.length > 0 && (
        <div className="route-steps-preview">
          <div className="steps-heading">
            <Navigation size={13} />
            <span>Route Corridor Preview</span>
          </div>
          <ol className="steps-list">
            {route.steps.slice(0, 3).map((step, idx) => (
              <li key={`${idx}-${step.instructions}`}>
                <span className="step-text">{step.instructions}</span>
                {step.distanceText && (
                  <span className="step-dist">{step.distanceText}</span>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="dispatch-actions">
        <button
          type="button"
          data-testid="place-order-btn"
          className="btn btn-accent"
          disabled={!eligibility.eligible || !route || isRouting}
          onClick={onPlaceOrder}
        >
          <Truck size={16} />
          {isOrderActive ? 'Re-Dispatch New Order' : 'Place Order & Dispatch Courier'}
        </button>

        <button
          type="button"
          data-testid="courier-simulation-toggle-btn"
          className="btn btn-secondary"
          disabled={!route || !eligibility.eligible}
          onClick={onToggleCourierSimulation}
        >
          {courier.isRunning ? <Pause size={15} /> : <Play size={15} />}
          {courier.isRunning
            ? 'Pause Courier'
            : courier.progress >= 1
              ? 'Replay Courier'
              : 'Resume Courier'}
        </button>

        {isOrderActive && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onResetSimulation}
            title="Reset courier to Fulton Market Kitchen Hub"
          >
            <RotateCcw size={15} />
          </button>
        )}
      </div>

      <div data-testid="courier-progress-panel" className="courier-progress-card">
        <div className="courier-status-top">
          <div className="courier-stage-pill">
            <Clock size={14} />
            <span>{formatStageLabel(courier.stage)}</span>
          </div>
          <span className="progress-pct">{progressPct}%</span>
        </div>

        <div className="progress-track" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
          <div
            className="progress-fill"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="courier-telemetry-row">
          <span>
            Remaining: <strong>{courier.remainingKm.toFixed(2)} km</strong>
          </span>
          <span>
            Live Arrival: <strong>{courier.remainingMinutes} min</strong>
          </span>
          {courier.orderNumber && (
            <span>
              Order <strong>#{courier.orderNumber}</strong>
            </span>
          )}
        </div>

        <div className="milestone-dots">
          {MILESTONES.map((m) => {
            const reached = isOrderActive && courier.progress >= m.threshold;
            return (
              <div
                key={m.key}
                className={`milestone-item ${reached ? 'milestone-active' : ''}`}
              >
                <span className="milestone-dot" />
                <span className="milestone-label">{m.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
