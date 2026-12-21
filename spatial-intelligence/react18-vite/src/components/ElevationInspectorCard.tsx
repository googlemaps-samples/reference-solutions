import { Mountain, RefreshCw } from 'lucide-react';
import type { ElevationProfile } from '../types/gis';

interface ElevationInspectorCardProps {
  profile: ElevationProfile;
  onSampleElevation: () => void;
}

export function ElevationInspectorCard({
  profile,
  onSampleElevation,
}: ElevationInspectorCardProps) {
  const samples = profile.samples;
  const minVal = profile.minMeters ?? 0;
  const maxVal = profile.maxMeters ?? 1;
  const span = Math.max(1, maxVal - minVal);

  return (
    <section
      className="panel-card"
      data-testid="elevation-inspector-card"
      aria-label="Terrain Elevation Inspector"
    >
      <div className="panel-card-header">
        <div className="panel-card-title">
          <Mountain size={16} className="title-icon" />
          <span>Terrain Elevation Inspector</span>
        </div>
        <button
          type="button"
          data-testid="sample-elevation-btn"
          className="btn-inline"
          onClick={onSampleElevation}
          disabled={profile.status === 'loading'}
        >
          <RefreshCw
            size={13}
            className={profile.status === 'loading' ? 'spin-icon' : ''}
          />
          <span>
            {profile.status === 'loading' ? 'Sampling…' : 'Sample Terrain'}
          </span>
        </button>
      </div>

      <div className="panel-subtitle">
        Scope: <strong>{profile.scopeLabel}</strong>
      </div>

      {profile.status === 'error' ? (
        <div className="inline-notice inline-notice-warn">
          {profile.errorMessage ||
            'Elevation API unavailable. Verify API key and Elevation API enablement.'}
        </div>
      ) : (
        <>
          <div className="kpi-grid-4">
            <div className="kpi-cell">
              <span className="kpi-label">Min</span>
              <span className="kpi-value">
                {profile.minMeters !== null
                  ? `${profile.minMeters.toFixed(1)} m`
                  : '—'}
              </span>
            </div>
            <div className="kpi-cell">
              <span className="kpi-label">Mean</span>
              <span className="kpi-value">
                {profile.meanMeters !== null
                  ? `${profile.meanMeters.toFixed(1)} m`
                  : '—'}
              </span>
            </div>
            <div className="kpi-cell">
              <span className="kpi-label">Max</span>
              <span className="kpi-value">
                {profile.maxMeters !== null
                  ? `${profile.maxMeters.toFixed(1)} m`
                  : '—'}
              </span>
            </div>
            <div className="kpi-cell">
              <span className="kpi-label">Res</span>
              <span className="kpi-value">
                {profile.resolutionMeters !== null
                  ? `${Math.round(profile.resolutionMeters)} m`
                  : '—'}
              </span>
            </div>
          </div>

          {samples.length > 0 && (
            <div className="elevation-chart" aria-label="Elevation profile bars">
              {samples.map((pt, idx) => {
                const normalized = (pt.elevation - minVal) / span;
                const heightPct = Math.max(18, Math.round(normalized * 100));
                return (
                  <div
                    key={`${pt.label}-${idx}`}
                    className="elevation-bar-wrap"
                    title={`${pt.label}: ${pt.elevation.toFixed(2)} m`}
                  >
                    <div
                      className="elevation-bar"
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
