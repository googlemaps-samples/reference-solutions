<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
	import ElevationProfile from '#lib/components/ElevationProfile.svelte';
	import Map3DViewer from '#lib/components/Map3DViewer.svelte';
	import {
		fetchAutocompleteWithFallback,
		fetchElevationProfileWithFallback,
		fetchPlaceDetailsById,
		fetchPointElevationWithFallback,
		loadMapsLibraries,
		searchPlacesWithFallback
	} from '#lib/mapsClient.ts';
	import {
		computeTrailMetrics,
		SEED_SEARCH_QUERY,
		TRAIL_CHAPTERS,
		TRAIL_WAYPOINTS
	} from '#lib/trailData.ts';
	import type {
		AutocompletePrediction,
		CameraPreset,
		CameraTelemetry,
		ElevationSample,
		LandmarkPlace,
		TrailChapter
	} from '#lib/types.ts';

	const apiKey = (PUBLIC_GOOGLE_MAPS_API_KEY || '').trim();

	let activeChapter = $state<TrailChapter>(TRAIL_CHAPTERS[0]);
	let mapMode = $state<'HYBRID' | 'SATELLITE'>('HYBRID');
	let autoPlayActive = $state(false);
	let autoPlayTimer: ReturnType<typeof setInterval> | null = null;

	let cameraFlyRequest = $state<{ preset: CameraPreset; seq: number } | null>(null);
	let flySeq = 0;

	let telemetry = $state<CameraTelemetry>({
		heading: TRAIL_CHAPTERS[0].camera.heading,
		tilt: TRAIL_CHAPTERS[0].camera.tilt,
		range: TRAIL_CHAPTERS[0].camera.range,
		lat: TRAIL_CHAPTERS[0].camera.center.lat,
		lng: TRAIL_CHAPTERS[0].camera.center.lng
	});

	let elevationSamples = $state<ElevationSample[]>([]);
	let elevationLoading = $state(false);
	let elevationError = $state<string | null>(null);
	let elevationFocusSample = $state<ElevationSample | null>(null);

	const trailMetrics = $derived(computeTrailMetrics(elevationSamples));
	const activeSampleIndex = $derived.by(() => {
		if (elevationSamples.length === 0) return null;
		if (elevationFocusSample) return elevationFocusSample.index;
		return Math.min(
			elevationSamples.length - 1,
			Math.max(0, Math.round(activeChapter.trailProgressRatio * (elevationSamples.length - 1)))
		);
	});

	let searchQuery = $state('');
	let searchLoading = $state(false);
	let searchError = $state<string | null>(null);
	let predictions = $state<AutocompletePrediction[]>([]);
	let showPredictions = $state(false);
	let searchedLandmark = $state<LandmarkPlace | null>(null);
	let seedLandmark = $state<LandmarkPlace | null>(null);
	let activeViewpointElevation = $state<number | null>(null);
	let autocompleteDebounce: ReturnType<typeof setTimeout> | null = null;

	let showWidgetAutocomplete = $state(false);
	let widgetHostEl: HTMLDivElement | undefined = $state();
	let widgetMounted = false;
	let mobileDrawerOpen = $state(true);

	function triggerCameraFly(preset: CameraPreset) {
		flySeq += 1;
		cameraFlyRequest = { preset, seq: flySeq };
		telemetry = {
			heading: preset.heading,
			tilt: preset.tilt,
			range: preset.range,
			lat: preset.center.lat,
			lng: preset.center.lng
		};
	}

	async function selectChapter(chapter: TrailChapter, userTriggered = true) {
		if (userTriggered && autoPlayActive) {
			stopAutoPlay();
		}
		activeChapter = chapter;
		searchedLandmark = null;
		elevationFocusSample = null;
		triggerCameraFly(chapter.camera);

		if (apiKey) {
			const elev = await fetchPointElevationWithFallback(
				{ lat: chapter.markerPosition.lat, lng: chapter.markerPosition.lng },
				apiKey
			);
			if (elev !== null) {
				activeViewpointElevation = elev;
			}
		}
	}

	function startAutoPlay() {
		stopAutoPlay();
		autoPlayActive = true;
		const advance = () => {
			const currentIdx = TRAIL_CHAPTERS.findIndex((c) => c.id === activeChapter.id);
			const next = TRAIL_CHAPTERS[(currentIdx + 1) % TRAIL_CHAPTERS.length];
			void selectChapter(next, false);
		};
		advance();
		autoPlayTimer = setInterval(advance, 4500);
	}

	function stopAutoPlay() {
		autoPlayActive = false;
		if (autoPlayTimer) {
			clearInterval(autoPlayTimer);
			autoPlayTimer = null;
		}
	}

	function toggleAutoPlay() {
		if (autoPlayActive) {
			stopAutoPlay();
		} else {
			startAutoPlay();
		}
	}

	async function focusLandmark(landmark: LandmarkPlace) {
		stopAutoPlay();
		showPredictions = false;
		searchedLandmark = landmark;
		elevationFocusSample = null;

		let groundElev = 1910;
		if (apiKey) {
			const fetched = await fetchPointElevationWithFallback(landmark.location, apiKey);
			if (fetched !== null) {
				groundElev = fetched;
			}
		}
		searchedLandmark = { ...landmark, elevationMeters: groundElev };
		activeViewpointElevation = groundElev;

		triggerCameraFly({
			center: {
				lat: landmark.location.lat,
				lng: landmark.location.lng,
				altitude: groundElev + 40
			},
			heading: 25,
			tilt: 66,
			range: 1400
		});
	}

	async function handleLandmarkSearch(event?: SubmitEvent) {
		event?.preventDefault();
		const q = searchQuery.trim();
		if (!q) return;

		if (!apiKey) {
			searchError = 'Set PUBLIC_GOOGLE_MAPS_API_KEY in .env to search live Places.';
			return;
		}

		searchLoading = true;
		searchError = null;
		showPredictions = false;
		try {
			const results = await searchPlacesWithFallback(q, apiKey);
			if (results.length === 0) {
				searchError = `No landmarks found for "${q}".`;
				return;
			}
			await focusLandmark(results[0]);
		} catch (err) {
			searchError = err instanceof Error ? err.message : 'Landmark search failed.';
		} finally {
			searchLoading = false;
		}
	}

	function handleSearchInput() {
		searchError = null;
		if (autocompleteDebounce) clearTimeout(autocompleteDebounce);

		const q = searchQuery.trim();
		if (q.length < 2 || !apiKey) {
			predictions = [];
			showPredictions = false;
			return;
		}

		autocompleteDebounce = setTimeout(async () => {
			try {
				const list = await fetchAutocompleteWithFallback(q, apiKey);
				predictions = list.slice(0, 5);
				showPredictions = predictions.length > 0;
			} catch {
				predictions = [];
				showPredictions = false;
			}
		}, 240);
	}

	async function handleSelectPrediction(prediction: AutocompletePrediction) {
		searchQuery = prediction.mainText || prediction.text;
		showPredictions = false;
		searchLoading = true;
		searchError = null;
		try {
			const place = await fetchPlaceDetailsById(prediction.placeId, apiKey);
			if (place) {
				await focusLandmark(place);
			} else {
				const fallback = await searchPlacesWithFallback(prediction.text, apiKey);
				if (fallback[0]) await focusLandmark(fallback[0]);
			}
		} catch (err) {
			searchError = err instanceof Error ? err.message : 'Unable to load place details.';
		} finally {
			searchLoading = false;
		}
	}

	function handleSelectElevationSample(sample: ElevationSample) {
		stopAutoPlay();
		elevationFocusSample = sample;
		triggerCameraFly({
			center: {
				lat: sample.lat,
				lng: sample.lng,
				altitude: sample.elevationMeters + 25
			},
			heading: telemetry.heading,
			tilt: 68,
			range: 950
		});
	}

	async function mountPlaceAutocompleteWidget() {
		if (!apiKey || !widgetHostEl || widgetMounted) return;
		try {
			const { placesLib } = await loadMapsLibraries(apiKey);
			const { PlaceAutocompleteElement } = placesLib;
			const widget = new PlaceAutocompleteElement({
				locationBias: {
					center: { lat: 38.9542, lng: -120.1103 },
					radius: 35000
				}
			});
			widget.style.width = '100%';
			widget.addEventListener('gmp-select', async (ev: Event) => {
				const selectEv = ev as google.maps.places.PlacePredictionSelectEvent;
				if (!selectEv.placePrediction) return;
				const place = selectEv.placePrediction.toPlace();
				await place.fetchFields({
					fields: [
						'id',
						'displayName',
						'formattedAddress',
						'location',
						'rating',
						'userRatingCount',
						'googleMapsURI'
					]
				});
				if (!place.location) return;
				await focusLandmark({
					id: place.id,
					displayName: place.displayName || 'Selected Landmark',
					formattedAddress: place.formattedAddress || 'Lake Tahoe, CA/NV',
					location: {
						lat: place.location.lat(),
						lng: place.location.lng()
					},
					rating: typeof place.rating === 'number' ? place.rating : undefined,
					userRatingCount:
						typeof place.userRatingCount === 'number' ? place.userRatingCount : undefined,
					googleMapsUri: place.googleMapsURI ?? undefined,
					source: 'places-autocomplete'
				});
			});
			widgetHostEl.replaceChildren(widget);
			widgetMounted = true;
		} catch {
			// Keep BFF search input active if widget cannot initialize
		}
	}

	$effect(() => {
		if (showWidgetAutocomplete && widgetHostEl && !widgetMounted) {
			void mountPlaceAutocompleteWidget();
		}
	});

	onMount(async () => {
		if (!apiKey) return;

		// Load live Elevation API profile along the Lake Tahoe trail corridor
		elevationLoading = true;
		elevationError = null;
		try {
			const samples = await fetchElevationProfileWithFallback(TRAIL_WAYPOINTS, 48, apiKey);
			elevationSamples = samples;
		} catch (err) {
			elevationError =
				err instanceof Error ? err.message : 'Unable to fetch Elevation API profile.';
		} finally {
			elevationLoading = false;
		}

		// Execute seed Places API (New) Text Search for Emerald Bay State Park
		try {
			const seedResults = await searchPlacesWithFallback(SEED_SEARCH_QUERY, apiKey);
			if (seedResults.length > 0) {
				const first = seedResults[0];
				const elev = await fetchPointElevationWithFallback(first.location, apiKey);
				seedLandmark = {
					...first,
					elevationMeters: elev ?? undefined
				};
				if (elev !== null) {
					activeViewpointElevation = elev;
				}
			}
		} catch {
			// Seed search failure should not block 3D map exploration
		}
	});

	onDestroy(() => {
		stopAutoPlay();
		if (autocompleteDebounce) clearTimeout(autocompleteDebounce);
	});

	const displayedCardPlace = $derived(searchedLandmark ?? seedLandmark);
