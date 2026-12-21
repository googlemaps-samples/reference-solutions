import {
  Activity,
  Building2,
  Compass,
  MapPin,
  Mountain,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import type {
  CivicPlaceHub,
  DistrictFeature,
  ElevationProfileResult,
  ZoneAnalyticsSummary,
} from '../types/spatial';
import { formatArea, getCapacityColorHex } from '../utils/spatial';

interface AnalyticsSidebarProps {
  analytics: ZoneAnalyticsSummary;
  elevation: ElevationProfileResult;
  onSampleElevation: () => void;
  districts: DistrictFeature[];
  selectedDistrictId: string | null;
  onSelectDistrict: (districtId: string | null) => void;
  civicPlaces: CivicPlaceHub[];
  placesStatus: 'idle' | 'loading' | 'ready' | 'unavailable' | 'error';
  placesError?: string;
  selectedPlaceId: string | null;
  onSelectCivicPlace: (place: CivicPlaceHub) => void;
}

function ElevationSparkline({ elevation }: { elevation: ElevationProfileResult }) {
  const samples = elevation.samples;
  if (samples.length < 2) {
    return (
      <div className="sparkline-empty">
        Run elevation sampling to plot terrain profile
      </div>
    );
  }

  const values = samples.map((s) => s.elevationMeters);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(1, maxVal - minVal);
  const width = 312;
  const height = 52;
  const padX = 6;
  const padY = 6;

  const coords = samples.map((s, idx) => {
    const x = padX + (idx / (samples.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((s.elevationMeters - minVal) / span) * (height - padY * 2);
    return { x, y };
  });

  const linePath = coords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;

  return (
    <svg
      className="elevation-sparkline"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Terrain elevation profile sparkline"
    >
      <defs>
        <linearGradient id="elevGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.03" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#elevGrad)" />
      <path d={linePath} fill="none" stroke="#38bdf8" strokeWidth="2" />
      {coords.map((pt, idx) => (
        <circle
          key={idx}
          cx={pt.x}
          cy={pt.y}
          r={2.3}
          fill="#e0f2fe"
          stroke="#0284c7"
          strokeWidth="1"
        />
      ))}
    </svg>
  );
}

export function AnalyticsSidebar({
  analytics,
  elevation,
  onSampleElevation,
  districts,
  selectedDistrictId,
  onSelectDistrict,
  civicPlaces,
  placesStatus,
  placesError,
  selectedPlaceId,
  onSelectCivicPlace,
}: AnalyticsSidebarProps) {
  const scopeBadgeClass =
    analytics.scopeType === 'custom-zone'
      ? 'scope-pill is-custom'
      : analytics.scopeType === 'district'
        ? 'scope-pill is-district'
        : 'scope-pill is-citywide';

  return (
    <aside className="analytics-sidebar" aria-label="Spatial analytics sidebar">
      {/* 1. Zone Analytics KPI Card */}
      <section className="panel-card" data-testid="zone-analytics-panel">
        <div className="panel-header-row">
          <div className="panel-title-wrap">
            <Activity size={16} className="panel-icon text-sky" />
            <h2>Zone Analytics</h2>
          </div>
          <span className={scopeBadgeClass}>
            {analytics.scopeType === 'custom-zone'
              ? 'Custom Terra Draw'
              : analytics.scopeType === 'district'
                ? 'District Scope'
                : 'Citywide'}
          </span>
        </div>

        <div className="scope-caption">
          <strong>{analytics.scopeLabel}</strong>
          <span>{analytics.scopeSubtitle}</span>
        </div>

        <div className="kpi-grid">
          <div className="kpi-tile">
            <span className="kpi-label">Filtered Sensors</span>
            <strong className="kpi-value">
              {analytics.sensorCount.toLocaleString()}
            </strong>
          </div>
          <div className="kpi-tile">
            <span className="kpi-label">Avg Capacity Load</span>
            <strong className="kpi-value">
              {analytics.avgLoadPct.toFixed(1)}%
            </strong>
          </div>
          <div className="kpi-tile">
            <span className="kpi-label">Peak Node Load</span>
            <strong className="kpi-value">
              {analytics.peakLoadPct.toFixed(1)}%
            </strong>
          </div>
          <div className="kpi-tile">
            <span className="kpi-label">Study Area</span>
            <strong className="kpi-value">
              {formatArea(analytics.areaSqMeters)}
            </strong>
          </div>
        </div>

        <div className="kpi-footer-strip">
          <span>
            Critical Nodes (&ge;82%): <strong>{analytics.criticalCount}</strong>
          </span>
          <span>
            Total Grid Draw: <strong>{analytics.totalPowerMw.toFixed(1)} MW</strong>
          </span>
        </div>
      </section>

      {/* 2. Terrain Elevation Inspector */}
      <section className="panel-card" data-testid="elevation-inspector-card">
        <div className="panel-header-row">
          <div className="panel-title-wrap">
            <Mountain size={16} className="panel-icon text-cyan" />
            <h2>Terrain Elevation Inspector</h2>
          </div>
          <button
            type="button"
            data-testid="sample-elevation-btn"
            className="btn-compact"
            onClick={onSampleElevation}
            disabled={elevation.status === 'loading'}
          >
            <RefreshCw
              size={13}
              className={elevation.status === 'loading' ? 'spin' : ''}
            />
            <span>{elevation.status === 'loading' ? 'Sampling...' : 'Sample'}</span>
          </button>
        </div>

        <p className="panel-subnote">
          Elevation API DEM profile for <strong>{elevation.scopeLabel}</strong>
        </p>

        {elevation.status === 'ready' && elevation.meanMeters !== null ? (
          <>
            <div className="elev-metrics-row">
              <div className="elev-stat">
                <span>Min</span>
                <strong>{elevation.minMeters?.toFixed(1)} m</strong>
              </div>
              <div className="elev-stat">
                <span>Mean</span>
                <strong>{elevation.meanMeters.toFixed(1)} m</strong>
              </div>
              <div className="elev-stat">
                <span>Max</span>
                <strong>{elevation.maxMeters?.toFixed(1)} m</strong>
              </div>
              <div className="elev-stat">
                <span>Resolution</span>
                <strong>
                  {elevation.resolutionMeters
                    ? `${Math.round(elevation.resolutionMeters)} m`
                    : 'N/A'}
                </strong>
              </div>
            </div>
            <ElevationSparkline elevation={elevation} />
          </>
        ) : elevation.status === 'loading' ? (
          <div className="status-box">Querying Google ElevationService...</div>
        ) : elevation.status === 'error' ? (
          <div className="status-box is-warn">
            {elevation.errorMessage ?? 'Unable to fetch Elevation API sample.'}
          </div>
        ) : (
          <div className="status-box">
            {elevation.errorMessage ??
              'Click Sample or draw a Terra Draw zone to profile elevation.'}
          </div>
        )}
      </section>

      {/* 3. NYC District Capacity Directory */}
      <section className="panel-card" data-testid="district-selector-list">
        <div className="panel-header-row">
          <div className="panel-title-wrap">
            <Compass size={16} className="panel-icon text-emerald" />
            <h2>NYC District Capacity</h2>
          </div>
          {selectedDistrictId && (
            <button
              type="button"
              className="btn-ghost-reset"
              onClick={() => onSelectDistrict(null)}
            >
              <RotateCcw size={12} />
              <span>Citywide</span>
            </button>
          )}
        </div>

        <div className="district-list">
          {districts.map((dist) => {
            const p = dist.properties;
            const isSelected = selectedDistrictId === p.id;
            const barColor = getCapacityColorHex(p.capacityPct);
            return (
              <button
                key={p.id}
                type="button"
                data-testid={`district-item-${p.id}`}
                className={`district-item ${isSelected ? 'is-selected' : ''}`}
                onClick={() => onSelectDistrict(isSelected ? null : p.id)}
              >
                <div className="district-row-top">
                  <span className="district-code">{p.code}</span>
                  <span className="district-name">{p.name}</span>
                  <span
                    className="district-pct"
                    style={{ color: barColor }}
                  >
                    {p.capacityPct.toFixed(1)}%
                  </span>
                </div>
                <div className="district-bar-track">
                  <div
                    className="district-bar-fill"
                    style={{
                      width: `${Math.min(100, p.capacityPct)}%`,
                      backgroundColor: barColor,
                    }}
                  />
                </div>
                <div className="district-row-meta">
                  <span>{p.borough}</span>
                  <span>{p.gridLoadMw} MW</span>
                  <span>{p.substationCount} substations</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Live NYC Civic Reference Hubs (Places API New) */}
      <section className="panel-card" data-testid="live-places-panel">
        <div className="panel-header-row">
          <div className="panel-title-wrap">
            <Building2 size={16} className="panel-icon text-amber" />
            <h2>NYC Civic Reference Hubs</h2>
          </div>
          <span className="places-tag">Places API (New)</span>
        </div>

        {placesStatus === 'loading' && (
          <div className="status-box">
            Fetching live civic transit hubs via Place.searchByText...
          </div>
        )}

        {placesStatus === 'error' && (
          <div className="status-box is-warn">
            {placesError ?? 'Places search unavailable.'}
          </div>
        )}

        {placesStatus === 'unavailable' && (
          <div className="status-box">
            Configure <code>VITE_GOOGLE_MAPS_API_KEY</code> to load live NYC civic
            hubs from Places API (New).
          </div>
        )}

        {placesStatus === 'ready' && civicPlaces.length === 0 && (
          <div className="status-box">No civic hubs returned for query.</div>
        )}

        {civicPlaces.length > 0 && (
          <ul className="places-list">
            {civicPlaces.map((hub) => {
              const active = selectedPlaceId === hub.id;
              return (
                <li key={hub.id}>
                  <button
                    type="button"
                    className={`place-item ${active ? 'is-selected' : ''}`}
                    onClick={() => onSelectCivicPlace(hub)}
                  >
                    <MapPin size={15} className="place-pin-icon" />
                    <div className="place-copy">
                      <strong>{hub.displayName}</strong>
                      <span>{hub.formattedAddress}</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </aside>
  );
}
