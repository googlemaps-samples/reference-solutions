<script lang="ts">
	import {
		CATEGORY_META,
		PLACE_CATEGORIES,
		formatPriceLevel,
		getTodayHours,
		type CategoryFilter,
		type CommunitySpot,
		type PlaceItem
	} from '../types';

	interface Props {
		places: PlaceItem[];
		activeCategory: CategoryFilter;
		activeAreaLabel: string;
		selectedPlaceId: string | null;
		comparisonIds: string[];
		communitySpots: CommunitySpot[];
		isSearching: boolean;
		searchError: string | null;
		onCategoryChange: (cat: CategoryFilter) => void;
		onSelectPlace: (place: PlaceItem) => void;
		onToggleCompare: (place: PlaceItem) => void;
		onSelectCommunitySpot: (spot: CommunitySpot) => void;
		onRemoveCommunitySpot: (spotId: string) => void;
	}

	let {
		places,
		activeCategory,
		activeAreaLabel,
		selectedPlaceId,
		comparisonIds,
		communitySpots,
		isSearching,
		searchError,
		onCategoryChange,
		onSelectPlace,
		onToggleCompare,
		onSelectCommunitySpot,
		onRemoveCommunitySpot
	}: Props = $props();

	let filteredPlaces = $derived(
		activeCategory === 'all' ? places : places.filter((p) => p.category === activeCategory)
	);
</script>

