<script lang="ts">
	import {
		SF_WORKPLACE_PRESETS,
		formatDistanceShort,
		formatNumber,
		formatPriceFull
	} from '#lib/data/sfProperties';
	import type { LoadedGmpLibraries } from '#lib/maps/gmpLoader';
	import {
		computeWorkplaceCommute,
		fetchNearbyAmenities,
		resolveWorkplaceLocation
	} from '#lib/maps/placesAndRoutes';
	import type {
		AmenityCategory,
		CommuteSummary,
		NearbyAmenity,
		PropertyListing
	} from '#lib/types/realEstate';

	interface Props {
		property: PropertyListing;
		libs: LoadedGmpLibraries | null;
		mapInstance: google.maps.Map | null;
		onClose: () => void;
		onCommuteComputed: (summary: CommuteSummary | null) => void;
	}

	let { property, libs, mapInstance, onClose, onCommuteComputed }: Props = $props();

	let streetViewHost: HTMLDivElement | undefined = $state();
	let panorama: google.maps.StreetViewPanorama | null = null;
	let streetViewStatus = $state<'loading' | 'ready' | 'unavailable' | 'no-key'>('loading');

	let amenities = $state<NearbyAmenity[]>([]);
	let amenitiesLoading = $state(false);
	let amenitiesError = $state<string | null>(null);
	let activeAmenityTab = $state<AmenityCategory>('all');

	let workplaceQuery = $state('Salesforce Tower, San Francisco, CA');
	let workplaceSuggestions = $state<Array<{ label: string; prediction: google.maps.places.PlacePrediction }>>([]);
	let selectedDestination = $state<{ label: string; lat: number; lng: number } | null>(null);
	let sessionToken: google.maps.places.AutocompleteSessionToken | null = null;
	let commuteLoading = $state(false);
	let commuteError = $state<string | null>(null);
	let commuteSummary = $state<CommuteSummary | null>(null);

	const filteredAmenities = $derived.by(() => {
		if (activeAmenityTab === 'all') return amenities;
		return amenities.filter((item) => item.category === activeAmenityTab);
	});

	const categoryCounts = $derived({
		all: amenities.length,
		schools: amenities.filter((a) => a.category === 'schools').length,
		groceries: amenities.filter((a) => a.category === 'groceries').length,
		transit: amenities.filter((a) => a.category === 'transit').length
	});

	// Street View Panorama initialization & updates
	$effect(() => {
		const targetLat = property.lat;
		const targetLng = property.lng;
		const host = streetViewHost;

		if (!libs) {
			streetViewStatus = 'no-key';
			return;
		}
		if (!host) return;

		streetViewStatus = 'loading';
		const position = { lat: targetLat, lng: targetLng };

		if (!panorama) {
			panorama = new libs.streetView.StreetViewPanorama(host, {
				position,
				pov: { heading: 34, pitch: 5 },
				zoom: 1,
				addressControl: true,
				linksControl: true,
				panControl: true,
				enableCloseButton: false,
				visible: true
			});

			panorama.addListener('status_changed', () => {
				if (!panorama) return;
				const status = panorama.getStatus();
				streetViewStatus = status === 'OK' ? 'ready' : 'unavailable';
			});

			if (mapInstance) {
				mapInstance.setStreetView(panorama);
			}
		} else {
			panorama.setPosition(position);
			panorama.setVisible(true);
		}
	});

	// Clean up panorama on unmount
	$effect(() => {
		return () => {
			if (mapInstance) {
				mapInstance.setStreetView(null);
			}
			panorama = null;
		};
	});

	// Fetch live 5km nearby amenities whenever selected property changes
	$effect(() => {
		const currentProp = property;
		if (!libs) {
			amenities = [];
			amenitiesError = null;
			return;
		}

		let cancelled = false;
		amenitiesLoading = true;
		amenitiesError = null;

		fetchNearbyAmenities({ lat: currentProp.lat, lng: currentProp.lng }, libs)
			.then((items) => {
				if (cancelled) return;
				amenities = items;
			})
			.catch((err) => {
				if (cancelled) return;
				amenitiesError = err instanceof Error ? err.message : 'Unable to load nearby amenities.';
				amenities = [];
			})
			.finally(() => {
				if (!cancelled) amenitiesLoading = false;
			});

		return () => {
			cancelled = true;
		};
	});

	// Reset commute result when switching property (unless user re-calculates)
	$effect(() => {
		const _propId = property.id;
		commuteSummary = null;
		commuteError = null;
		onCommuteComputed(null);
	});

	let suggestionTimer: ReturnType<typeof setTimeout> | null = null;

	function handleWorkplaceInput(e: Event) {
		const value = (e.currentTarget as HTMLInputElement).value;
		workplaceQuery = value;
		selectedDestination = null;

		if (!libs) return;
		if (suggestionTimer) clearTimeout(suggestionTimer);

		if (value.trim().length < 3) {
			workplaceSuggestions = [];
			return;
		}

		suggestionTimer = setTimeout(async () => {
			if (!libs) return;
			try {
				if (!sessionToken) {
					sessionToken = new libs.places.AutocompleteSessionToken();
				}
				const { suggestions } = await libs.places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
					input: value.trim(),
					sessionToken,
					includedRegionCodes: ['us'],
					locationBias: {
						center: { lat: 37.7749, lng: -122.4194 },
						radius: 30000
					}
				});

				workplaceSuggestions = suggestions
					.map((s) => s.placePrediction)
					.filter((p): p is google.maps.places.PlacePrediction => Boolean(p))
					.slice(0, 5)
					.map((prediction) => ({
						label: prediction.text.text,
						prediction
					}));
			} catch {
				workplaceSuggestions = [];
			}
		}, 220);
	}

	async function pickSuggestion(item: {
		label: string;
		prediction: google.maps.places.PlacePrediction;
	}) {
		workplaceQuery = item.label;
		workplaceSuggestions = [];
		try {
			const place = item.prediction.toPlace();
			await place.fetchFields({
				fields: ['displayName', 'formattedAddress', 'location']
			});
			sessionToken = null;
			if (place.location) {
				selectedDestination = {
					label: place.displayName || place.formattedAddress || item.label,
					lat: place.location.lat(),
					lng: place.location.lng()
				};
			}
		} catch {
			selectedDestination = null;
		}
	}

	async function handleCalculateCommute(e?: SubmitEvent) {
		e?.preventDefault();
		workplaceSuggestions = [];
		commuteError = null;

		if (!libs) {
			commuteError = 'Configure PUBLIC_GOOGLE_MAPS_API_KEY in .env to compute live Routes API ETAs.';
			return;
		}

		const query = workplaceQuery.trim();
		if (!query) {
			commuteError = 'Enter a workplace address or landmark.';
			return;
		}

		commuteLoading = true;
		try {
			let dest = selectedDestination;
			if (!dest) {
				const resolved = await resolveWorkplaceLocation(query, libs);
				if (!resolved) {
					commuteError = 'Could not locate that workplace. Try adding "San Francisco, CA".';
					return;
				}
				dest = {
					label: resolved.label,
					lat: resolved.point.lat,
					lng: resolved.point.lng
				};
			}

			const summary = await computeWorkplaceCommute(
				{ lat: property.lat, lng: property.lng },
				property.address,
				{ lat: dest.lat, lng: dest.lng },
				dest.label,
				libs
			);
			commuteSummary = summary;
			onCommuteComputed(summary);
		} catch (err) {
			commuteError = err instanceof Error ? err.message : 'Unable to calculate commute.';
		} finally {
			commuteLoading = false;
		}
	}

	function applyPreset(query: string) {
		workplaceQuery = query;
		selectedDestination = null;
		workplaceSuggestions = [];
		void handleCalculateCommute();
	}
