<script lang="ts">
	import type { LoadedGmpLibraries } from '#lib/maps/gmpLoader';
	import { GMP_ATTRIBUTION_ID } from '#lib/maps/gmpLoader';
	import type { PropertyFilters, PropertyType } from '#lib/types/realEstate';

	interface Props {
		libs: LoadedGmpLibraries | null;
		filters: PropertyFilters;
		filteredCount: number;
		totalCount: number;
		hasDrawnArea: boolean;
		onFiltersChange: (next: PropertyFilters) => void;
		onPlaceSelected: (place: google.maps.places.Place) => void;
		onResetAll: () => void;
	}

	let {
		libs,
		filters,
		filteredCount,
		totalCount,
		hasDrawnArea,
		onFiltersChange,
		onPlaceSelected,
		onResetAll
	}: Props = $props();

	let autocompleteHost: HTMLDivElement | undefined = $state();
	let mountedAutocomplete = false;

	$effect(() => {
		if (!libs || !autocompleteHost || mountedAutocomplete) return;

		mountedAutocomplete = true;
		const { PlaceAutocompleteElement } = libs.places;
		const autocompleteEl = new PlaceAutocompleteElement({
			includedRegionCodes: ['us']
		});
		autocompleteEl.placeholder = 'Search SF neighborhood, street, or address...';
		autocompleteEl.internalUsageAttributionIds = [GMP_ATTRIBUTION_ID];
		autocompleteEl.locationBias = {
			center: { lat: 37.7749, lng: -122.4194 },
			radius: 25000
		};
		autocompleteEl.style.width = '100%';

		autocompleteEl.addEventListener('gmp-select', async (event: Event) => {
			const selectEvent = event as google.maps.places.PlacePredictionSelectEvent;
			if (!selectEvent.placePrediction) return;
			try {
				const place = selectEvent.placePrediction.toPlace();
				await place.fetchFields({
					fields: ['displayName', 'formattedAddress', 'location', 'viewport']
				});
				onPlaceSelected(place);
			} catch (err) {
				console.error('Failed to fetch selected place details:', err);
			}
		});

		autocompleteHost.replaceChildren(autocompleteEl);

		return () => {
			autocompleteHost?.replaceChildren();
			mountedAutocomplete = false;
		};
	});

	const hasActiveFilter = $derived(
		filters.maxPrice !== null ||
			filters.minBeds > 0 ||
			filters.propertyType !== 'ALL' ||
			hasDrawnArea
	);

	function handleMaxPriceChange(e: Event) {
		const val = (e.currentTarget as HTMLSelectElement).value;
		onFiltersChange({
			...filters,
			maxPrice: val ? Number(val) : null
		});
	}

	function handleMinBedsChange(e: Event) {
		const val = (e.currentTarget as HTMLSelectElement).value;
		onFiltersChange({
			...filters,
			minBeds: Number(val)
		});
	}

	function handlePropertyTypeChange(e: Event) {
		const val = (e.currentTarget as HTMLSelectElement).value as PropertyType | 'ALL';
		onFiltersChange({
			...filters,
			propertyType: val
		});
	}
</script>

