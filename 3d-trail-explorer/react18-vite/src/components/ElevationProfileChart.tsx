import React, { useMemo, useState } from 'react';
import { Activity, ArrowDownRight, ArrowUpRight, Mountain } from 'lucide-react';
import { metersToFeet, metersToMiles } from '../data/tahoeTrail';
import type { ElevationSample, TrailMetrics } from '../types/trail';

interface ElevationProfileChartProps {
  samples: ElevationSample[];
  metrics: TrailMetrics;
  isLoading: boolean;
  error: string | null;
  activeSampleIndex: number | null;
  onHoverSample: (sample: ElevationSample | null) => void;
  onSelectSample: (sample: ElevationSample) => void;
}

const CHART_WIDTH = 336;
const CHART_HEIGHT = 128;
const PADDING = { top: 14, right: 10, bottom: 22, left: 40 };

export const ElevationProfileChart: React.FC<ElevationProfileChartProps> = ({
  samples,
  metrics,
  isLoading,
  error,
  activeSampleIndex,
  onHoverSample,
  onSelectSample
}) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const chartGeometry = useMemo(() => {
    if (samples.length < 2) {
      return null;
    }

    const innerWidth = CHART_WIDTH - PADDING.left - PADDING.right;
    const innerHeight = CHART_HEIGHT - PADDING.top - PADDING.bottom;
    const minElev = metrics.minElevationMeters;
    const maxElev = metrics.maxElevationMeters;
    const elevRange = Math.max(20, maxElev - minElev);
    const maxDist = Math.max(1, samples[samples.length - 1].distanceMeters);

    const points = samples.map((sample) => {
      const x = PADDING.left + (sample.distanceMeters / maxDist) * innerWidth;
      const y =
        PADDING.top +
        innerHeight -
        ((sample.elevationMeters - minElev) / elevRange) * innerHeight;
      return { x, y, sample };
    });

    const linePath = points
      .map(
        (pt, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`
      )
      .join(' ');

    const baselineY = PADDING.top + innerHeight;
    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${points[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`;

    return {
      points,
      linePath,
      areaPath,
      innerWidth,
      innerHeight,
      baselineY,
      minElev,
      maxElev
    };
  }, [samples, metrics]);

  const highlightedIndex = hoverIndex ?? activeSampleIndex;
  const highlightedPoint =
    chartGeometry && highlightedIndex != null
      ? chartGeometry.points[highlightedIndex] ?? null
      : null;

  const findNearestSampleIndex = (clientX: number, svgEl: SVGSVGElement) => {
    if (!chartGeometry) return null;
    const rect = svgEl.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const svgX = ((clientX - rect.left) / rect.width) * CHART_WIDTH;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < chartGeometry.points.length; i += 1) {
      const d = Math.abs(chartGeometry.points[i].x - svgX);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  return (
    <section
      className="sidebar-section elevation-section"
      data-testid="elevation-profile-panel"
      aria-label="Trail Elevation Profile"
    >
      <div className="section-header-row">
        <div>
          <h2 className="section-title">
            <Activity size={15} className="inline-title-icon" /> Elevation Profile
          </h2>
          <p className="section-subtitle">
            Live Elevation API sampling · Click point to inspect
          </p>
        </div>
        {highlightedPoint && (
          <span className="elevation-live-pill">
            {Math.round(highlightedPoint.sample.elevationMeters)}m ·{' '}
            {(highlightedPoint.sample.distanceMeters / 1000).toFixed(2)}km
          </span>
        )}
      </div>

      <div
        className="trail-metrics-summary"
        data-testid="trail-metrics-summary"
      >
        <div className="metric-tile">
          <span className="metric-label">Distance</span>
          <span className="metric-value">
            {(metrics.totalDistanceMeters / 1000).toFixed(1)} km
          </span>
          <span className="metric-sub">
            {metersToMiles(metrics.totalDistanceMeters).toFixed(1)} mi
          </span>
        </div>

        <div className="metric-tile">
          <span className="metric-label">
            <Mountain size={11} /> Peak
          </span>
          <span className="metric-value">
            {samples.length > 0
              ? `${Math.round(metrics.maxElevationMeters).toLocaleString()} m`
              : '—'}
          </span>
          <span className="metric-sub">
            {samples.length > 0
              ? `Low ${Math.round(metrics.minElevationMeters).toLocaleString()} m`
              : 'Awaiting API'}
          </span>
        </div>

        <div className="metric-tile">
          <span className="metric-label">
            <ArrowUpRight size={11} /> Climb
          </span>
          <span className="metric-value metric-ascent">
            {samples.length > 0
              ? `+${Math.round(metrics.totalAscentMeters)} m`
              : '—'}
          </span>
          <span className="metric-sub">
            {samples.length > 0
              ? `+${Math.round(metersToFeet(metrics.totalAscentMeters))} ft`
              : ''}
          </span>
        </div>

        <div className="metric-tile">
          <span className="metric-label">
            <ArrowDownRight size={11} /> Descent
          </span>
          <span className="metric-value metric-descent">
            {samples.length > 0
              ? `-${Math.round(metrics.totalDescentMeters)} m`
              : '—'}
          </span>
          <span className="metric-sub">
            {samples.length > 0
              ? `-${Math.round(metersToFeet(metrics.totalDescentMeters))} ft`
              : ''}
          </span>
        </div>
      </div>

      <div
        className="elevation-chart-frame"
        data-testid="elevation-profile-chart"
      >
        {isLoading ? (
          <div className="chart-status-msg">
            Sampling path elevation via Google Elevation API…
          </div>
        ) : error ? (
          <div className="chart-status-msg is-error">{error}</div>
        ) : !chartGeometry ? (
          <div className="chart-status-msg">
            Connect a Google Maps API key to load live trail elevation samples.
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
            className="elevation-svg"
            role="img"
            aria-label="Lake Tahoe trail elevation profile chart"
            onMouseMove={(e) => {
              const idx = findNearestSampleIndex(e.clientX, e.currentTarget);
              if (idx != null) {
                setHoverIndex(idx);
                onHoverSample(samples[idx]);
              }
            }}
            onMouseLeave={() => {
              setHoverIndex(null);
              onHoverSample(null);
            }}
            onClick={(e) => {
              const idx = findNearestSampleIndex(e.clientX, e.currentTarget);
              if (idx != null) {
                onSelectSample(samples[idx]);
              }
            }}
          >
            <defs>
              <linearGradient
                id="tahoeElevationGrad"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#ef4444" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#ef4444" stopOpacity="0.03" />
              </linearGradient>
            </defs>

            {/* Horizontal elevation grid lines */}
            {[0, 0.5, 1].map((ratio) => {
              const y = PADDING.top + chartGeometry.innerHeight * ratio;
              const elevVal = Math.round(
                chartGeometry.maxElev -
                  (chartGeometry.maxElev - chartGeometry.minElev) * ratio
              );
              return (
                <g key={ratio}>
                  <line
                    x1={PADDING.left}
                    y1={y}
                    x2={CHART_WIDTH - PADDING.right}
                    y2={y}
                    className="chart-grid-line"
                  />
                  <text
                    x={PADDING.left - 5}
                    y={y + 3}
                    textAnchor="end"
                    className="chart-axis-text"
                  >
                    {elevVal}m
                  </text>
                </g>
              );
            })}

            {/* Distance axis labels */}
            <text
              x={PADDING.left}
              y={CHART_HEIGHT - 5}
              textAnchor="start"
              className="chart-axis-text"
            >
              0 km
            </text>
            <text
              x={PADDING.left + chartGeometry.innerWidth / 2}
              y={CHART_HEIGHT - 5}
              textAnchor="middle"
              className="chart-axis-text"
            >
              {(metrics.totalDistanceMeters / 2000).toFixed(1)} km
            </text>
            <text
              x={CHART_WIDTH - PADDING.right}
              y={CHART_HEIGHT - 5}
              textAnchor="end"
              className="chart-axis-text"
            >
              {(metrics.totalDistanceMeters / 1000).toFixed(1)} km
            </text>

            <path
              d={chartGeometry.areaPath}
              fill="url(#tahoeElevationGrad)"
            />
            <path
              d={chartGeometry.linePath}
              fill="none"
              stroke="#ff3b30"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {highlightedPoint && (
              <g>
                <line
                  x1={highlightedPoint.x}
                  y1={PADDING.top}
                  x2={highlightedPoint.x}
                  y2={chartGeometry.baselineY}
                  stroke="rgba(248, 250, 252, 0.45)"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <circle
                  cx={highlightedPoint.x}
                  cy={highlightedPoint.y}
                  r="4.5"
                  fill="#ffffff"
                  stroke="#ef4444"
                  strokeWidth="2.5"
                />
              </g>
            )}
          </svg>
        )}
      </div>
    </section>
  );
};
