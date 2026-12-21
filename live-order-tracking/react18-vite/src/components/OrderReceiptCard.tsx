import { useEffect, useMemo, useState } from 'react';
import { ImageOff, Receipt, ShoppingBag } from 'lucide-react';
import {
  CHICAGO_SALES_TAX_RATE,
  KITCHEN_HUB,
} from '../constants/chicagoDelivery';
import type {
  ComputedDeliveryRoute,
  CourierState,
  DeliveryTierInfo,
  OrderBasketItem,
  ValidationVerdictSummary,
  ZoneEligibilityResult,
} from '../types/delivery';
import { buildStaticReceiptMapUrl, formatCurrencyUsd } from '../utils/geo';

interface OrderReceiptCardProps {
  apiKey: string;
  items: OrderBasketItem[];
  verdict: ValidationVerdictSummary | null;
  route: ComputedDeliveryRoute | null;
  tier: DeliveryTierInfo | null;
  eligibility: ZoneEligibilityResult;
  courier: CourierState;
}

export function OrderReceiptCard({
  apiKey,
  items,
  verdict,
  route,
  tier,
  eligibility,
  courier,
}: OrderReceiptCardProps) {
  const [imageError, setImageError] = useState(false);

  const subtotal = useMemo(
    () =>
      items.reduce((sum, item) => sum + item.quantity * item.unitPriceUsd, 0),
    [items]
  );
  const deliveryFee =
    eligibility.eligible && tier?.feeUsd !== null && tier?.feeUsd !== undefined
      ? tier.feeUsd
      : 0;
  const tax = subtotal * CHICAGO_SALES_TAX_RATE;
  const total = subtotal + deliveryFee + tax;

  const staticMapUrl = useMemo(() => {
    if (!apiKey || !verdict || !route) return null;
    return buildStaticReceiptMapUrl({
      apiKey,
      kitchen: KITCHEN_HUB.location,
      dropoff: verdict.location,
      encodedPolyline: route.encodedPolyline,
    });
  }, [apiKey, verdict, route]);

  useEffect(() => {
    setImageError(false);
  }, [staticMapUrl]);

  return (
    <section
      data-testid="order-receipt-card"
      className="panel-card receipt-card"
      aria-labelledby="receipt-heading"
    >
      <div className="card-header">
        <div className="card-title-group">
          <span className="step-badge">3</span>
          <div>
            <h2 id="receipt-heading" className="card-title">
              Order Receipt &amp; Static Route Map
            </h2>
            <p className="card-subtitle">
              {courier.orderNumber
                ? `Receipt #${courier.orderNumber} • Maps Static API Summary`
                : 'Preview Receipt • Maps Static API Summary'}
            </p>
          </div>
        </div>
        <Receipt size={18} className="receipt-icon" />
      </div>

      <div className="static-map-frame">
        {staticMapUrl && !imageError ? (
          <img
            data-testid="static-receipt-map-img"
            src={staticMapUrl}
            alt={`Static delivery route map from Fulton Market Kitchen to ${verdict?.formattedAddress ?? 'customer drop-off'}`}
            className="static-map-img"
            loading="lazy"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="static-map-fallback">
            <ImageOff size={18} />
            <span>
              {imageError
                ? 'Maps Static API image unavailable (ensure Maps Static API is enabled for your API key).'
                : 'Validate an address to render the Maps Static API route summary.'}
            </span>
          </div>
        )}
        {route && verdict && (
          <div className="static-map-caption">
            <span>K: Fulton Market</span>
            <span>→</span>
            <span>D: {route.distanceKm.toFixed(2)} km</span>
          </div>
        )}
      </div>

      <div className="receipt-items">
        <div className="receipt-section-label">
          <ShoppingBag size={13} />
          <span>Chicago Kitchen &amp; Grocery Basket</span>
        </div>
        <ul className="item-list">
          {items.map((item) => (
            <li key={item.id} className="item-row">
              <div className="item-main">
                <span className="item-qty">{item.quantity}×</span>
                <span className="item-name">{item.name}</span>
                <span className="item-cat">{item.category}</span>
              </div>
              <span className="item-price">
                {formatCurrencyUsd(item.quantity * item.unitPriceUsd)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="receipt-totals">
        <div className="total-row">
          <span>Basket Subtotal</span>
          <span>{formatCurrencyUsd(subtotal)}</span>
        </div>
        <div className="total-row">
          <span>
            Delivery Fee {tier && eligibility.eligible ? `(${tier.tierLabel.split(':')[0]})` : ''}
          </span>
          <span>
            {eligibility.eligible && tier?.feeUsd !== null && tier?.feeUsd !== undefined
              ? formatCurrencyUsd(deliveryFee)
              : 'Ineligible'}
          </span>
        </div>
        <div className="total-row">
          <span>Chicago Tax (10.25%)</span>
          <span>{formatCurrencyUsd(tax)}</span>
        </div>
        <div className="total-row total-grand">
          <span>Total</span>
          <span>{formatCurrencyUsd(total)}</span>
        </div>
      </div>

      {verdict && (
        <div className="receipt-address-footer">
          <span className="footer-label">Drop-Off:</span>
          <span className="footer-value">{verdict.formattedAddress}</span>
        </div>
      )}
    </section>
  );
}
