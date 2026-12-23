<script lang="ts">
	import { formatNumber, formatPriceFull } from '#lib/data/sfProperties';
	import type { PropertyListing } from '#lib/types/realEstate';

	interface Props {
		property: PropertyListing;
		isSelected: boolean;
		isHovered: boolean;
		onSelect: (property: PropertyListing) => void;
		onHoverChange: (propertyId: string | null) => void;
	}

	let { property, isSelected, isHovered, onSelect, onHoverChange }: Props = $props();

	const accentPalette = $derived.by(() => {
		switch (property.propertyType) {
			case 'Single Family':
				return { bg: 'linear-gradient(135deg, #0f766e 0%, #115e59 100%)', pill: '#ccfbf1', text: '#0f766e' };
			case 'Condo':
				return { bg: 'linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)', pill: '#dbeafe', text: '#1d4ed8' };
			case 'Townhouse':
				return { bg: 'linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%)', pill: '#ede9fe', text: '#6d28d9' };
			default:
				return { bg: 'linear-gradient(135deg, #b45309 0%, #92400e 100%)', pill: '#fef3c7', text: '#b45309' };
		}
	});
</script>

<button
	type="button"
	class={['property-card', isSelected && 'selected', isHovered && 'hovered']}
	data-testid="property-card"
	data-property-id={property.id}
	onclick={() => onSelect(property)}
	onmouseenter={() => onHoverChange(property.id)}
	onmouseleave={() => onHoverChange(null)}
>
	<div class="card-banner" style:background={accentPalette.bg}>
		<div class="banner-top">
			<span class="type-pill" style:background={accentPalette.pill} style:color={accentPalette.text}>
				{property.propertyType}
			</span>
			<span class="dom-pill">{property.daysOnMarket}d on market</span>
		</div>
		<div class="banner-bottom">
			<span class="neighborhood-tag">{property.neighborhood}</span>
			<span class="apn-tag">APN {property.apn} · {property.zoning}</span>
		</div>
	</div>

	<div class="card-body">
		<div class="price-row">
			<span class="price">{formatPriceFull(property.price)}</span>
			<span class="lot-chip">Lot {formatNumber(property.lotSqFt)} sqft</span>
		</div>

		<div class="specs-row">
			<span><strong>{property.beds}</strong> bd</span>
			<span class="dot">·</span>
			<span><strong>{property.baths}</strong> ba</span>
			<span class="dot">·</span>
			<span><strong>{formatNumber(property.sqft)}</strong> sqft</span>
		</div>

		<div class="address-line">
			{property.address}, {property.city}, {property.state} {property.zip}
		</div>

		<div class="highlights-row">
			{#each property.highlights.slice(0, 3) as highlight}
				<span class="highlight-chip">{highlight}</span>
			{/each}
		</div>
	</div>
</button>

<style>
	.property-card {
		width: 100%;
		text-align: left;
		background: #ffffff;
		border: 1.5px solid #e2e8f0;
		border-radius: 12px;
		overflow: hidden;
		padding: 0;
		cursor: pointer;
		display: flex;
		flex-direction: column;
		transition: transform 0.14s ease, box-shadow 0.14s ease, border-color 0.14s ease;
	}

	.property-card:hover,
	.property-card.hovered {
		border-color: #0d9488;
		box-shadow: 0 8px 20px rgba(15, 23, 42, 0.09);
		transform: translateY(-1px);
	}

	.property-card.selected {
		border-color: #0f766e;
		box-shadow: 0 0 0 2px rgba(15, 118, 110, 0.2), 0 8px 20px rgba(15, 23, 42, 0.1);
	}

	.card-banner {
		padding: 12px 14px;
		color: #ffffff;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.banner-top,
	.banner-bottom {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.type-pill {
		font-size: 11px;
		font-weight: 700;
		padding: 3px 8px;
		border-radius: 999px;
		letter-spacing: 0.01em;
	}

	.dom-pill {
		font-size: 11px;
		font-weight: 600;
		background: rgba(15, 23, 42, 0.35);
		color: #f8fafc;
		padding: 3px 8px;
		border-radius: 999px;
	}

	.neighborhood-tag {
		font-size: 13px;
		font-weight: 700;
		letter-spacing: -0.01em;
	}

	.apn-tag {
		font-size: 11px;
		font-weight: 500;
		color: rgba(255, 255, 255, 0.88);
	}

	.card-body {
		padding: 12px 14px 14px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.price-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.price {
		font-size: 19px;
		font-weight: 800;
		color: #0f172a;
		letter-spacing: -0.02em;
	}

	.lot-chip {
		font-size: 11px;
		font-weight: 600;
		color: #0f766e;
		background: #f0fdfa;
		border: 1px solid #ccfbf1;
		padding: 2px 8px;
		border-radius: 6px;
	}

	.specs-row {
		font-size: 13px;
		color: #334155;
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.dot {
		color: #94a3b8;
	}

	.address-line {
		font-size: 13px;
		font-weight: 500;
		color: #475569;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.highlights-row {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 4px;
	}

	.highlight-chip {
		font-size: 11px;
		font-weight: 500;
		color: #475569;
		background: #f1f5f9;
		padding: 2px 8px;
		border-radius: 5px;
	}
</style>