</script>

<div class="explorer-shell" data-testid="trail-explorer-app">
	<header class="glass-header">
		<div class="brand-group">
			<span class="brand-badge" aria-hidden="true">3D</span>
			<div>
				<h1>Lake Tahoe 3D Trail Explorer</h1>
				<p class="brand-sub">Emerald Bay · Eagle Falls · Rubicon Ridge</p>
			</div>
		</div>

		<div class="search-cluster">
			<form class="search-form" onsubmit={handleLandmarkSearch}>
				<input
					type="text"
					class="search-input"
					data-testid="landmark-search-input"
					placeholder="Search Lake Tahoe landmarks (e.g. Heavenly, Sand Harbor)..."
					aria-label="Search Lake Tahoe landmarks"
					bind:value={searchQuery}
					oninput={handleSearchInput}
					onfocus={() => {
						if (predictions.length > 0) showPredictions = true;
					}}
				/>
				<button
					type="submit"
					class="search-btn"
					data-testid="landmark-search-submit"
					disabled={searchLoading}
				>
					{searchLoading ? 'Flying...' : 'Fly To'}
				</button>
			</form>

			<button
				type="button"
				class={['mode-pill', showWidgetAutocomplete && 'active']}
				onclick={() => (showWidgetAutocomplete = !showWidgetAutocomplete)}
				title="Toggle native Google Places Autocomplete Web Component"
			>
				{showWidgetAutocomplete ? 'Hide Widget' : 'Places Widget'}
			</button>

			{#if showPredictions && predictions.length > 0}
				<ul class="predictions-menu" role="listbox" aria-label="Landmark suggestions">
					{#each predictions as prediction (prediction.placeId)}
						<li>
							<button
								type="button"
								class="prediction-item"
								onclick={() => handleSelectPrediction(prediction)}
							>
								<span class="pred-main">{prediction.mainText}</span>
								{#if prediction.secondaryText}
									<span class="pred-sub">{prediction.secondaryText}</span>
								{/if}
							</button>
						</li>
					{/each}
				</ul>
			{/if}

			{#if showWidgetAutocomplete}
				<div class="widget-popover">
					<div bind:this={widgetHostEl} class="widget-host"></div>
				</div>
			{/if}

			{#if searchError}
				<div class="search-error-toast" role="alert">{searchError}</div>
			{/if}
		</div>

		<div class="header-right">
			<button
				type="button"
				class="mode-pill"
				onclick={() => (mapMode = mapMode === 'HYBRID' ? 'SATELLITE' : 'HYBRID')}
			>
				{mapMode === 'HYBRID' ? 'Hybrid 3D' : 'Satellite 3D'}
			</button>

			<div class="telemetry-badge" data-testid="camera-telemetry-badge">
				<span>HDG {Math.round(telemetry.heading)}°</span>
				<span class="sep">·</span>
				<span>TILT {Math.round(telemetry.tilt)}°</span>
				<span class="sep">·</span>
				<span>RNG {Math.round(telemetry.range)}m</span>
			</div>
		</div>
	</header>

	<main class="workspace">
		<aside class={['sidebar', !mobileDrawerOpen && 'drawer-collapsed']}>
			<div class="mobile-drawer-bar">
				<button
					type="button"
					class="drawer-toggle-btn"
					onclick={() => (mobileDrawerOpen = !mobileDrawerOpen)}
				>
					{mobileDrawerOpen ? 'Hide Trail Panel' : 'Show Trail Panel & Elevation'}
				</button>
			</div>

			<div class="sidebar-scroll">
				<section class="panel-card" data-testid="chapter-tour-panel">
					<div class="panel-title-row">
						<div>
							<h2>Guided Camera Tour</h2>
							<p class="panel-caption">Smooth 3D fly-to scenic viewpoints</p>
						</div>
						<button
							type="button"
							class={['autoplay-btn', autoPlayActive && 'running']}
							data-testid="tour-autoplay-toggle"
							onclick={toggleAutoPlay}
						>
							{autoPlayActive ? 'Stop Tour' : 'Auto-Play'}
						</button>
					</div>

					<div class="chapter-list">
						{#each TRAIL_CHAPTERS as chapter (chapter.id)}
							<button
								type="button"
								class={[
									'chapter-btn',
									!searchedLandmark && activeChapter.id === chapter.id && 'selected'
								]}
								data-testid={chapter.testId}
								onclick={() => selectChapter(chapter, true)}
							>
								<span class="chapter-title">{chapter.title}</span>
								<span class="chapter-meta">
									Tilt {chapter.camera.tilt}° · {chapter.camera.range}m
								</span>
							</button>
						{/each}
					</div>
				</section>

				<section class="panel-card viewpoint-card" data-testid="selected-viewpoint-card">
					<div class="viewpoint-header">
						<span class="viewpoint-tag">
							{searchedLandmark ? 'Searched Landmark' : `Stop ${activeChapter.stepNumber} of 5`}
						</span>
						{#if activeViewpointElevation !== null}
							<span class="elevation-pill">{Math.round(activeViewpointElevation)} m ASL</span>
						{/if}
					</div>

					{#if searchedLandmark}
						<h3 class="viewpoint-title">{searchedLandmark.displayName}</h3>
						<p class="viewpoint-desc">{searchedLandmark.formattedAddress}</p>
					{:else}
						<h3 class="viewpoint-title">{activeChapter.title}</h3>
						<p class="viewpoint-desc">{activeChapter.description}</p>
					{/if}

					{#if displayedCardPlace}
						<div class="live-place-box">
							<div class="live-place-header">
								<span class="live-dot" aria-hidden="true"></span>
								<span>Live Places API (New)</span>
							</div>
							<p class="live-place-name">{displayedCardPlace.displayName}</p>
							<p class="live-place-addr">{displayedCardPlace.formattedAddress}</p>
							<div class="live-place-meta">
								{#if displayedCardPlace.rating !== undefined}
									<span>
										★ {displayedCardPlace.rating.toFixed(1)}
										{#if displayedCardPlace.userRatingCount}
											({displayedCardPlace.userRatingCount.toLocaleString()} reviews)
										{/if}
									</span>
								{/if}
								{#if displayedCardPlace.googleMapsUri}
									<a
										href={displayedCardPlace.googleMapsUri}
										target="_blank"
										rel="noopener noreferrer"
									>
										Open in Google Maps ↗
									</a>
								{/if}
							</div>
						</div>
					{/if}
				</section>

				<ElevationProfile
					samples={elevationSamples}
					metrics={trailMetrics}
					loading={elevationLoading}
					errorMessage={elevationError}
					{activeSampleIndex}
					onSelectSample={handleSelectElevationSample}
				/>
			</div>
		</aside>

		<Map3DViewer
			{apiKey}
			{mapMode}
			{activeChapter}
			{searchedLandmark}
			{cameraFlyRequest}
			{elevationFocusSample}
			onSelectChapter={(ch) => void selectChapter(ch, true)}
			onTelemetryChange={(next) => (telemetry = next)}
		/>
	</main>
</div>

<style>
	.explorer-shell {
		height: 100vh;
		min-height: 600px;
		width: 100%;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		background: #090d16;
		color: #f8fafc;
	}

	.glass-header {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 14px;
		padding: 10px 16px;
		background: rgba(15, 23, 42, 0.88);
		backdrop-filter: blur(14px);
		border-bottom: 1px solid rgba(148, 163, 184, 0.2);
		z-index: 30;
	}

	.brand-group {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
	}

	.brand-badge {
		width: 34px;
		height: 34px;
		border-radius: 9px;
		background: linear-gradient(135deg, #ef4444, #f97316);
		color: #fff;
		font-weight: 800;
		font-size: 0.82rem;
		display: grid;
		place-items: center;
		flex-shrink: 0;
		box-shadow: 0 4px 14px rgba(239, 68, 68, 0.35);
	}

	h1 {
		margin: 0;
		font-size: 1rem;
		font-weight: 700;
		line-height: 1.2;
		white-space: nowrap;
	}

	.brand-sub {
		margin: 1px 0 0;
		font-size: 0.7rem;
		color: #94a3b8;
		white-space: nowrap;
	}

	.search-cluster {
		position: relative;
		flex: 1;
		max-width: 520px;
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.search-form {
		flex: 1;
		display: flex;
		align-items: center;
		background: rgba(2, 6, 23, 0.72);
		border: 1px solid rgba(148, 163, 184, 0.28);
		border-radius: 10px;
		padding: 3px 4px 3px 10px;
		gap: 6px;
	}

	.search-input {
		flex: 1;
		min-width: 0;
		border: none;
		background: transparent;
		color: #f8fafc;
		font-size: 0.82rem;
		outline: none;
	}

	.search-input::placeholder {
		color: #64748b;
	}

	.search-btn {
		border: none;
		background: #ef4444;
		color: #fff;
		font-size: 0.76rem;
		font-weight: 600;
		padding: 6px 12px;
		border-radius: 7px;
		cursor: pointer;
		white-space: nowrap;
		transition: background 140ms ease;
	}

	.search-btn:hover:not(:disabled) {
		background: #dc2626;
	}

	.search-btn:disabled {
		opacity: 0.6;
		cursor: wait;
	}

	.predictions-menu {
		position: absolute;
		top: calc(100% + 6px);
		left: 0;
		right: 95px;
		margin: 0;
		padding: 6px;
		list-style: none;
		background: rgba(15, 23, 42, 0.97);
		border: 1px solid rgba(148, 163, 184, 0.28);
		border-radius: 10px;
		box-shadow: 0 14px 30px rgba(0, 0, 0, 0.5);
		z-index: 50;
	}

	.prediction-item {
		width: 100%;
		border: none;
		background: transparent;
		text-align: left;
		padding: 7px 10px;
		border-radius: 7px;
		cursor: pointer;
		display: flex;
		flex-direction: column;
		gap: 1px;
		color: #f8fafc;
	}

	.prediction-item:hover {
		background: rgba(51, 65, 85, 0.65);
	}

	.pred-main {
		font-size: 0.8rem;
		font-weight: 600;
	}

	.pred-sub {
		font-size: 0.7rem;
		color: #94a3b8;
	}

	.widget-popover {
		position: absolute;
		top: calc(100% + 8px);
		right: 0;
		width: 340px;
		padding: 8px;
		border-radius: 10px;
		background: rgba(15, 23, 42, 0.96);
		border: 1px solid rgba(148, 163, 184, 0.3);
		box-shadow: 0 14px 30px rgba(0, 0, 0, 0.5);
		z-index: 55;
	}

	.widget-host {
		width: 100%;
	}

	.search-error-toast {
		position: absolute;
		top: calc(100% + 6px);
		left: 0;
		background: rgba(127, 29, 29, 0.95);
		border: 1px solid rgba(248, 113, 113, 0.45);
		color: #fecaca;
		padding: 6px 10px;
		border-radius: 8px;
		font-size: 0.74rem;
		z-index: 45;
	}

	.header-right {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-shrink: 0;
	}

	.mode-pill {
		border: 1px solid rgba(148, 163, 184, 0.28);
		background: rgba(30, 41, 59, 0.75);
		color: #e2e8f0;
		font-size: 0.74rem;
		font-weight: 600;
		padding: 6px 10px;
		border-radius: 8px;
		cursor: pointer;
		white-space: nowrap;
	}

	.mode-pill.active,
	.mode-pill:hover {
		border-color: rgba(248, 113, 113, 0.6);
		background: rgba(51, 65, 85, 0.85);
	}

	.telemetry-badge {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 6px 10px;
		border-radius: 8px;
		background: rgba(2, 6, 23, 0.72);
		border: 1px solid rgba(148, 163, 184, 0.2);
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.72rem;
		color: #cbd5e1;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.sep {
		color: #475569;
	}

	.workspace {
		flex: 1;
		min-height: 0;
		display: flex;
		overflow: hidden;
		position: relative;
	}

	.sidebar {
		width: 360px;
		flex-shrink: 0;
		min-height: 0;
		display: flex;
		flex-direction: column;
		background: rgba(15, 23, 42, 0.94);
		border-right: 1px solid rgba(148, 163, 184, 0.2);
		z-index: 20;
	}

	.mobile-drawer-bar {
		display: none;
	}

	.sidebar-scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding: 12px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.panel-card {
		background: rgba(15, 23, 42, 0.72);
		border: 1px solid rgba(148, 163, 184, 0.2);
		border-radius: 12px;
		padding: 12px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.panel-title-row {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 8px;
	}

	h2 {
		margin: 0;
		font-size: 0.88rem;
		font-weight: 700;
		color: #f8fafc;
	}

	.panel-caption {
		margin: 2px 0 0;
		font-size: 0.71rem;
		color: #94a3b8;
	}

	.autoplay-btn {
		border: 1px solid rgba(248, 113, 113, 0.45);
		background: rgba(239, 68, 68, 0.16);
		color: #fecaca;
		font-size: 0.72rem;
		font-weight: 600;
		padding: 5px 10px;
		border-radius: 999px;
		cursor: pointer;
		white-space: nowrap;
	}

	.autoplay-btn.running {
		background: #ef4444;
		color: #fff;
		border-color: #ef4444;
	}

	.chapter-list {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.chapter-btn {
		width: 100%;
		border: 1px solid rgba(148, 163, 184, 0.16);
		background: rgba(30, 41, 59, 0.65);
		border-radius: 9px;
		padding: 8px 10px;
		text-align: left;
		cursor: pointer;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px;
		color: #e2e8f0;
		transition: border-color 120ms ease, background 120ms ease;
	}

	.chapter-btn:hover {
		background: rgba(51, 65, 85, 0.85);
		border-color: rgba(148, 163, 184, 0.35);
	}

	.chapter-btn.selected {
		background: rgba(239, 68, 68, 0.18);
		border-color: #ef4444;
		color: #ffffff;
	}

	.chapter-title {
		font-size: 0.79rem;
		font-weight: 600;
	}

	.chapter-meta {
		font-size: 0.67rem;
		color: #94a3b8;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}

	.viewpoint-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.viewpoint-tag {
		font-size: 0.68rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: #fca5a5;
	}

	.elevation-pill {
		font-size: 0.7rem;
		font-weight: 600;
		color: #7dd3fc;
		background: rgba(14, 165, 233, 0.14);
		border: 1px solid rgba(14, 165, 233, 0.32);
		padding: 2px 8px;
		border-radius: 999px;
	}

	.viewpoint-title {
		margin: 0;
		font-size: 0.92rem;
		font-weight: 700;
		color: #f8fafc;
	}

	.viewpoint-desc {
		margin: 0;
		font-size: 0.76rem;
		line-height: 1.45;
		color: #cbd5e1;
	}

	.live-place-box {
		margin-top: 2px;
		padding: 9px 10px;
		border-radius: 9px;
		background: rgba(2, 6, 23, 0.55);
		border: 1px solid rgba(148, 163, 184, 0.16);
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.live-place-header {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 0.66rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: #86efac;
	}

	.live-dot {
		width: 7px;
		height: 7px;
		border-radius: 999px;
		background: #22c55e;
	}

	.live-place-name {
		margin: 0;
		font-size: 0.8rem;
		font-weight: 600;
		color: #f8fafc;
	}

	.live-place-addr {
		margin: 0;
		font-size: 0.72rem;
		color: #94a3b8;
	}

	.live-place-meta {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		font-size: 0.72rem;
		color: #fde047;
		margin-top: 2px;
	}

	.live-place-meta a {
		color: #7dd3fc;
		text-decoration: none;
		font-weight: 600;
	}

	.live-place-meta a:hover {
		text-decoration: underline;
	}

	@media (max-width: 900px) {
		.glass-header {
			flex-wrap: wrap;
			padding: 8px 12px;
			gap: 8px;
		}

		.search-cluster {
			order: 3;
			flex-basis: 100%;
			max-width: none;
		}

		.telemetry-badge {
			display: none;
		}

		.workspace {
			flex-direction: column-reverse;
		}

		.sidebar {
			width: 100%;
			max-height: 46vh;
			border-right: none;
			border-top: 1px solid rgba(148, 163, 184, 0.22);
		}

		.sidebar.drawer-collapsed {
			max-height: 44px;
		}

		.sidebar.drawer-collapsed .sidebar-scroll {
			display: none;
		}

		.mobile-drawer-bar {
			display: block;
			padding: 6px 12px;
			border-bottom: 1px solid rgba(148, 163, 184, 0.14);
		}

		.drawer-toggle-btn {
			width: 100%;
			border: 1px solid rgba(148, 163, 184, 0.25);
			background: rgba(30, 41, 59, 0.85);
			color: #f8fafc;
			border-radius: 7px;
			padding: 6px 10px;
			font-size: 0.76rem;
			font-weight: 600;
			cursor: pointer;
		}
	}
</style>
