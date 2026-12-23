<script lang="ts">
	import {
		CATEGORY_META,
		formatPriceLevel,
		getTodayHours,
		type PlaceItem
	} from '../types';

	interface Props {
		places: PlaceItem[];
		visible: boolean;
		onInspect: (place: PlaceItem) => void;
		onRemove: (placeId: string) => void;
		onClose: () => void;
	}

	let { places, visible, onInspect, onRemove, onClose }: Props = $props();
</script>

{#if visible}
	<section
		id="comparison-panel"
		data-testid="comparison-panel"
		class="comparison-panel"
		aria-label="Side-by-Side Place Comparison"
	>
		<div class="panel-header">
			<div>
				<h2>Side-by-Side Comparison ({places.length}/3)</h2>
				<span class="panel-sub">Compare ratings, price level, hours, and address</span>
			</div>
			<button type="button" class="close-btn" onclick={onClose}>Close</button>
		</div>

		{#if places.length === 0}
			<p class="empty-compare">
				Click <strong>+ Compare</strong> on any place card or details drawer to compare up to three
				places side by side.
			</p>
		{:else}
			<div class="compare-grid">
				{#each places as place (place.id)}
					<article class="compare-card">
						<div class="compare-top">
							<span class="cat-badge" style:background={CATEGORY_META[place.category].background}>
								{place.primaryTypeDisplayName ?? CATEGORY_META[place.category].label}
							</span>
							<button
								type="button"
								class="remove-btn"
								onclick={() => onRemove(place.id)}
								aria-label="Remove {place.displayName} from comparison"
							>
								Remove
							</button>
						</div>

						<h3>{place.displayName}</h3>

						<dl class="metrics">
							<div>
								<dt>Rating</dt>
								<dd>
									{#if place.rating !== null}
										★ {place.rating.toFixed(1)}
										({(place.userRatingCount ?? 0).toLocaleString()})
									{:else}
										N/A
									{/if}
								</dd>
							</div>
							<div>
								<dt>Price Level</dt>
								<dd>{formatPriceLevel(place.priceLevel)}</dd>
							</div>
							<div>
								<dt>Today's Hours</dt>
								<dd>{getTodayHours(place.weekdayDescriptions)}</dd>
							</div>
							<div>
								<dt>Address</dt>
								<dd>{place.formattedAddress}</dd>
							</div>
						</dl>

						<button type="button" class="inspect-btn" onclick={() => onInspect(place)}>
							View Details &amp; Reviews
						</button>
					</article>
				{/each}
			</div>
		{/if}
	</section>
{/if}

<style>
	.comparison-panel {
		background: var(--bg-surface);
		border-top: 2px solid var(--border-strong);
		padding: 12px 16px;
		max-height: 290px;
		overflow-y: auto;
		flex-shrink: 0;
		z-index: 22;
		box-shadow: 0 -6px 20px rgba(15, 23, 42, 0.08);
	}

	.panel-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 10px;
	}

	.panel-header h2 {
		margin: 0;
		font-size: 14px;
		font-weight: 700;
	}

	.panel-sub {
		font-size: 12px;
		color: var(--text-muted);
	}

	.close-btn {
		padding: 5px 10px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--border-strong);
		background: var(--bg-subtle);
		font-size: 12px;
		font-weight: 600;
	}

	.empty-compare {
		margin: 8px 0;
		font-size: 13px;
		color: var(--text-secondary);
	}

	.compare-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: 12px;
	}

	.compare-card {
		border: 1px solid var(--border-color);
		border-radius: var(--radius-md);
		padding: 10px 12px;
		background: var(--bg-subtle);
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.compare-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.cat-badge {
		padding: 2px 8px;
		border-radius: 999px;
		color: #ffffff;
		font-size: 11px;
		font-weight: 700;
	}

	.remove-btn {
		border: none;
		background: none;
		color: #b91c1c;
		font-size: 12px;
		font-weight: 600;
		padding: 2px 4px;
	}

	.compare-card h3 {
		margin: 0;
		font-size: 14px;
		font-weight: 700;
	}

	.metrics {
		margin: 0;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px 10px;
		font-size: 12px;
	}

	.metrics dt {
		font-size: 11px;
		color: var(--text-muted);
		font-weight: 600;
	}

	.metrics dd {
		margin: 0;
		color: var(--text-primary);
		line-height: 1.35;
	}

	.inspect-btn {
		margin-top: auto;
		padding: 6px 10px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--border-strong);
		background: var(--bg-surface);
		font-size: 12px;
		font-weight: 600;
	}

	.inspect-btn:hover {
		background: var(--bg-hover);
	}
</style>
