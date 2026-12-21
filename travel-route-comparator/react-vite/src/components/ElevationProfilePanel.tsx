import { useCallback, useMemo, useRef } from 'react';
import { Mountain, TrendingUp, TrendingDown, Bike, Gauge } from 'lucide-react';
import { MODE_META } from '../constants/maps';
import type {
  ElevationProfileSummary,
  ElevationSamplePoint,
  TravelModeKey,
} from '../types/routing';
import { formatElevationMeters } from '../utils/formatters';

interface ElevationProfilePanelProps {
  activeMode: TravelModeKey;
  status: 'idle' | 'loading' | 'success' | 'error';
  error?: string;
  profile: ElevationProfileSummary | null;
  routeColor: string;
  hoveredSample: ElevationSamplePoint | null;
  onHoverSample: (sample: ElevationSamplePoint | null) => void;
  onSwitchToCycling: () => void;
}

const SVG_WIDTH = 780;
const SVG_HEIGHT = 122;
const PAD_LEFT = 46;
const PAD_RIGHT = 14;
const PAD_TOP = 12;
const PAD_BOTTOM = 22;

export function ElevationProfilePanel({
  activeMode,
  status,
  error,
  profile,
  routeColor,
  hoveredSample,
  onHoverSample,
  onSwitchToCycling,
}: ElevationProfilePanelProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const modeMeta = MODE_META[activeMode];

  const chartGeometry = useMemo(() => {
    if (!profile || profile.samples.length < 2) {
      return null;
    }

    const samples = profile.samples;
    const minE = profile.minElevationMeters;
    const maxE = profile.maxElevationMeters;
    const elevRange = Math.max(20, maxE - minE);
    const paddedMin = minE - elevRange * 0.1;
    const paddedMax = maxE + elevRange * 0.12;
    const totalDist = Math.max(0.1, samples[samples.length - 1].distanceKm);

    const innerW = SVG_WIDTH - PAD_LEFT - PAD_RIGHT;
    const innerH = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;

    const coords = samples.map((s) => {
      const x = PAD_LEFT + (s.distanceKm / totalDist) * innerW;
      const y =
        PAD_TOP +
        innerH -
        ((s.elevationMeters - paddedMin) / (paddedMax - paddedMin)) * innerH;
      return { x, y, sample: s };
    });

    const linePath = coords
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');

    const baselineY = (PAD_TOP + innerH).toFixed(1);
    const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY} L ${coords[0].x.toFixed(1)} ${baselineY} Z`;

    const midElev = (paddedMin + paddedMax) / 2;
    const yTicks = [
      { value: paddedMax, y: PAD_TOP },
      { value: midElev, y: PAD_TOP + innerH / 2 },
      { value: paddedMin, y: PAD_TOP + innerH },
    ];

    const xTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) => ({
      x: PAD_LEFT + frac * innerW,
      label: `${(totalDist * frac).toFixed(1)} km`,
    }));

    return { coords, linePath, areaPath, yTicks, xTicks, innerW, innerH };
  }, [profile]);

  const handlePointerMove = useCallback(
    (event: React.MouseEvent<SVGSVGElement>) => {
      if (!chartGeometry || !svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const svgX = ((event.clientX - rect.left) / rect.width) * SVG_WIDTH;

      let closest = chartGeometry.coords[0];
      let bestDist = Number.POSITIVE_INFINITY;
      for (const pt of chartGeometry.coords) {
        const d = Math.abs(pt.x - svgX);
        if (d < bestDist) {
          bestDist = d;
          closest = pt;
        }
      }
      onHoverSample(closest.sample);
    },
    [chartGeometry, onHoverSample],
  );

  const handlePointerLeave = useCallback(() => {
    onHoverSample(null);
  }, [onHoverSample]);

  const activePointCoord = useMemo(() => {
    if (!hoveredSample || !chartGeometry) return null;
    return (
      chartGeometry.coords.find((c) => c.sample.index === hoveredSample.index) ??
      null
    );
  }, [chartGeometry, hoveredSample]);

  return (
    <section
      className="elevation-panel"
      aria-label="Trail elevation and slope profile"
    >
      <div className="elevation-header">
        <div className="elevation-title-group">
          <Mountain size={16} className="elevation-title-icon" />
          <h2 className="elevation-title">Elevation &amp; Slope Profile</h2>
          {modeMeta.supportsElevation && profile && profile.samples.length > 0 && (
            <div className="elevation-stats-row">
              <span className="elev-stat elev-stat-gain">
                <TrendingUp size={13} />
                +{formatElevationMeters(profile.totalGainMeters)} gain
              </span>
              <span className="elev-stat elev-stat-loss">
                <TrendingDown size={13} />
                -{formatElevationMeters(profile.totalLossMeters)} loss
              </span>
              <span className="elev-stat">
                Min/Max: {formatElevationMeters(profile.minElevationMeters)} –{' '}
                {formatElevationMeters(profile.maxElevationMeters)}
              </span>
              <span className="elev-stat">
                <Gauge size={13} />
                Max grade: {profile.maxGradePercent.toFixed(1)}%
              </span>
            </div>
          )}
        </div>

        <div
          id="elevation-hover-readout"
          data-testid="elevation-hover-readout"
          className="elevation-hover-readout"
        >
          {hoveredSample ? (
            <>
              <span>{hoveredSample.distanceKm.toFixed(1)} km</span>
              <strong>{Math.round(hoveredSample.elevationMeters)} m</strong>
              <span
                className={
                  hoveredSample.gradePercent >= 0
                    ? 'grade-up'
                    : 'grade-down'
                }
              >
                {hoveredSample.gradePercent >= 0 ? '+' : ''}
                {hoveredSample.gradePercent.toFixed(1)}% grade
              </span>
            </>
          ) : (
            <span className="readout-hint">
              {modeMeta.supportsElevation
                ? 'Hover chart to scrub marker on map'
                : 'Available for Cycling & Walking'}
            </span>
          )}
        </div>
      </div>

      {!modeMeta.supportsElevation ? (
        <div
          id="elevation-profile-chart"
          data-testid="elevation-profile-chart"
          className="elevation-empty-state"
        >
          <p>
            Elevation &amp; grade sampling is active for outdoor{' '}
            <strong>Cycling</strong> and <strong>Walking</strong> routes.
          </p>
          <button
            type="button"
            className="secondary-btn"
            onClick={onSwitchToCycling}
          >
            <Bike size={14} />
            Inspect Cycling Elevation Profile
          </button>
        </div>
      ) : status === 'loading' ? (
        <div
          id="elevation-profile-chart"
          data-testid="elevation-profile-chart"
          className="elevation-empty-state"
        >
          <p>Sampling 64 terrain elevation points via Elevation API...</p>
        </div>
      ) : status === 'error' ? (
        <div
          id="elevation-profile-chart"
          data-testid="elevation-profile-chart"
          className="elevation-empty-state elevation-error-state"
        >
          <p>{error ?? 'Failed to fetch route elevation profile.'}</p>
        </div>
      ) : chartGeometry ? (
        <div className="elevation-chart-container">
          <svg
            id="elevation-profile-chart"
            data-testid="elevation-profile-chart"
            ref={svgRef}
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            preserveAspectRatio="none"
            className="elevation-svg"
            onMouseMove={handlePointerMove}
            onMouseLeave={handlePointerLeave}
            role="img"
            aria-label="Interactive route elevation profile chart"
          >
            <defs>
              <linearGradient id="elevFillGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={routeColor} stopOpacity="0.34" />
                <stop offset="100%" stopColor={routeColor} stopOpacity="0.03" />
              </linearGradient>
            </defs>

            {chartGeometry.yTicks.map((tick, idx) => (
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
                  className="elev-axis-text"
                >
                  {Math.round(tick.value)}m
                </text>
              </g>
            ))}

            {chartGeometry.xTicks.map((tick, idx) => (
              <text
                key={idx}
                x={tick.x}
                y={SVG_HEIGHT - 5}
                textAnchor={
                  idx === 0
                    ? 'start'
                    : idx === chartGeometry.xTicks.length - 1
                      ? 'end'
                      : 'middle'
                }
                className="elev-axis-text"
              >
                {tick.label}
              </text>
            ))}

            <path d={chartGeometry.areaPath} fill="url(#elevFillGradient)" />
            <path
              d={chartGeometry.linePath}
              fill="none"
              stroke={routeColor}
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {activePointCoord && (
              <g>
                <line
                  x1={activePointCoord.x}
                  y1={PAD_TOP}
                  x2={activePointCoord.x}
                  y2={PAD_TOP + chartGeometry.innerH}
                  stroke="#0f172a"
                  strokeWidth="1.2"
                  strokeDasharray="2 2"
                />
                <circle
                  cx={activePointCoord.x}
                  cy={activePointCoord.y}
                  r="5"
                  fill="#ffffff"
                  stroke={routeColor}
                  strokeWidth="2.5"
                />
              </g>
            )}
          </svg>
        </div>
      ) : (
        <div
          id="elevation-profile-chart"
          data-testid="elevation-profile-chart"
          className="elevation-empty-state"
        >
          <p>Select a Cycling or Walking route to view its elevation profile.</p>
        </div>
      )}
    </section>
  );
}
