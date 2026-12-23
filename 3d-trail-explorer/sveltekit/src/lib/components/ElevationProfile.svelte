<script lang="ts">
	import type { ElevationSample, TrailMetrics } from '#lib/types.ts';

	interface Props {
		samples: ElevationSample[];
		metrics: TrailMetrics;
		loading?: boolean;
		errorMessage?: string | null;
		activeSampleIndex?: number | null;
		onSelectSample?: (sample: ElevationSample) => void;
	}

	let {
		samples,
		metrics,
		loading = false,
		errorMessage = null,
		activeSampleIndex = null,
		onSelectSample
	}: Props = $props();

	let hoveredIndex = $state<number | null>(null);

	const SVG_WIDTH = 320;
	const SVG_HEIGHT = 128;
	const PAD_LEFT = 36;
	const PAD_RIGHT = 10;
	const PAD_TOP = 14;
	const PAD_BOTTOM = 22;

	const plotWidth = SVG_WIDTH - PAD_LEFT - PAD_RIGHT;
	const plotHeight = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;

	const chartGeometry = $derived.by(() => {
		if (samples.length < 2) {
			return {
				linePath: '',
				areaPath: '',
				points: [] as Array<{ x: number; y: number; sample: ElevationSample }>,
				minElev: 0,
				maxElev: 0
			};
		}

		const rawMin = metrics.minElevationMeters;
		const rawMax = metrics.maxElevationMeters;
		const span = Math.max(25, rawMax - rawMin);
		const minElev = Math.floor(rawMin - span * 0.12);
		const maxElev = Math.ceil(rawMax + span * 0.12);
		const elevRange = Math.max(1, maxElev - minElev);
		const maxDist = Math.max(0.01, samples[samples.length - 1].distanceKm);

		const points = samples.map((sample) => {
			const x = PAD_LEFT + (sample.distanceKm / maxDist) * plotWidth;
			const y = PAD_TOP + plotHeight - ((sample.elevationMeters - minElev) / elevRange) * plotHeight;
			return { x, y, sample };
		});

		const lineCommands = points
			.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
			.join(' ');
		const baseY = (PAD_TOP + plotHeight).toFixed(1);
		const areaCommands = `${lineCommands} L ${points[points.length - 1].x.toFixed(1)} ${baseY} L ${points[0].x.toFixed(1)} ${baseY} Z`;

		return {
			linePath: lineCommands,
			areaPath: areaCommands,
			points,
			minElev,
			maxElev
		};
	});

	const highlightedPoint = $derived.by(() => {
		const idx = hoveredIndex ?? activeSampleIndex;
		if (idx == null || idx < 0 || idx >= chartGeometry.points.length) return null;
		return chartGeometry.points[idx];
	});

	function handlePointerMove(event: MouseEvent) {
		if (chartGeometry.points.length === 0) return;
		const svg = event.currentTarget as SVGSVGElement;
		const rect = svg.getBoundingClientRect();
		const relX = ((event.clientX - rect.left) / rect.width) * SVG_WIDTH;

		let nearestIdx = 0;
		let minDelta = Infinity;
		for (let i = 0; i < chartGeometry.points.length; i++) {
			const d = Math.abs(chartGeometry.points[i].x - relX);
			if (d < minDelta) {
				minDelta = d;
				nearestIdx = i;
			}
		}
		hoveredIndex = nearestIdx;
	}

	function handleChartClick() {
		if (hoveredIndex == null) return;
		const pt = chartGeometry.points[hoveredIndex];
		if (pt && onSelectSample) {
			onSelectSample(pt.sample);
		}
	}
</script>

