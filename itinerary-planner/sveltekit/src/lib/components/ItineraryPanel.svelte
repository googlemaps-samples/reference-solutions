<script lang="ts">
	import { formatDistance, formatDuration } from '#lib/maps.ts';
	import {
		DAY_META,
		type DayId,
		type PlaceItem,
		type RouteSummary,
		type TravelModeChoice
	} from '#lib/types.ts';

	interface Props {
		activeDay: DayId;
		day1Stops: PlaceItem[];
		day2Stops: PlaceItem[];
		travelMode: TravelModeChoice;
		routeSummary: RouteSummary | null;
		isComputingRoute: boolean;
		selectedPlaceId: string | null;
		onSelectDay: (day: DayId) => void;
		onChangeTravelMode: (mode: TravelModeChoice) => void;
		onOptimizeRoute: () => void;
		onMoveStop: (index: number, direction: -1 | 1) => void;
		onRemoveStop: (placeId: string) => void;
		onInspectStop: (place: PlaceItem) => void;
	}

	let {
		activeDay,
		day1Stops,
		day2Stops,
		travelMode,
		routeSummary,
		isComputingRoute,
		selectedPlaceId,
		onSelectDay,
		onChangeTravelMode,
		onOptimizeRoute,
		onMoveStop,
		onRemoveStop,
		onInspectStop
	}: Props = $props();

	const activeStops = $derived(activeDay === 'day1' ? day1Stops : day2Stops);
	const dayMeta = $derived(DAY_META[activeDay]);

	function handleModeChange(event: Event) {
		const target = event.currentTarget as HTMLSelectElement;
		onChangeTravelMode(target.value as TravelModeChoice);
	}
</script>

