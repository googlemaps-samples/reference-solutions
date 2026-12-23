<script lang="ts">
	import {
		DAY_META,
		type DayId,
		type DiscoveryCategory,
		type PlaceItem
	} from '#lib/types.ts';

	interface Props {
		activeCategory: DiscoveryCategory;
		places: PlaceItem[];
		isLoading: boolean;
		errorMessage: string | null;
		day1Ids: Set<string>;
		day2Ids: Set<string>;
		selectedPlaceId: string | null;
		onSelectCategory: (category: DiscoveryCategory) => void;
		onAddToDay: (place: PlaceItem, day: DayId) => void;
		onInspectStreetView: (place: PlaceItem) => void;
	}

	let {
		activeCategory,
		places,
		isLoading,
		errorMessage,
		day1Ids,
		day2Ids,
		selectedPlaceId,
		onSelectCategory,
		onAddToDay,
		onInspectStreetView
	}: Props = $props();

	const categories: Array<{ id: DiscoveryCategory; label: string }> = [
		{ id: 'attractions', label: 'Attractions' },
		{ id: 'restaurants', label: 'Restaurants' },
		{ id: 'hotels', label: 'Hotels' }
	];

	function getTodayHoursSummary(weekdayDescriptions: string[]): string | null {
		if (!weekdayDescriptions || weekdayDescriptions.length === 0) return null;
		// weekdayDescriptions is ordered Monday..Sunday in Places API (New)
		const jsDay = new Date().getDay(); // 0 = Sun, 1 = Mon...
		const mondayIndex = jsDay === 0 ? 6 : jsDay - 1;
		return weekdayDescriptions[mondayIndex] ?? weekdayDescriptions[0] ?? null;
	}
</script>

