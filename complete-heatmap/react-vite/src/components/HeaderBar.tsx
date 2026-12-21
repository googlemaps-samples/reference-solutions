import { Flame, Layers, Menu, Navigation, ShieldAlert, Wind, X } from 'lucide-react';
import type { WeatherConditions } from '../types/hazard';

interface HeaderBarProps {
  miamiWeather: WeatherConditions | null;
  showHeatmap: boolean;
  onToggleHeatmap: () => void;
  showPolygons: boolean;
  onTogglePolygons: () => void;
  onFindSafeShelter: () => void;
  shelterLoading: boolean;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}

export function HeaderBar({
  miamiWeather,
  showHeatmap,
  onToggleHeatmap,
  showPolygons,
  onTogglePolygons,
  onFindSafeShelter,
  shelterLoading,
  sidebarOpen,
  onToggleSidebar,
}: HeaderBarProps) {
  const weatherLabel =
    miamiWeather && miamiWeather.status === 'live'
      ? `${miamiWeather.conditionText} · ${miamiWeather.windSpeedKmh ?? '—'} km/h ${miamiWeather.windDirectionCardinal ?? ''} · ${miamiWeather.precipProbabilityPct ?? 0}% rain`
      : 'Miami-Dade Flood & Storm Monitor';

  return (
    <header className="header-bar">
      <div className="header-left">
        <button
          type="button"
          className="mobile-sidebar-toggle"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? 'Close control sidebar' : 'Open control sidebar'}
        >
          {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
        </button>

        <div className="brand-badge" aria-hidden="true">
          <ShieldAlert size={18} />
        </div>

        <div className="brand-text">
          <h1>Miami Civic Hazard &amp; Safe Shelter Portal</h1>
          <span className="brand-subtitle">Flood Heatmap · Incident Reporting · Bypass Routing</span>
        </div>
      </div>

      <div className="header-right">
        <div className="weather-status-pill" title="Live Weather API telemetry at Miami center">
          <Wind size={14} />
          <span>{weatherLabel}</span>
        </div>

        <div className="layer-toggles" role="group" aria-label="Map layer visibility">
          <button
            id="layer-toggle-heatmap"
            data-testid="layer-toggle-heatmap"
            type="button"
            className={`toggle-pill ${showHeatmap ? 'active' : ''}`}
            aria-pressed={showHeatmap}
            onClick={onToggleHeatmap}
          >
            <Flame size={14} />
            <span>Heatmap</span>
          </button>

          <button
            id="layer-toggle-polygons"
            data-testid="layer-toggle-polygons"
            type="button"
            className={`toggle-pill ${showPolygons ? 'active' : ''}`}
            aria-pressed={showPolygons}
            onClick={onTogglePolygons}
          >
            <Layers size={14} />
            <span>Flood Zones</span>
          </button>
        </div>

        <button
          id="find-shelter-btn"
          data-testid="find-shelter-btn"
          type="button"
          className="btn-primary cta-shelter"
          onClick={onFindSafeShelter}
          disabled={shelterLoading}
        >
          <Navigation size={15} />
          <span>{shelterLoading ? 'Searching...' : 'Find Safe Shelter'}</span>
        </button>
      </div>
    </header>
  );
}