<section class="itinerary-section" aria-label="Multi-day itinerary">
	<div class="section-header">
		<div class="day-tabs" data-testid="itinerary-day-tabs" role="tablist" aria-label="Itinerary days">
			<button
				type="button"
				role="tab"
				aria-selected={activeDay === 'day1'}
				class={['day-tab', { active: activeDay === 'day1' }]}
				style:--day-color={DAY_META.day1.color}
				style:--day-soft={DAY_META.day1.softBg}
				onclick={() => onSelectDay('day1')}
			>
				<span class="day-dot" style:background={DAY_META.day1.color}></span>
				<span>Day 1</span>
				<span class="day-count">{day1Stops.length}</span>
			</button>

			<button
				type="button"
				role="tab"
				aria-selected={activeDay === 'day2'}
				class={['day-tab', { active: activeDay === 'day2' }]}
				style:--day-color={DAY_META.day2.color}
				style:--day-soft={DAY_META.day2.softBg}
				onclick={() => onSelectDay('day2')}
			>
				<span class="day-dot" style:background={DAY_META.day2.color}></span>
				<span>Day 2</span>
				<span class="day-count">{day2Stops.length}</span>
			</button>
		</div>

		<div class="route-actions">
			<label class="mode-label">
				<span class="sr-only">Travel mode</span>
				<select
					class="mode-select"
					data-testid="travel-mode-select"
					value={travelMode}
					onchange={handleModeChange}
				>
					<option value="DRIVE">Drive</option>
					<option value="WALK">Walk</option>
					<option value="TRANSIT">Transit</option>
				</select>
			</label>

			<button
				type="button"
				class="optimize-btn"
				data-testid="optimize-route-btn"
				disabled={isComputingRoute || activeStops.length < 3}
				onclick={onOptimizeRoute}
				title={activeStops.length < 3
					? 'Add at least 3 stops to optimize intermediate order'
					: 'Optimize intermediate stop order via Routes API'}
			>
				{#if isComputingRoute}
					Routing…
				{:else}
					Optimize Order
				{/if}
			</button>
		</div>
	</div>

	<div class="route-summary-bar" data-testid="route-summary-bar" style:--day-color={dayMeta.color}>
		{#if activeStops.length < 2}
			<span class="summary-muted">Add at least 2 stops to compute a {dayMeta.label} route.</span>
		{:else if isComputingRoute}
			<span class="summary-muted">Computing {dayMeta.label} multi-stop route…</span>
		{:else if routeSummary}
			<div class="summary-metrics">
				<span class="summary-badge" style:background={dayMeta.color}>
					{activeStops.length} stops
				</span>
				<strong>{formatDistance(routeSummary.distanceMeters)}</strong>
				<span aria-hidden="true">·</span>
				<strong>{formatDuration(routeSummary.durationMillis)}</strong>
				{#if routeSummary.optimizedOrderApplied}
					<span class="optimized-tag">Optimized</span>
				{/if}
			</div>
			{#if routeSummary.notice}
				<p class="summary-notice">{routeSummary.notice}</p>
			{/if}
		{:else}
			<span class="summary-muted">Route unavailable for the current stop combination.</span>
		{/if}
	</div>

	<ol class="stops-list" data-testid="itinerary-stops-list">
		{#if activeStops.length === 0}
			<li class="empty-stops">
				No stops in {dayMeta.label} yet. Use <strong>+ {dayMeta.label}</strong> on any discovery card
				below.
			</li>
		{:else}
			{#each activeStops as stop, index (stop.id)}
				<li
					class={['stop-card', { selected: selectedPlaceId === stop.id }]}
					style:--day-color={dayMeta.color}
				>
					<div class="stop-main">
						<button
							type="button"
							class="stop-focus-btn"
							onclick={() => onInspectStop(stop)}
							title="Focus on map and Street View"
						>
							<span class="stop-number" style:background={dayMeta.color}>{index + 1}</span>
							<span class="stop-text">
								<span class="stop-name">{stop.displayName}</span>
								<span class="stop-sub">
									{#if stop.primaryTypeDisplayName}
										{stop.primaryTypeDisplayName}
									{:else}
										Stop {index + 1}
									{/if}
									{#if stop.rating !== null}
										· ★ {stop.rating.toFixed(1)}
									{/if}
								</span>
							</span>
						</button>

						<div class="stop-controls">
							<button
								type="button"
								class="icon-btn"
								onclick={() => onInspectStop(stop)}
								title="Inspect Street View"
								aria-label={`Inspect Street View for ${stop.displayName}`}
							>
								SV
							</button>
							<button
								type="button"
								class="icon-btn"
								disabled={index === 0}
								onclick={() => onMoveStop(index, -1)}
								title="Move up"
								aria-label={`Move ${stop.displayName} up`}
							>
								↑
							</button>
							<button
								type="button"
								class="icon-btn"
								disabled={index === activeStops.length - 1}
								onclick={() => onMoveStop(index, 1)}
								title="Move down"
								aria-label={`Move ${stop.displayName} down`}
							>
								↓
							</button>
							<button
								type="button"
								class="icon-btn remove-btn"
								onclick={() => onRemoveStop(stop.id)}
								title="Remove stop"
								aria-label={`Remove ${stop.displayName} from ${dayMeta.label}`}
							>
								✕
							</button>
						</div>
					</div>

					{#if routeSummary?.legs[index]}
						<div class="leg-pill">
							<span>
								Next leg: {formatDistance(routeSummary.legs[index].distanceMeters)} · {formatDuration(
									routeSummary.legs[index].durationMillis
								)}
							</span>
						</div>
					{/if}
				</li>
			{/each}
		{/if}
	</ol>
</section>

<style>
	.itinerary-section {
		padding: 14px 16px 12px;
		border-bottom: 1px solid #e2e8f0;
		background: #ffffff;
	}

	.section-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		flex-wrap: wrap;
	}

	.day-tabs {
		display: inline-flex;
		gap: 6px;
		background: #f1f5f9;
		padding: 4px;
		border-radius: 10px;
	}

	.day-tab {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		border: none;
		background: transparent;
		color: #475569;
		font-size: 13px;
		font-weight: 600;
		padding: 6px 10px;
		border-radius: 8px;
		cursor: pointer;
		transition: background-color 0.15s ease, color 0.15s ease;
	}

	.day-tab.active {
		background: #ffffff;
		color: #0f172a;
		box-shadow: 0 1px 3px rgba(15, 23, 42, 0.1);
	}

	.day-dot {
		width: 8px;
		height: 8px;
		border-radius: 999px;
	}

	.day-count {
		font-size: 11px;
		font-weight: 700;
		padding: 1px 6px;
		border-radius: 999px;
		background: #e2e8f0;
		color: #334155;
	}

	.day-tab.active .day-count {
		background: var(--day-soft);
		color: var(--day-color);
	}

	.route-actions {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.mode-select {
		height: 32px;
		padding: 0 8px;
		border-radius: 8px;
		border: 1px solid #cbd5e1;
		background: #f8fafc;
		font-size: 12px;
		font-weight: 600;
		color: #0f172a;
		cursor: pointer;
	}

	.optimize-btn {
		height: 32px;
		padding: 0 10px;
		border-radius: 8px;
		border: 1px solid #0f766e;
		background: #0f766e;
		color: #ffffff;
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;
		white-space: nowrap;
	}

	.optimize-btn:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}

	.route-summary-bar {
		margin-top: 10px;
		padding: 8px 10px;
		border-radius: 9px;
		background: #f8fafc;
		border: 1px solid #e2e8f0;
		font-size: 12px;
		color: #1e293b;
	}

	.summary-metrics {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
	}

	.summary-badge {
		color: #ffffff;
		font-size: 11px;
		font-weight: 700;
		padding: 2px 7px;
		border-radius: 999px;
	}

	.optimized-tag {
		margin-left: auto;
		font-size: 11px;
		font-weight: 700;
		color: #0f766e;
		background: #ccfbf1;
		padding: 1px 7px;
		border-radius: 999px;
	}

	.summary-muted {
		color: #64748b;
	}

	.summary-notice {
		margin: 5px 0 0;
		font-size: 11px;
		color: #b45309;
	}

	.stops-list {
		list-style: none;
		margin: 10px 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 7px;
	}

	.empty-stops {
		padding: 12px;
		border-radius: 9px;
		border: 1px dashed #cbd5e1;
		font-size: 12px;
		color: #64748b;
		text-align: center;
	}

	.stop-card {
		border: 1px solid #e2e8f0;
		border-radius: 10px;
		background: #ffffff;
		padding: 8px 10px;
		transition: border-color 0.15s ease, box-shadow 0.15s ease;
	}

	.stop-card.selected {
		border-color: var(--day-color);
		box-shadow: 0 0 0 2px rgba(15, 118, 110, 0.12);
	}

	.stop-main {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.stop-focus-btn {
		display: flex;
		align-items: center;
		gap: 9px;
		border: none;
		background: transparent;
		padding: 0;
		text-align: left;
		cursor: pointer;
		min-width: 0;
		flex: 1;
	}

	.stop-number {
		width: 24px;
		height: 24px;
		border-radius: 999px;
		color: #ffffff;
		font-size: 12px;
		font-weight: 700;
		display: grid;
		place-items: center;
		flex-shrink: 0;
	}

	.stop-text {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.stop-name {
		font-size: 13px;
		font-weight: 600;
		color: #0f172a;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.stop-sub {
		font-size: 11px;
		color: #64748b;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.stop-controls {
		display: flex;
		align-items: center;
		gap: 4px;
		flex-shrink: 0;
	}

	.icon-btn {
		height: 24px;
		min-width: 24px;
		padding: 0 5px;
		border-radius: 6px;
		border: 1px solid #e2e8f0;
		background: #f8fafc;
		color: #334155;
		font-size: 11px;
		font-weight: 600;
		cursor: pointer;
	}

	.icon-btn:hover:not(:disabled) {
		background: #e2e8f0;
	}

	.icon-btn:disabled {
		opacity: 0.35;
		cursor: not-allowed;
	}

	.remove-btn:hover {
		background: #fee2e2;
		border-color: #fecaca;
		color: #b91c1c;
	}

	.leg-pill {
		margin-top: 6px;
		padding-top: 5px;
		border-top: 1px dashed #e2e8f0;
		font-size: 11px;
		color: #475569;
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
</style>
