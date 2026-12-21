import { CloudRain, Layers, Menu, Navigation, ShieldAlert, X } from 'lucide-react';
import type { WeatherSnapshot } from '../types/hazard';

interface HeaderBarProps {
  miamiWeather: WeatherSnapshot | null;
  showHeatmap: boolean;
  showPolygons: boolean;
  onToggleHeatmap: () => void;
  onTogglePolygons: () => void;
  onFindSafeShelter: () => void;
  findingShelter: boolean;
  mobileSidebarOpen: boolean;
  onToggleMobileSidebar: () => void;
}

export function HeaderBar({
  miamiWeather,
  showHeatmap,
  showPolygons,
  onToggleHeatmap,
  onTogglePolygons,
  onFindSafeShelter,
  findingShelter,
  mobileSidebarOpen,
  onToggleMobileSidebar,
}: HeaderBarProps) {
  const weatherLabel = miamiWeather?.available
    ? `${miamiWeather.conditionText}${miamiWeather.windSpeedKmh !== null ? ` · Wind ${Math.round(miamiWeather.windSpeedKmh)} km/h` : ''}${miamiWeather.precipProbabilityPct !== null ? ` · ${miamiWeather.precipProbabilityPct}% precip` : ''}`
    : 'Miami Flood & Storm Watch';

  return (
    <header className="civic-header">
      <div className="civic-header-left">
        <button
          type="button"
          className="mobile-drawer-btn"
          onClick={onToggleMobileSidebar}
          aria-label={mobileSidebarOpen ? 'Close control sidebar' : 'Open control sidebar'}
        >
          {mobileSidebarOpen ? <X size={18} /> : <Menu size={18} />}
        </button>

        <div className="brand-mark" aria-hidden="true">
          <ShieldAlert size={18} />
        </div>

        <div className="brand-copy">
          <h1 className="brand-title">Miami Civic Hazard &amp; Shelter Router</h1>
          <span className="brand-subtitle">Flood Monitor · Incident Telemetry · Evacuation Bypass</span>
        </div>

        <div className="weather-status-pill" title="Live Miami Weather API Conditions">
          <CloudRain size={14} />
          <span>{weatherLabel}</span>
        </div>
      </div>

      <div className="civic-header-actions">
        <div className="layer-toggle-group" role="group" aria-label="Map Layers">
          <button
            id="layer-toggle-heatmap"
            data-testid="layer-toggle-heatmap"
            type="button"
            className={`layer-pill-btn ${showHeatmap ? 'is-active' : ''}`}
            onClick={onToggleHeatmap}
            aria-pressed={showHeatmap}
          >
            <Layers size={14} />
            <span>Heatmap</span>
          </button>

          <button
            id="layer-toggle-polygons"
            data-testid="layer-toggle-polygons"
            type="button"
            className={`layer-pill-btn ${showPolygons ? 'is-active' : ''}`}
            onClick={onTogglePolygons}
            aria-pressed={showPolygons}
          >
            <ShieldAlert size={14} />
            <span>Flood Zones</span>
          </button>
        </div>

        <button
          id="find-shelter-btn"
          data-testid="find-shelter-btn"
          type="button"
          className="primary-cta-btn"
          onClick={onFindSafeShelter}
          disabled={findingShelter}
        >
          <Navigation size={15} />
          <span>{findingShelter ? 'Routing...' : 'Find Safe Shelter'}</span>
        </button>
      </div>
    </header>
  );
}
