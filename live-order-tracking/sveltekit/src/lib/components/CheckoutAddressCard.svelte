<script lang="ts">
	import {
		OUT_OF_ZONE_PRESET_ADDRESS,
		SEED_CUSTOMER_ADDRESS,
		type AddressValidationSummary,
		type ZoneEvaluation
	} from '#lib/delivery';

	interface Props {
		addressInput: string;
		isLoading: boolean;
		validationError: string | null;
		validation: AddressValidationSummary | null;
		zoneEvaluation: ZoneEvaluation | null;
		autocompleteContainer: HTMLDivElement | undefined;
		onAddressInputChange: (value: string) => void;
		onValidateAddress: (address: string) => void;
	}

	let {
		addressInput,
		isLoading,
		validationError,
		validation,
		zoneEvaluation,
		autocompleteContainer = $bindable(),
		onAddressInputChange,
		onValidateAddress
	}: Props = $props();

	function handleFormSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (addressInput.trim()) {
			onValidateAddress(addressInput.trim());
		}
	}
</script>

<section class="card">
	<div class="card-header">
		<div>
			<span class="step-tag">Step 1 • Checkout</span>
			<h2>Delivery Address &amp; Zone Check</h2>
		</div>
		{#if zoneEvaluation}
			<span
				id="zone-eligibility-badge"
				data-testid="zone-eligibility-badge"
				class="pill {zoneEvaluation.eligible && validation?.isDeliverable ? 'pill-success' : 'pill-danger'}"
			>
				{zoneEvaluation.eligible && validation?.isDeliverable ? 'Eligible for Delivery' : 'Outside Zone / Ineligible'}
			</span>
		{:else}
			<span id="zone-eligibility-badge" data-testid="zone-eligibility-badge" class="pill pill-neutral">
				Checking Zone
			</span>
		{/if}
	</div>

	<div class="field-group">
		<label class="field-label" for="checkout-address-input">Search with Places Autocomplete</label>
		<div
			id="checkout-address-autocomplete"
			data-testid="checkout-address-autocomplete"
			class="autocomplete-host"
			bind:this={autocompleteContainer}
		></div>
	</div>

	<form class="address-form" onsubmit={handleFormSubmit}>
		<div class="input-row">
			<input
				id="checkout-address-input"
				type="text"
				class="text-input"
				placeholder="Enter Chicago street address..."
				value={addressInput}
				oninput={(e) => onAddressInputChange((e.currentTarget as HTMLInputElement).value)}
				disabled={isLoading}
				aria-label="Delivery street address"
			/>
			<button
				id="validate-address-btn"
				data-testid="validate-address-btn"
				type="submit"
				class="btn btn-primary"
				disabled={isLoading || !addressInput.trim()}
			>
				{isLoading ? 'Checking...' : 'Validate'}
			</button>
		</div>
	</form>

	<div class="preset-row">
		<button
			id="preset-address-in-zone-btn"
			data-testid="preset-address-in-zone-btn"
			type="button"
			class="btn btn-secondary btn-sm"
			disabled={isLoading}
			onclick={() => {
				onAddressInputChange(SEED_CUSTOMER_ADDRESS);
				onValidateAddress(SEED_CUSTOMER_ADDRESS);
			}}
		>
			In-Zone: 401 N Michigan Ave
		</button>
		<button
			id="preset-address-out-of-zone-btn"
			data-testid="preset-address-out-of-zone-btn"
			type="button"
			class="btn btn-secondary btn-sm"
			disabled={isLoading}
			onclick={() => {
				onAddressInputChange(OUT_OF_ZONE_PRESET_ADDRESS);
				onValidateAddress(OUT_OF_ZONE_PRESET_ADDRESS);
			}}
		>
			Out-of-Zone: 5801 S Ellis Ave
		</button>
	</div>

	{#if validationError}
		<div class="alert alert-danger" role="alert">
			{validationError}
		</div>
	{/if}

	<div
		id="validation-status-panel"
		data-testid="validation-status-panel"
		class="status-panel"
	>
		{#if validation}
			<div class="status-top">
				<span class="status-title">Address Validation Verdict</span>
				<span class="badge {validation.isDeliverable ? 'badge-success' : 'badge-warning'}">
					{validation.isDeliverable ? 'Deliverable' : 'Needs Review'}
				</span>
			</div>

			<p class="standardized-address">{validation.standardizedAddress}</p>
			<p class="verdict-note">{validation.deliverabilityNote}</p>

			<div class="metrics-grid">
				<div class="metric-item">
					<span class="metric-label">Validation Granularity</span>
					<span class="metric-value mono">{validation.validationGranularity}</span>
				</div>
				<div class="metric-item">
					<span class="metric-label">Geocode Granularity</span>
					<span class="metric-value mono">{validation.geocodeGranularity}</span>
				</div>
				<div class="metric-item">
					<span class="metric-label">Address Complete</span>
					<span class="metric-value">{validation.addressComplete ? 'Yes' : 'No'}</span>
				</div>
				<div class="metric-item">
					<span class="metric-label">Property Type</span>
					<span class="metric-value">
						{#if validation.metadata.poBox}
							PO Box
						{:else if validation.metadata.business}
							Commercial / Business
						{:else if validation.metadata.residential}
							Residential
						{:else}
							Standard Premise
						{/if}
					</span>
				</div>
			</div>

			<div class="flags-row">
				<span class="flag-chip {validation.hasUnconfirmedComponents ? 'flag-warn' : 'flag-ok'}">
					Unconfirmed: {validation.hasUnconfirmedComponents ? 'Yes' : 'No'}
				</span>
				<span class="flag-chip">
					Inferred: {validation.hasInferredComponents ? 'Yes' : 'No'}
				</span>
				<span class="flag-chip">
					Replaced: {validation.hasReplacedComponents ? 'Yes' : 'No'}
				</span>
				{#if validation.uspsData.cassProcessed}
					<span class="flag-chip flag-ok">
						USPS DPV: {validation.uspsData.dpvConfirmation ?? 'CASS'}
					</span>
				{/if}
			</div>

			{#if zoneEvaluation}
				<div class="zone-checks">
					<div class="zone-check-row">
						<span>Chicago Polygon Geofence</span>
						<strong class={zoneEvaluation.isInsidePolygon ? 'text-ok' : 'text-err'}>
							{zoneEvaluation.isInsidePolygon ? 'Inside Zone' : 'Outside Polygon'}
						</strong>
					</div>
					<div class="zone-check-row">
						<span>8.0 km Road Distance Cap</span>
						<strong class={zoneEvaluation.isWithinDistanceLimit ? 'text-ok' : 'text-err'}>
							{zoneEvaluation.isWithinDistanceLimit ? 'Within Limit' : 'Exceeds 8 km'}
						</strong>
					</div>
				</div>
			{/if}
		{:else}
			<p class="empty-hint">
				Select or enter a Chicago address to verify deliverability via the Address Validation API.
			</p>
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
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px;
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

	.pill {
		font-size: 11px;
		font-weight: 700;
		padding: 4px 9px;
		border-radius: 999px;
		white-space: nowrap;
	}

	.pill-success {
		background: var(--status-success-bg);
		color: var(--status-success);
	}

	.pill-danger {
		background: var(--status-danger-bg);
		color: var(--status-danger);
	}

	.pill-neutral {
		background: var(--bg-subtle);
		color: var(--text-secondary);
		border: 1px solid var(--border-subtle);
	}

	.field-group {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.field-label {
		font-size: 12px;
		font-weight: 600;
		color: var(--text-secondary);
	}

	.autocomplete-host {
		width: 100%;
		min-height: 40px;
	}

	.autocomplete-host :global(gmp-place-autocomplete) {
		width: 100%;
		color-scheme: light;
		border: 1px solid var(--border-strong);
		border-radius: 8px;
		background: #ffffff;
	}

	.address-form {
		margin: 0;
	}

	.input-row {
		display: flex;
		gap: 8px;
	}

	.text-input {
		flex: 1;
		min-width: 0;
		padding: 8px 11px;
		border: 1px solid var(--border-strong);
		border-radius: 8px;
		font-size: 13px;
		color: var(--text-primary);
		background: var(--bg-surface);
	}

	.text-input:focus {
		outline: 2px solid rgba(15, 118, 110, 0.25);
		border-color: var(--brand-primary);
	}

	.preset-row {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.btn {
		border: none;
		border-radius: 8px;
		font-weight: 600;
		cursor: pointer;
		transition: background-color 0.15s ease, opacity 0.15s ease;
	}

	.btn:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}

	.btn-primary {
		background: var(--brand-primary);
		color: #ffffff;
		padding: 8px 14px;
		font-size: 13px;
	}

	.btn-primary:hover:not(:disabled) {
		background: var(--brand-primary-hover);
	}

	.btn-secondary {
		background: var(--bg-subtle);
		color: var(--text-primary);
		border: 1px solid var(--border-strong);
	}

	.btn-secondary:hover:not(:disabled) {
		background: #eef2f6;
	}

	.btn-sm {
		padding: 5px 9px;
		font-size: 11px;
	}

	.alert {
		padding: 8px 10px;
		border-radius: 8px;
		font-size: 12px;
		line-height: 1.4;
	}

	.alert-danger {
		background: var(--status-danger-bg);
		color: var(--status-danger);
		border: 1px solid #fecaca;
	}

	.status-panel {
		background: var(--bg-subtle);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		padding: 12px;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.status-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.status-title {
		font-size: 12px;
		font-weight: 700;
		color: var(--text-secondary);
	}

	.badge {
		font-size: 11px;
		font-weight: 700;
		padding: 2px 8px;
		border-radius: 6px;
	}

	.badge-success {
		background: var(--status-success-bg);
		color: var(--status-success);
	}

	.badge-warning {
		background: var(--status-warning-bg);
		color: var(--status-warning);
	}

	.standardized-address {
		margin: 0;
		font-size: 13px;
		font-weight: 700;
		color: var(--text-primary);
	}

	.verdict-note {
		margin: 0;
		font-size: 12px;
		color: var(--text-secondary);
		line-height: 1.4;
	}

	.metrics-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}

	.metric-item {
		background: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		border-radius: 7px;
		padding: 6px 8px;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.metric-label {
		font-size: 10px;
		font-weight: 600;
		text-transform: uppercase;
		color: var(--text-muted);
	}

	.metric-value {
		font-size: 12px;
		font-weight: 600;
		color: var(--text-primary);
	}

	.mono {
		font-family: var(--font-mono);
	}

	.flags-row {
		display: flex;
		flex-wrap: wrap;
		gap: 5px;
	}

	.flag-chip {
		font-size: 11px;
		padding: 2px 7px;
		border-radius: 5px;
		background: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		color: var(--text-secondary);
	}

	.flag-ok {
		border-color: #bbf7d0;
		color: var(--status-success);
		background: #f0fdf4;
	}

	.flag-warn {
		border-color: #fde68a;
		color: var(--status-warning);
		background: #fffbeb;
	}

	.zone-checks {
		border-top: 1px solid var(--border-subtle);
		padding-top: 8px;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.zone-check-row {
		display: flex;
		justify-content: space-between;
		font-size: 12px;
		color: var(--text-secondary);
	}

	.text-ok {
		color: var(--status-success);
	}

	.text-err {
		color: var(--status-danger);
	}

	.empty-hint {
		margin: 0;
		font-size: 12px;
		color: var(--text-muted);
	}
</style>
