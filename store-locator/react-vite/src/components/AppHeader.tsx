import { Compass, Navigation } from 'lucide-react';
import type { OriginLocation, TravelModeOption } from '../types/locator';
import { OriginSearchBox } from './OriginSearchBox';

interface AppHeaderProps {
  origin: OriginLocation;
  onOriginChange: (nextOrigin: OriginLocation) => void;
  travelMode: TravelModeOption;
  onTravelModeChange: (mode: TravelModeOption) => void;
  onRouteToFastest: () => void;
  hasFastestBranch: boolean;
  isRouting: boolean;
}

export function AppHeader({
  origin,
  onOriginChange,
  travelMode,
  onTravelModeChange,
  onRouteToFastest,
  hasFastestBranch,
  isRouting,
}: AppHeaderProps) {
  return (
    <header data-testid="app-header" className="app-header">
      <div className="brand-block">
        <div className="brand-mark" aria-hidden="true">
          <Compass size={20} />
        </div>
        <div className="brand-text">
          <h1 className="brand-title">MetroPulse NYC</h1>
          <span className="brand-subtitle">
            Stores, Kiosks &amp; 24/7 ATMs
          </span>
        </div>
      </div>

      <OriginSearchBox origin={origin} onOriginChange={onOriginChange} />

      <div className="header-actions">
        <label className="travel-mode-label">
          <span className="sr-only">Travel mode</span>
          <select
            data-testid="travel-mode-select"
            className="travel-mode-select"
            aria-label="Travel mode"
            value={travelMode}
            onChange={(e) =>
              onTravelModeChange(e.target.value as TravelModeOption)
            }
          >
            <option value="DRIVE">Drive</option>
            <option value="WALK">Walk</option>
            <option value="TRANSIT">Transit</option>
          </select>
        </label>

        <button
          type="button"
          data-testid="route-fastest-button"
          className="route-fastest-btn"
          disabled={!hasFastestBranch || isRouting}
          onClick={onRouteToFastest}
        >
          <Navigation size={15} aria-hidden="true" />
          <span>{isRouting ? 'Routing...' : 'Route to Fastest'}</span>
        </button>
      </div>
    </header>
  );
}
