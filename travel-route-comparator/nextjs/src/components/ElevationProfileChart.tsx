'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { Mountain, TrendingUp, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import type {
  ElevationProfileStats,
  ElevationSamplePoint,
  TravelMode,
} from '@/types/route';

interface ElevationProfileChartProps {
  travelMode: TravelMode;
  stats: ElevationProfileStats | null;
  loading: boolean;
  error: string | null;
  activeRouteColor: string;
  onHoverSample: (sample: ElevationSamplePoint | null) => void;
  onSwitchToTrailMode: () => void;
}

const SVG_WIDTH = 760;
const SVG_HEIGHT = 136;
const PAD_LEFT = 46;
const PAD_RIGHT = 14;
const PAD_TOP = 14;
const PAD_BOTTOM = 24;

function metersToFeet(m: number): number {
  return m * 3.28084;
}

export function ElevationProfileChart({
  travelMode,
  stats,
  loading,
  error,
  activeRouteColor,
  onHoverSample,
  onSwitchToTrailMode,
}: ElevationProfileChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const isTrailMode = travelMode === 'BICYCLE' || travelMode === 'WALK';

  const chartData = useMemo(() => {
    if (!stats || stats.samples.length < 2) return null;

    const samples = stats.samples;
    const minE = stats.minElevationMeters;
    const maxE = stats.maxElevationMeters;
    const elevRange = Math.max(maxE - minE, 10);
    const yMin = minE - elevRange * 0.08;
    const yMax = maxE + elevRange * 0.1;
    const ySpan = Math.max(yMax - yMin, 1);
    const maxDist = Math.max(stats.totalDistanceMeters, 1);

    const plotW = SVG_WIDTH - PAD_LEFT - PAD_RIGHT;
    const plotH = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;

    const coords = samples.map((s) => {
      const x = PAD_LEFT + (s.distanceFromStartMeters / maxDist) * plotW;
      const y = PAD_TOP + (1 - (s.elevationMeters - yMin) / ySpan) * plotH;
      return { x, y, sample: s };
    });

    const linePath = coords
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');

    const baselineY = SVG_HEIGHT - PAD_BOTTOM;
    const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${baselineY} L${coords[0].x.toFixed(1)},${baselineY} Z`;

    const yTicks = [0, 0.5, 1].map((t) => {
      const elev = yMin + t * ySpan;
      const y = PAD_TOP + (1 - t) * plotH;
      return { elev, y };
    });

    const xTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const distMeters = t * maxDist;
      const x = PAD_LEFT + t * plotW;
      return {
        miles: distMeters / 1609.344,
        x,
      };
    });

    return { coords, linePath, areaPath, yTicks, xTicks, baselineY };
  }, [stats]);

  const handlePointerMove = useCallback(
    (clientX: number) => {
      if (!svgRef.current || !chartData || chartData.coords.length === 0) return;
      const rect = svgRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;

      const svgX = ((clientX - rect.left) / rect.width) * SVG_WIDTH;
      let bestIdx = 0;
      let bestDelta = Infinity;

      for (let i = 0; i < chartData.coords.length; i++) {
        const delta = Math.abs(chartData.coords[i].x - svgX);
        if (delta < bestDelta) {
          bestDelta = delta;
          bestIdx = i;
        }
      }

      setHoverIndex(bestIdx);
      onHoverSample(chartData.coords[bestIdx].sample);
    },
    [chartData, onHoverSample],
  );

  const handleMouseLeave = useCallback(() => {
    setHoverIndex(null);
    onHoverSample(null);
  }, [onHoverSample]);

  const activeSample =
    hoverIndex !== null && chartData?.coords[hoverIndex]
      ? chartData.coords[hoverIndex]
      : null;

  return (
    <section
      className="elevation-panel"
      aria-label="Route Elevation and Slope Profile"
    >
      <div className="elevation-header">
        <div className="elevation-title-group">
          <Mountain size={16} className="elevation-icon" />
          <h2>Elevation &amp; Slope Profile</h2>
          <span className="elevation-mode-pill">
            {travelMode === 'BICYCLE'
              ? 'Cycling Path (64 samples)'
              : travelMode === 'WALK'
                ? 'Walking Path (64 samples)'
                : `${travelMode} Mode`}
          </span>
        </div>

        {isTrailMode && stats && stats.samples.length > 0 && (
          <div className="elevation-kpis">
            <span className="kpi-chip kpi-chip--gain">
              <ArrowUpRight size={13} />
              +{Math.round(stats.totalGainMeters)} m (
              {Math.round(metersToFeet(stats.totalGainMeters)).toLocaleString()} ft)
            </span>
            <span className="kpi-chip kpi-chip--loss">
              <ArrowDownRight size={13} />
              -{Math.round(stats.totalLossMeters)} m
            </span>
            <span className="kpi-chip">
              <TrendingUp size={13} />
              Peak {Math.round(stats.maxElevationMeters)} m (
              {Math.round(metersToFeet(stats.maxElevationMeters)).toLocaleString()} ft)
            </span>
            <span className="kpi-chip">
              Max Grade {stats.maxGradePercent >= 0 ? '+' : ''}
              {stats.maxGradePercent.toFixed(1)}%
            </span>
          </div>
        )}

        <div id="elevation-hover-readout" className="elevation-readout">
          {activeSample ? (
            <>
              <span className="readout-val">
                {(activeSample.sample.distanceFromStartMeters / 1609.344).toFixed(1)} mi
              </span>
              <span className="readout-sep">•</span>
              <span className="readout-val">
                {Math.round(activeSample.sample.elevationMeters)} m (
                {Math.round(
                  metersToFeet(activeSample.sample.elevationMeters),
                ).toLocaleString()}{' '}
                ft)
              </span>
              <span className="readout-sep">•</span>
              <span
                className={`readout-grade ${
                  activeSample.sample.gradePercent > 3
                    ? 'grade-steep'
                    : activeSample.sample.gradePercent < -3
                      ? 'grade-descent'
                      : 'grade-flat'
                }`}
              >
                {activeSample.sample.gradePercent >= 0 ? '+' : ''}
                {activeSample.sample.gradePercent.toFixed(1)}% slope
              </span>
            </>
          ) : isTrailMode ? (
            <span className="readout-hint">
              Hover chart to scrub marker on map
            </span>
          ) : null}
        </div>
      </div>

      <div className="elevation-body">
        {!isTrailMode ? (
          <div className="elevation-empty">
            <p>
              Elevation &amp; slope tracking is active for <strong>Cycling</strong> and{' '}
              <strong>Walking</strong> routes.
            </p>
            <button
              type="button"
              className="btn-secondary"
              onClick={onSwitchToTrailMode}
            >
              Switch to Cycling Elevation Profile
            </button>
          </div>
        ) : loading ? (
          <div className="elevation-empty">
            <div className="spinner" aria-hidden="true" />
            <p>Sampling 64 terrain points along route via Elevation API…</p>
          </div>
        ) : error ? (
          <div className="elevation-empty elevation-empty--error">
            <p>{error}</p>
          </div>
        ) : chartData ? (
          <svg
            ref={svgRef}
            id="elevation-profile-chart"
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            preserveAspectRatio="none"
            className="elevation-svg"
            onMouseMove={(e) => handlePointerMove(e.clientX)}
            onTouchMove={(e) => {
              if (e.touches[0]) handlePointerMove(e.touches[0].clientX);
            }}
            onMouseLeave={handleMouseLeave}
            role="img"
            aria-label="Interactive elevation profile chart"
          >
            <defs>
              <linearGradient id="elevAreaGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={activeRouteColor} stopOpacity="0.38" />
                <stop offset="100%" stopColor={activeRouteColor} stopOpacity="0.03" />
              </linearGradient>
            </defs>

            {chartData.yTicks.map((tick, idx) => (
              <g key={idx}>
                <line
                  x1={PAD_LEFT}
                  y1={tick.y}
                  x2={SVG_WIDTH - PAD_RIGHT}
                  y2={tick.y}
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={PAD_LEFT - 6}
                  y={tick.y + 3}
                  textAnchor="end"
                  className="svg-axis-label"
                >
                  {Math.round(tick.elev)}m
                </text>
              </g>
            ))}

            {chartData.xTicks.map((tick, idx) => (
              <text
                key={idx}
                x={tick.x}
                y={SVG_HEIGHT - 6}
                textAnchor={
                  idx === 0
                    ? 'start'
                    : idx === chartData.xTicks.length - 1
                      ? 'end'
                      : 'middle'
                }
                className="svg-axis-label"
              >
                {tick.miles.toFixed(1)} mi
              </text>
            ))}

            <path d={chartData.areaPath} fill="url(#elevAreaGradient)" />
            <path
              d={chartData.linePath}
              fill="none"
              stroke={activeRouteColor}
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {activeSample && (
              <g>
                <line
                  x1={activeSample.x}
                  y1={PAD_TOP}
                  x2={activeSample.x}
                  y2={chartData.baselineY}
                  stroke="#0f172a"
                  strokeWidth="1.25"
                  strokeDasharray="3 2"
                />
                <circle
                  cx={activeSample.x}
                  cy={activeSample.y}
                  r="5.5"
                  fill="#ffffff"
                  stroke={activeRouteColor}
                  strokeWidth="3"
                />
              </g>
            )}
          </svg>
        ) : (
          <div className="elevation-empty">
            <p>Select an active cycling or walking route to inspect terrain elevation.</p>
          </div>
        )}
      </div>
    </section>
  );
}
