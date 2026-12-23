<script lang="ts">
	import {
		formatCurrency,
		formatDistanceKm,
		formatDurationEta,
		getCourierMilestone,
		type AddressValidationSummary,
		type ComputedRouteSummary,
		type OrderLifecycle,
		type ZoneEvaluation
	} from '#lib/delivery';

	interface Props {
		validation: AddressValidationSummary | null;
		routeSummary: ComputedRouteSummary | null;
		zoneEvaluation: ZoneEvaluation | null;
		orderLifecycle: OrderLifecycle;
		courierProgress: number;
		isSimulating: boolean;
		onPlaceOrder: () => void;
		onToggleSimulation: () => void;
	}

	let {
		validation,
		routeSummary,
		zoneEvaluation,
		orderLifecycle,
		courierProgress,
		isSimulating,
		onPlaceOrder,
		onToggleSimulation
	}: Props = $props();

	const canPlaceOrder = $derived(
		Boolean(validation?.isDeliverable && zoneEvaluation?.eligible && routeSummary)
	);

	const remainingDistance = $derived(
		routeSummary ? Math.max(0, Math.round(routeSummary.distanceMeters * (1 - courierProgress))) : 0
	);

	const remainingEtaMillis = $derived(
		routeSummary ? Math.max(0, Math.round(routeSummary.durationMillis * (1 - courierProgress))) : 0
	);

	const milestoneText = $derived(getCourierMilestone(courierProgress, isSimulating));
</script>

<section class="card">
	<div class="card-header">
		<div>
			<span class="step-tag">Step 2 • Pricing &amp; Dispatch</span>
			<h2>Delivery Fee, ETA &amp; Live Courier</h2>
		</div>
	</div>

	<div
		id="delivery-fee-eta-summary"
		data-testid="delivery-fee-eta-summary"
		class="pricing-summary"
	>
		{#if routeSummary && zoneEvaluation}
			<div class="pricing-grid">
				<div class="pricing-tile">
					<span class="tile-label">Road Distance</span>
					<strong class="tile-value">{routeSummary.formattedDistance}</strong>
					<span class="tile-sub">Limit: 8.00 km</span>
				</div>
				<div class="pricing-tile">
					<span class="tile-label">Traffic-Aware ETA</span>
					<strong class="tile-value">{routeSummary.formattedEta}</strong>
					<span class="tile-sub">Live driving route</span>
				</div>
				<div class="pricing-tile">
					<span class="tile-label">Delivery Fee</span>
					<strong class="tile-value {zoneEvaluation.eligible ? 'fee-ok' : 'fee-err'}">
						{zoneEvaluation.feeUsd !== null ? formatCurrency(zoneEvaluation.feeUsd) : 'N/A'}
					</strong>
					<span class="tile-sub">{zoneEvaluation.tierLabel}</span>
				</div>
			</div>
			<p class="zone-reason">{zoneEvaluation.reason}</p>
		{:else}
			<p class="empty-hint">Computing road distance, tiered delivery fee, and traffic-aware ETA...</p>
		{/if}
	</div>

	<div class="dispatch-actions">
		<button
			id="place-order-btn"
			data-testid="place-order-btn"
			type="button"
			class="btn btn-accent"
			disabled={!canPlaceOrder}
			onclick={onPlaceOrder}
		>
			{#if orderLifecycle === 'checkout'}
				Place Order &amp; Dispatch Courier
			{:else if orderLifecycle === 'delivered'}
				Re-Order &amp; Dispatch Again
			{:else}
				Restart Live Dispatch
			{/if}
		</button>

		<button
			id="courier-simulation-toggle-btn"
			data-testid="courier-simulation-toggle-btn"
			type="button"
			class="btn btn-secondary"
			disabled={!canPlaceOrder}
			onclick={onToggleSimulation}
		>
			{#if courierProgress >= 1}
				Replay Courier
			{:else if isSimulating}
				Pause Courier
			{:else if courierProgress > 0}
				Resume Courier
			{:else}
				Simulate Courier
			{/if}
		</button>
	</div>

	<div
		id="courier-progress-panel"
		data-testid="courier-progress-panel"
		class="courier-panel"
	>
		<div class="courier-header">
			<span class="courier-status">{milestoneText}</span>
			<span class="courier-pct">{Math.round(courierProgress * 100)}%</span>
		</div>

		<div class="progress-track" role="progressbar" aria-valuenow={Math.round(courierProgress * 100)} aria-valuemin={0} aria-valuemax={100}>
			<div class="progress-fill" style="width: {Math.round(courierProgress * 100)}%"></div>
		</div>

		{#if routeSummary}
			<div class="courier-meta">
				<span>Remaining: {formatDistanceKm(remainingDistance)}</span>
				<span>
					ETA: {courierProgress >= 1 ? 'Arrived' : formatDurationEta(remainingEtaMillis)}
				</span>
			</div>
		{/if}
	</div>
</section>

<style>
	.card {
		background: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		padding: 16px;
		box-shadow: var(--shadow-sm);
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.card-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.step-tag {
		display: block;
		font-size: 11px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--brand-primary);
		margin-bottom: 2px;
	}

	h2 {
		margin: 0;
		font-size: 15px;
		font-weight: 700;
		color: var(--text-primary);
	}

	.pricing-summary {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.pricing-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
	}

	.pricing-tile {
		background: var(--bg-subtle);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		padding: 8px 9px;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.tile-label {
		font-size: 10px;
		font-weight: 600;
		text-transform: uppercase;
		color: var(--text-muted);
	}

	.tile-value {
		font-size: 15px;
		font-weight: 800;
		color: var(--text-primary);
	}

	.fee-ok {
		color: var(--brand-primary);
	}

	.fee-err {
		color: var(--status-danger);
	}

	.tile-sub {
		font-size: 10px;
		color: var(--text-secondary);
		line-height: 1.25;
	}

	.zone-reason {
		margin: 0;
		font-size: 12px;
		color: var(--text-secondary);
		line-height: 1.4;
	}

	.dispatch-actions {
		display: grid;
		grid-template-columns: 1.35fr 1fr;
		gap: 8px;
	}

	.btn {
		border: none;
		border-radius: 8px;
		font-weight: 700;
		font-size: 12.5px;
		padding: 10px 12px;
		cursor: pointer;
		transition: background-color 0.15s ease, opacity 0.15s ease;
	}

	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.btn-accent {
		background: var(--accent-warm);
		color: #ffffff;
	}

	.btn-accent:hover:not(:disabled) {
		background: #c2410c;
	}

	.btn-secondary {
		background: var(--bg-subtle);
		color: var(--text-primary);
		border: 1px solid var(--border-strong);
	}

	.btn-secondary:hover:not(:disabled) {
		background: #eef2f6;
	}

	.courier-panel {
		background: var(--bg-subtle);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		padding: 10px 12px;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.courier-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-size: 12px;
	}

	.courier-status {
		font-weight: 700;
		color: var(--text-primary);
	}

	.courier-pct {
		font-family: var(--font-mono);
		font-weight: 700;
		color: var(--brand-primary);
	}

	.progress-track {
		width: 100%;
		height: 8px;
		background: #e2e8f0;
		border-radius: 999px;
		overflow: hidden;
	}

	.progress-fill {
		height: 100%;
		background: linear-gradient(90deg, #0f766e, #14b8a6);
		border-radius: 999px;
		transition: width 0.12s linear;
	}

	.courier-meta {
		display: flex;
		justify-content: space-between;
		font-size: 11px;
		color: var(--text-secondary);
	}

	.empty-hint {
		margin: 0;
		font-size: 12px;
		color: var(--text-muted);
	}
</style>
