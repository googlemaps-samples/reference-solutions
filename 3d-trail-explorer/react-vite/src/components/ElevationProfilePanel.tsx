import { useMemo, useState } from 'react';
import { Activity } from 'lucide-react';
import type { ElevationSamplePoint, TrailMetrics } from '../data/trailData';

interface ElevationProfilePanelProps {
  samples: ElevationSamplePoint[];
  metrics: TrailMetrics | null;
  isLoading: boolean;
  error: string | null;
  activeSampleIndex: number | null;
  onHoverSample: (sample: ElevationSamplePoint | null) => void;
  onFocusSample: (sample: ElevationSamplePoint) => void;
}

const CHART_WIDTH = 320;
const CHART_HEIGHT = 116;
const PAD_LEFT = 34;
const PAD_RIGHT = 8;
const PAD_TOP = 10;
const PAD_BOTTOM = 18;

export function ElevationProfilePanel({
  samples,
  metrics,
  isLoading,
  error,
  activeSampleIndex,
  onHoverSample,
  onFocusSample,
}: ElevationProfilePanelProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chartGeometry = useMemo(() => {
    if (samples.length < 2 || !metrics) return null;

    const plotW = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
    const plotH = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;
    const minE = Math.floor(metrics.minElevationM - 15);
    const maxE = Math.ceil(metrics.maxElevationM + 15);
    const spanE = Math.max(maxE - minE, 1);
    const maxD = Math.max(metrics.totalDistanceKm, 0.01);

    const points = samples.map((s) => {
      const x = PAD_LEFT + (s.distanceKm / maxD) * plotW;
      const y = PAD_TOP + (1 - (s.elevationMeters - minE) / spanE) * plotH;
      return { ...s, x, y };
    });

    const linePath = points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

    const baselineY = PAD_TOP + plotH;
    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(
      1,
    )} ${baselineY} L ${points[0].x.toFixed(1)} ${baselineY} Z`;

    const midE = Math.round((minE + maxE) / 2);

    return {
      points,
      linePath,
      areaPath,
      minE,
      maxE,
      midE,
      baselineY,
      plotW,
    };
  }, [metrics, samples]);

  const displayedSample = useMemo(() => {
    const targetIdx = hoveredIdx ?? activeSampleIndex;
    if (targetIdx == null || !chartGeometry) return null;
    return chartGeometry.points[targetIdx] ?? null;
  }, [activeSampleIndex, chartGeometry, hoveredIdx]);

  const handlePointerMove = (event: React.MouseEvent<SVGSVGElement>) => {
    if (!chartGeometry) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = ((event.clientX - rect.left) / rect.width) * CHART_WIDTH;
    let nearest = chartGeometry.points[0];
    let bestDist = Infinity;

    for (const pt of chartGeometry.points) {
      const dist = Math.abs(pt.x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = pt;
      }
    }

    setHoveredIdx(nearest.index);
    onHoverSample(nearest);
  };

  const handlePointerLeave = () => {
    setHoveredIdx(null);
    onHoverSample(null);
  };

  const handleChartClick = () => {
    if (displayedSample) {
      onFocusSample(displayedSample);
    }
  };

  return (
    <section
      className="panel-card"
      data-testid="elevation-profile-panel"
      aria-label="Live Trail Elevation Profile"
    >
      <div className="panel-header">
        <h2 className="panel-title">
          <Activity size={14} color="#10b981" aria-hidden="true" />
          <span>Live Elevation Profile</span>
        </h2>
        <span className="chapter-meta">
          {samples.length > 0 ? `${samples.length} samples` : 'Elevation API'}
        </span>
      </div>

      <div className="metrics-grid" data-testid="trail-metrics-summary">
        <div className="metric-box">
          <div className="metric-label">Trail Loop</div>
          <div className="metric-value">
            {metrics
              ? `${metrics.totalDistanceKm.toFixed(2)} km (${(
                  metrics.totalDistanceKm * 0.621371
                ).toFixed(2)} mi)`
              : '—'}
          </div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Min / Max Elev</div>
          <div className="metric-value">
            {metrics
              ? `${Math.round(metrics.minElevationM)}m – ${Math.round(
                  metrics.maxElevationM,
                )}m`
              : '—'}
          </div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Total Ascent</div>
          <div className="metric-value">
            {metrics ? `+${Math.round(metrics.totalAscentM)} m` : '—'}
          </div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Total Descent</div>
          <div className="metric-value">
            {metrics ? `-${Math.round(metrics.totalDescentM)} m` : '—'}
          </div>
        </div>
      </div>

      <div className="elevation-chart-wrap" data-testid="elevation-profile-chart">
        {error ? (
          <p className="viewpoint-address">{error}</p>
        ) : !chartGeometry ? (
          <p className="viewpoint-address">
            {isLoading
              ? 'Sampling Lake Tahoe terrain elevation along trail...'
              : 'Elevation profile awaiting API response.'}
          </p>
        ) : (
          <>
            <svg
              className="elevation-svg"
              viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
              role="img"
              aria-label="Interactive trail elevation chart"
              onMouseMove={handlePointerMove}
              onMouseLeave={handlePointerLeave}
              onClick={handleChartClick}
            >
              <defs>
                <linearGradient id="tahoeElevFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(255, 0, 0, 0.42)" />
                  <stop offset="65%" stopColor="rgba(56, 189, 248, 0.16)" />
                  <stop offset="100%" stopColor="rgba(15, 23, 42, 0.02)" />
                </linearGradient>
              </defs>

              {/* Horizontal elevation reference gridlines */}
              <line
                x1={PAD_LEFT}
                y1={PAD_TOP}
                x2={CHART_WIDTH - PAD_RIGHT}
                y2={PAD_TOP}
                stroke="rgba(148,163,184,0.16)"
                strokeDasharray="3 3"
              />
              <line
                x1={PAD_LEFT}
                y1={(PAD_TOP + chartGeometry.baselineY) / 2}
                x2={CHART_WIDTH - PAD_RIGHT}
                y2={(PAD_TOP + chartGeometry.baselineY) / 2}
                stroke="rgba(148,163,184,0.14)"
                strokeDasharray="3 3"
              />
              <line
                x1={PAD_LEFT}
                y1={chartGeometry.baselineY}
                x2={CHART_WIDTH - PAD_RIGHT}
                y2={chartGeometry.baselineY}
                stroke="rgba(148,163,184,0.28)"
              />

              {/* Y-axis labels */}
              <text x={2} y={PAD_TOP + 4} fill="#94a3b8" fontSize="8.5" fontFamily="monospace">
                {chartGeometry.maxE}m
              </text>
              <text
                x={2}
                y={(PAD_TOP + chartGeometry.baselineY) / 2 + 3}
                fill="#64748b"
                fontSize="8.5"
                fontFamily="monospace"
              >
                {chartGeometry.midE}m
              </text>
              <text
                x={2}
                y={chartGeometry.baselineY + 2}
                fill="#94a3b8"
                fontSize="8.5"
                fontFamily="monospace"
              >
                {chartGeometry.minE}m
              </text>

              {/* X-axis distance labels */}
              <text
                x={PAD_LEFT}
                y={CHART_HEIGHT - 3}
                fill="#64748b"
                fontSize="8.5"
                fontFamily="monospace"
              >
                0 km
              </text>
              <text
                x={CHART_WIDTH - PAD_RIGHT}
                y={CHART_HEIGHT - 3}
                textAnchor="end"
                fill="#64748b"
                fontSize="8.5"
                fontFamily="monospace"
              >
                {metrics?.totalDistanceKm.toFixed(1)} km
              </text>

              {/* Area and Line */}
              <path d={chartGeometry.areaPath} fill="url(#tahoeElevFill)" />
              <path
                d={chartGeometry.linePath}
                fill="none"
                stroke="#ff3b30"
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Active Hover Crosshair */}
              {displayedSample && (
                <g>
                  <line
                    x1={displayedSample.x}
                    y1={PAD_TOP}
                    x2={displayedSample.x}
                    y2={chartGeometry.baselineY}
                    stroke="#38bdf8"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  <circle
                    cx={displayedSample.x}
                    cy={displayedSample.y}
                    r="4.2"
                    fill="#38bdf8"
                    stroke="#0f172a"
                    strokeWidth="1.5"
                  />
                </g>
              )}
            </svg>

            <div className="elevation-hover-bar">
              {displayedSample ? (
                <>
                  <span>
                    km {displayedSample.distanceKm.toFixed(2)} ·{' '}
                    {Math.round(displayedSample.elevationMeters)} m (
                    {Math.round(displayedSample.elevationMeters * 3.28084)} ft)
                  </span>
                  <span>Click to focus 3D view</span>
                </>
              ) : (
                <span>Hover chart to preview · Click to fly camera</span>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