<header class="top-bar">
	<div class="brand">
		<div class="brand-mark" aria-hidden="true">
			<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2">
				<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5z" />
			</svg>
		</div>
		<div class="brand-text">
			<span class="brand-name">BayParcel</span>
			<span class="brand-sub">SF Real Estate &amp; Commute</span>
		</div>
	</div>

	<div class="search-wrap" id="location-search-input" data-testid="location-search-input">
		<div bind:this={autocompleteHost} class="autocomplete-host">
			{#if !libs}
				<input
					type="text"
					class="fallback-search-input"
					placeholder="Search SF neighborhood, street, or address..."
					aria-label="Search San Francisco location"
					disabled
				/>
			{/if}
		</div>
	</div>

	<div class="filters-row">
		<label class="sr-only" for="filter-max-price">Maximum Price</label>
		<select
			id="filter-max-price"
			data-testid="filter-max-price"
			class="filter-select"
			value={filters.maxPrice === null ? '' : String(filters.maxPrice)}
			onchange={handleMaxPriceChange}
		>
			<option value="">Any Price</option>
			<option value="1250000">Up to $1.25M</option>
			<option value="1750000">Up to $1.75M</option>
			<option value="2500000">Up to $2.5M</option>
			<option value="3500000">Up to $3.5M</option>
		</select>

		<label class="sr-only" for="filter-min-beds">Minimum Bedrooms</label>
		<select
			id="filter-min-beds"
			data-testid="filter-min-beds"
			class="filter-select"
			value={String(filters.minBeds)}
			onchange={handleMinBedsChange}
		>
			<option value="0">Any Beds</option>
			<option value="1">1+ Beds</option>
			<option value="2">2+ Beds</option>
			<option value="3">3+ Beds</option>
			<option value="4">4+ Beds</option>
		</select>

		<label class="sr-only" for="filter-property-type">Property Type</label>
		<select
			id="filter-property-type"
			data-testid="filter-property-type"
			class="filter-select"
			value={filters.propertyType}
			onchange={handlePropertyTypeChange}
		>
			<option value="ALL">All Types</option>
			<option value="Single Family">Single Family</option>
			<option value="Condo">Condo</option>
			<option value="Townhouse">Townhouse</option>
			<option value="Multi-Family">Multi-Family</option>
		</select>

		{#if hasActiveFilter}
			<button type="button" class="reset-btn" onclick={onResetAll}>
				Reset
			</button>
		{/if}

		<span id="results-count" data-testid="results-count" class="results-badge">
			{filteredCount} {filteredCount === 1 ? 'Home' : 'Homes'}{#if filteredCount !== totalCount} of {totalCount}{/if}
		</span>
	</div>
</header>

<style>
	.top-bar {
		height: 64px;
		min-height: 64px;
		flex-shrink: 0;
		background: #ffffff;
		border-bottom: 1px solid #e2e8f0;
		padding: 0 16px;
		display: flex;
		align-items: center;
		gap: 14px;
		z-index: 20;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-shrink: 0;
	}

	.brand-mark {
		width: 34px;
		height: 34px;
		border-radius: 9px;
		background: linear-gradient(135deg, #0f766e 0%, #0d9488 100%);
		color: #ffffff;
		display: flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 2px 6px rgba(15, 118, 110, 0.25);
	}

	.brand-text {
		display: flex;
		flex-direction: column;
		line-height: 1.15;
	}

	.brand-name {
		font-size: 15px;
		font-weight: 700;
		color: #0f172a;
		letter-spacing: -0.02em;
	}

	.brand-sub {
		font-size: 11px;
		font-weight: 500;
		color: #64748b;
	}

	.search-wrap {
		flex: 1;
		min-width: 210px;
		max-width: 380px;
	}

	.autocomplete-host {
		width: 100%;
		color-scheme: light;
	}

	.autocomplete-host :global(gmp-place-autocomplete) {
		width: 100%;
		background: #f8fafc;
		border: 1px solid #cbd5e1;
		border-radius: 8px;
		color-scheme: light;
	}

	.fallback-search-input {
		width: 100%;
		height: 38px;
		padding: 0 12px;
		border: 1px solid #cbd5e1;
		border-radius: 8px;
		background: #f8fafc;
		font-size: 13px;
		color: #475569;
		box-sizing: border-box;
	}

	.filters-row {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-left: auto;
		flex-shrink: 0;
	}

	.filter-select {
		height: 36px;
		padding: 0 10px;
		border: 1px solid #cbd5e1;
		border-radius: 8px;
		background: #ffffff;
		color: #1e293b;
		font-size: 13px;
		font-weight: 500;
		cursor: pointer;
		transition: border-color 0.15s ease;
	}

	.filter-select:hover,
	.filter-select:focus {
		border-color: #0f766e;
		outline: none;
	}

	.reset-btn {
		height: 36px;
		padding: 0 11px;
		border: 1px solid #cbd5e1;
		border-radius: 8px;
		background: #f8fafc;
		color: #334155;
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;
	}

	.reset-btn:hover {
		background: #f1f5f9;
		color: #0f172a;
	}

	.results-badge {
		height: 32px;
		padding: 0 12px;
		border-radius: 999px;
		background: #f0fdfa;
		border: 1px solid #99f6e4;
		color: #0f766e;
		font-size: 12.5px;
		font-weight: 700;
		display: inline-flex;
		align-items: center;
		white-space: nowrap;
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	@media (max-width: 1080px) {
		.brand-sub {
			display: none;
		}
		.search-wrap {
			min-width: 160px;
		}
	}

	@media (max-width: 860px) {
		.top-bar {
			height: auto;
			flex-wrap: wrap;
			padding: 10px 12px;
			gap: 8px;
		}
		.search-wrap {
			order: 3;
			flex: 1 1 100%;
			max-width: none;
		}
		.filters-row {
			order: 2;
			flex-wrap: wrap;
		}
	}
</style>