<section class="elevation-panel" data-testid="elevation-profile-panel">
	<div class="panel-header">
		<div>
			<h3>Elevation Profile</h3>
			<p class="subtitle">Sampled live via Elevation API</p>
		</div>
		{#if highlightedPoint}
			<span class="active-readout">
				{Math.round(highlightedPoint.sample.elevationMeters)} m ·
				{highlightedPoint.sample.distanceKm.toFixed(2)} km
			</span>
		{/if}
	</div>

	<div class="metrics-grid" data-testid="trail-metrics-summary">
		<div class="metric-chip">
			<span class="metric-label">Distance</span>
			<span class="metric-value">
				{samples.length > 0 ? `${metrics.totalDistanceKm.toFixed(2)} km` : '—'}
			</span>
		</div>
		<div class="metric-chip">
			<span class="metric-label">Min / Max</span>
			<span class="metric-value">
				{samples.length > 0
					? `${Math.round(metrics.minElevationMeters)}–${Math.round(metrics.maxElevationMeters)} m`
					: '—'}
			</span>
		</div>
		<div class="metric-chip">
			<span class="metric-label">Climb / Descent</span>
			<span class="metric-value">
				{samples.length > 0
					? `+${Math.round(metrics.totalAscentMeters)} / -${Math.round(metrics.totalDescentMeters)} m`
					: '—'}
			</span>
		</div>
	</div>

	<div class="chart-wrapper">
		{#if loading}
			<div class="chart-status" data-testid="elevation-profile-chart">
				<span>Sampling Lake Tahoe terrain elevation...</span>
			</div>
		{:else if errorMessage}
			<div class="chart-status chart-error" data-testid="elevation-profile-chart">
				<span>{errorMessage}</span>
			</div>
		{:else if chartGeometry.points.length > 1}
			<button
				type="button"
				class="chart-trigger"
				aria-label="Focus 3D camera at selected elevation point"
				onclick={handleChartClick}
			>
				<svg
					class="elevation-svg"
					viewBox="0 0 {SVG_WIDTH} {SVG_HEIGHT}"
					role="img"
					aria-label="Lake Tahoe hiking trail elevation profile"
					data-testid="elevation-profile-chart"
					onmousemove={handlePointerMove}
					onmouseleave={() => (hoveredIndex = null)}
				>
					<defs>
						<linearGradient id="tahoeElevationGrad" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stop-color="#ff3b30" stop-opacity="0.48" />
							<stop offset="100%" stop-color="#ff3b30" stop-opacity="0.04" />
						</linearGradient>
					</defs>

					<!-- Horizontal elevation reference lines -->
					<line
						x1={PAD_LEFT}
						y1={PAD_TOP}
						x2={SVG_WIDTH - PAD_RIGHT}
						y2={PAD_TOP}
						class="grid-line"
					/>
					<line
						x1={PAD_LEFT}
						y1={PAD_TOP + plotHeight / 2}
						x2={SVG_WIDTH - PAD_RIGHT}
						y2={PAD_TOP + plotHeight / 2}
						class="grid-line"
					/>
					<line
						x1={PAD_LEFT}
						y1={PAD_TOP + plotHeight}
						x2={SVG_WIDTH - PAD_RIGHT}
						y2={PAD_TOP + plotHeight}
						class="grid-line"
					/>

					<!-- Y-axis labels -->
					<text x={PAD_LEFT - 5} y={PAD_TOP + 4} class="axis-label" text-anchor="end">
						{chartGeometry.maxElev}m
					</text>
					<text x={PAD_LEFT - 5} y={PAD_TOP + plotHeight + 3} class="axis-label" text-anchor="end">
						{chartGeometry.minElev}m
					</text>

					<!-- X-axis distance labels -->
					<text x={PAD_LEFT} y={SVG_HEIGHT - 5} class="axis-label" text-anchor="start">0 km</text>
					<text
						x={SVG_WIDTH - PAD_RIGHT}
						y={SVG_HEIGHT - 5}
						class="axis-label"
						text-anchor="end"
					>
						{metrics.totalDistanceKm.toFixed(1)} km
					</text>

					<!-- Elevation area and stroke matching red 3D trail polyline -->
					<path d={chartGeometry.areaPath} fill="url(#tahoeElevationGrad)" />
					<path d={chartGeometry.linePath} fill="none" stroke="#ff3b30" stroke-width="2.2" />

					{#if highlightedPoint}
						<line
							x1={highlightedPoint.x}
							y1={PAD_TOP}
							x2={highlightedPoint.x}
							y2={PAD_TOP + plotHeight}
							class="crosshair-line"
						/>
						<circle
							cx={highlightedPoint.x}
							cy={highlightedPoint.y}
							r="4.2"
							class="focus-dot"
						/>
					{/if}
				</svg>
			</button>
			<p class="chart-hint">Hover to inspect · Click chart to focus 3D camera</p>
		{:else}
			<div class="chart-status" data-testid="elevation-profile-chart">
				<span>Add your Google Maps API key to load live Elevation API samples.</span>
			</div>
		{/if}
	</div>
</section>

<style>
	.elevation-panel {
		background: rgba(15, 23, 42, 0.72);
		border: 1px solid rgba(148, 163, 184, 0.2);
		border-radius: 12px;
		padding: 12px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.panel-header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 8px;
	}

	h3 {
		margin: 0;
		font-size: 0.85rem;
		font-weight: 600;
		color: #f8fafc;
		letter-spacing: 0.01em;
	}

	.subtitle {
		margin: 2px 0 0;
		font-size: 0.7rem;
		color: #94a3b8;
	}

	.active-readout {
		font-size: 0.72rem;
		font-weight: 600;
		color: #fca5a5;
		background: rgba(239, 68, 68, 0.14);
		border: 1px solid rgba(239, 68, 68, 0.35);
		padding: 2px 7px;
		border-radius: 999px;
		white-space: nowrap;
	}

	.metrics-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 6px;
	}

	.metric-chip {
		background: rgba(30, 41, 59, 0.75);
		border: 1px solid rgba(148, 163, 184, 0.14);
		border-radius: 8px;
		padding: 6px 8px;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.metric-label {
		font-size: 0.65rem;
		color: #94a3b8;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.metric-value {
		font-size: 0.76rem;
		font-weight: 600;
		color: #e2e8f0;
		font-variant-numeric: tabular-nums;
	}

	.chart-wrapper {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.chart-trigger {
		border: none;
		background: transparent;
		padding: 0;
		margin: 0;
		width: 100%;
		display: block;
		cursor: crosshair;
	}

	.elevation-svg {
		width: 100%;
		height: 128px;
		display: block;
		cursor: crosshair;
		background: rgba(2, 6, 23, 0.45);
		border-radius: 8px;
		border: 1px solid rgba(148, 163, 184, 0.12);
	}

	.grid-line {
		stroke: rgba(148, 163, 184, 0.16);
		stroke-dasharray: 2 3;
		stroke-width: 1;
	}

	.axis-label {
		fill: #94a3b8;
		font-size: 9px;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
	}

	.crosshair-line {
		stroke: rgba(248, 250, 252, 0.45);
		stroke-width: 1;
		stroke-dasharray: 3 2;
	}

	.focus-dot {
		fill: #f8fafc;
		stroke: #ef4444;
		stroke-width: 2;
	}

	.chart-hint {
		margin: 0;
		font-size: 0.68rem;
		color: #64748b;
		text-align: right;
	}

	.chart-status {
		min-height: 96px;
		display: flex;
		align-items: center;
		justify-content: center;
		text-align: center;
		padding: 12px;
		font-size: 0.76rem;
		color: #94a3b8;
		background: rgba(2, 6, 23, 0.45);
		border-radius: 8px;
		border: 1px dashed rgba(148, 163, 184, 0.25);
	}

	.chart-error {
		color: #fca5a5;
		border-color: rgba(239, 68, 68, 0.35);
	}
</style>
