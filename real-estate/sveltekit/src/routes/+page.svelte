<script lang="ts">
	import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
	import { onMount } from 'svelte';
	import ListingDetailPanel from '#lib/components/ListingDetailPanel.svelte';
	import PropertyCard from '#lib/components/PropertyCard.svelte';
	import PropertyMap from '#lib/components/PropertyMap.svelte';
	import TopFilterBar from '#lib/components/TopFilterBar.svelte';
	import { SF_PROPERTIES } from '#lib/data/sfProperties';
	import {
		isApiKeyConfigured,
		loadGmpLibraries,
		type LoadedGmpLibraries
	} from '#lib/maps/gmpLoader';
	import type {
		CommuteSummary,
		LatLngPoint,
		PropertyFilters,
		PropertyListing
	} from '#lib/types/realEstate';

	let libs = $state<LoadedGmpLibraries | null>(null);
	let loadError = $state<string | null>(null);
	let mapInstance = $state<google.maps.Map | null>(null);

	let filters = $state<PropertyFilters>({
		maxPrice: null,
		minBeds: 0,
		propertyType: 'ALL'
	});

	let drawnPolygonPath = $state<LatLngPoint[] | null>(null);
	let polygonMatchingIds = $state<string[] | null>(null);
	let selectedProperty = $state<PropertyListing | null>(null);
	let hoveredPropertyId = $state<string | null>(null);
	let commuteSummary = $state<CommuteSummary | null>(null);
	let focusPlace = $state<google.maps.places.Place | null>(null);

	const visibleProperties = $derived.by(() => {
		const polygonSet = polygonMatchingIds ? new Set(polygonMatchingIds) : null;
		return SF_PROPERTIES.filter((prop: PropertyListing) => {
			if (filters.maxPrice !== null && prop.price > filters.maxPrice) return false;
			if (filters.minBeds > 0 && prop.beds < filters.minBeds) return false;
			if (filters.propertyType !== 'ALL' && prop.propertyType !== filters.propertyType) {
				return false;
			}
			if (polygonSet && !polygonSet.has(prop.id)) return false;
			return true;
		});
	});

	$effect(() => {
		if (
			selectedProperty &&
			!visibleProperties.some((prop: PropertyListing) => prop.id === selectedProperty?.id)
		) {
			selectedProperty = null;
			commuteSummary = null;
		}
	});

	onMount(async () => {
		const apiKey = PUBLIC_GOOGLE_MAPS_API_KEY;
		if (!isApiKeyConfigured(apiKey)) {
			loadError =
				'PUBLIC_GOOGLE_MAPS_API_KEY is missing or still set to a placeholder value.';
			return;
		}

		try {
			libs = await loadGmpLibraries(apiKey);
			loadError = null;
		} catch (err) {
			loadError =
				err instanceof Error ? err.message : 'Failed to initialize Google Maps Platform.';
		}
	});

	function handlePolygonDrawn(path: LatLngPoint[] | null, matchingIds: string[] | null) {
		drawnPolygonPath = path;
		polygonMatchingIds = matchingIds;
	}

	function handleResetAll() {
		filters = {
			maxPrice: null,
			minBeds: 0,
			propertyType: 'ALL'
		};
		drawnPolygonPath = null;
		polygonMatchingIds = null;
	}

	function handleSelectProperty(property: PropertyListing) {
		selectedProperty = property;
		commuteSummary = null;
	}
</script>

<div class="app-shell">
	<TopFilterBar
		{libs}
		{filters}
		filteredCount={visibleProperties.length}
		totalCount={SF_PROPERTIES.length}
		hasDrawnArea={drawnPolygonPath !== null}
		onFiltersChange={(next) => (filters = next)}
		onPlaceSelected={(place) => (focusPlace = place)}
		onResetAll={handleResetAll}
	/>

	<main class="split-workspace">
		<aside class="left-column" aria-label="San Francisco property listings and details">
			{#if selectedProperty}
				<ListingDetailPanel
					property={selectedProperty}
					{libs}
					{mapInstance}
					onClose={() => {
						selectedProperty = null;
						commuteSummary = null;
					}}
					onCommuteComputed={(summary) => (commuteSummary = summary)}
				/>
			{:else}
				<div class="list-header">
					<h1 class="list-title">San Francisco Homes</h1>
					<span class="list-subtitle">
						Click any listing or price pin to inspect cadastral lot boundaries, Street View, and commute ETAs.
					</span>
				</div>

				<div id="property-list" data-testid="property-list" class="property-list">
					{#if visibleProperties.length === 0}
						<div class="empty-state">
							<h3>No properties match your filters</h3>
							<p>Adjust your price, bedroom, property type, or drawn search area to view listings.</p>
							<button type="button" class="empty-reset-btn" onclick={handleResetAll}>
								Reset All Filters
							</button>
						</div>
					{:else}
						{#each visibleProperties as property (property.id)}
							<PropertyCard
								{property}
								isSelected={false}
								isHovered={hoveredPropertyId === property.id}
								onSelect={handleSelectProperty}
								onHoverChange={(id) => (hoveredPropertyId = id)}
							/>
						{/each}
					{/if}
				</div>
			{/if}
		</aside>

		<PropertyMap
			{libs}
			{loadError}
			allProperties={SF_PROPERTIES}
			{visibleProperties}
			{selectedProperty}
			{hoveredPropertyId}
			{drawnPolygonPath}
			{commuteSummary}
			{focusPlace}
			onMapReady={(m) => (mapInstance = m)}
			onSelectProperty={handleSelectProperty}
			onHoverChange={(id) => (hoveredPropertyId = id)}
			onPolygonDrawn={handlePolygonDrawn}
		/>
	</main>
</div>

<style>
	.app-shell {
		height: 100vh;
		width: 100%;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		background: #f8fafc;
	}

	.split-workspace {
		flex: 1;
		min-height: 0;
		overflow: hidden;
		display: flex;
	}

	.left-column {
		width: 440px;
		flex-shrink: 0;
		min-height: 0;
		overflow-y: auto;
		background: #f8fafc;
		border-right: 1px solid #e2e8f0;
		padding: 14px 16px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.list-header {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.list-title {
		margin: 0;
		font-size: 17px;
		font-weight: 800;
		color: #0f172a;
		letter-spacing: -0.02em;
	}

	.list-subtitle {
		font-size: 12px;
		color: #64748b;
		line-height: 1.4;
	}

	.property-list {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding-bottom: 16px;
	}

	.empty-state {
		background: #ffffff;
		border: 1px dashed #cbd5e1;
		border-radius: 12px;
		padding: 24px 18px;
		text-align: center;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
	}

	.empty-state h3 {
		margin: 0;
		font-size: 15px;
		color: #0f172a;
	}

	.empty-state p {
		margin: 0;
		font-size: 12.5px;
		color: #64748b;
		line-height: 1.45;
	}

	.empty-reset-btn {
		margin-top: 4px;
		height: 34px;
		padding: 0 14px;
		border: 0;
		border-radius: 8px;
		background: #0f766e;
		color: #ffffff;
		font-size: 12.5px;
		font-weight: 700;
		cursor: pointer;
	}

	@media (max-width: 900px) {
		.split-workspace {
			flex-direction: column;
		}
		.left-column {
			width: 100%;
			height: 46%;
			border-right: 0;
			border-bottom: 1px solid #e2e8f0;
		}
	}
</style>
