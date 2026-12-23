<script lang="ts">
	import type { ClinicDetails, ViewMode } from '../types';

	interface Props {
		clinic: ClinicDetails | null;
		loadingClinic: boolean;
		showCoverageOverlay: boolean;
		viewMode: ViewMode;
		streetViewAvailable: boolean;
		onToggleCoverage: () => void;
		onToggleStreetView: () => void;
		onSetViewMode: (mode: ViewMode) => void;
	}

	let {
		clinic,
		loadingClinic,
		showCoverageOverlay,
		viewMode,
		streetViewAvailable,
		onToggleCoverage,
		onToggleStreetView,
		onSetViewMode
	}: Props = $props();

	let isStreetViewVisible = $derived(viewMode === 'split' || viewMode === 'streetview');
</script>

<header class="clinic-header" data-testid="clinic-header">
	<div class="brand-group">
		<div class="brand-mark" aria-hidden="true">
			<svg width="20" height="20" viewBox="0 0 24 24" fill="none">
				<path
					d="M12 4v16M4 12h16"
					stroke="currentColor"
					stroke-width="2.75"
					stroke-linecap="round"
				/>
			</svg>
		</div>
		<div class="brand-copy">
			<div class="brand-title-row">
				<h1 class="brand-title">
					{clinic?.displayName ?? '450 Sutter Dental Studio'}
				</h1>
				{#if loadingClinic}
					<span class="status-pill status-neutral">Loading status…</span>
				{:else if clinic?.isOpenNow === true}
					<span class="status-pill status-open">Open Now</span>
				{:else if clinic?.isOpenNow === false}
					<span class="status-pill status-closed">Closed</span>
				{:else}
					<span class="status-pill status-neutral">San Francisco</span>
				{/if}
			</div>
			<p class="brand-subtitle">
				{#if clinic?.formattedAddress}
					<span>{clinic.formattedAddress}</span>
				{:else}
					<span>Union Square · San Francisco, CA</span>
				{/if}
				{#if clinic?.nationalPhoneNumber}
					<span class="dot">·</span>
					<span>{clinic.nationalPhoneNumber}</span>
				{/if}
			</p>
		</div>
	</div>

	<div class="header-controls">
		<button
			type="button"
			class={['control-btn', showCoverageOverlay && 'active']}
			data-testid="coverage-overlay-toggle"
			aria-pressed={showCoverageOverlay}
			onclick={onToggleCoverage}
		>
			<span class={['indicator', showCoverageOverlay && 'on']}></span>
			3.5 km Home Visit Zone
		</button>

		<div class="view-switcher" role="group" aria-label="Map and Street View mode">
			<button
				type="button"
				class={['mode-btn', viewMode === 'map' && 'active']}
				onclick={() => onSetViewMode('map')}
			>
				Map
			</button>
			<button
				type="button"
				class={['mode-btn', isStreetViewVisible && 'active']}
				data-testid="street-view-toggle"
				aria-pressed={isStreetViewVisible}
				title={streetViewAvailable
					? 'Toggle Street View entrance preview'
					: 'Street View entrance preview'}
				onclick={onToggleStreetView}
			>
				{viewMode === 'split' ? 'Split View' : 'Street View'}
			</button>
			{#if isStreetViewVisible}
				<button
					type="button"
					class={['mode-btn', viewMode === 'streetview' && 'active']}
					onclick={() => onSetViewMode(viewMode === 'streetview' ? 'split' : 'streetview')}
				>
					{viewMode === 'streetview' ? 'Split' : 'Full SV'}
				</button>
			{/if}
		</div>
	</div>
</header>

<style>
	.clinic-header {
		height: 64px;
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 0 20px;
		background: #ffffff;
		border-bottom: 1px solid #e2e8f0;
		z-index: 20;
	}

	.brand-group {
		display: flex;
		align-items: center;
		gap: 12px;
		min-width: 0;
	}

	.brand-mark {
		width: 38px;
		height: 38px;
		border-radius: 10px;
		background: linear-gradient(135deg, #0f766e, #14b8a6);
		color: #ffffff;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		box-shadow: 0 2px 8px rgba(15, 118, 110, 0.25);
	}

	.brand-copy {
		min-width: 0;
	}

	.brand-title-row {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}

	.brand-title {
		margin: 0;
		font-size: 16px;
		font-weight: 700;
		color: #0f172a;
		letter-spacing: -0.01em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 340px;
	}

	.brand-subtitle {
		margin: 2px 0 0;
		font-size: 12px;
		color: #64748b;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 480px;
	}

	.dot {
		margin: 0 6px;
	}

	.status-pill {
		display: inline-flex;
		align-items: center;
		padding: 2px 8px;
		border-radius: 9999px;
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.01em;
	}

	.status-open {
		background: #dcfce7;
		color: #166534;
	}

	.status-closed {
		background: #fee2e2;
		color: #991b1b;
	}

	.status-neutral {
		background: #f1f5f9;
		color: #475569;
	}

	.header-controls {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-shrink: 0;
	}

	.control-btn {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 7px 12px;
		border-radius: 8px;
		border: 1px solid #cbd5e1;
		background: #ffffff;
		color: #334155;
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.control-btn:hover {
		border-color: #0f766e;
		color: #0f766e;
	}

	.control-btn.active {
		background: #f0fdfa;
		border-color: #0f766e;
		color: #0f766e;
	}

	.indicator {
		width: 8px;
		height: 8px;
		border-radius: 9999px;
		background: #94a3b8;
	}

	.indicator.on {
		background: #0d9488;
		box-shadow: 0 0 0 3px rgba(13, 148, 136, 0.2);
	}

	.view-switcher {
		display: inline-flex;
		padding: 3px;
		border-radius: 9px;
		background: #f1f5f9;
		border: 1px solid #e2e8f0;
		gap: 2px;
	}

	.mode-btn {
		border: none;
		background: transparent;
		padding: 5px 11px;
		border-radius: 6px;
		font-size: 12px;
		font-weight: 600;
		color: #475569;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.mode-btn:hover {
		color: #0f172a;
	}

	.mode-btn.active {
		background: #ffffff;
		color: #0f766e;
		box-shadow: 0 1px 3px rgba(15, 23, 42, 0.1);
	}

	@media (max-width: 959px) {
		.clinic-header {
			height: auto;
			flex-wrap: wrap;
			padding: 12px 16px;
		}

		.brand-subtitle {
			max-width: 100%;
		}

		.header-controls {
			width: 100%;
			justify-content: space-between;
			flex-wrap: wrap;
		}
	}
</style>