<aside class="sidebar" aria-label="Neighborhood Places Directory">
	<div class="sidebar-top">
		<div class="category-chips" role="group" aria-label="Filter by place category">
			<button
				id="category-filter-all"
				data-testid="category-filter-all"
				type="button"
				class={['chip', { active: activeCategory === 'all' }]}
				onclick={() => onCategoryChange('all')}
			>
				All
			</button>
			{#each PLACE_CATEGORIES as cat (cat)}
				<button
					id="category-filter-{cat}"
					data-testid="category-filter-{cat}"
					type="button"
					class={['chip', { active: activeCategory === cat }]}
					onclick={() => onCategoryChange(cat)}
				>
					<span
						class="chip-swatch"
						style:background={CATEGORY_META[cat].background}
						aria-hidden="true"
					></span>
					{CATEGORY_META[cat].pluralLabel}
				</button>
			{/each}
		</div>

		<div class="status-bar">
			<div class="status-area">
				<span class={['status-dot', { loading: isSearching }]} aria-hidden="true"></span>
				<strong>{activeAreaLabel}</strong>
			</div>
			<span class="status-count">
				{#if isSearching}
					Searching...
				{:else}
					{filteredPlaces.length} {filteredPlaces.length === 1 ? 'place' : 'places'}
				{/if}
			</span>
		</div>

		{#if searchError}
			<div class="error-banner" role="alert">
				{searchError}
			</div>
		{/if}
	</div>

	<div id="places-results-list" data-testid="places-results-list" class="results-scroll">
		{#if !isSearching && filteredPlaces.length === 0}
			<div class="empty-state">
				<p>No places found for this filter within 5 km.</p>
				<p class="empty-hint">Try selecting "All" or another Central London neighborhood.</p>
			</div>
		{:else}
			<ul class="place-list">
				{#each filteredPlaces as place (place.id)}
					<li class={['place-card', { selected: selectedPlaceId === place.id }]}>
						<div class="card-header">
							<span class="cat-badge" style:background={CATEGORY_META[place.category].background}>
								{CATEGORY_META[place.category].glyphText} · {place.primaryTypeDisplayName ??
									CATEGORY_META[place.category].label}
							</span>
							<span class="price-tag">{formatPriceLevel(place.priceLevel)}</span>
						</div>

						<button type="button" class="card-title-btn" onclick={() => onSelectPlace(place)}>
							{place.displayName}
						</button>

						<div class="card-rating">
							{#if place.rating !== null}
								<span class="stars" aria-label="Rating {place.rating} out of 5">
									★ {place.rating.toFixed(1)}
								</span>
								{#if place.userRatingCount !== null}
									<span class="rating-count">({place.userRatingCount.toLocaleString()})</span>
								{/if}
							{:else}
								<span class="rating-none">No ratings yet</span>
							{/if}
						</div>

						<p class="card-address">{place.formattedAddress}</p>
						<p class="card-hours">{getTodayHours(place.weekdayDescriptions)}</p>

						<div class="card-actions">
							<button
								type="button"
								class="action-btn inspect-btn"
								onclick={() => onSelectPlace(place)}
							>
								Inspect
							</button>
							<button
								type="button"
								class={['action-btn', 'compare-btn', { compared: comparisonIds.includes(place.id) }]}
								onclick={() => onToggleCompare(place)}
								disabled={!comparisonIds.includes(place.id) && comparisonIds.length >= 3}
								title={!comparisonIds.includes(place.id) && comparisonIds.length >= 3
									? 'Maximum 3 places can be compared at once'
									: 'Toggle side-by-side comparison'}
							>
								{comparisonIds.includes(place.id) ? '✓ Comparing' : '+ Compare'}
							</button>
						</div>
					</li>
				{/each}
			</ul>
		{/if}

		<section class="community-section" aria-label="Community Spots">
			<div class="community-header">
				<h2>Community Spots ({communitySpots.length})</h2>
				<span class="community-hint">Click map to pin</span>
			</div>

			{#if communitySpots.length === 0}
				<p class="community-empty">
					Click anywhere on the map to reverse-geocode a street address and pin a session spot.
				</p>
			{:else}
				<ul class="community-list">
					{#each communitySpots as spot (spot.id)}
						<li class="community-card">
							<div class="community-card-top">
								<button
									type="button"
									class="community-name-btn"
									onclick={() => onSelectCommunitySpot(spot)}
								>
									★ {spot.name}
								</button>
								<button
									type="button"
									class="remove-spot-btn"
									onclick={() => onRemoveCommunitySpot(spot.id)}
									aria-label="Remove {spot.name}"
								>
									×
								</button>
							</div>
							<p class="community-address">{spot.address}</p>
							{#if spot.note}
								<p class="community-note">{spot.note}</p>
							{/if}
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>
</aside>

<style>
	.sidebar {
		width: var(--sidebar-width);
		flex-shrink: 0;
		background: var(--bg-surface);
		border-right: 1px solid var(--border-color);
		display: flex;
		flex-direction: column;
		min-height: 0;
		overflow: hidden;
		z-index: 20;
	}

	.sidebar-top {
		padding: 12px 14px;
		border-bottom: 1px solid var(--border-color);
		background: var(--bg-subtle);
		flex-shrink: 0;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.category-chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 10px;
		border-radius: 999px;
		border: 1px solid var(--border-strong);
		background: var(--bg-surface);
		font-size: 12px;
		font-weight: 600;
		color: var(--text-secondary);
		transition: all 0.15s ease;
	}

	.chip:hover {
		background: var(--bg-hover);
	}

	.chip.active {
		background: #0f172a;
		border-color: #0f172a;
		color: #ffffff;
	}

	.chip-swatch {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		flex-shrink: 0;
	}

	.status-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		font-size: 12px;
		color: var(--text-secondary);
	}

	.status-area {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
	}

	.status-area strong {
		color: var(--text-primary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.status-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: #16a34a;
		flex-shrink: 0;
	}

	.status-dot.loading {
		background: #eab308;
	}

	.status-count {
		font-weight: 600;
		color: var(--text-muted);
		white-space: nowrap;
	}

	.error-banner {
		padding: 8px 10px;
		border-radius: var(--radius-sm);
		background: #fef2f2;
		border: 1px solid #fecaca;
		color: #991b1b;
		font-size: 12px;
	}

	.results-scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding: 12px 14px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.empty-state {
		text-align: center;
		padding: 24px 12px;
		color: var(--text-secondary);
		font-size: 13px;
	}

	.empty-hint {
		font-size: 12px;
		color: var(--text-muted);
	}

	.place-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.place-card {
		border: 1px solid var(--border-color);
		border-radius: var(--radius-md);
		padding: 12px;
		background: var(--bg-surface);
		transition:
			border-color 0.15s ease,
			box-shadow 0.15s ease;
	}

	.place-card:hover {
		border-color: var(--border-strong);
		box-shadow: var(--shadow-sm);
	}

	.place-card.selected {
		border-color: var(--accent);
		box-shadow: 0 0 0 2px rgba(29, 78, 216, 0.14);
	}

	.card-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 6px;
	}

	.cat-badge {
		display: inline-block;
		padding: 2px 8px;
		border-radius: 999px;
		color: #ffffff;
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.01em;
	}

	.price-tag {
		font-size: 12px;
		font-weight: 700;
		color: var(--text-secondary);
	}

	.card-title-btn {
		display: block;
		width: 100%;
		text-align: left;
		background: none;
		border: none;
		padding: 0;
		margin: 0 0 4px 0;
		font-size: 15px;
		font-weight: 700;
		color: var(--text-primary);
		line-height: 1.3;
	}

	.card-title-btn:hover {
		color: var(--accent);
	}

	.card-rating {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
		margin-bottom: 6px;
	}

	.stars {
		font-weight: 700;
		color: #b45309;
	}

	.rating-count,
	.rating-none {
		color: var(--text-muted);
	}

	.card-address,
	.card-hours {
		margin: 0 0 4px 0;
		font-size: 12px;
		color: var(--text-secondary);
		line-height: 1.4;
	}

	.card-hours {
		color: var(--text-muted);
		margin-bottom: 8px;
	}

	.card-actions {
		display: flex;
		gap: 8px;
	}

	.action-btn {
		flex: 1;
		padding: 6px 10px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--border-strong);
		background: var(--bg-subtle);
		font-size: 12px;
		font-weight: 600;
	}

	.action-btn:hover:not(:disabled) {
		background: var(--bg-hover);
	}

	.action-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.compare-btn.compared {
		background: var(--accent-soft);
		border-color: var(--accent);
		color: var(--accent);
	}

	.community-section {
		border-top: 1px solid var(--border-color);
		padding-top: 12px;
	}

	.community-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 8px;
	}

	.community-header h2 {
		margin: 0;
		font-size: 13px;
		font-weight: 700;
		color: var(--text-primary);
	}

	.community-hint {
		font-size: 11px;
		color: var(--cat-community);
		font-weight: 600;
	}

	.community-empty {
		margin: 0;
		font-size: 12px;
		color: var(--text-muted);
		line-height: 1.45;
	}

	.community-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.community-card {
		border: 1px solid #99f6e4;
		background: #f0fdfa;
		border-radius: var(--radius-sm);
		padding: 8px 10px;
	}

	.community-card-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.community-name-btn {
		background: none;
		border: none;
		padding: 0;
		font-size: 13px;
		font-weight: 700;
		color: #0f766e;
		text-align: left;
	}

	.remove-spot-btn {
		background: none;
		border: none;
		font-size: 16px;
		line-height: 1;
		color: var(--text-muted);
		padding: 2px 4px;
	}

	.community-address,
	.community-note {
		margin: 4px 0 0 0;
		font-size: 11px;
		color: var(--text-secondary);
		line-height: 1.35;
	}

	@media (max-width: 960px) {
		.sidebar {
			order: 2;
			width: 100%;
			border-right: none;
			border-top: 1px solid var(--border-color);
			max-height: none;
		}
	}
</style>
