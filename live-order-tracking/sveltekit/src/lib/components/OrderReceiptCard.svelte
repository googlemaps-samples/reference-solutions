<script lang="ts">
	import {
		BASKET_ITEMS,
		BASKET_SUBTOTAL_USD,
		KITCHEN_HUB,
		TAX_RATE,
		formatCurrency,
		type AddressValidationSummary,
		type ComputedRouteSummary,
		type OrderLifecycle,
		type ZoneEvaluation
	} from '#lib/delivery';

	interface Props {
		orderId: string;
		orderLifecycle: OrderLifecycle;
		validation: AddressValidationSummary | null;
		routeSummary: ComputedRouteSummary | null;
		zoneEvaluation: ZoneEvaluation | null;
	}

	let { orderId, orderLifecycle, validation, routeSummary, zoneEvaluation }: Props = $props();

	const deliveryFee = $derived(zoneEvaluation?.feeUsd ?? 0);
	const taxAmount = $derived(BASKET_SUBTOTAL_USD * TAX_RATE);
	const orderTotal = $derived(BASKET_SUBTOTAL_USD + deliveryFee + taxAmount);

	const staticReceiptMapUrl = $derived.by(() => {
		if (!validation?.coordinates || !routeSummary) return '';
		const params = new URLSearchParams({
			originLat: String(KITCHEN_HUB.coords.lat),
			originLng: String(KITCHEN_HUB.coords.lng),
			destLat: String(validation.coordinates.lat),
			destLng: String(validation.coordinates.lng),
			enc: routeSummary.encodedPolyline
		});
		return `/api/maps/static-receipt?${params.toString()}`;
	});

	let staticImageLoadError = $state(false);

	$effect(() => {
		// Reset load error whenever receipt route URL changes
		if (staticReceiptMapUrl) {
			staticImageLoadError = false;
		}
	});
</script>

<section
	id="order-receipt-card"
	data-testid="order-receipt-card"
	class="card"
>
	<div class="card-header">
		<div>
			<span class="step-tag">Step 3 • Order Receipt</span>
			<h2>Itemized Receipt &amp; Route Map</h2>
		</div>
		<span class="order-id mono">#{orderId}</span>
	</div>

	<div class="receipt-meta">
		<div>
			<span class="meta-label">From</span>
			<span class="meta-val">{KITCHEN_HUB.name}</span>
		</div>
		<div>
			<span class="meta-label">To</span>
			<span class="meta-val">{validation?.standardizedAddress ?? 'Pending address'}</span>
		</div>
		<div>
			<span class="meta-label">Status</span>
			<span class="meta-val status-text">
				{#if orderLifecycle === 'checkout'}
					Draft Checkout
				{:else if orderLifecycle === 'confirmed'}
					Confirmed at Kitchen
				{:else if orderLifecycle === 'en_route'}
					Courier En Route
				{:else}
					Delivered
				{/if}
			</span>
		</div>
	</div>

	{#if staticReceiptMapUrl}
		<div class="static-map-frame">
			{#if !staticImageLoadError}
				<img
					id="static-receipt-map-img"
					data-testid="static-receipt-map-img"
					src={staticReceiptMapUrl}
					alt="Maps Static API route summary from Fulton Market Kitchen to customer drop-off"
					width="600"
					height="260"
					class="static-map-img"
					onerror={() => {
						staticImageLoadError = true;
					}}
				/>
			{:else}
				<div class="static-map-fallback">
					Static receipt map unavailable — confirm Maps Static API is enabled for your API key.
				</div>
			{/if}
		</div>
	{/if}

	<ul class="items-list">
		{#each BASKET_ITEMS as item (item.id)}
			<li class="item-row">
				<div>
					<span class="item-name">{item.quantity}× {item.name}</span>
					<span class="item-cat">{item.category}</span>
				</div>
				<span class="item-price">{formatCurrency(item.unitPriceUsd * item.quantity)}</span>
			</li>
		{/each}
	</ul>

	<div class="totals">
		<div class="total-row">
			<span>Basket Subtotal</span>
			<span>{formatCurrency(BASKET_SUBTOTAL_USD)}</span>
		</div>
		<div class="total-row">
			<span>Delivery Fee ({zoneEvaluation?.tierLabel ?? 'Pending'})</span>
			<span>{zoneEvaluation?.feeUsd != null ? formatCurrency(zoneEvaluation.feeUsd) : '—'}</span>
		</div>
		<div class="total-row">
			<span>Chicago Tax (10.25%)</span>
			<span>{formatCurrency(taxAmount)}</span>
		</div>
		<div class="total-row total-grand">
			<span>Order Total</span>
			<span>{formatCurrency(orderTotal)}</span>
		</div>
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
		gap: 8px;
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

	.order-id {
		font-size: 12px;
		font-weight: 700;
		color: var(--text-secondary);
		background: var(--bg-subtle);
		border: 1px solid var(--border-subtle);
		padding: 3px 8px;
		border-radius: 6px;
	}

	.mono {
		font-family: var(--font-mono);
	}

	.receipt-meta {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 12px;
		background: var(--bg-subtle);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		padding: 9px 11px;
	}

	.receipt-meta > div {
		display: flex;
		justify-content: space-between;
		gap: 8px;
	}

	.meta-label {
		color: var(--text-muted);
		font-weight: 600;
	}

	.meta-val {
		color: var(--text-primary);
		font-weight: 600;
		text-align: right;
	}

	.status-text {
		color: var(--brand-primary);
	}

	.static-map-frame {
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		overflow: hidden;
		background: #eef2f6;
	}

	.static-map-img {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 600 / 260;
		object-fit: cover;
	}

	.static-map-fallback {
		padding: 16px;
		font-size: 12px;
		color: var(--text-secondary);
		text-align: center;
	}

	.items-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.item-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		font-size: 12.5px;
	}

	.item-name {
		display: block;
		font-weight: 600;
		color: var(--text-primary);
	}

	.item-cat {
		display: block;
		font-size: 11px;
		color: var(--text-muted);
	}

	.item-price {
		font-weight: 600;
		color: var(--text-primary);
	}

	.totals {
		border-top: 1px dashed var(--border-strong);
		padding-top: 10px;
		display: flex;
		flex-direction: column;
		gap: 5px;
	}

	.total-row {
		display: flex;
		justify-content: space-between;
		font-size: 12px;
		color: var(--text-secondary);
	}

	.total-grand {
		border-top: 1px solid var(--border-subtle);
		padding-top: 6px;
		margin-top: 2px;
		font-size: 14px;
		font-weight: 800;
		color: var(--text-primary);
	}
</style>
