<script lang="ts">
	import { onMount } from 'svelte';
	import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
	import {
		ATTRIBUTION_ID,
		INITIAL_ZOOM,
		SEATTLE_CENTER,
		isValidConfiguredKey,
		loadMapsLibraries,
		type LoadedMapsLibraries
	} from '#lib/maps/loader.ts';
	import {
		buildInfoWindowContent,
		formatCompactDistance,
		formatDuration
	} from '#lib/maps/formatters.ts';
	import {
		computeDispatchRoute,
		discoverNearbyProviders,
		rankProvidersByDrivingEta,
		reverseGeocodeLocation
	} from '#lib/maps/dispatchService.ts';
	import type {
		ActiveRouteInfo,
		CategoryFilter,
		DispatchProvider,
		LatLngPoint,
		RadiusOption
	} from '#lib/types.ts';

	let mapEl: HTMLDivElement | undefined = $state();
	let autocompleteHost: HTMLDivElement | undefined = $state();

	let apiKeyConfigured = $state(false);
	let mapReady = $state(false);
	let loadingProviders = $state(false);
	let loadingRoute = $state(false);
	let statusError = $state<string | null>(null);
	let matrixNote = $state<string | null>(null);

	let driverLocation = $state<LatLngPoint>({ ...SEATTLE_CENTER });
	let driverAddress = $state('Downtown Seattle, WA (47.6062, -122.3321)');
	let radiusMeters = $state<RadiusOption>(10000);
	let categoryFilter = $state<CategoryFilter>('all');

	let providers = $state<DispatchProvider[]>([]);
	let selectedProviderId = $state<string | null>(null);
	let activeRouteInfo = $state<ActiveRouteInfo | null>(null);
	let stepsExpanded = $state(true);

	const filteredProviders = $derived(
		categoryFilter === 'all'
			? providers
			: providers.filter((p) => p.category === categoryFilter)
	);

	const evCount = $derived(providers.filter((p) => p.category === 'ev_charging').length);
	const repairCount = $derived(providers.filter((p) => p.category === 'auto_repair').length);

	// Non-reactive Google Maps runtime instances
	let libs: LoadedMapsLibraries | null = null;
	let map: google.maps.Map | null = null;
	let geocoder: google.maps.Geocoder | null = null;
	let driverMarker: google.maps.marker.AdvancedMarkerElement | null = null;
	let searchCircle: google.maps.Circle | null = null;
	let infoWindow: google.maps.InfoWindow | null = null;
	let autocompleteEl: google.maps.places.PlaceAutocompleteElement | null = null;
	let providerMarkers = new Map<
		string,
		{ marker: google.maps.marker.AdvancedMarkerElement; provider: DispatchProvider }
	>();
	let routePolylines: google.maps.Polyline[] = [];
	let searchSeq = 0;

	function clearRouteOverlay() {
		for (const line of routePolylines) {
			line.setMap(null);
		}
		routePolylines = [];
		activeRouteInfo = null;
		selectedProviderId = null;
		syncMarkerSelectionStyles();
	}

	function createProviderPin(
		provider: DispatchProvider,
		selected: boolean
	): google.maps.marker.PinElement {
		const PinElement = libs!.marker.PinElement;
		const isEv = provider.category === 'ev_charging';
		return new PinElement({
			glyphText: isEv ? 'EV' : 'FX',
			glyphColor: '#ffffff',
			background: isEv ? '#059669' : '#1d4ed8',
			borderColor: selected ? '#f59e0b' : '#ffffff',
			scale: selected ? 1.25 : 1.0
		});
	}

	function syncMarkerSelectionStyles() {
		if (!libs) return;
		for (const [id, entry] of providerMarkers.entries()) {
			const isSelected = id === selectedProviderId;
			entry.marker.replaceChildren(createProviderPin(entry.provider, isSelected));
			entry.marker.zIndex = isSelected ? 50 : 10;
		}
	}

	function syncMarkerVisibility() {
		if (!map) return;
		for (const entry of providerMarkers.values()) {
			const visible =
				categoryFilter === 'all' || entry.provider.category === categoryFilter;
			entry.marker.map = visible ? map : null;
		}
	}

	function renderProviderMarkers(list: DispatchProvider[]) {
		if (!libs || !map) return;
		const activeMap = map;
		const { AdvancedMarkerElement } = libs.marker;

		for (const entry of providerMarkers.values()) {
			entry.marker.map = null;
		}
		providerMarkers.clear();

		for (const provider of list) {
			const isSelected = provider.id === selectedProviderId;
			const pin = createProviderPin(provider, isSelected);
			const marker = new AdvancedMarkerElement({
				map:
					categoryFilter === 'all' || provider.category === categoryFilter
						? activeMap
						: null,
				position: provider.location,
				title: provider.name,
				zIndex: isSelected ? 50 : 10
			});
			marker.append(pin);

			marker.addEventListener('click', () => {
				if (!infoWindow || !map) return;
				const content = buildInfoWindowContent(provider, () => {
					void selectAndRouteProvider(provider);
				});
				infoWindow.setContent(content);
				infoWindow.open({ map, anchor: marker, shouldFocus: false });
				void selectAndRouteProvider(provider);
			});

			providerMarkers.set(provider.id, { marker, provider });
		}
	}

	async function refreshNearbyAndEta(center: LatLngPoint, radius: RadiusOption) {
		if (!libs || !map) return;
		const seq = ++searchSeq;
		loadingProviders = true;
		statusError = null;
		matrixNote = null;

		try {
			const discovered = await discoverNearbyProviders(libs.places, center, radius);
			if (seq !== searchSeq) return;

			const { providers: ranked, matrixFallbackUsed } = await rankProvidersByDrivingEta(
				libs.routes,
				center,
				discovered
			);
			if (seq !== searchSeq) return;

			providers = ranked;
			if (matrixFallbackUsed) {
				matrixNote =
					'Live traffic matrix unavailable for this key; showing estimated driving ETAs.';
			}

			if (
				selectedProviderId &&
				!ranked.some((p: DispatchProvider) => p.id === selectedProviderId)
			) {
				clearRouteOverlay();
			}

			renderProviderMarkers(ranked);
		} catch (err) {
			if (seq !== searchSeq) return;
			statusError =
				err instanceof Error
					? err.message
					: 'Unable to load nearby EV stations and auto repair providers.';
		} finally {
			if (seq === searchSeq) {
				loadingProviders = false;
			}
		}
	}

	async function updateDriverLocation(
		nextLocation: LatLngPoint,
		options?: { explicitAddress?: string; fitCircle?: boolean }
	) {
		driverLocation = nextLocation;
		clearRouteOverlay();
		if (infoWindow) infoWindow.close();

		if (driverMarker) {
			driverMarker.position = nextLocation;
		}
		if (searchCircle) {
			searchCircle.setCenter(nextLocation);
			searchCircle.setRadius(radiusMeters);
			if (options?.fitCircle && map) {
				const bounds = searchCircle.getBounds();
				if (bounds) {
					map.fitBounds(bounds, { top: 40, right: 40, bottom: 40, left: 40 });
				}
			}
		}
		if (autocompleteEl) {
			autocompleteEl.locationBias = { center: nextLocation, radius: radiusMeters };
		}

		if (options?.explicitAddress) {
			driverAddress = options.explicitAddress;
		} else if (geocoder) {
			driverAddress = 'Looking up street address...';
			const resolved = await reverseGeocodeLocation(geocoder, nextLocation);
			driverAddress = resolved;
		}

		await refreshNearbyAndEta(nextLocation, radiusMeters);
	}

	async function selectAndRouteProvider(provider: DispatchProvider) {
		if (!libs || !map) return;
		selectedProviderId = provider.id;
		syncMarkerSelectionStyles();
		loadingRoute = true;
		statusError = null;

		try {
			const { route, info } = await computeDispatchRoute(
				libs.routes,
				driverLocation,
				provider
			);

			for (const line of routePolylines) {
				line.setMap(null);
			}
			routePolylines = route.createPolylines({
				polylineOptions: {
					strokeColor: '#2563eb',
					strokeWeight: 6,
					strokeOpacity: 0.92
				}
			});
			for (const line of routePolylines) {
				line.setMap(map);
			}

			if (route.viewport) {
				map.fitBounds(route.viewport, { top: 56, right: 56, bottom: 56, left: 56 });
			} else if (route.path && route.path.length > 0) {
				const bounds = new libs.core.LatLngBounds();
				for (const pt of route.path) {
					bounds.extend(pt);
				}
				map.fitBounds(bounds, { top: 56, right: 56, bottom: 56, left: 56 });
			}

			activeRouteInfo = info;
			stepsExpanded = true;
		} catch (err) {
			statusError =
				err instanceof Error ? err.message : 'Unable to compute driving dispatch route.';
		} finally {
			loadingRoute = false;
		}
	}

	function handleCategoryChange(next: CategoryFilter) {
		categoryFilter = next;
		syncMarkerVisibility();
	}

	async function handleRadiusChange(next: RadiusOption) {
		if (radiusMeters === next) return;
		radiusMeters = next;
		if (searchCircle && map) {
			searchCircle.setRadius(next);
			const bounds = searchCircle.getBounds();
			if (bounds) {
				map.fitBounds(bounds, { top: 36, right: 36, bottom: 36, left: 36 });
			}
		}
		if (autocompleteEl) {
			autocompleteEl.locationBias = { center: driverLocation, radius: next };
		}
		await refreshNearbyAndEta(driverLocation, next);
	}

	async function handleUseMapCenter() {
		if (!map) return;
		const center = map.getCenter();
		if (!center) return;
		await updateDriverLocation({ lat: center.lat(), lng: center.lng() });
	}

	function extractLatLng(
		pos:
			| google.maps.LatLng
			| google.maps.LatLngLiteral
			| google.maps.LatLngAltitude
			| google.maps.LatLngAltitudeLiteral
			| null
			| undefined
	): LatLngPoint | null {
		if (!pos) return null;
		const lat = typeof pos.lat === 'function' ? pos.lat() : pos.lat;
		const lng = typeof pos.lng === 'function' ? pos.lng() : pos.lng;
		if (typeof lat === 'number' && typeof lng === 'number') {
			return { lat, lng };
		}
		return null;
	}

	onMount(() => {
		const apiKey = PUBLIC_GOOGLE_MAPS_API_KEY;
		if (!isValidConfiguredKey(apiKey)) {
			apiKeyConfigured = false;
			return;
		}

		apiKeyConfigured = true;
		let destroyed = false;
		const listeners: google.maps.MapsEventListener[] = [];

		(async () => {
			try {
				libs = await loadMapsLibraries(apiKey);
				if (destroyed || !mapEl) return;

				const { Map, Circle, InfoWindow } = libs.maps;
				const { AdvancedMarkerElement, PinElement } = libs.marker;
				const { PlaceAutocompleteElement } = libs.places;
				const { Geocoder } = libs.geocoding;

				const localMap = new Map(mapEl, {
					center: SEATTLE_CENTER,
					zoom: INITIAL_ZOOM,
					mapId: 'DEMO_MAP_ID',
					mapTypeControl: false,
					streetViewControl: false,
					fullscreenControl: true,
					clickableIcons: false,
					internalUsageAttributionIds: [ATTRIBUTION_ID]
				});
				map = localMap;

				const localGeocoder = new Geocoder();
				geocoder = localGeocoder;
				infoWindow = new InfoWindow();

				searchCircle = new Circle({
					map: localMap,
					center: SEATTLE_CENTER,
					radius: radiusMeters,
					strokeColor: '#2563eb',
					strokeOpacity: 0.7,
					strokeWeight: 2,
					fillColor: '#3b82f6',
					fillOpacity: 0.08,
					clickable: false
				});

				const driverPin = new PinElement({
					glyphText: 'SOS',
					glyphColor: '#ffffff',
					background: '#d97706',
					borderColor: '#ffffff',
					scale: 1.2
				});

				const localDriverMarker = new AdvancedMarkerElement({
					map: localMap,
					position: SEATTLE_CENTER,
					title: 'Driver Breakdown Location (Drag to relocate)',
					gmpDraggable: true,
					zIndex: 100
				});
				localDriverMarker.append(driverPin);
				driverMarker = localDriverMarker;

				listeners.push(
					localDriverMarker.addListener('dragend', () => {
						const pt = extractLatLng(localDriverMarker.position);
						if (pt) {
							void updateDriverLocation(pt);
						}
					})
				);

				listeners.push(
					localMap.addListener('click', (e: google.maps.MapMouseEvent) => {
						if (!e.latLng) return;
						void updateDriverLocation({ lat: e.latLng.lat(), lng: e.latLng.lng() });
					})
				);

				if (autocompleteHost) {
					const localAutocomplete = new PlaceAutocompleteElement({
						locationBias: { center: SEATTLE_CENTER, radius: radiusMeters }
					});
					localAutocomplete.placeholder = 'Search Seattle address or landmark...';
					localAutocomplete.internalUsageAttributionIds = [ATTRIBUTION_ID];

					localAutocomplete.addEventListener('gmp-select', async (ev: Event) => {
						const selectEv = ev as google.maps.places.PlacePredictionSelectEvent;
						const place = selectEv.placePrediction.toPlace();
						await place.fetchFields({
							fields: ['displayName', 'formattedAddress', 'location', 'viewport']
						});
						if (!place.location) return;

						const nextPt: LatLngPoint = {
							lat: place.location.lat(),
							lng: place.location.lng()
						};

						if (place.viewport) {
							localMap.fitBounds(place.viewport);
						} else {
							localMap.panTo(nextPt);
							localMap.setZoom(13);
						}

						await updateDriverLocation(nextPt, {
							explicitAddress: place.formattedAddress ?? place.displayName ?? undefined
						});
					});

					autocompleteEl = localAutocomplete;
					autocompleteHost.replaceChildren(localAutocomplete);
				}

				mapReady = true;

				void (async () => {
					driverAddress = await reverseGeocodeLocation(localGeocoder, SEATTLE_CENTER);
				})();
				await refreshNearbyAndEta(SEATTLE_CENTER, radiusMeters);
			} catch (err) {
				if (!destroyed) {
					statusError =
						err instanceof Error
							? err.message
							: 'Failed to initialize Google Maps Platform libraries.';
				}
			}
		})();

		return () => {
			destroyed = true;
			for (const listener of listeners) {
				listener.remove();
			}
			for (const line of routePolylines) {
				line.setMap(null);
			}
			for (const entry of providerMarkers.values()) {
				entry.marker.map = null;
			}
			if (driverMarker) driverMarker.map = null;
			if (searchCircle) searchCircle.setMap(null);
		};
	});
