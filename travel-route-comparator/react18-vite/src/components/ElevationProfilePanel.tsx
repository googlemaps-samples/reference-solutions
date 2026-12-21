import React, { useMemo, useRef } from 'react';
import {
  Activity,
  AlertCircle,
  Bike,
  Footprints,
  Mountain,
  TrendingUp,
} from 'lucide-react';
import type {
  ElevationProfileStats,
  ElevationSamplePoint,
  TravelModeKey,
} from '../types/route';

interface ElevationProfilePanelProps {
  activeMode: TravelModeKey;
  profile: ElevationProfileStats | null;
  loading: boolean;
  error: string | null;
  hoverSample: ElevationSamplePoint | null;
  onHoverSample: (sample: ElevationSamplePoint | null) => void;
  onSwitchMode: (mode: TravelModeKey) => void;
}

const SVG_WIDTH = 800;
const SVG_HEIGHT = 112;
const PAD_TOP = 10;
const PAD_BOTTOM = 16;

function getSlopeColor(gradePercent: number): string {
  const abs = Math.abs(gradePercent);
  if (gradePercent >= 6) return '#DC2626';
  if (gradePercent >= 3) return '#D97706';
  if (abs <= 1.5) return '#0D9488';
  if (gradePercent < 0) return '#0284C7';
  return '#059669';
}

