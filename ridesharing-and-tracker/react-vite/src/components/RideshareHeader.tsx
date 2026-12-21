import { Car, Leaf, Navigation, Radio } from 'lucide-react';
import type { DispatchPhase, ResolvedPlace, RouteVariant } from '../types/rideshare';

interface RideshareHeaderProps {
  pickup: ResolvedPlace | null;
  dropoff: ResolvedPlace | null;
  selectedRouteVariant: RouteVariant;
  dispatchPhase: DispatchPhase;
  hasApiKey: boolean;
}

function getDispatchLabel(phase: DispatchPhase): {
  text: string;
  tone: 'idle' | 'active' | 'arrived' | 'done';
} {
  switch (phase) {
    case 'approaching_pickup':
      return { text: 'Driver En Route to Pickup', tone: 'active' };
    case 'arrived_pickup':
      return { text: 'Driver Arrived at Pickup', tone: 'arrived' };
    case 'en_route_dropoff':
      return { text: 'Trip in Progress', tone: 'active' };
    case 'completed':
      return { text: 'Arrived at Destination', tone: 'done' };
    default:
      return { text: 'Ready to Dispatch', tone: 'idle' };
  }
}

export function RideshareHeader({
  pickup,
  dropoff,
  selectedRouteVariant,
  dispatchPhase,
  hasApiKey,
}: RideshareHeaderProps) {
  const status = getDispatchLabel(dispatchPhase);

  return (
    <header className="top-header">
      <div className="brand-group">
        <div className="brand-badge" aria-hidden="true">
          <Car size={18} />
        </div>
        <div className="brand-copy">
          <h1 className="brand-title">MetroRide LA</h1>
          <span className="brand-subtitle">
            Eco Dispatch &amp; Live Fare Estimator
          </span>
        </div>
      </div>

      <div className="header-trip-pill" title="Active Los Angeles Trip">
        <Navigation size={14} className="pill-icon" />
        <span className="pill-text">
          {pickup?.displayName ?? 'Union Station'} &rarr;{' '}
          {dropoff?.displayName ?? 'Santa Monica Pier'}
        </span>
        <span
          className={`route-mode-chip ${
            selectedRouteVariant === 'eco' ? 'is-eco' : 'is-fastest'
          }`}
        >
          {selectedRouteVariant === 'eco' ? (
            <>
              <Leaf size={12} /> Eco-Friendly
            </>
          ) : (
            'Fastest Traffic'
          )}
        </span>
      </div>

      <div className="header-status-group">
        {!hasApiKey && (
          <span className="status-badge status-warn">
            Missing VITE_GOOGLE_MAPS_API_KEY
          </span>
        )}
        <span className={`status-badge status-${status.tone}`}>
          <Radio size={13} />
          {status.text}
        </span>
      </div>
    </header>
  );
}
