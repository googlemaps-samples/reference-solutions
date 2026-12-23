<script lang="ts">
	import { onMount } from 'svelte';
	import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
	import HeaderBar from '../lib/components/HeaderBar.svelte';
	import DirectorySidebar from '../lib/components/DirectorySidebar.svelte';
	import PlaceDetailsDrawer from '../lib/components/PlaceDetailsDrawer.svelte';
	import ComparisonPanel from '../lib/components/ComparisonPanel.svelte';
	import {
		buildCommunitySpotMarker,
		buildInspectorPinMarker,
		buildPlaceMarker,
		createLondonMap,
		createSearchRadiusCircle,
		fetchFullPlaceDetails,
		forwardGeocodeAddress,
		loadMapsContext,
		reverseGeocodePoint,
		searchNearbyPlaces,
		type MapsContext
	} from '../lib/maps-service';
	import {
		CATEGORY_META,
		NEIGHBORHOOD_PRESETS,
		SEARCH_RADIUS_METERS,
		type CategoryFilter,
		type CommunitySpot,
		type PlaceItem,
		type ReverseGeocodeInfo
	} from '../lib/types';

	const initialPreset = NEIGHBORHOOD_PRESETS[0];

	let mapContainer = $state<HTMLDivElement | null>(null);
	let autocompleteMount = $state<HTMLElement | null>(null);

	let mapsReady = $state(false);
	let missingApiKey = $state(false);
	let initError = $state<string | null>(null);
	let isSearching = $state(false);
	let searchError = $state<string | null>(null);
	let loadingDetails = $state(false);

	let selectedPresetId = $state(initialPreset.id);
	let activeAreaLabel = $state(initialPreset.label);
	let activeCenter = $state<google.maps.LatLngLiteral>(initialPreset.center);
	let activeCategory = $state<CategoryFilter>('all');
	let showRadiusCircle = $state(true);
	let showComparison = $state(false);

	let places = $state<PlaceItem[]>([]);
	let selectedPlace = $state<PlaceItem | null>(null);
	let comparisonPlaces = $state<PlaceItem[]>([]);
	let reverseGeocode = $state<ReverseGeocodeInfo | null>(null);
	let communitySpots = $state<CommunitySpot[]>([]);
	let selectedCommunitySpotId = $state<string | null>(null);

	let ctx: MapsContext | null = null;
	let map: google.maps.Map | null = null;
	let radiusCircle: google.maps.Circle | null = null;
	let infoWindow: google.maps.InfoWindow | null = null;
	let autocompleteEl: google.maps.places.PlaceAutocompleteElement | null = null;

	let placeMarkers: google.maps.marker.AdvancedMarkerElement[] = [];
	let communityMarkers: google.maps.marker.AdvancedMarkerElement[] = [];
	let inspectorMarker: google.maps.marker.AdvancedMarkerElement | null = null;

	let comparisonIds = $derived(comparisonPlaces.map((p) => p.id));

	function clearPlaceMarkers() {
		for (const marker of placeMarkers) {
			marker.map = null;
		}
		placeMarkers = [];
	}

	function clearCommunityMarkers() {
		for (const marker of communityMarkers) {
			marker.map = null;
		}
		communityMarkers = [];
	}

	function clearInspectorMarker() {
		if (inspectorMarker) {
			inspectorMarker.map = null;
			inspectorMarker = null;
		}
	}

	function syncPlaceMarkers() {
		if (!ctx || !map) return;
		clearPlaceMarkers();

		const visiblePlaces =
			activeCategory === 'all' ? places : places.filter((p) => p.category === activeCategory);

		for (const place of visiblePlaces) {
			const marker = buildPlaceMarker(
				ctx,
				map,
				place,
				selectedPlace?.id === place.id,
				(clickedPlace: PlaceItem) => {
					void handleSelectPlace(clickedPlace);
				}
			);
			placeMarkers.push(marker);
		}
	}

	function syncCommunityMarkers() {
		if (!ctx || !map) return;
		clearCommunityMarkers();

		for (const spot of communitySpots) {
			const marker = buildCommunitySpotMarker(
				ctx,
				map,
				spot,
				selectedCommunitySpotId === spot.id,
				() => {
					handleSelectCommunitySpot(spot);
				}
			);
			communityMarkers.push(marker);
		}
	}

	function updateRadiusCircle(center: google.maps.LatLngLiteral, visible: boolean) {
		if (!radiusCircle || !map) return;
		radiusCircle.setCenter(center);
		radiusCircle.setMap(visible ? map : null);
	}

	function openPlaceInfoWindow(place: PlaceItem) {
		if (!infoWindow || !map) return;
		const content = document.createElement('div');
		content.style.maxWidth = '220px';

		const title = document.createElement('strong');
		title.textContent = place.displayName;
		content.appendChild(title);

		const metaLine = document.createElement('div');
		metaLine.style.fontSize = '12px';
		metaLine.style.marginTop = '3px';
		metaLine.style.color = '#475569';
		const ratingPart = place.rating !== null ? `★ ${place.rating.toFixed(1)}` : 'No rating';
		const catPart = place.primaryTypeDisplayName ?? CATEGORY_META[place.category].label;
		metaLine.textContent = `${catPart} · ${ratingPart}`;
		content.appendChild(metaLine);

		const addr = document.createElement('div');
		addr.style.fontSize = '12px';
		addr.style.marginTop = '3px';
		addr.textContent = place.formattedAddress;
		content.appendChild(addr);

		infoWindow.setContent(content);
		infoWindow.setPosition(place.location);
		infoWindow.open({ map, shouldFocus: false });
	}

	async function runNearbyDiscovery(
		center: google.maps.LatLngLiteral,
		areaLabel: string,
		category: CategoryFilter = 'all'
	) {
		if (!ctx || !map) return;
		isSearching = true;
		searchError = null;
		activeCenter = center;
		activeAreaLabel = areaLabel;
		updateRadiusCircle(center, showRadiusCircle);

		if (autocompleteEl) {
			autocompleteEl.locationBias = { center, radius: 15000 };
		}

		try {
			const discovered = await searchNearbyPlaces(ctx, center, SEARCH_RADIUS_METERS, category);
			places = discovered;
			syncPlaceMarkers();
		} catch (err) {
			searchError =
				err instanceof Error ? err.message : 'Failed to load nearby places from Places API (New).';
		} finally {
			isSearching = false;
		}
	}

	async function handleSelectPlace(place: PlaceItem) {
		if (!ctx || !map) return;
		reverseGeocode = null;
		selectedCommunitySpotId = null;
		clearInspectorMarker();

		selectedPlace = place;
		map.panTo(place.location);
		if ((map.getZoom() ?? 13) < 14) {
			map.setZoom(15);
		}
		syncPlaceMarkers();
		openPlaceInfoWindow(place);

		if (!place.detailsLoaded) {
			loadingDetails = true;
			try {
				const enriched = await fetchFullPlaceDetails(ctx, place.id, place.category);
				if (enriched) {
					places = places.map((item) => (item.id === enriched.id ? enriched : item));
					comparisonPlaces = comparisonPlaces.map((item) =>
						item.id === enriched.id ? enriched : item
					);
					if (selectedPlace?.id === enriched.id) {
						selectedPlace = enriched;
					}
				}
			} catch {
				// Keep summary fields visible if extended fetch fails
			} finally {
				loadingDetails = false;
			}
		}
	}

	async function handleToggleCompare(place: PlaceItem) {
		const exists = comparisonPlaces.some((p) => p.id === place.id);
		if (exists) {
			comparisonPlaces = comparisonPlaces.filter((p) => p.id !== place.id);
			return;
		}
		if (comparisonPlaces.length >= 3) return;

		comparisonPlaces = [...comparisonPlaces, place];
		showComparison = true;

		if (ctx && !place.detailsLoaded) {
			try {
				const enriched = await fetchFullPlaceDetails(ctx, place.id, place.category);
				if (enriched) {
					places = places.map((item) => (item.id === enriched.id ? enriched : item));
					comparisonPlaces = comparisonPlaces.map((item) =>
						item.id === enriched.id ? enriched : item
					);
				}
			} catch {
				// Retain summary place data in comparison panel
			}
		}
	}

	async function handlePresetChange(presetId: string) {
		const preset = NEIGHBORHOOD_PRESETS.find((p) => p.id === presetId);
		if (!preset || !map) return;
		selectedPresetId = preset.id;
		selectedPlace = null;
		reverseGeocode = null;
		clearInspectorMarker();
		infoWindow?.close();

		map.setCenter(preset.center);
		map.setZoom(preset.zoom);
		await runNearbyDiscovery(preset.center, preset.label, 'all');
		activeCategory = 'all';
		syncPlaceMarkers();
	}

	async function handleCategoryChange(cat: CategoryFilter) {
		activeCategory = cat;
		syncPlaceMarkers();

		if (ctx && cat !== 'all') {
			const matchingCount = places.filter((p) => p.category === cat).length;
			if (matchingCount === 0) {
				await runNearbyDiscovery(activeCenter, activeAreaLabel, cat);
			}
		}
	}

	async function handleGeocodeClick() {
		if (!ctx || !map) return;
		const query = autocompleteEl?.value?.trim() || activeAreaLabel;
		if (!query) return;

		isSearching = true;
		searchError = null;
		try {
			const match = await forwardGeocodeAddress(ctx, query);
			if (!match) {
				searchError = `No geocoding match found for "${query}".`;
				isSearching = false;
				return;
			}
			selectedPlace = null;
			reverseGeocode = {
				lat: match.center.lat,
				lng: match.center.lng,
				formattedAddress: match.formattedAddress,
				placeId: match.placeId,
				locality: null,
				plusCode: null
			};

			clearInspectorMarker();
			inspectorMarker = buildInspectorPinMarker(ctx, map, match.center, match.formattedAddress);

			if (match.viewport) {
				map.fitBounds(match.viewport);
			} else {
				map.setCenter(match.center);
				map.setZoom(14);
			}

			await runNearbyDiscovery(match.center, match.formattedAddress, 'all');
			activeCategory = 'all';
			syncPlaceMarkers();
		} catch (err) {
			searchError = err instanceof Error ? err.message : 'Geocoding request failed.';
			isSearching = false;
		}
	}

	async function inspectCoordinates(latLng: google.maps.LatLngLiteral) {
		if (!ctx || !map) return;
		selectedPlace = null;
		selectedCommunitySpotId = null;
		infoWindow?.close();

		clearInspectorMarker();
		inspectorMarker = buildInspectorPinMarker(ctx, map, latLng, 'Selected Location');

		try {
			const info = await reverseGeocodePoint(ctx, latLng);
			reverseGeocode = info;
			if (inspectorMarker) {
				inspectorMarker.title = info.formattedAddress;
			}
		} catch {
			reverseGeocode = {
				lat: latLng.lat,
				lng: latLng.lng,
				formattedAddress: `${latLng.lat.toFixed(5)}, ${latLng.lng.toFixed(5)}`,
				placeId: '',
				locality: null,
				plusCode: null
			};
		}
	}

	function handleToggleRadius() {
		showRadiusCircle = !showRadiusCircle;
		updateRadiusCircle(activeCenter, showRadiusCircle);
	}

	function handleSaveCommunitySpot(name: string, note: string) {
		if (!reverseGeocode) return;
		const spot: CommunitySpot = {
			id: `spot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
			name,
			note,
			address: reverseGeocode.formattedAddress,
			lat: reverseGeocode.lat,
			lng: reverseGeocode.lng,
			placeId: reverseGeocode.placeId,
			createdAt: new Date().toISOString()
		};
		communitySpots = [spot, ...communitySpots];
		selectedCommunitySpotId = spot.id;
		reverseGeocode = null;
		clearInspectorMarker();
		syncCommunityMarkers();
	}

	function handleSelectCommunitySpot(spot: CommunitySpot) {
		if (!map || !infoWindow) return;
		selectedPlace = null;
		reverseGeocode = null;
		clearInspectorMarker();
		selectedCommunitySpotId = spot.id;
		syncCommunityMarkers();

		const pos = { lat: spot.lat, lng: spot.lng };
		map.panTo(pos);

		const content = document.createElement('div');
		const title = document.createElement('strong');
		title.textContent = `★ ${spot.name}`;
		content.appendChild(title);

		const addr = document.createElement('div');
		addr.style.fontSize = '12px';
		addr.style.marginTop = '3px';
		addr.textContent = spot.address;
		content.appendChild(addr);

		if (spot.note) {
			const noteEl = document.createElement('div');
			noteEl.style.fontSize = '12px';
			noteEl.style.marginTop = '4px';
			noteEl.style.color = '#0f766e';
			noteEl.textContent = spot.note;
			content.appendChild(noteEl);
		}

		infoWindow.setContent(content);
		infoWindow.setPosition(pos);
		infoWindow.open({ map, shouldFocus: false });
	}

	function handleRemoveCommunitySpot(spotId: string) {
		communitySpots = communitySpots.filter((s) => s.id !== spotId);
		if (selectedCommunitySpotId === spotId) {
			selectedCommunitySpotId = null;
			infoWindow?.close();
		}
		syncCommunityMarkers();
	}

	function handleCloseDrawer() {
		selectedPlace = null;
		reverseGeocode = null;
		clearInspectorMarker();
		syncPlaceMarkers();
	}

	onMount(() => {
		let disposed = false;
		let mapClickListener: google.maps.MapsEventListener | null = null;

		async function bootstrap() {
			const apiKey = (PUBLIC_GOOGLE_MAPS_API_KEY ?? '').trim();
			if (!apiKey || apiKey === 'your_google_maps_api_key_here') {
				missingApiKey = true;
				return;
			}
			if (!mapContainer) return;

			try {
				const loadedCtx = await loadMapsContext(apiKey);
				if (disposed || !mapContainer) return;

				ctx = loadedCtx;
				const mapInstance = createLondonMap(
					ctx,
					mapContainer,
					initialPreset.center,
					initialPreset.zoom
				);
				map = mapInstance;
				radiusCircle = createSearchRadiusCircle(
					ctx,
					mapInstance,
					initialPreset.center,
					SEARCH_RADIUS_METERS,
					showRadiusCircle
				);
				infoWindow = new ctx.InfoWindow();

				if (autocompleteMount) {
					const ac = new ctx.PlaceAutocompleteElement({
						placeholder: 'Search Central London address or neighborhood...',
						locationBias: { center: initialPreset.center, radius: 15000 },
						includedRegionCodes: ['gb'],
						requestedLanguage: 'en',
						requestedRegion: 'gb',
						internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
					});
					autocompleteEl = ac;

					ac.addEventListener('gmp-select', async (event) => {
						const selectEvent = event as google.maps.places.PlacePredictionSelectEvent;
						const place = selectEvent.placePrediction.toPlace();
						await place.fetchFields({
							fields: ['displayName', 'formattedAddress', 'location', 'viewport']
						});
						if (!place.location || !map) return;

						const nextCenter = {
							lat: place.location.lat(),
							lng: place.location.lng()
						};
						const nextLabel =
							place.displayName || place.formattedAddress || 'Selected Location';

						selectedPlace = null;
						reverseGeocode = null;
						clearInspectorMarker();
						infoWindow?.close();

						if (place.viewport) {
							map.fitBounds(place.viewport);
						} else {
							map.setCenter(nextCenter);
							map.setZoom(14);
						}

						await runNearbyDiscovery(nextCenter, nextLabel, 'all');
						activeCategory = 'all';
						syncPlaceMarkers();
					});

					autocompleteMount.replaceChildren(ac);
				}

				mapClickListener = mapInstance.addListener(
					'click',
					(event: google.maps.MapMouseEvent) => {
						if (!event.latLng) return;
						void inspectCoordinates({
							lat: event.latLng.lat(),
							lng: event.latLng.lng()
						});
					}
				);

				mapsReady = true;
				await runNearbyDiscovery(initialPreset.center, initialPreset.label, 'all');
			} catch (err) {
				if (!disposed) {
					initError =
						err instanceof Error ? err.message : 'Unable to initialize Google Maps Platform.';
				}
			}
		}

		void bootstrap();

		return () => {
			disposed = true;
			mapClickListener?.remove();
			clearPlaceMarkers();
			clearCommunityMarkers();
			clearInspectorMarker();
			radiusCircle?.setMap(null);
			infoWindow?.close();
			autocompleteMount?.replaceChildren();
		};
	});
</script>

<div class="app-shell">
	<HeaderBar
		{selectedPresetId}
		{showRadiusCircle}
		comparisonCount={comparisonPlaces.length}
		{showComparison}
		{mapsReady}
		{isSearching}
		bind:autocompleteMount
		onPresetChange={(id: string) => void handlePresetChange(id)}
		onGeocodeClick={() => void handleGeocodeClick()}
		onToggleRadius={handleToggleRadius}
		onToggleComparison={() => (showComparison = !showComparison)}
		onPinCurrentCenterClick={() => void inspectCoordinates(activeCenter)}
	/>

	<main class="workspace">
		<DirectorySidebar
			{places}
			{activeCategory}
			{activeAreaLabel}
			selectedPlaceId={selectedPlace?.id ?? null}
			{comparisonIds}
			{communitySpots}
			{isSearching}
			{searchError}
			onCategoryChange={(cat: CategoryFilter) => void handleCategoryChange(cat)}
			onSelectPlace={(place: PlaceItem) => void handleSelectPlace(place)}
			onToggleCompare={(place: PlaceItem) => void handleToggleCompare(place)}
			onSelectCommunitySpot={handleSelectCommunitySpot}
			onRemoveCommunitySpot={handleRemoveCommunitySpot}
		/>

		<div class="map-stage">
			<div class="map-canvas-wrap">
				<div
					id="map-canvas"
					data-testid="map-canvas"
					class="map-canvas"
					bind:this={mapContainer}
					aria-label="Interactive Google Map of Central London"
				></div>

				{#if mapsReady}
					<div class="map-legend" aria-label="Marker Legend">
						<span><i style:background={CATEGORY_META.restaurant.background}></i> Restaurant</span>
						<span><i style:background={CATEGORY_META.cafe.background}></i> Cafe</span>
						<span><i style:background={CATEGORY_META.museum.background}></i> Museum</span>
						<span><i style:background={CATEGORY_META.park.background}></i> Park</span>
						<span><i style:background="#0f766e"></i> Community Spot</span>
					</div>
				{/if}

				{#if missingApiKey}
					<div class="setup-overlay" role="status">
						<div class="setup-card">
							<h2>Configure Your Google Maps API Key</h2>
							<p>
								Set <code>PUBLIC_GOOGLE_MAPS_API_KEY</code> in your <code>.env</code> file to
								enable live London place discovery, autocomplete, and reverse geocoding.
							</p>
							<ol>
								<li>
									Copy <code>.env.example</code> to <code>.env</code>.
								</li>
								<li>
									Get a free zero-billing{' '}
									<a
										href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
										target="_blank"
										rel="noopener noreferrer"
									>
										Maps Demo Key
									</a>{' '}
									or create a key in Google Cloud Console.
								</li>
								<li>Restart the SvelteKit server.</li>
							</ol>
						</div>
					</div>
				{:else if initError}
					<div class="setup-overlay" role="alert">
						<div class="setup-card error">
							<h2>Google Maps Initialization Error</h2>
							<p>{initError}</p>
						</div>
					</div>
				{/if}

				<PlaceDetailsDrawer
					{selectedPlace}
					{reverseGeocode}
					{loadingDetails}
					isCompared={selectedPlace ? comparisonIds.includes(selectedPlace.id) : false}
					canAddCompare={comparisonPlaces.length < 3}
					onClose={handleCloseDrawer}
					onToggleCompare={(place: PlaceItem) => void handleToggleCompare(place)}
					onSaveCommunitySpot={handleSaveCommunitySpot}
				/>
			</div>

			<ComparisonPanel
				places={comparisonPlaces}
				visible={showComparison}
				onInspect={(place: PlaceItem) => void handleSelectPlace(place)}
				onRemove={(id: string) => (comparisonPlaces = comparisonPlaces.filter((p) => p.id !== id))}
				onClose={() => (showComparison = false)}
			/>
		</div>
	</main>
</div>

<style>
	.map-legend {
		position: absolute;
		left: 12px;
		bottom: 14px;
		background: rgba(255, 255, 255, 0.94);
		backdrop-filter: blur(6px);
		border: 1px solid var(--border-color);
		border-radius: 999px;
		padding: 6px 12px;
		display: flex;
		align-items: center;
		gap: 12px;
		font-size: 11px;
		font-weight: 600;
		color: var(--text-primary);
		box-shadow: var(--shadow-md);
		z-index: 15;
		pointer-events: none;
	}

	.map-legend span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}

	.map-legend i {
		display: inline-block;
		width: 9px;
		height: 9px;
		border-radius: 50%;
	}

	.setup-overlay {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 20px;
		background: rgba(15, 23, 42, 0.45);
		backdrop-filter: blur(4px);
		z-index: 40;
	}

	.setup-card {
		max-width: 480px;
		background: var(--bg-surface);
		border: 1px solid var(--border-color);
		border-radius: var(--radius-lg);
		padding: 22px 24px;
		box-shadow: var(--shadow-lg);
	}

	.setup-card.error {
		border-color: #fecaca;
	}

	.setup-card h2 {
		margin: 0 0 8px 0;
		font-size: 18px;
	}

	.setup-card p {
		margin: 0 0 12px 0;
		font-size: 14px;
		color: var(--text-secondary);
		line-height: 1.5;
	}

	.setup-card ol {
		margin: 0;
		padding-left: 18px;
		font-size: 13px;
		color: var(--text-secondary);
		line-height: 1.6;
	}

	.setup-card a {
		color: var(--accent);
		font-weight: 600;
	}

	@media (max-width: 720px) {
		.map-legend {
			display: none;
		}
	}
</style>