export const ElevationProfilePanel: React.FC<ElevationProfilePanelProps> = ({
  activeMode,
  profile,
  loading,
  error,
  hoverSample,
  onHoverSample,
  onSwitchMode,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const isTrailMode = activeMode === 'BICYCLE' || activeMode === 'WALK';

  const chartGeometry = useMemo(() => {
    if (!profile || profile.samples.length < 2) return null;

    const samples = profile.samples;
    const minElev = profile.minElevationFeet;
    const maxElev = profile.maxElevationFeet;
    const elevSpan = Math.max(20, maxElev - minElev);
    const drawHeight = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;

    const points = samples.map((sample, idx) => {
      const x = (idx / (samples.length - 1)) * SVG_WIDTH;
      const normalized = (sample.elevationFeet - minElev) / elevSpan;
      const y = SVG_HEIGHT - PAD_BOTTOM - normalized * drawHeight;
      return { x, y, sample };
    });

    const linePath = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');

    const areaPath = `${linePath} L ${SVG_WIDTH} ${SVG_HEIGHT - PAD_BOTTOM} L 0 ${SVG_HEIGHT - PAD_BOTTOM} Z`;

    const midElev = Math.round((minElev + maxElev) / 2);

    return {
      points,
      linePath,
      areaPath,
      minElevLabel: `${Math.round(minElev).toLocaleString()} ft`,
      midElevLabel: `${midElev.toLocaleString()} ft`,
      maxElevLabel: `${Math.round(maxElev).toLocaleString()} ft`,
      totalMilesLabel: `${(profile.totalDistanceMeters / 1609.344).toFixed(1)} mi`,
    };
  }, [profile]);

  const handlePointerUpdate = (clientX: number) => {
    if (!profile || !profile.samples.length || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const idx = Math.round(ratio * (profile.samples.length - 1));
    const target = profile.samples[idx];
    if (target) {
      onHoverSample(target);
    }
  };

  if (!isTrailMode) {
    return (
      <section
        className="elevation-panel elevation-panel--inactive"
        aria-label="Elevation Profile"
      >
        <div className="elevation-inactive-card">
          <div className="elevation-inactive-card__icon">
            <Mountain size={20} />
          </div>
          <div className="elevation-inactive-card__body">
            <h3>Trail Elevation &amp; Slope Profile</h3>
            <p>
              Elevation gain, altitude range, and interactive map-synced slope
              grades are computed via the Elevation API for{' '}
              <strong>Cycling</strong> and <strong>Walking</strong> routes.
            </p>
          </div>
          <div className="elevation-inactive-card__actions">
            <button
              type="button"
              className="btn-pill btn-pill--primary"
              onClick={() => onSwitchMode('BICYCLE')}
            >
              <Bike size={14} />
              Inspect Cycling Elevation
            </button>
            <button
              type="button"
              className="btn-pill"
              onClick={() => onSwitchMode('WALK')}
            >
              <Footprints size={14} />
              Walking Elevation
            </button>
          </div>
        </div>
      </section>
    );
  }

  const activePoint =
    hoverSample && chartGeometry
      ? chartGeometry.points[hoverSample.index] ?? null
      : null;

  return (
    <section className="elevation-panel" aria-label="Elevation Profile">
      <div className="elevation-panel__header">
        <div className="elevation-panel__title-group">
          <Mountain size={16} className="elevation-panel__icon" />
          <h2 className="elevation-panel__title">
            Elevation &amp; Slope Profile
          </h2>
          <span className="elevation-panel__tag">64 samples • Elevation API</span>
        </div>

        {profile && (
          <div className="elevation-kpis">
            <div className="elev-kpi">
              <TrendingUp size={13} />
              <span>Gain</span>
              <strong>
                +{Math.round(profile.totalGainFeet).toLocaleString()} ft
              </strong>
              <span className="elev-kpi__sub">
                (+{Math.round(profile.totalGainMeters)} m)
              </span>
            </div>
            <div className="elev-kpi">
              <span>Range</span>
              <strong>
                {Math.round(profile.minElevationFeet).toLocaleString()}–
                {Math.round(profile.maxElevationFeet).toLocaleString()} ft
              </strong>
            </div>
            <div className="elev-kpi">
              <Activity size={13} />
              <span>Max Slope</span>
              <strong>{profile.maxGradePercent.toFixed(1)}%</strong>
            </div>
          </div>
        )}

        <div
          id="elevation-hover-readout"
          data-testid="elevation-hover-readout"
          className={`elevation-hover-readout ${hoverSample ? 'is-active' : ''}`}
        >
          {hoverSample ? (
            <>
              <span>{hoverSample.distanceMiles.toFixed(1)} mi</span>
              <span className="sep">•</span>
              <strong>
                {Math.round(hoverSample.elevationFeet).toLocaleString()} ft
              </strong>
              <span className="elev-kpi__sub">
                ({Math.round(hoverSample.elevationMeters)} m)
              </span>
              <span className="sep">•</span>
              <span
                className="grade-chip"
                style={{ color: getSlopeColor(hoverSample.gradePercent) }}
              >
                {hoverSample.gradePercent >= 0 ? '+' : ''}
                {hoverSample.gradePercent.toFixed(1)}% slope
              </span>
            </>
          ) : (
            <span>Hover profile to scrub marker on map</span>
          )}
        </div>
      </div>

      <div className="elevation-panel__chart-area">
        {loading && (
          <div className="elevation-state">
            <span className="spinner" />
            <span>Sampling elevation along route...</span>
          </div>
        )}

        {!loading && error && (
          <div className="elevation-state elevation-state--error">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && chartGeometry && (
          <div className="elevation-chart-shell">
            <div className="elevation-y-axis" aria-hidden="true">
              <span>{chartGeometry.maxElevLabel}</span>
              <span>{chartGeometry.midElevLabel}</span>
              <span>{chartGeometry.minElevLabel}</span>
            </div>

            <div className="elevation-svg-wrap">
              <svg
                ref={svgRef}
                id="elevation-profile-chart"
                data-testid="elevation-profile-chart"
                className="elevation-svg"
                viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
                preserveAspectRatio="none"
                role="img"
                aria-label="Interactive elevation and slope profile chart"
                onMouseMove={(e) => handlePointerUpdate(e.clientX)}
                onPointerMove={(e) => handlePointerUpdate(e.clientX)}
                onMouseLeave={() => onHoverSample(null)}
                onPointerLeave={() => onHoverSample(null)}
              >
                <defs>
                  <linearGradient
                    id="elevAreaGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#0D9488" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#0D9488" stopOpacity="0.04" />
                  </linearGradient>
                </defs>

                {/* Horizontal reference gridlines */}
                <line
                  x1="0"
                  y1={PAD_TOP}
                  x2={SVG_WIDTH}
                  y2={PAD_TOP}
                  className="elev-gridline"
                />
                <line
                  x1="0"
                  y1={(PAD_TOP + (SVG_HEIGHT - PAD_BOTTOM)) / 2}
                  x2={SVG_WIDTH}
                  y2={(PAD_TOP + (SVG_HEIGHT - PAD_BOTTOM)) / 2}
                  className="elev-gridline"
                />
                <line
                  x1="0"
                  y1={SVG_HEIGHT - PAD_BOTTOM}
                  x2={SVG_WIDTH}
                  y2={SVG_HEIGHT - PAD_BOTTOM}
                  className="elev-gridline"
                />

                {/* Elevation area & curve */}
                <path
                  d={chartGeometry.areaPath}
                  fill="url(#elevAreaGradient)"
                />
                <path
                  d={chartGeometry.linePath}
                  fill="none"
                  stroke="#0F766E"
                  strokeWidth="2.5"
                  vectorEffect="non-scaling-stroke"
                />

                {/* Slope grade ribbon along baseline */}
                {chartGeometry.points.slice(1).map((pt, i) => {
                  const prev = chartGeometry.points[i];
                  return (
                    <line
                      key={pt.sample.index}
                      x1={prev.x}
                      y1={SVG_HEIGHT - 8}
                      x2={pt.x}
                      y2={SVG_HEIGHT - 8}
                      stroke={getSlopeColor(pt.sample.gradePercent)}
                      strokeWidth="5"
                      opacity="0.85"
                    />
                  );
                })}

                {/* Active hover crosshair */}
                {activePoint && (
                  <>
                    <line
                      x1={activePoint.x}
                      y1={PAD_TOP}
                      x2={activePoint.x}
                      y2={SVG_HEIGHT - PAD_BOTTOM}
                      stroke="#0F172A"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                      vectorEffect="non-scaling-stroke"
                    />
                    <ellipse
                      cx={activePoint.x}
                      cy={activePoint.y}
                      rx="5"
                      ry="3.6"
                      fill="#0F766E"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                  </>
                )}
              </svg>

              <div className="elevation-x-axis" aria-hidden="true">
                <span>0.0 mi</span>
                <span>
                  {(
                    Number.parseFloat(chartGeometry.totalMilesLabel) / 2
                  ).toFixed(1)}{' '}
                  mi
                </span>
                <span>{chartGeometry.totalMilesLabel}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
