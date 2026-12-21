'use client';

import { useMemo, useState, type MouseEvent } from 'react';
import { Mountain, TrendingDown, TrendingUp, Route, RotateCcw } from 'lucide-react';
import type { ElevationSample, TrailMetrics } from '@/types/trail';

interface ElevationProfileChartProps {
  samples: ElevationSample[];
  metrics: TrailMetrics | null;
  loading: boolean;
  error: string | null;
  activeSampleIndex: number | null;
  onHoverSample: (sample: ElevationSample | null) => void;
  onSelectSample: (sample: ElevationSample) => void;
  onRetry: () => void;
}

const CHART_WIDTH = 328;
const CHART_HEIGHT = 128;
const PAD_LEFT = 36;
const PAD_RIGHT = 10;
const PAD_TOP = 14;
const PAD_BOTTOM = 22;

export function ElevationProfileChart({
  samples,
  metrics,
  loading,
  error,
  activeSampleIndex,
  onHoverSample,
  onSelectSample,
  onRetry,
}: ElevationProfileChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const chartGeometry = useMemo(() => {
    if (samples.length < 2 || !metrics) return null;

    const plotW = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
    const plotH = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

    const minElev = metrics.minElevationMeters;
    const maxElev = metrics.maxElevationMeters;
    const elevSpan = Math.max(maxElev - minElev, 20);
    const padMin = minElev - elevSpan * 0.08;
    const padMax = maxElev + elevSpan * 0.1;
    const totalSpan = padMax - padMin;
    const maxDist = Math.max(metrics.totalDistanceMeters, 1);

    const points = samples.map((sample) => {
      const x = PAD_LEFT + (sample.distanceMeters / maxDist) * plotW;
      const y =
        PAD_TOP +
        plotH -
        ((sample.elevationMeters - padMin) / totalSpan) * plotH;
      return { x, y, sample };
    });

    const linePath = points
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
      .join(' ');

    const areaPath = `${linePath} L${points[points.length - 1].x.toFixed(1)},${(
      PAD_TOP + plotH
    ).toFixed(1)} L${points[0].x.toFixed(1)},${(PAD_TOP + plotH).toFixed(1)} Z`;

    const midElev = (minElev + maxElev) / 2;

    return {
      points,
      linePath,
      areaPath,
      plotW,
      plotH,
      minElev,
      midElev,
      maxElev,
      maxDist,
    };
  }, [samples, metrics]);

  const highlightedIdx =
    hoverIndex !== null ? hoverIndex : activeSampleIndex;
  const highlightedPoint =
    chartGeometry &&
    highlightedIdx !== null &&
    highlightedIdx >= 0 &&
    highlightedIdx < chartGeometry.points.length
      ? chartGeometry.points[highlightedIdx]
      : null;

  const findNearestIndex = (event: MouseEvent<SVGSVGElement>): number | null => {
    if (!chartGeometry) return null;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const svgX = ((event.clientX - rect.left) / rect.width) * CHART_WIDTH;

    let bestIdx = 0;
    let bestDiff = Number.POSITIVE_INFINITY;
    for (let i = 0; i < chartGeometry.points.length; i++) {
      const diff = Math.abs(chartGeometry.points[i].x - svgX);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const handleMouseMove = (event: MouseEvent<SVGSVGElement>) => {
    const idx = findNearestIndex(event);
    if (idx !== null) {
      setHoverIndex(idx);
      onHoverSample(samples[idx] ?? null);
    }
  };

  const handleMouseLeave = () => {
    setHoverIndex(null);
    onHoverSample(null);
  };

  const handleClick = (event: MouseEvent<SVGSVGElement>) => {
    const idx = findNearestIndex(event);
    if (idx !== null && samples[idx]) {
      onSelectSample(samples[idx]);
    }
  };

  return (
    <section
      className="panel-section"
      data-testid="elevation-profile-panel"
      aria-label="Live Trail Elevation Profile"
    >
      <div className="section-header-row">
        <div className="section-title-group">
          <Mountain size={15} className="accent-red" />
          <h2 className="section-title">Elevation Profile</h2>
        </div>
        <span className="section-chip">Elevation API</span>
      </div>

      <div
        className="metrics-grid"
        data-testid="trail-metrics-summary"
      >
        <div className="metric-card">
          <span className="metric-label">
            <Route size={12} /> Distance
          </span>
          <strong className="metric-value">
            {metrics
              ? `${(metrics.totalDistanceMeters / 1000).toFixed(2)} km`
              : loading
                ? 'Sampling...'
                : '—'}
          </strong>
        </div>
        <div className="metric-card">
          <span className="metric-label">
            <Mountain size={12} /> Peak / Low
          </span>
          <strong className="metric-value">
            {metrics
              ? `${Math.round(metrics.maxElevationMeters)} / ${Math.round(
                  metrics.minElevationMeters
                )} m`
              : loading
                ? 'Sampling...'
                : '—'}
          </strong>
        </div>
        <div className="metric-card">
          <span className="metric-label">
            <TrendingUp size={12} className="accent-emerald" /> Ascent
          </span>
          <strong className="metric-value">
            {metrics
              ? `+${Math.round(metrics.totalAscentMeters)} m`
              : loading
                ? '...'
                : '—'}
          </strong>
        </div>
        <div className="metric-card">
          <span className="metric-label">
            <TrendingDown size={12} className="accent-amber" /> Descent
          </span>
          <strong className="metric-value">
            {metrics
              ? `-${Math.round(metrics.totalDescentMeters)} m`
              : loading
                ? '...'
                : '—'}
          </strong>
        </div>
      </div>

      {error ? (
        <div className="inline-error-box" role="alert">
          <p>{error}</p>
          <button type="button" className="secondary-btn" onClick={onRetry}>
            <RotateCcw size={13} /> Retry Elevation Sample
          </button>
        </div>
      ) : null}

      <div className="chart-frame">
        {highlightedPoint ? (
          <div className="chart-readout">
            <span>
              {Math.round(highlightedPoint.sample.elevationMeters)} m (
              {Math.round(highlightedPoint.sample.elevationMeters * 3.28084)} ft)
            </span>
            <span>
              {(highlightedPoint.sample.distanceMeters / 1000).toFixed(2)} km
            </span>
          </div>
        ) : (
          <div className="chart-readout muted">
            <span>Hover or click curve to inspect &amp; fly camera</span>
          </div>
        )}

        <svg
          data-testid="elevation-profile-chart"
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          className="elevation-svg"
          role="img"
          aria-label="Interactive trail elevation chart"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onClick={handleClick}
        >
          <defs>
            <linearGradient id="tahoeElevFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(239, 68, 68, 0.55)" />
              <stop offset="100%" stopColor="rgba(239, 68, 68, 0.03)" />
            </linearGradient>
          </defs>

          {chartGeometry ? (
            <>
              {/* Horizontal reference lines */}
              {[0, 0.5, 1].map((t) => {
                const y = PAD_TOP + t * chartGeometry.plotH;
                const val =
                  t === 0
                    ? chartGeometry.maxElev
                    : t === 0.5
                      ? chartGeometry.midElev
                      : chartGeometry.minElev;
                return (
                  <g key={t}>
                    <line
                      x1={PAD_LEFT}
                      x2={CHART_WIDTH - PAD_RIGHT}
                      y1={y}
                      y2={y}
                      stroke="rgba(148, 163, 184, 0.18)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={PAD_LEFT - 5}
                      y={y + 3}
                      textAnchor="end"
                      fill="#94a3b8"
                      fontSize="9"
                    >
                      {Math.round(val)}
                    </text>
                  </g>
                );
              })}

              {/* Area and Line */}
              <path d={chartGeometry.areaPath} fill="url(#tahoeElevFill)" />
              <path
                d={chartGeometry.linePath}
                fill="none"
                stroke="#ef4444"
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* X-axis endpoints */}
              <text
                x={PAD_LEFT}
                y={CHART_HEIGHT - 5}
                fill="#94a3b8"
                fontSize="9"
              >
                0.0 km
              </text>
              <text
                x={CHART_WIDTH - PAD_RIGHT}
                y={CHART_HEIGHT - 5}
                textAnchor="end"
                fill="#94a3b8"
                fontSize="9"
              >
                {(chartGeometry.maxDist / 1000).toFixed(1)} km
              </text>

              {/* Active crosshair */}
              {highlightedPoint ? (
                <g>
                  <line
                    x1={highlightedPoint.x}
                    x2={highlightedPoint.x}
                    y1={PAD_TOP}
                    y2={PAD_TOP + chartGeometry.plotH}
                    stroke="rgba(248, 250, 252, 0.45)"
                    strokeWidth="1"
                  />
                  <circle
                    cx={highlightedPoint.x}
                    cy={highlightedPoint.y}
                    r="4.5"
                    fill="#ef4444"
                    stroke="#ffffff"
                    strokeWidth="1.8"
                  />
                </g>
              ) : null}
            </>
          ) : (
            <text
              x={CHART_WIDTH / 2}
              y={CHART_HEIGHT / 2}
              textAnchor="middle"
              fill="#64748b"
              fontSize="11"
            >
              {loading
                ? 'Loading live Elevation API profile...'
                : 'Elevation profile unavailable'}
            </text>
          )}
        </svg>
      </div>
    </section>
  );
}
