import { useState } from 'react';
import { KITCHEN_HUB, SAMPLE_CART_ITEMS, TAX_RATE } from '../config/delivery';
import type { AddressValidationSummary, RouteEvaluation } from '../types/delivery';

interface OrderReceiptCardProps {
  orderId: string;
  orderPlacedAt: string | null;
  validationSummary: AddressValidationSummary | null;
  routeEvaluation: RouteEvaluation | null;
  staticMapUrl: string;
}

export function OrderReceiptCard({
  orderId,
  orderPlacedAt,
  validationSummary,
  routeEvaluation,
  staticMapUrl,
}: OrderReceiptCardProps) {
  const [imageErrorUrl, setImageErrorUrl] = useState<string | null>(null);

  const subtotal = SAMPLE_CART_ITEMS.reduce(
    (sum, item) => sum + item.unitPriceUsd * item.quantity,
    0,
  );
  const deliveryFee = routeEvaluation?.deliveryFeeUsd ?? 0;
  const tax = subtotal * TAX_RATE;
  const total = subtotal + deliveryFee + tax;
  const hasImageError = Boolean(staticMapUrl && imageErrorUrl === staticMapUrl);

  return (
    <section
      id="order-receipt-card"
      className="card"
      aria-labelledby="receipt-heading"
    >
      <div className="card__header">
        <div>
          <span className="card__eyebrow">Step 3 · Maps Static API Summary</span>
          <h2 id="receipt-heading" className="card__title">
            Order Receipt · {orderId}
          </h2>
        </div>
        <span className="receipt-time">
          {orderPlacedAt ?? 'Checkout Preview'}
        </span>
      </div>

      <div className="receipt-route-meta">
        <div>
          <span className="verdict-label">From</span>
          <div className="receipt-address">{KITCHEN_HUB.address}</div>
        </div>
        <div>
          <span className="verdict-label">To</span>
          <div className="receipt-address">
            {validationSummary?.formattedAddress ?? 'Pending Chicago address'}
          </div>
        </div>
      </div>

      <div className="static-map-frame">
        {staticMapUrl && !hasImageError ? (
          <img
            id="static-receipt-map-img"
            className="static-map-img"
            src={staticMapUrl}
            alt={`Maps Static API route summary from ${KITCHEN_HUB.name} to ${
              validationSummary?.formattedAddress ?? 'drop-off'
            }`}
            loading="lazy"
            onError={() => setImageErrorUrl(staticMapUrl)}
          />
        ) : (
          <div id="static-receipt-map-img" className="static-map-placeholder">
            {hasImageError
              ? 'Maps Static API preview could not load (verify Maps Static API is enabled on your key).'
              : 'Route preview will appear once a valid address and route are computed.'}
          </div>
        )}
      </div>

      <ul className="receipt-items">
        {SAMPLE_CART_ITEMS.map((item) => (
          <li key={item.id} className="receipt-item">
            <div>
              <span className="receipt-item__qty">{item.quantity}×</span>{' '}
              <span className="receipt-item__name">{item.name}</span>
              <span className="receipt-item__cat">{item.category}</span>
            </div>
            <span>${(item.unitPriceUsd * item.quantity).toFixed(2)}</span>
          </li>
        ))}
      </ul>

      <div className="receipt-totals">
        <div className="receipt-total-row">
          <span>Subtotal</span>
          <span>${subtotal.toFixed(2)}</span>
        </div>
        <div className="receipt-total-row">
          <span>
            Delivery Fee{' '}
            {routeEvaluation ? `(${routeEvaluation.distanceKm.toFixed(2)} km)` : ''}
          </span>
          <span>
            {routeEvaluation?.deliveryFeeUsd != null
              ? `$${routeEvaluation.deliveryFeeUsd.toFixed(2)}`
              : '—'}
          </span>
        </div>
        <div className="receipt-total-row">
          <span>Chicago Tax (10.25%)</span>
          <span>${tax.toFixed(2)}</span>
        </div>
        <div className="receipt-total-row receipt-total-row--grand">
          <span>Total</span>
          <strong>${total.toFixed(2)}</strong>
        </div>
      </div>
    </section>
  );
}