<section class="discovery-section" aria-label="Place discovery">
	<div class="discovery-header">
		<h2>Discover Places</h2>
		<div
			class="category-tabs"
			data-testid="discovery-category-tabs"
			role="tablist"
			aria-label="Place categories"
		>
			{#each categories as cat (cat.id)}
				<button
					type="button"
					role="tab"
					aria-selected={activeCategory === cat.id}
					class={['cat-tab', { active: activeCategory === cat.id }]}
					onclick={() => onSelectCategory(cat.id)}
				>
					{cat.label}
				</button>
			{/each}
		</div>
	</div>

	<div class="results-list" data-testid="discovery-results-list">
		{#if errorMessage}
			<div class="status-box error">{errorMessage}</div>
		{:else if isLoading}
			<div class="status-box">Loading live Places API (New) results…</div>
		{:else if places.length === 0}
			<div class="status-box">No places found for this category. Try another destination.</div>
		{:else}
			{#each places as place (place.id)}
				<article class={['place-card', { selected: selectedPlaceId === place.id }]}>
					<div class="card-top">
						{#if place.photoUri}
							<div class="photo-wrap">
								<img
									src={place.photoUri}
									alt={place.displayName}
									loading="lazy"
									class="place-photo"
								/>
								{#if place.photoAttribution}
									<span class="photo-attr" title={`Photo by ${place.photoAttribution.displayName}`}>
										📷 {place.photoAttribution.displayName}
									</span>
								{/if}
							</div>
						{/if}

						<div class="place-body">
							<div class="place-title-row">
								<h3>{place.displayName}</h3>
								{#if place.priceLevel}
									<span class="price-pill">{place.priceLevel}</span>
								{/if}
							</div>

							<div class="place-meta">
								{#if place.rating !== null}
									<span class="rating">
										★ {place.rating.toFixed(1)}
										{#if place.userRatingCount !== null}
											<span class="rating-count">
												({place.userRatingCount.toLocaleString()})
											</span>
										{/if}
									</span>
								{/if}
								{#if place.primaryTypeDisplayName}
									<span class="type-chip">{place.primaryTypeDisplayName}</span>
								{/if}
							</div>

							{#if place.formattedAddress}
								<p class="place-address">{place.formattedAddress}</p>
							{/if}

							{#if getTodayHoursSummary(place.weekdayDescriptions)}
								<p class="place-hours" title={place.weekdayDescriptions.join(' | ')}>
									{getTodayHoursSummary(place.weekdayDescriptions)}
								</p>
							{/if}
						</div>
					</div>

					<div class="card-actions">
						<button
							type="button"
							class={['add-day-btn', { added: day1Ids.has(place.id) }]}
							style:--day-color={DAY_META.day1.color}
							style:--day-soft={DAY_META.day1.softBg}
							onclick={() => onAddToDay(place, 'day1')}
						>
							{day1Ids.has(place.id) ? '✓ In Day 1' : '+ Day 1'}
						</button>

						<button
							type="button"
							class={['add-day-btn', { added: day2Ids.has(place.id) }]}
							style:--day-color={DAY_META.day2.color}
							style:--day-soft={DAY_META.day2.softBg}
							onclick={() => onAddToDay(place, 'day2')}
						>
							{day2Ids.has(place.id) ? '✓ In Day 2' : '+ Day 2'}
						</button>

						<button
							type="button"
							class="sv-btn"
							onclick={() => onInspectStreetView(place)}
						>
							Street View
						</button>
					</div>
				</article>
			{/each}
		{/if}
	</div>
</section>

<style>
	.discovery-section {
		padding: 14px 16px 20px;
		background: #f8fafc;
	}

	.discovery-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 10px;
		flex-wrap: wrap;
	}

	.discovery-header h2 {
		margin: 0;
		font-size: 13px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: #475569;
	}

	.category-tabs {
		display: inline-flex;
		gap: 4px;
		background: #e2e8f0;
		padding: 3px;
		border-radius: 9px;
	}

	.cat-tab {
		border: none;
		background: transparent;
		color: #475569;
		font-size: 12px;
		font-weight: 600;
		padding: 5px 9px;
		border-radius: 7px;
		cursor: pointer;
	}

	.cat-tab.active {
		background: #ffffff;
		color: #0f172a;
		box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
	}

	.results-list {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.status-box {
		padding: 14px;
		border-radius: 10px;
		background: #ffffff;
		border: 1px solid #e2e8f0;
		font-size: 13px;
		color: #64748b;
		text-align: center;
	}

	.status-box.error {
		border-color: #fecaca;
		background: #fef2f2;
		color: #b91c1c;
	}

	.place-card {
		border: 1px solid #e2e8f0;
		border-radius: 12px;
		background: #ffffff;
		padding: 10px;
		display: flex;
		flex-direction: column;
		gap: 9px;
		transition: border-color 0.15s ease, box-shadow 0.15s ease;
	}

	.place-card.selected {
		border-color: #0f766e;
		box-shadow: 0 0 0 2px rgba(15, 118, 110, 0.12);
	}

	.card-top {
		display: flex;
		gap: 10px;
		align-items: flex-start;
	}

	.photo-wrap {
		position: relative;
		width: 88px;
		height: 88px;
		border-radius: 9px;
		overflow: hidden;
		flex-shrink: 0;
		background: #e2e8f0;
	}

	.place-photo {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.photo-attr {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		padding: 2px 4px;
		background: rgba(15, 23, 42, 0.68);
		color: #ffffff;
		font-size: 9px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.place-body {
		min-width: 0;
		flex: 1;
	}

	.place-title-row {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 6px;
	}

	.place-title-row h3 {
		margin: 0;
		font-size: 14px;
		font-weight: 700;
		color: #0f172a;
		line-height: 1.25;
	}

	.price-pill {
		font-size: 11px;
		font-weight: 700;
		color: #0f766e;
		background: #f0fdfa;
		border: 1px solid #ccfbf1;
		padding: 1px 6px;
		border-radius: 999px;
		flex-shrink: 0;
	}

	.place-meta {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
		margin-top: 4px;
		font-size: 12px;
	}

	.rating {
		font-weight: 700;
		color: #b45309;
	}

	.rating-count {
		font-weight: 500;
		color: #64748b;
	}

	.type-chip {
		font-size: 11px;
		color: #475569;
		background: #f1f5f9;
		padding: 1px 6px;
		border-radius: 6px;
	}

	.place-address {
		margin: 4px 0 0;
		font-size: 11px;
		color: #64748b;
		line-height: 1.35;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.place-hours {
		margin: 4px 0 0;
		font-size: 11px;
		color: #0f766e;
		font-weight: 500;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.card-actions {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.add-day-btn {
		flex: 1;
		height: 30px;
		border-radius: 8px;
		border: 1px solid #cbd5e1;
		background: #ffffff;
		color: #0f172a;
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;
	}

	.add-day-btn:hover {
		border-color: var(--day-color);
		color: var(--day-color);
	}

	.add-day-btn.added {
		background: var(--day-soft);
		border-color: var(--day-color);
		color: var(--day-color);
	}

	.sv-btn {
		height: 30px;
		padding: 0 10px;
		border-radius: 8px;
		border: 1px solid #cbd5e1;
		background: #f8fafc;
		color: #334155;
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;
	}

	.sv-btn:hover {
		background: #e2e8f0;
	}
</style>
