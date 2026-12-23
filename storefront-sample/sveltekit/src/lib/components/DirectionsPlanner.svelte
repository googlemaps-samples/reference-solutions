<script lang="ts">
	import type { OriginSelection, RouteSummary, TravelModeOption } from '../types';

	interface Props {
		origin: OriginSelection;
		travelMode: TravelModeOption;
		routeSummary: RouteSummary | null;
		loadingRoute: boolean;
		routeError: string | null;
		distanceFromClinicMeters: number | null;
		serviceRadiusMeters: number;
		hasApiKey: boolean;
		autocompleteHost?: HTMLDivElement | null;
		onSelectTravelMode: (mode: TravelModeOption) => void;
		onResetOrigin: () => void;
	}

	let {
		origin,
		travelMode,
		routeSummary,
		loadingRoute,
		routeError,
		distanceFromClinicMeters,
		serviceRadiusMeters,
		hasApiKey,
		autocompleteHost = $bindable(null),
		onSelectTravelMode,
		onResetOrigin
	}: Props = $props();

	const modeLabels: Record<TravelModeOption, string> = {
		DRIVING: 'Driving',
		TRANSIT: 'Transit',
		WALKING: 'Walking'
	};

	let withinServiceZone = $derived(
		distanceFromClinicMeters !== null && distanceFromClinicMeters <= serviceRadiusMeters
	);
</script>

<section class="card">
	<div class="card-header">
		<span class="eyebrow">Get Directions Planner</span>
		<button type="button" class="reset-link" onclick={onResetOrigin}>
			Reset to Ferry Building
		</button>
	</div>

	<div class="origin-field">
		<label class="field-label" for="origin-search-host">Starting address (San Francisco)</label>
		<div
			id="origin-search-host"
			class="autocomplete-container"
			data-testid="origin-autocomplete-container"
			bind:this={autocompleteHost}
		>
			{#if !hasApiKey}
				<input
					type="text"
					class="fallback-input"
					value={origin.label}
					readonly
					aria-label="Starting address"
				/>
			{/if}
		</div>
		<div class="active-origin-row">
			<span class="origin-pill">Origin: {origin.label}</span>
			{#if distanceFromClinicMeters !== null}
				<span class={['zone-pill', withinServiceZone && 'in-zone']}>
					{withinServiceZone ? 'Inside 3.5 km Home-Visit Zone' : 'Outside 3.5 km Zone'}
				</span>
			{/if}
		</div>
	</div>

	<div class="mode-pills" role="group" aria-label="Travel mode">
		<button
			type="button"
			class={['mode-pill', travelMode === 'DRIVING' && 'active']}
			data-testid="travel-mode-driving"
			aria-pressed={travelMode === 'DRIVING'}
			onclick={() => onSelectTravelMode('DRIVING')}
		>
			Driving
		</button>
		<button
			type="button"
			class={['mode-pill', travelMode === 'TRANSIT' && 'active']}
			data-testid="travel-mode-transit"
			aria-pressed={travelMode === 'TRANSIT'}
			onclick={() => onSelectTravelMode('TRANSIT')}
		>
			Transit
		</button>
		<button
			type="button"
			class={['mode-pill', travelMode === 'WALKING' && 'active']}
			data-testid="travel-mode-walking"
			aria-pressed={travelMode === 'WALKING'}
			onclick={() => onSelectTravelMode('WALKING')}
		>
			Walking
		</button>
	</div>

	<div class="route-summary" data-testid="route-summary-card">
		{#if !hasApiKey}
			<p class="route-muted">Configure <code>PUBLIC_GOOGLE_MAPS_API_KEY</code> to calculate live routes.</p>
		{:else if loadingRoute}
			<p class="route-muted">Calculating {modeLabels[travelMode].toLowerCase()} route…</p>
		{:else if routeError}
			<p class="route-error">{routeError}</p>
		{:else if routeSummary}
			<div class="route-metrics">
				<div>
					<span class="metric-label">{modeLabels[routeSummary.mode]} ETA</span>
					<strong class="metric-value">{routeSummary.durationText}</strong>
				</div>
				<div class="divider" aria-hidden="true"></div>
				<div>
					<span class="metric-label">Distance</span>
					<strong class="metric-value">{routeSummary.distanceText}</strong>
				</div>
			</div>
			<p class="route-caption">
				Route drawn from <strong>{origin.label}</strong> to clinic entrance.
			</p>
		{:else}
			<p class="route-muted">Select an origin address to preview travel time and polyline.</p>
		{/if}
	</div>
</section>

<style>
	.card {
		background: #ffffff;
		border: 1px solid #e2e8f0;
		border-radius: 14px;
		padding: 16px;
		box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
	}

	.card-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 10px;
	}

	.eyebrow {
		font-size: 11px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: #0f766e;
	}

	.reset-link {
		border: none;
		background: transparent;
		padding: 0;
		font-size: 11px;
		font-weight: 600;
		color: #0f766e;
		cursor: pointer;
	}

	.reset-link:hover {
		text-decoration: underline;
	}

	.field-label {
		display: block;
		font-size: 12px;
		font-weight: 600;
		color: #334155;
		margin-bottom: 6px;
	}

	.autocomplete-container {
		min-height: 40px;
		border-radius: 10px;
		border: 1px solid #cbd5e1;
		background: #ffffff;
		padding: 2px;
		color-scheme: light;
	}

	.autocomplete-container :global(gmp-place-autocomplete) {
		width: 100%;
		display: block;
		color-scheme: light;
	}

	.fallback-input {
		width: 100%;
		border: none;
		padding: 8px 10px;
		font-size: 13px;
		color: #334155;
		background: transparent;
		box-sizing: border-box;
	}

	.active-origin-row {
		margin-top: 8px;
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		align-items: center;
	}

	.origin-pill {
		font-size: 11px;
		color: #475569;
		background: #f1f5f9;
		padding: 3px 8px;
		border-radius: 9999px;
		max-width: 100%;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.zone-pill {
		font-size: 11px;
		font-weight: 600;
		padding: 3px 8px;
		border-radius: 9999px;
		background: #fef3c7;
		color: #92400e;
	}

	.zone-pill.in-zone {
		background: #dcfce7;
		color: #166534;
	}

	.mode-pills {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 6px;
		margin: 12px 0;
	}

	.mode-pill {
		padding: 8px 10px;
		border-radius: 9px;
		border: 1px solid #cbd5e1;
		background: #f8fafc;
		color: #334155;
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.mode-pill:hover {
		border-color: #0f766e;
		color: #0f766e;
	}

	.mode-pill.active {
		background: #0f766e;
		border-color: #0f766e;
		color: #ffffff;
	}

	.route-summary {
		background: #f8fafc;
		border: 1px solid #e2e8f0;
		border-radius: 10px;
		padding: 12px;
	}

	.route-metrics {
		display: flex;
		align-items: center;
		gap: 16px;
	}

	.metric-label {
		display: block;
		font-size: 11px;
		font-weight: 600;
		color: #64748b;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.metric-value {
		font-size: 18px;
		font-weight: 700;
		color: #0f172a;
	}

	.divider {
		width: 1px;
		height: 30px;
		background: #cbd5e1;
	}

	.route-caption {
		margin: 8px 0 0;
		font-size: 12px;
		color: #475569;
	}

	.route-muted {
		margin: 0;
		font-size: 12px;
		color: #64748b;
	}

	.route-error {
		margin: 0;
		font-size: 12px;
		color: #b91c1c;
	}
</style>
