<script lang="ts">
	import {
		CATEGORY_META,
		formatPriceLevel,
		getTodayHours,
		type PlaceItem,
		type ReverseGeocodeInfo
	} from '../types';

	interface Props {
		selectedPlace: PlaceItem | null;
		reverseGeocode: ReverseGeocodeInfo | null;
		loadingDetails: boolean;
		isCompared: boolean;
		canAddCompare: boolean;
		onClose: () => void;
		onToggleCompare: (place: PlaceItem) => void;
		onSaveCommunitySpot: (name: string, note: string) => void;
	}

	let {
		selectedPlace,
		reverseGeocode,
		loadingDetails,
		isCompared,
		canAddCompare,
		onClose,
		onToggleCompare,
		onSaveCommunitySpot
	}: Props = $props();

	let spotName = $state('');
	let spotNote = $state('');
	let selectedMeta = $derived(selectedPlace ? CATEGORY_META[selectedPlace.category] : null);

	function handleSpotSubmit(event: SubmitEvent) {
		event.preventDefault();
		const trimmedName = spotName.trim();
		if (!trimmedName) return;
		onSaveCommunitySpot(trimmedName, spotNote.trim());
		spotName = '';
		spotNote = '';
	}
</script>

{#if selectedPlace && selectedMeta}
	<aside
		id="place-details-drawer"
		data-testid="place-details-drawer"
		class="drawer"
		aria-label="Place Details"
	>
		<div class="drawer-header">
			<span class="cat-pill" style:background={selectedMeta.background}>
				{selectedMeta.glyphText} · {selectedPlace.primaryTypeDisplayName ?? selectedMeta.label}
			</span>
			<button type="button" class="close-btn" onclick={onClose} aria-label="Close details drawer">
				×
			</button>
		</div>

		{#if selectedPlace.photoUrl}
			<img
				src={selectedPlace.photoUrl}
				alt={selectedPlace.displayName}
				class="hero-photo"
				loading="lazy"
			/>
		{/if}

		<div class="drawer-body">
			<h2>{selectedPlace.displayName}</h2>

			<div class="meta-row">
				{#if selectedPlace.rating !== null}
					<span class="rating-badge">
						★ {selectedPlace.rating.toFixed(1)}
						{#if selectedPlace.userRatingCount !== null}
							<span class="count">({selectedPlace.userRatingCount.toLocaleString()} reviews)</span>
						{/if}
					</span>
				{:else}
					<span class="muted">No ratings yet</span>
				{/if}
				<span class="price-badge">Price: {formatPriceLevel(selectedPlace.priceLevel)}</span>
			</div>

			<p class="address-line">{selectedPlace.formattedAddress}</p>

			<div class="drawer-actions">
				<button
					id="drawer-compare-button"
					data-testid="drawer-compare-button"
					type="button"
					class={['btn-action', { active: isCompared }]}
					onclick={() => onToggleCompare(selectedPlace)}
					disabled={!isCompared && !canAddCompare}
				>
					{isCompared ? '✓ In Comparison' : '+ Add to Compare'}
				</button>
				{#if selectedPlace.googleMapsURI}
					<a
						href={selectedPlace.googleMapsURI}
						target="_blank"
						rel="noopener noreferrer"
						class="btn-link"
					>
						Open in Google Maps
					</a>
				{/if}
			</div>

			{#if loadingDetails}
				<p class="loading-note">Loading live reviews and full details...</p>
			{/if}

			<div class="section">
				<h3>Contact &amp; Links</h3>
				<dl class="info-list">
					<div>
						<dt>Today</dt>
						<dd>{getTodayHours(selectedPlace.weekdayDescriptions)}</dd>
					</div>
					{#if selectedPlace.internationalPhoneNumber}
						<div>
							<dt>Phone</dt>
							<dd>{selectedPlace.internationalPhoneNumber}</dd>
						</div>
					{/if}
					{#if selectedPlace.websiteURI}
						<div>
							<dt>Website</dt>
							<dd>
								<a href={selectedPlace.websiteURI} target="_blank" rel="noopener noreferrer">
									{selectedPlace.websiteURI}
								</a>
							</dd>
						</div>
					{/if}
				</dl>
			</div>

			{#if selectedPlace.weekdayDescriptions.length > 0}
				<div class="section">
					<h3>Opening Hours</h3>
					<ul class="hours-list">
						{#each selectedPlace.weekdayDescriptions as line (line)}
							<li>{line}</li>
						{/each}
					</ul>
				</div>
			{/if}

			<div class="section">
				<h3>Reviews ({selectedPlace.reviews.length})</h3>
				{#if selectedPlace.reviews.length === 0}
					<p class="muted">
						{loadingDetails
							? 'Fetching reviews...'
							: 'No customer reviews available for this place.'}
					</p>
				{:else}
					<ul class="reviews-list">
						{#each selectedPlace.reviews as review, idx (idx)}
							<li class="review-card">
								<div class="review-head">
									<strong>{review.authorName}</strong>
									<span class="review-meta">
										{#if review.rating !== null}
											★ {review.rating}
										{/if}
										{#if review.relativePublishTimeDescription}
											· {review.relativePublishTimeDescription}
										{/if}
									</span>
								</div>
								{#if review.text}
									<p class="review-text">{review.text}</p>
								{/if}
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		</div>
	</aside>
{:else if reverseGeocode}
	<aside
		id="reverse-geocode-inspector"
		data-testid="reverse-geocode-inspector"
		class="drawer"
		aria-label="Reverse Geocode & Community Spot Inspector"
	>
		<div class="drawer-header">
			<span class="cat-pill inspector-pill">Map Click · Reverse Geocode</span>
			<button
				type="button"
				class="close-btn"
				onclick={onClose}
				aria-label="Close reverse geocode inspector"
			>
				×
			</button>
		</div>

		<div class="drawer-body">
			<h2>Selected Location</h2>
			<p class="address-line">{reverseGeocode.formattedAddress}</p>

			<dl class="info-list">
				<div>
					<dt>Coordinates</dt>
					<dd class="mono">{reverseGeocode.lat.toFixed(6)}, {reverseGeocode.lng.toFixed(6)}</dd>
				</div>
				{#if reverseGeocode.locality}
					<div>
						<dt>Locality</dt>
						<dd>{reverseGeocode.locality}</dd>
					</div>
				{/if}
				{#if reverseGeocode.placeId}
					<div>
						<dt>Place ID</dt>
						<dd class="mono small">{reverseGeocode.placeId}</dd>
					</div>
				{/if}
				{#if reverseGeocode.plusCode}
					<div>
						<dt>Plus Code</dt>
						<dd class="mono">{reverseGeocode.plusCode}</dd>
					</div>
				{/if}
			</dl>

			<form class="spot-form" onsubmit={handleSpotSubmit}>
				<h3>Pin as Community Spot</h3>
				<p class="form-hint">Save a session-scoped neighborhood highlight at these coordinates.</p>

				<label class="field">
					<span>Spot Name</span>
					<input
						id="community-spot-name-input"
						data-testid="community-spot-name-input"
						type="text"
						placeholder="e.g., Hidden Courtyard Bench"
						bind:value={spotName}
						required
					/>
				</label>

				<label class="field">
					<span>Community Note</span>
					<textarea
						id="community-spot-note-input"
						data-testid="community-spot-note-input"
						rows="3"
						placeholder="Why is this spot worth visiting?"
						bind:value={spotNote}
					></textarea>
				</label>

				<button
					id="save-community-spot-button"
					data-testid="save-community-spot-button"
					type="submit"
					class="save-spot-btn"
				>
					Save Community Spot
				</button>
			</form>
		</div>
	</aside>
{/if}

<style>
	.drawer {
		position: absolute;
		top: 12px;
		right: 12px;
		bottom: 12px;
		width: 360px;
		max-width: calc(100% - 24px);
		background: var(--bg-surface);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-lg);
		z-index: 25;
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}

	.drawer-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 12px 14px;
		border-bottom: 1px solid var(--border-color);
		background: var(--bg-subtle);
		flex-shrink: 0;
	}

	.cat-pill {
		padding: 3px 10px;
		border-radius: 999px;
		color: #ffffff;
		font-size: 11px;
		font-weight: 700;
	}

	.inspector-pill {
		background: #0f766e;
	}

	.close-btn {
		border: 1px solid var(--border-strong);
		background: var(--bg-surface);
		width: 28px;
		height: 28px;
		border-radius: 50%;
		font-size: 18px;
		line-height: 1;
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.hero-photo {
		width: 100%;
		height: 160px;
		object-fit: cover;
		flex-shrink: 0;
		background: var(--bg-subtle);
	}

	.drawer-body {
		padding: 14px;
		overflow-y: auto;
		flex: 1;
		min-height: 0;
	}

	.drawer-body h2 {
		margin: 0 0 8px 0;
		font-size: 18px;
		line-height: 1.25;
	}

	.meta-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 8px;
		font-size: 13px;
	}

	.rating-badge {
		font-weight: 700;
		color: #b45309;
	}

	.rating-badge .count {
		font-weight: 500;
		color: var(--text-muted);
	}

	.price-badge {
		font-weight: 600;
		color: var(--text-secondary);
	}

	.address-line {
		margin: 0 0 12px 0;
		font-size: 13px;
		color: var(--text-secondary);
		line-height: 1.45;
	}

	.drawer-actions {
		display: flex;
		gap: 8px;
		margin-bottom: 14px;
	}

	.btn-action,
	.btn-link {
		flex: 1;
		text-align: center;
		padding: 8px 10px;
		border-radius: var(--radius-sm);
		font-size: 12px;
		font-weight: 600;
		text-decoration: none;
	}

	.btn-action {
		border: 1px solid var(--accent);
		background: var(--accent);
		color: #ffffff;
	}

	.btn-action.active {
		background: #0f172a;
		border-color: #0f172a;
	}

	.btn-action:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}

	.btn-link {
		border: 1px solid var(--border-strong);
		background: var(--bg-subtle);
		color: var(--text-primary);
	}

	.loading-note {
		font-size: 12px;
		color: var(--accent);
		margin: 0 0 10px 0;
	}

	.section {
		border-top: 1px solid var(--border-color);
		padding-top: 12px;
		margin-top: 12px;
	}

	.section h3,
	.spot-form h3 {
		margin: 0 0 8px 0;
		font-size: 13px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.03em;
		color: var(--text-muted);
	}

	.info-list {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 12px;
	}

	.info-list div {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.info-list dt {
		font-weight: 600;
		color: var(--text-muted);
	}

	.info-list dd {
		margin: 0;
		color: var(--text-primary);
		word-break: break-word;
	}

	.info-list a {
		color: var(--accent);
	}

	.mono {
		font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
	}

	.small {
		font-size: 11px;
	}

	.hours-list,
	.reviews-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 12px;
	}

	.hours-list li {
		color: var(--text-secondary);
	}

	.review-card {
		background: var(--bg-subtle);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-sm);
		padding: 10px;
	}

	.review-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 6px;
		margin-bottom: 4px;
		font-size: 12px;
	}

	.review-meta {
		color: var(--text-muted);
		white-space: nowrap;
	}

	.review-text {
		margin: 0;
		font-size: 12px;
		color: var(--text-secondary);
		line-height: 1.45;
	}

	.muted {
		font-size: 12px;
		color: var(--text-muted);
		margin: 0;
	}

	.spot-form {
		border-top: 1px solid var(--border-color);
		padding-top: 14px;
		margin-top: 14px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.form-hint {
		margin: 0;
		font-size: 12px;
		color: var(--text-muted);
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 12px;
		font-weight: 600;
	}

	.field input,
	.field textarea {
		padding: 8px 10px;
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-sm);
		font-weight: 400;
		font-size: 13px;
		background: var(--bg-surface);
	}

	.save-spot-btn {
		padding: 9px 12px;
		border: none;
		border-radius: var(--radius-sm);
		background: #0f766e;
		color: #ffffff;
		font-size: 13px;
		font-weight: 600;
	}

	.save-spot-btn:hover {
		background: #115e59;
	}
</style>
