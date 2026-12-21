import { DELIVERY_TIERS } from '../config/delivery';
import type {
  AddressValidationSummary,
  CourierProgress,
  RouteEvaluation,
} from '../types/delivery';

interface DeliveryDispatchCardProps {
  validationSummary: AddressValidationSummary | null;
  routeEvaluation: RouteEvaluation | null;
  courierProgress: CourierProgress;
  orderPlacedAt: string | null;
  orderId: string;
  onPlaceOrder: () => void;
  onToggleSimulation: () => void;
}

export function DeliveryDispatchCard({
  validationSummary,
  routeEvaluation,
  courierProgress,
  orderPlacedAt,
  orderId,
  onPlaceOrder,
  onToggleSimulation,
}: DeliveryDispatchCardProps) {
  const canDispatch = Boolean(
    routeEvaluation?.isEligible && validationSummary?.isDeliverableGranularity,
  );

  const progressPercent = Math.round(courierProgress.fraction * 100);

  let toggleLabel = 'Start Courier';
  if (courierProgress.status === 'en_route') {
    toggleLabel = 'Pause Courier';
  } else if (courierProgress.status === 'paused') {
    toggleLabel = 'Resume Courier';
  } else if (courierProgress.status === 'delivered') {
    toggleLabel = 'Replay Delivery';
  }

  return (
    <section className="card" aria-labelledby="dispatch-heading">
      <div className="card__header">
        <div>
          <span className="card__eyebrow">Step 2 · Routes API Pricing &amp; Live Dispatch</span>
          <h2 id="dispatch-heading" className="card__title">
            Delivery Fee, ETA &amp; Courier Tracker
          </h2>
        </div>
        <span className="pill pill--accent">
          {courierProgress.status === 'en_route'
            ? 'En Route'
            : courierProgress.status === 'delivered'
              ? 'Delivered'
              : courierProgress.status === 'paused'
                ? 'Paused'
                : 'Ready'}
        </span>
      </div>

      <div id="delivery-fee-eta-summary" className="fee-summary">
        <div className="fee-stat">
          <span className="fee-stat__label">Road Distance</span>
          <strong className="fee-stat__value">
            {routeEvaluation ? `${routeEvaluation.distanceKm.toFixed(2)} km` : '—'}
          </strong>
        </div>
        <div className="fee-stat">
          <span className="fee-stat__label">Traffic-Aware ETA</span>
          <strong className="fee-stat__value">
            {routeEvaluation ? `${routeEvaluation.etaMinutes} min` : '—'}
          </strong>
        </div>
        <div className="fee-stat">
          <span className="fee-stat__label">Tiered Delivery Fee</span>
          <strong className="fee-stat__value">
            {routeEvaluation?.deliveryFeeUsd != null
              ? `$${routeEvaluation.deliveryFeeUsd.toFixed(2)}`
              : 'Unavailable'}
          </strong>
        </div>
      </div>

      <div className="tier-list" aria-label="Tiered delivery pricing">
        {DELIVERY_TIERS.map((tier) => {
          const isActive =
            routeEvaluation?.isEligible &&
            routeEvaluation.deliveryFeeUsd === tier.feeUsd;
          return (
            <div
              key={tier.label}
              className={`tier-row ${isActive ? 'tier-row--active' : ''}`}
            >
              <span>{tier.label}</span>
              <strong>${tier.feeUsd.toFixed(2)}</strong>
            </div>
          );
        })}
      </div>

      <div className="button-row">
        <button
          id="place-order-btn"
          type="button"
          className="btn btn--primary"
          onClick={onPlaceOrder}
          disabled={!canDispatch}
        >
          {orderPlacedAt ? `Re-Dispatch ${orderId}` : 'Place Order & Dispatch'}
        </button>
        <button
          id="courier-simulation-toggle-btn"
          type="button"
          className="btn btn--secondary"
          onClick={onToggleSimulation}
          disabled={!canDispatch}
        >
          {toggleLabel}
        </button>
      </div>

      <div id="courier-progress-panel" className="courier-panel">
        <div className="courier-panel__top">
          <span>
            {courierProgress.status === 'delivered'
              ? 'Courier arrived at drop-off'
              : courierProgress.status === 'en_route'
                ? 'Courier moving along Routes API polyline'
                : courierProgress.status === 'paused'
                  ? 'Courier simulation paused'
                  : canDispatch
                    ? 'Ready to dispatch from Fulton Market'
                    : 'Delivery unavailable for current address'}
          </span>
          <strong>{progressPercent}%</strong>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="progress-track__fill"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        {canDispatch ? (
          <div className="courier-panel__meta">
            <span>
              Remaining:{' '}
              <strong>
                {(courierProgress.remainingMeters / 1000).toFixed(2)} km
              </strong>{' '}
              (~{courierProgress.remainingMinutes} min)
            </span>
            <span className="courier-step">
              Next: {courierProgress.currentInstruction}
            </span>
          </div>
        ) : null}
      </div>
    </section>
  );
}
