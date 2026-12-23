<script lang="ts">
	import type { ClinicDetails } from '../types';

	interface Props {
		clinic: ClinicDetails | null;
		loading: boolean;
		errorMessage: string | null;
		hasApiKey: boolean;
	}

	let { clinic, loading, errorMessage, hasApiKey }: Props = $props();

	let hoursExpanded = $state(false);
</script>

<section class="card" data-testid="venue-details-panel">
	<div class="card-header">
		<span class="eyebrow">Live Google Places Storefront</span>
		{#if clinic?.rating !== null && clinic?.rating !== undefined}
			<div class="rating-badge" aria-label={`Rated ${clinic.rating.toFixed(1)} out of 5`}>
				<span class="star" aria-hidden="true">★</span>
				<span class="rating-val">{clinic.rating.toFixed(1)}</span>
				{#if clinic.userRatingCount}
					<span class="rating-count">({clinic.userRatingCount.toLocaleString()} reviews)</span>
				{/if}
			</div>
		{/if}
	</div>

	{#if !hasApiKey}
		<div class="notice-box">
			<strong>API key required for live Google Places data</strong>
			<p>
				Add <code>PUBLIC_GOOGLE_MAPS_API_KEY</code> to <code>.env</code> using a free
				<a
					href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
					target="_blank"
					rel="noopener noreferrer"
				>
					Maps Demo Key
				</a>
				to load live clinic photos, opening hours, reviews, map tiles, and routes.
			</p>
		</div>
	{:else if loading}
		<div class="skeleton-stack" aria-busy="true">
			<div class="skeleton-photo"></div>
			<div class="skeleton-line wide"></div>
			<div class="skeleton-line"></div>
		</div>
	{:else if errorMessage}
		<div class="error-box" role="alert">
			<strong>Unable to load live clinic details</strong>
			<p>{errorMessage}</p>
		</div>
	{:else if clinic}
		{#if clinic.photos.length > 0}
			<div class="photo-strip">
				{#each clinic.photos.slice(0, 3) as photo, index}
					<figure class="photo-item">
						<img
							src={photo.uri}
							alt={`${clinic.displayName} photo ${index + 1}`}
							loading="lazy"
						/>
						{#if photo.attributions.length > 0}
							<figcaption class="photo-credit">
								Photo:
								{#if photo.attributions[0].uri}
									<a
										href={photo.attributions[0].uri}
										target="_blank"
										rel="noopener noreferrer"
									>
										{photo.attributions[0].displayName}
									</a>
								{:else}
									<span>{photo.attributions[0].displayName}</span>
								{/if}
							</figcaption>
						{/if}
					</figure>
				{/each}
			</div>
		{/if}

		<div class="venue-meta">
			<h2 class="venue-name">{clinic.displayName}</h2>
			<p class="venue-address">{clinic.formattedAddress}</p>

			<div class="venue-chips">
				{#if clinic.isOpenNow === true}
					<span class="chip chip-open">Open Now</span>
				{:else if clinic.isOpenNow === false}
					<span class="chip chip-closed">Currently Closed</span>
				{/if}
				{#if clinic.nationalPhoneNumber}
					<a class="chip chip-link" href={`tel:${clinic.nationalPhoneNumber}`}>
						{clinic.nationalPhoneNumber}
					</a>
				{/if}
				{#if clinic.websiteUri}
					<a
						class="chip chip-link"
						href={clinic.websiteUri}
						target="_blank"
						rel="noopener noreferrer"
					>
						Website ↗
					</a>
				{/if}
				{#if clinic.googleMapsURI}
					<a
						class="chip chip-link"
						href={clinic.googleMapsURI}
						target="_blank"
						rel="noopener noreferrer"
					>
						Google Maps ↗
					</a>
				{/if}
			</div>
		</div>

		{#if clinic.weekdayDescriptions.length > 0}
			<div class="hours-section">
				<button
					type="button"
					class="hours-toggle"
					aria-expanded={hoursExpanded}
					onclick={() => (hoursExpanded = !hoursExpanded)}
				>
					<span>Weekly Opening Hours</span>
					<span class="chevron">{hoursExpanded ? '▲' : '▼'}</span>
				</button>
				{#if hoursExpanded}
					<ul class="hours-list">
						{#each clinic.weekdayDescriptions as line}
							<li>{line}</li>
						{/each}
					</ul>
				{/if}
			</div>
		{/if}

		<div class="reviews-section">
			<div class="reviews-heading">
				<h3>Recent Patient Reviews</h3>
				<span class="powered-by">Google Places</span>
			</div>
			<div class="reviews-list" data-testid="venue-reviews-list">
				{#if clinic.reviews.length === 0}
					<p class="empty-reviews">No public reviews returned for this listing.</p>
				{:else}
					{#each clinic.reviews.slice(0, 4) as review}
						<article class="review-card">
							<div class="review-top">
								<div class="author-row">
									{#if review.authorUri}
										<a
											class="author-name"
											href={review.authorUri}
											target="_blank"
											rel="noopener noreferrer"
										>
											{review.authorName}
										</a>
									{:else}
										<span class="author-name">{review.authorName}</span>
									{/if}
									{#if review.relativeTime}
										<span class="review-time">· {review.relativeTime}</span>
									{/if}
								</div>
								<span class="review-stars" aria-label={`${review.rating} stars`}>
									{'★'.repeat(Math.round(review.rating))}
								</span>
							</div>
							{#if review.text}
								<p class="review-text">{review.text}</p>
							{/if}
						</article>
					{/each}
				{/if}
			</div>
		</div>
	{/if}
</section>

<style>
	.card {
		background: #ffffff;
		border: 1px solid #e2e8f0;
		border-radius: 14px;
		padding: 16px;
		box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
	}

	.card-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 12px;
	}

	.eyebrow {
		font-size: 11px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: #0f766e;
	}

	.rating-badge {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		background: #fffbeb;
		border: 1px solid #fde68a;
		padding: 3px 8px;
		border-radius: 9999px;
		font-size: 12px;
	}

	.star {
		color: #d97706;
	}

	.rating-val {
		font-weight: 700;
		color: #0f172a;
	}

	.rating-count {
		color: #64748b;
		font-size: 11px;
	}

	.photo-strip {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 8px;
		margin-bottom: 12px;
	}

	.photo-item {
		margin: 0;
		border-radius: 10px;
		overflow: hidden;
		background: #f1f5f9;
		border: 1px solid #e2e8f0;
	}

	.photo-item img {
		display: block;
		width: 100%;
		height: 82px;
		object-fit: cover;
	}

	.photo-credit {
		padding: 4px 6px;
		font-size: 10px;
		color: #64748b;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		background: #f8fafc;
	}

	.photo-credit a {
		color: #0f766e;
		text-decoration: none;
	}

	.venue-name {
		margin: 0;
		font-size: 17px;
		font-weight: 700;
		color: #0f172a;
	}

	.venue-address {
		margin: 4px 0 10px;
		font-size: 13px;
		color: #475569;
		line-height: 1.4;
	}

	.venue-chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.chip {
		display: inline-flex;
		align-items: center;
		padding: 4px 9px;
		border-radius: 9999px;
		font-size: 11px;
		font-weight: 600;
		text-decoration: none;
	}

	.chip-open {
		background: #dcfce7;
		color: #166534;
	}

	.chip-closed {
		background: #fee2e2;
		color: #991b1b;
	}

	.chip-link {
		background: #f1f5f9;
		color: #334155;
		border: 1px solid #e2e8f0;
	}

	.chip-link:hover {
		border-color: #0f766e;
		color: #0f766e;
	}

	.hours-section {
		margin-top: 12px;
		border-top: 1px solid #f1f5f9;
		padding-top: 10px;
	}

	.hours-toggle {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		background: #f8fafc;
		border: 1px solid #e2e8f0;
		border-radius: 8px;
		padding: 7px 10px;
		font-size: 12px;
		font-weight: 600;
		color: #334155;
		cursor: pointer;
	}

	.chevron {
		font-size: 10px;
		color: #64748b;
	}

	.hours-list {
		margin: 8px 0 0;
		padding: 0 4px;
		list-style: none;
		display: grid;
		gap: 4px;
		font-size: 12px;
		color: #475569;
	}

	.reviews-section {
		margin-top: 14px;
		border-top: 1px solid #f1f5f9;
		padding-top: 12px;
	}

	.reviews-heading {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 8px;
	}

	.reviews-heading h3 {
		margin: 0;
		font-size: 13px;
		font-weight: 700;
		color: #0f172a;
	}

	.powered-by {
		font-size: 11px;
		color: #64748b;
		font-weight: 500;
	}

	.reviews-list {
		display: grid;
		gap: 8px;
	}

	.review-card {
		background: #f8fafc;
		border: 1px solid #e2e8f0;
		border-radius: 10px;
		padding: 10px;
	}

	.review-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 4px;
	}

	.author-row {
		display: flex;
		align-items: center;
		gap: 4px;
		min-width: 0;
		font-size: 12px;
	}

	.author-name {
		font-weight: 600;
		color: #0f172a;
		text-decoration: none;
	}

	a.author-name:hover {
		color: #0f766e;
		text-decoration: underline;
	}

	.review-time {
		color: #64748b;
		font-size: 11px;
		white-space: nowrap;
	}

	.review-stars {
		color: #d97706;
		font-size: 11px;
		letter-spacing: 1px;
		flex-shrink: 0;
	}

	.review-text {
		margin: 0;
		font-size: 12px;
		line-height: 1.45;
		color: #334155;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.empty-reviews {
		margin: 0;
		font-size: 12px;
		color: #64748b;
	}

	.notice-box,
	.error-box {
		padding: 12px;
		border-radius: 10px;
		font-size: 12px;
		line-height: 1.5;
	}

	.notice-box {
		background: #f0fdfa;
		border: 1px solid #99f6e4;
		color: #134e4a;
	}

	.notice-box a {
		color: #0f766e;
		font-weight: 600;
	}

	.error-box {
		background: #fef2f2;
		border: 1px solid #fecaca;
		color: #991b1b;
	}

	.notice-box p,
	.error-box p {
		margin: 4px 0 0;
	}

	.skeleton-stack {
		display: grid;
		gap: 8px;
	}

	.skeleton-photo {
		height: 82px;
		border-radius: 10px;
		background: #e2e8f0;
	}

	.skeleton-line {
		height: 14px;
		width: 65%;
		border-radius: 6px;
		background: #e2e8f0;
	}

	.skeleton-line.wide {
		width: 90%;
	}
</style>
