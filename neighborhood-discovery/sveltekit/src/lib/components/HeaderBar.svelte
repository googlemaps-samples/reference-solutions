<script lang="ts">
	import { NEIGHBORHOOD_PRESETS } from '../types';

	interface Props {
		selectedPresetId: string;
		showRadiusCircle: boolean;
		comparisonCount: number;
		showComparison: boolean;
		mapsReady: boolean;
		isSearching: boolean;
		autocompleteMount?: HTMLElement | null;
		onPresetChange: (presetId: string) => void;
		onGeocodeClick: () => void;
		onToggleRadius: () => void;
		onToggleComparison: () => void;
		onPinCurrentCenterClick: () => void;
	}

	let {
		selectedPresetId,
		showRadiusCircle,
		comparisonCount,
		showComparison,
		mapsReady,
		isSearching,
		autocompleteMount = $bindable(null),
		onPresetChange,
		onGeocodeClick,
		onToggleRadius,
		onToggleComparison,
		onPinCurrentCenterClick
	}: Props = $props();
</script>

<header class="header-bar">
	<div class="brand">
		<span class="brand-dot" aria-hidden="true">LDN</span>
		<div class="brand-text">
			<h1>London Neighborhood Discovery</h1>
			<span class="brand-sub">Places API (New) · 5 km Radius</span>
		</div>
	</div>

	<div class="header-controls">
		<div class="search-group">
			<div
				id="neighborhood-autocomplete-input"
				data-testid="neighborhood-autocomplete-input"
				class="autocomplete-host"
				bind:this={autocompleteMount}
			>
				{#if !mapsReady}
					<input
						type="text"
						class="fallback-search-input"
						placeholder="Enter London address or area..."
						disabled
						aria-label="Address or neighborhood search"
					/>
				{/if}
			</div>
			<button
				id="address-geocode-button"
				data-testid="address-geocode-button"
				type="button"
				class="btn btn-primary"
				onclick={onGeocodeClick}
				disabled={!mapsReady || isSearching}
				title="Geocode entered address or area"
			>
				Geocode
			</button>
		</div>

		<label class="preset-label">
			<span class="sr-only">Central London Neighborhood</span>
			<select
				id="neighborhood-preset-select"
				data-testid="neighborhood-preset-select"
				class="preset-select"
				value={selectedPresetId}
				onchange={(e) => onPresetChange(e.currentTarget.value)}
				disabled={!mapsReady || isSearching}
			>
				{#each NEIGHBORHOOD_PRESETS as preset (preset.id)}
					<option value={preset.id}>{preset.label}</option>
				{/each}
			</select>
		</label>

		<button
			id="radius-toggle-circle"
			data-testid="radius-toggle-circle"
			type="button"
			class={['btn', 'btn-chip', { active: showRadiusCircle }]}
			onclick={onToggleRadius}
			disabled={!mapsReady}
			aria-pressed={showRadiusCircle}
			title="Toggle 5 km search radius circle"
		>
			5 km Circle: {showRadiusCircle ? 'On' : 'Off'}
		</button>

		<button
			id="pin-community-spot-button"
			data-testid="pin-community-spot-button"
			type="button"
			class="btn btn-secondary"
			onclick={onPinCurrentCenterClick}
			disabled={!mapsReady}
			title="Pin a community spot at map center or click anywhere on the map"
		>
			+ Pin Spot
		</button>

		<button
			id="toggle-comparison-button"
			data-testid="toggle-comparison-button"
			type="button"
			class={['btn', 'btn-compare', { active: showComparison }]}
			onclick={onToggleComparison}
			aria-expanded={showComparison}
		>
			Compare ({comparisonCount}/3)
		</button>
	</div>
</header>

<style>
	.header-bar {
		height: var(--header-height);
		flex-shrink: 0;
		background: var(--bg-surface);
		border-bottom: 1px solid var(--border-color);
		padding: 0 16px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		z-index: 30;
		box-shadow: var(--shadow-sm);
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
		flex-shrink: 0;
	}

	.brand-dot {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 34px;
		height: 34px;
		border-radius: 9px;
		background: linear-gradient(135deg, #1d4ed8, #0f766e);
		color: #ffffff;
		font-weight: 800;
		font-size: 11px;
		letter-spacing: 0.04em;
		flex-shrink: 0;
	}

	.brand-text h1 {
		margin: 0;
		font-size: 15px;
		font-weight: 700;
		line-height: 1.2;
		color: var(--text-primary);
		white-space: nowrap;
	}

	.brand-sub {
		display: block;
		font-size: 11px;
		color: var(--text-muted);
		white-space: nowrap;
	}

	.header-controls {
		display: flex;
		align-items: center;
		gap: 8px;
		flex: 1;
		justify-content: flex-end;
		min-width: 0;
	}

	.search-group {
		display: flex;
		align-items: center;
		gap: 6px;
		flex: 1;
		max-width: 390px;
		min-width: 180px;
	}

	.autocomplete-host {
		flex: 1;
		min-width: 0;
		height: 38px;
		display: flex;
		align-items: center;
	}

	.autocomplete-host :global(gmp-place-autocomplete) {
		width: 100%;
		height: 38px;
		color-scheme: light;
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-sm);
		background: var(--bg-surface);
	}

	.fallback-search-input {
		width: 100%;
		height: 38px;
		padding: 0 10px;
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-sm);
		background: var(--bg-subtle);
		font-size: 13px;
	}

	.preset-select {
		height: 38px;
		padding: 0 10px;
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-sm);
		background: var(--bg-surface);
		font-size: 13px;
		font-weight: 500;
		color: var(--text-primary);
	}

	.btn {
		height: 38px;
		padding: 0 12px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--border-strong);
		background: var(--bg-surface);
		font-size: 13px;
		font-weight: 600;
		white-space: nowrap;
		transition:
			background 0.15s ease,
			border-color 0.15s ease,
			color 0.15s ease;
	}

	.btn:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}

	.btn-primary {
		background: var(--accent);
		border-color: var(--accent);
		color: #ffffff;
	}

	.btn-primary:hover:not(:disabled) {
		background: var(--accent-hover);
	}

	.btn-secondary:hover:not(:disabled) {
		background: var(--bg-hover);
	}

	.btn-chip.active {
		background: var(--accent-soft);
		border-color: var(--accent);
		color: var(--accent);
	}

	.btn-compare.active {
		background: #0f172a;
		border-color: #0f172a;
		color: #ffffff;
	}

	@media (max-width: 1180px) {
		.brand-sub {
			display: none;
		}
	}

	@media (max-width: 960px) {
		.header-bar {
			height: auto;
			padding: 10px 12px;
			flex-wrap: wrap;
		}

		.header-controls {
			width: 100%;
			flex-wrap: wrap;
			justify-content: flex-start;
		}

		.search-group {
			max-width: none;
			width: 100%;
		}
	}
</style>