</script>

<div class="app-shell">
	<header class="top-bar">
		<div class="brand-group">
			<div class="brand-icon" aria-hidden="true">EV</div>
			<div class="brand-text">
				<h1>Seattle EV &amp; Roadside Dispatch</h1>
				<p>Live fast-charging &amp; mechanic locator powered by Google Maps Platform</p>
			</div>
		</div>

		<div class="header-controls">
			<div
				id="autocomplete-container"
				data-testid="autocomplete-container"
				class="autocomplete-wrapper"
				bind:this={autocompleteHost}
			></div>

			<div
				id="driver-address-badge"
				data-testid="driver-address-badge"
				class="address-pill"
				title={driverAddress}
			>
				<span>Pin:</span>
				<span class="address-pill-text">{driverAddress}</span>
			</div>

			<button
				id="use-map-center-btn"
				data-testid="use-map-center-btn"
				type="button"
				class="btn-secondary"
				onclick={handleUseMapCenter}
				disabled={!mapReady || loadingProviders}
			>
				Use Map Center
			</button>
		</div>
	</header>

	<main class="workspace">
		<aside class="sidebar" aria-label="Nearby Dispatch Providers">
			<div class="sidebar-toolbar">
				<div class="filter-row">
					<div class="segmented-group" role="group" aria-label="Service category filter">
						<button
							id="category-filter-all"
							data-testid="category-filter-all"
							type="button"
							class={['seg-btn', categoryFilter === 'all' && 'active']}
							onclick={() => handleCategoryChange('all')}
						>
							All ({providers.length})
						</button>
						<button
							id="category-filter-ev"
							data-testid="category-filter-ev"
							type="button"
							class={['seg-btn', categoryFilter === 'ev_charging' && 'active']}
							onclick={() => handleCategoryChange('ev_charging')}
						>
							EV Fast Charging ({evCount})
						</button>
						<button
							id="category-filter-repair"
							data-testid="category-filter-repair"
							type="button"
							class={['seg-btn', categoryFilter === 'auto_repair' && 'active']}
							onclick={() => handleCategoryChange('auto_repair')}
						>
							Auto Repair ({repairCount})
						</button>
					</div>

					<div
						id="radius-select"
						data-testid="radius-select"
						class="segmented-group"
						role="radiogroup"
						aria-label="Search radius"
					>
						<button
							id="radius-5km"
							data-testid="radius-5km"
							type="button"
							class={['seg-btn', radiusMeters === 5000 && 'active']}
							onclick={() => handleRadiusChange(5000)}
						>
							5 km
						</button>
						<button
							id="radius-10km"
							data-testid="radius-10km"
							type="button"
							class={['seg-btn', radiusMeters === 10000 && 'active']}
							onclick={() => handleRadiusChange(10000)}
						>
							10 km
						</button>
						<button
							id="radius-15km"
							data-testid="radius-15km"
							type="button"
							class={['seg-btn', radiusMeters === 15000 && 'active']}
							onclick={() => handleRadiusChange(15000)}
						>
							15 km
						</button>
					</div>
				</div>

				<div class="status-bar">
					<span>
						<span class="count-badge">{filteredProviders.length}</span>
						{filteredProviders.length === 1 ? 'option' : 'options'} ranked by driving ETA
					</span>
					<span class="helper-hint">
						{loadingProviders ? 'Searching Seattle...' : 'Drag SOS pin or click map'}
					</span>
				</div>
			</div>

			{#if statusError}
				<div class="alert-banner error" role="alert">
					{statusError}
				</div>
			{/if}

			{#if matrixNote}
				<div class="alert-banner warning" role="status">
					{matrixNote}
				</div>
			{/if}

			<div id="provider-list" data-testid="provider-list" class="provider-list">
				{#if !apiKeyConfigured}
					<div class="empty-state">
						Configure <code>PUBLIC_GOOGLE_MAPS_API_KEY</code> in <code>.env</code> to load
						live Seattle EV stations, mechanics, driving ETAs, and dispatch routing.
					</div>
				{:else if loadingProviders && filteredProviders.length === 0}
					<div class="empty-state">
						Scanning within {(radiusMeters / 1000).toFixed(0)} km of your Seattle pin and
						computing live driving ETAs...
					</div>
				{:else if filteredProviders.length === 0}
					<div class="empty-state">
						No matching providers found within {(radiusMeters / 1000).toFixed(0)} km. Try
						expanding the search radius or switching categories.
					</div>
				{:else}
					{#each filteredProviders as provider, index (provider.id)}
						<div
							id={`provider-card-${index}`}
							data-testid={`provider-card-${index}`}
							class={[
								'provider-card',
								selectedProviderId === provider.id && 'selected'
							]}
							onclick={() => selectAndRouteProvider(provider)}
							onkeydown={(e) => {
								if (e.key === 'Enter' || e.key === ' ') {
									e.preventDefault();
									void selectAndRouteProvider(provider);
								}
							}}
							tabindex="0"
							role="button"
							aria-pressed={selectedProviderId === provider.id}
						>
							<div class="card-top">
								<div class="card-badges">
									<span
										class={[
											'cat-badge',
											provider.category === 'ev_charging' ? 'ev' : 'repair'
										]}
									>
										{provider.category === 'ev_charging'
											? 'EV Fast Charging'
											: 'Auto Repair'}
									</span>
									<span
										class={[
											'hours-badge',
											provider.hoursStatus.isOpenNow === true && 'open',
											provider.hoursStatus.isOpenNow === false && 'closed'
										]}
									>
										{provider.hoursStatus.label}
									</span>
								</div>

								<div class="eta-chip">
									<div class="eta-time">
										{provider.etaEstimated ? '~' : ''}{formatDuration(
											provider.durationMillis
										)}
									</div>
									<div class="eta-dist">
										{formatCompactDistance(provider.distanceMeters)}
									</div>
								</div>
							</div>

							<h3 class="card-title">{provider.name}</h3>
							<p class="card-address">{provider.address}</p>

							<div class="card-details-row">
								{#if provider.rating !== null}
									<span class="rating-pill">
										★ {provider.rating.toFixed(1)}
										{#if provider.userRatingCount !== null}
											({provider.userRatingCount})
										{/if}
									</span>
								{:else}
									<span>No ratings yet</span>
								{/if}

								{#if provider.hoursStatus.todaySummary}
									<span>· {provider.hoursStatus.todaySummary}</span>
								{/if}
							</div>

							{#if provider.evSummary}
								<div class="ev-spec-pill">
									{#if provider.evSummary.availableCount !== null}
										{provider.evSummary.availableCount}/{provider.evSummary.connectorCount}
										ports available
									{:else if provider.evSummary.connectorCount > 0}
										{provider.evSummary.connectorCount} connectors
									{:else}
										EV charging station
									{/if}
									{#if provider.evSummary.maxKw !== null}
										· up to {provider.evSummary.maxKw} kW
									{/if}
									{#if provider.evSummary.connectorTypes.length > 0}
										· {provider.evSummary.connectorTypes.slice(0, 2).join(', ')}
									{/if}
								</div>
							{/if}

							<div class="card-actions">
								<button
									id={index === 0 ? 'dispatch-route-btn' : undefined}
									data-testid="dispatch-route-btn"
									type="button"
									class="btn-primary"
									disabled={loadingRoute && selectedProviderId === provider.id}
									onclick={(e) => {
										e.stopPropagation();
										void selectAndRouteProvider(provider);
									}}
								>
									{selectedProviderId === provider.id && activeRouteInfo
										? 'Active Route'
										: 'Route Here'}
								</button>

								<div class="card-links">
									{#if provider.phone}
										<a
											href={`tel:${provider.phone}`}
											onclick={(e) => e.stopPropagation()}
										>
											{provider.phone}
										</a>
									{/if}
									{#if provider.googleMapsUri}
										<a
											href={provider.googleMapsUri}
											target="_blank"
											rel="noopener noreferrer"
											onclick={(e) => e.stopPropagation()}
										>
											Maps
										</a>
									{/if}
								</div>
							</div>
						</div>
					{/each}
				{/if}
			</div>

			{#if activeRouteInfo}
				<section
					id="route-summary-panel"
					data-testid="route-summary-panel"
					class="route-panel"
					aria-label="Active dispatch route"
				>
					<div class="route-header">
						<div>
							<h2>Dispatch Route: {activeRouteInfo.providerName}</h2>
							<div class="route-meta">
								{activeRouteInfo.durationText} · {activeRouteInfo.distanceText}
							</div>
						</div>

						<button
							id="clear-route-btn"
							data-testid="clear-route-btn"
							type="button"
							class="btn-secondary"
							onclick={clearRouteOverlay}
						>
							Clear Route
						</button>
					</div>

					<div class="route-controls">
						<button
							type="button"
							class="steps-toggle"
							onclick={() => (stepsExpanded = !stepsExpanded)}
						>
							{stepsExpanded ? 'Hide' : 'Show'} turn-by-turn steps ({activeRouteInfo.steps
								.length})
						</button>
						{#if activeRouteInfo.googleMapsUri}
							<a
								href={activeRouteInfo.googleMapsUri}
								target="_blank"
								rel="noopener noreferrer"
								style="font-size: 12px; color: #2563eb; text-decoration: none; font-weight: 600;"
							>
								Open in Google Maps
							</a>
						{/if}
					</div>

					{#if stepsExpanded}
						<ol
							id="turn-by-turn-steps"
							data-testid="turn-by-turn-steps"
							class="steps-list"
						>
							{#each activeRouteInfo.steps as step, i (`${i}-${step.instruction}`)}
								<li class="step-item">
									<span>{step.instruction}</span>
									<span class="step-meta">
										{step.distanceText} · {step.durationText}
									</span>
								</li>
							{/each}
						</ol>
					{/if}
				</section>
			{/if}
		</aside>

		<section class="map-pane" aria-label="Interactive Seattle dispatch map">
			<div
				id="map-container"
				data-testid="map-container"
				class="map-container"
				bind:this={mapEl}
			></div>

			{#if !apiKeyConfigured}
				<div class="setup-overlay">
					<h2>Google Maps Platform API Key Required</h2>
					<p>
						Set <code>PUBLIC_GOOGLE_MAPS_API_KEY</code> in your local <code>.env</code>
						file to launch the interactive Seattle EV charging &amp; roadside dispatch
						dashboard.
					</p>
					<ol>
						<li>
							Copy <code>.env.example</code> to <code>.env</code> in the project root.
						</li>
						<li>
							Obtain a free prototyping
							<a
								href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
								target="_blank"
								rel="noopener noreferrer"
							>
								Maps Demo Key
							</a>
							(or a Cloud Console key with Maps JS, Places New, Routes, and Geocoding
							enabled).
						</li>
						<li>
							Set <code>PUBLIC_GOOGLE_MAPS_API_KEY=...</code> in <code>.env</code> and
							reload.
						</li>
					</ol>
				</div>
			{/if}

			<div class="map-overlay-legend" aria-hidden="true">
				<span class="legend-item"><span class="legend-dot sos"></span>Driver Pin (Draggable)</span>
				<span class="legend-item"><span class="legend-dot ev"></span>EV Fast Charging</span>
				<span class="legend-item"><span class="legend-dot repair"></span>Auto Repair</span>
			</div>
		</section>
	</main>
</div>