</script>

<section id="listing-detail-panel" data-testid="listing-detail-panel" class="detail-panel">
	<div class="detail-sticky-header">
		<button type="button" class="back-btn" onclick={onClose}>
			← All Listings
		</button>
		<span class="parcel-badge">Parcel APN {property.apn}</span>
	</div>

	<div class="detail-hero">
		<div class="hero-price-row">
			<h2 class="hero-price">{formatPriceFull(property.price)}</h2>
			<span class="type-tag">{property.propertyType}</span>
		</div>
		<p class="hero-address">
			{property.address}, {property.neighborhood} · {property.city}, {property.state} {property.zip}
		</p>
		<div class="hero-specs">
			<span><strong>{property.beds}</strong> Beds</span>
			<span>·</span>
			<span><strong>{property.baths}</strong> Baths</span>
			<span>·</span>
			<span><strong>{formatNumber(property.sqft)}</strong> Sq Ft</span>
			<span>·</span>
			<span><strong>${formatNumber(Math.round(property.price / property.sqft))}</strong>/sqft</span>
		</div>
		<p class="hero-desc">{property.description}</p>
	</div>

	<div class="section-block">
		<h3 class="section-title">Cadastral Parcel &amp; Lot Metadata</h3>
		<div class="parcel-grid">
			<div class="parcel-cell">
				<span class="cell-label">Assessor APN</span>
				<span class="cell-value">{property.apn}</span>
			</div>
			<div class="parcel-cell">
				<span class="cell-label">Lot Area</span>
				<span class="cell-value">{formatNumber(property.lotSqFt)} sq ft</span>
			</div>
			<div class="parcel-cell">
				<span class="cell-label">Zoning Code</span>
				<span class="cell-value">{property.zoning}</span>
			</div>
			<div class="parcel-cell">
				<span class="cell-label">Year Built</span>
				<span class="cell-value">{property.yearBuilt}</span>
			</div>
			<div class="parcel-cell">
				<span class="cell-label">Est. Property Tax</span>
				<span class="cell-value">${formatNumber(property.propertyTaxAnnual)}/yr</span>
			</div>
			<div class="parcel-cell">
				<span class="cell-label">HOA Dues</span>
				<span class="cell-value">
					{property.hoaMonthly ? `$${formatNumber(property.hoaMonthly)}/mo` : 'None'}
				</span>
			</div>
		</div>
	</div>

	<div class="section-block">
		<div class="section-header-row">
			<h3 class="section-title">Street View Neighborhood Preview</h3>
			<span class="section-meta">{property.lat.toFixed(4)}, {property.lng.toFixed(4)}</span>
		</div>
		<div class="street-view-wrapper">
			<div
				id="street-view-container"
				data-testid="street-view-container"
				bind:this={streetViewHost}
				class="street-view-box"
			></div>
			{#if streetViewStatus === 'no-key'}
				<div class="sv-overlay">
					<strong>Street View Preview</strong>
					<span>Add <code>PUBLIC_GOOGLE_MAPS_API_KEY</code> in <code>.env</code> to load interactive imagery.</span>
				</div>
			{:else if streetViewStatus === 'unavailable'}
				<div class="sv-overlay">
					<strong>Street View Imagery Unavailable</strong>
					<span>No street-level panorama found right at this parcel coordinate.</span>
				</div>
			{/if}
		</div>
	</div>

	<div
		id="nearby-amenities-panel"
		data-testid="nearby-amenities-panel"
		class="section-block"
	>
		<div class="section-header-row">
			<h3 class="section-title">Nearby Amenities (5 km)</h3>
			<span class="section-meta">Places API (New)</span>
		</div>

		<div class="amenity-tabs" role="tablist" aria-label="Amenity Categories">
			<button
				type="button"
				id="amenity-tab-all"
				data-testid="amenity-tab-all"
				class={['tab-btn', activeAmenityTab === 'all' && 'active']}
				onclick={() => (activeAmenityTab = 'all')}
			>
				All ({categoryCounts.all})
			</button>
			<button
				type="button"
				id="amenity-tab-schools"
				data-testid="amenity-tab-schools"
				class={['tab-btn', activeAmenityTab === 'schools' && 'active']}
				onclick={() => (activeAmenityTab = 'schools')}
			>
				Schools ({categoryCounts.schools})
			</button>
			<button
				type="button"
				id="amenity-tab-groceries"
				data-testid="amenity-tab-groceries"
				class={['tab-btn', activeAmenityTab === 'groceries' && 'active']}
				onclick={() => (activeAmenityTab = 'groceries')}
			>
				Groceries ({categoryCounts.groceries})
			</button>
			<button
				type="button"
				id="amenity-tab-transit"
				data-testid="amenity-tab-transit"
				class={['tab-btn', activeAmenityTab === 'transit' && 'active']}
				onclick={() => (activeAmenityTab = 'transit')}
			>
				Transit ({categoryCounts.transit})
			</button>
		</div>

		<div id="nearby-amenities-list" data-testid="nearby-amenities-list" class="amenities-list">
			{#if !libs}
				<p class="muted-note">
					Configure <code>PUBLIC_GOOGLE_MAPS_API_KEY</code> to discover live schools, groceries, and transit stations within 5 km.
				</p>
			{:else if amenitiesLoading}
				<p class="muted-note">Searching within 5 km via Places API (New)...</p>
			{:else if amenitiesError}
				<p class="error-note">{amenitiesError}</p>
			{:else if filteredAmenities.length === 0}
				<p class="muted-note">No places returned in this category within 5 km.</p>
			{:else}
				{#each filteredAmenities as item (item.id)}
					<div class="amenity-row">
						<div class="amenity-main">
							<div class="amenity-name">{item.name}</div>
							<div class="amenity-sub">
								<span class="amenity-cat-badge cat-{item.category}">{item.category}</span>
								<span>{item.primaryType}</span>
								{#if item.rating !== null}
									<span>· ★ {item.rating.toFixed(1)}{item.userRatingCount ? ` (${item.userRatingCount})` : ''}</span>
								{/if}
							</div>
						</div>
						<div class="amenity-right">
							<span class="amenity-dist">{formatDistanceShort(item.distanceMeters)}</span>
							{#if item.googleMapsUri}
								<a
									href={item.googleMapsUri}
									target="_blank"
									rel="noopener noreferrer"
									class="maps-link"
								>
									Maps ↗
								</a>
							{/if}
						</div>
					</div>
				{/each}
			{/if}
		</div>
	</div>

	<div
		id="commute-calculator-panel"
		data-testid="commute-calculator-panel"
		class="section-block"
	>
		<div class="section-header-row">
			<h3 class="section-title">Workplace Commute Calculator</h3>
			<span class="section-meta">Routes API</span>
		</div>

		<div class="preset-chips">
			{#each SF_WORKPLACE_PRESETS as preset}
				<button
					type="button"
					class="preset-chip"
					onclick={() => applyPreset(preset.query)}
				>
					{preset.label}
				</button>
			{/each}
		</div>

		<form class="commute-form" onsubmit={handleCalculateCommute}>
			<div class="workplace-input-wrap">
				<label class="sr-only" for="workplace-input">Workplace Destination</label>
				<input
					id="workplace-input"
					data-testid="workplace-input"
					type="text"
					class="workplace-input"
					value={workplaceQuery}
					oninput={handleWorkplaceInput}
					placeholder="Enter workplace address or office..."
					autocomplete="off"
				/>
				{#if workplaceSuggestions.length > 0}
					<ul class="suggestions-dropdown" role="listbox">
						{#each workplaceSuggestions as suggestion}
							<li>
								<button
									type="button"
									class="suggestion-item"
									onclick={() => pickSuggestion(suggestion)}
								>
									{suggestion.label}
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>

			<button
				type="submit"
				id="calculate-commute-btn"
				data-testid="calculate-commute-btn"
				class="commute-btn"
				disabled={commuteLoading}
			>
				{commuteLoading ? 'Calculating...' : 'Calculate'}
			</button>
		</form>

		{#if commuteError}
			<p class="error-note">{commuteError}</p>
		{/if}

		<div class="eta-grid">
			<div id="commute-drive-eta" data-testid="commute-drive-eta" class="eta-card">
				<span class="eta-mode">Driving (Traffic-Aware)</span>
				<strong class="eta-duration">
					{commuteSummary ? commuteSummary.driving.durationText : '—'}
				</strong>
				<span class="eta-distance">
					{commuteSummary ? commuteSummary.driving.distanceText : 'Enter destination & calculate'}
				</span>
			</div>

			<div id="commute-transit-eta" data-testid="commute-transit-eta" class="eta-card">
				<span class="eta-mode">Public Transit</span>
				<strong class="eta-duration">
					{commuteSummary ? commuteSummary.transit.durationText : '—'}
				</strong>
				<span class="eta-distance">
					{commuteSummary ? commuteSummary.transit.distanceText : 'Muni / BART / Caltrain'}
				</span>
			</div>
		</div>
	</div>
</section>

<style>
	.detail-panel {
		display: flex;
		flex-direction: column;
		gap: 16px;
		padding-bottom: 24px;
	}

	.detail-sticky-header {
		position: sticky;
		top: 0;
		z-index: 5;
		background: #f8fafc;
		padding: 10px 0 8px;
		border-bottom: 1px solid #e2e8f0;
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.back-btn {
		border: 1px solid #cbd5e1;
		background: #ffffff;
		color: #0f172a;
		font-size: 12.5px;
		font-weight: 600;
		padding: 6px 11px;
		border-radius: 8px;
		cursor: pointer;
	}

	.back-btn:hover {
		background: #f1f5f9;
	}

	.parcel-badge {
		font-size: 11.5px;
		font-weight: 700;
		color: #0f766e;
		background: #f0fdfa;
		border: 1px solid #99f6e4;
		padding: 4px 9px;
		border-radius: 999px;
	}

	.detail-hero {
		background: #ffffff;
		border: 1px solid #e2e8f0;
		border-radius: 12px;
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.hero-price-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.hero-price {
		margin: 0;
		font-size: 22px;
		font-weight: 800;
		color: #0f172a;
		letter-spacing: -0.02em;
	}

	.type-tag {
		font-size: 11px;
		font-weight: 700;
		background: #e2e8f0;
		color: #1e293b;
		padding: 3px 8px;
		border-radius: 999px;
	}

	.hero-address {
		margin: 0;
		font-size: 13.5px;
		font-weight: 600;
		color: #334155;
	}

	.hero-specs {
		display: flex;
		align-items: center;
		gap: 7px;
		font-size: 13px;
		color: #475569;
	}

	.hero-desc {
		margin: 4px 0 0;
		font-size: 12.5px;
		line-height: 1.5;
		color: #475569;
	}

	.section-block {
		background: #ffffff;
		border: 1px solid #e2e8f0;
		border-radius: 12px;
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.section-header-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.section-title {
		margin: 0;
		font-size: 13.5px;
		font-weight: 700;
		color: #0f172a;
	}

	.section-meta {
		font-size: 11px;
		font-weight: 600;
		color: #64748b;
	}

	.parcel-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}

	.parcel-cell {
		background: #f8fafc;
		border: 1px solid #e2e8f0;
		border-radius: 8px;
		padding: 8px 10px;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.cell-label {
		font-size: 11px;
		color: #64748b;
	}

	.cell-value {
		font-size: 13px;
		font-weight: 700;
		color: #0f172a;
	}

	.street-view-wrapper {
		position: relative;
		width: 100%;
		height: 224px;
		min-height: 220px;
		border-radius: 10px;
		overflow: hidden;
		background: #0f172a;
	}

	.street-view-box {
		width: 100%;
		height: 100%;
		min-height: 220px;
	}

	.sv-overlay {
		position: absolute;
		inset: 0;
		background: rgba(15, 23, 42, 0.82);
		color: #f8fafc;
		padding: 16px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		text-align: center;
		gap: 6px;
		font-size: 12.5px;
	}

	.sv-overlay code {
		background: rgba(255, 255, 255, 0.14);
		padding: 1px 5px;
		border-radius: 4px;
	}

	.amenity-tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.tab-btn {
		border: 1px solid #cbd5e1;
		background: #f8fafc;
		color: #334155;
		font-size: 11.5px;
		font-weight: 600;
		padding: 5px 9px;
		border-radius: 999px;
		cursor: pointer;
	}

	.tab-btn.active {
		background: #0f766e;
		border-color: #0f766e;
		color: #ffffff;
	}

	.amenities-list {
		display: flex;
		flex-direction: column;
		gap: 8px;
		max-height: 240px;
		overflow-y: auto;
	}

	.amenity-row {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px;
		padding: 8px 10px;
		border-radius: 8px;
		background: #f8fafc;
		border: 1px solid #e2e8f0;
	}

	.amenity-main {
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 3px;
	}

	.amenity-name {
		font-size: 12.5px;
		font-weight: 700;
		color: #0f172a;
	}

	.amenity-sub {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 5px;
		font-size: 11px;
		color: #64748b;
	}

	.amenity-cat-badge {
		text-transform: capitalize;
		font-weight: 700;
		padding: 1px 6px;
		border-radius: 4px;
	}

	.cat-schools {
		background: #dbeafe;
		color: #1e40af;
	}

	.cat-groceries {
		background: #dcfce7;
		color: #166534;
	}

	.cat-transit {
		background: #fef3c7;
		color: #92400e;
	}

	.amenity-right {
		flex-shrink: 0;
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 3px;
	}

	.amenity-dist {
		font-size: 11.5px;
		font-weight: 700;
		color: #0f766e;
	}

	.maps-link {
		font-size: 11px;
		font-weight: 600;
		color: #1d4ed8;
		text-decoration: none;
	}

	.maps-link:hover {
		text-decoration: underline;
	}

	.preset-chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.preset-chip {
		border: 1px solid #cbd5e1;
		background: #f8fafc;
		color: #334155;
		font-size: 11px;
		font-weight: 600;
		padding: 4px 8px;
		border-radius: 6px;
		cursor: pointer;
	}

	.preset-chip:hover {
		background: #f0fdfa;
		border-color: #0f766e;
		color: #0f766e;
	}

	.commute-form {
		display: flex;
		gap: 8px;
	}

	.workplace-input-wrap {
		position: relative;
		flex: 1;
		min-width: 0;
	}

	.workplace-input {
		width: 100%;
		height: 36px;
		padding: 0 10px;
		border: 1px solid #cbd5e1;
		border-radius: 8px;
		font-size: 12.5px;
		color: #0f172a;
		box-sizing: border-box;
	}

	.workplace-input:focus {
		outline: none;
		border-color: #0f766e;
	}

	.suggestions-dropdown {
		position: absolute;
		top: calc(100% + 4px);
		left: 0;
		right: 0;
		margin: 0;
		padding: 4px;
		list-style: none;
		background: #ffffff;
		border: 1px solid #cbd5e1;
		border-radius: 8px;
		box-shadow: 0 8px 20px rgba(15, 23, 42, 0.14);
		z-index: 30;
	}

	.suggestion-item {
		width: 100%;
		text-align: left;
		border: 0;
		background: transparent;
		padding: 7px 8px;
		font-size: 12px;
		color: #1e293b;
		border-radius: 6px;
		cursor: pointer;
	}

	.suggestion-item:hover {
		background: #f0fdfa;
		color: #0f766e;
	}

	.commute-btn {
		height: 36px;
		padding: 0 14px;
		border: 0;
		border-radius: 8px;
		background: #0f766e;
		color: #ffffff;
		font-size: 12.5px;
		font-weight: 700;
		cursor: pointer;
		flex-shrink: 0;
	}

	.commute-btn:hover:not(:disabled) {
		background: #115e59;
	}

	.commute-btn:disabled {
		opacity: 0.65;
		cursor: wait;
	}

	.eta-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}

	.eta-card {
		background: #f8fafc;
		border: 1px solid #e2e8f0;
		border-radius: 10px;
		padding: 10px;
		display: flex;
		flex-direction: column;
		gap: 3px;
	}

	.eta-mode {
		font-size: 11px;
		font-weight: 600;
		color: #64748b;
	}

	.eta-duration {
		font-size: 18px;
		font-weight: 800;
		color: #0f172a;
	}

	.eta-distance {
		font-size: 11px;
		color: #475569;
	}

	.muted-note {
		margin: 0;
		font-size: 12px;
		color: #64748b;
		line-height: 1.45;
	}

	.error-note {
		margin: 0;
		font-size: 12px;
		color: #b91c1c;
		background: #fef2f2;
		border: 1px solid #fecaca;
		padding: 8px 10px;
		border-radius: 8px;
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
</style>
