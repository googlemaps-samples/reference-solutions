<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
	import CheckoutAddressCard from '#lib/components/CheckoutAddressCard.svelte';
	import DeliveryDispatchCard from '#lib/components/DeliveryDispatchCard.svelte';
	import OrderReceiptCard from '#lib/components/OrderReceiptCard.svelte';
	import {
		DELIVERY_ZONE_POLYGON,
		DEMO_MAP_ID,
		KITCHEN_HUB,
		SEED_CUSTOMER_ADDRESS,
		USAGE_ATTRIBUTION_ID,
		buildCumulativeDistances,
		evaluateDeliveryEligibility,
		interpolateAlongPath,
		type AddressValidationSummary,
		type ComputedRouteSummary,
		type OrderLifecycle,
		type ZoneEvaluation
	} from '#lib/delivery';
	import {
		computeDeliveryRoute,
		createCourierMarkerElement,
		createCustomerMarkerElement,
		createKitchenMarkerElement,
		loadGoogleMapsLibraries,
		validateDeliveryAddress,
		type LoadedMapsLibraries
	} from '#lib/maps';

	const SIMULATION_DURATION_MS = 16000;

	let mapContainer = $state<HTMLDivElement | undefined>(undefined);
	let autocompleteContainer = $state<HTMLDivElement | undefined>(undefined);

	let addressInput = $state(SEED_CUSTOMER_ADDRESS);
	let isLoading = $state(false);
	let mapsInitError = $state<string | null>(null);
	let validationError = $state<string | null>(null);

	let validation = $state<AddressValidationSummary | null>(null);
	let routeSummary = $state<ComputedRouteSummary | null>(null);
	let zoneEvaluation = $state<ZoneEvaluation | null>(null);

	let orderId = $state('FM-84501');
	let orderLifecycle = $state<OrderLifecycle>('checkout');
	let courierProgress = $state(0);
	let isSimulating = $state(false);

	let libs: LoadedMapsLibraries | null = null;
	let mapInstance: google.maps.Map | null = null;
	let deliveryPolygon: google.maps.Polygon | null = null;
	let kitchenMarker: google.maps.marker.AdvancedMarkerElement | null = null;
	let customerMarker: google.maps.marker.AdvancedMarkerElement | null = null;
	let courierMarker: google.maps.marker.AdvancedMarkerElement | null = null;
	let activePolylines: google.maps.Polyline[] = [];

	let cumulativeDistances: number[] = [];
	let animationFrameId: number | null = null;
	let animationStartTs = 0;
	let animationStartProgress = 0;

	function stopCourierAnimation() {
		if (animationFrameId !== null) {
			cancelAnimationFrame(animationFrameId);
			animationFrameId = null;
		}
		isSimulating = false;
	}

	function clearRoutePolylines() {
		for (const line of activePolylines) {
			line.setMap(null);
		}
		activePolylines = [];
	}

	function updateCourierMarkerPosition(progress: number) {
		if (!courierMarker || !routeSummary || routeSummary.path.length === 0) return;
		const nextPos = interpolateAlongPath(routeSummary.path, cumulativeDistances, progress);
		courierMarker.position = nextPos;
	}

	function startCourierAnimation(resetFromStart = false) {
		if (!routeSummary || routeSummary.path.length === 0) return;
		stopCourierAnimation();

		if (resetFromStart || courierProgress >= 1) {
			courierProgress = 0;
		}

		isSimulating = true;
		orderLifecycle = 'en_route';
		animationStartProgress = courierProgress;
		animationStartTs = performance.now();

		const tick = (now: number) => {
			if (!isSimulating || !routeSummary) return;
			const elapsed = now - animationStartTs;
			const delta = elapsed / SIMULATION_DURATION_MS;
			const next = Math.min(1, animationStartProgress + delta);
			courierProgress = next;
			updateCourierMarkerPosition(next);

			if (next < 1) {
				animationFrameId = requestAnimationFrame(tick);
			} else {
				isSimulating = false;
				animationFrameId = null;
				orderLifecycle = 'delivered';
			}
		};

		animationFrameId = requestAnimationFrame(tick);
	}

	function handleToggleSimulation() {
		if (!routeSummary || !zoneEvaluation?.eligible) return;
		if (isSimulating) {
			stopCourierAnimation();
		} else {
			startCourierAnimation(courierProgress >= 1);
		}
	}

	function handlePlaceOrder() {
		if (!validation?.isDeliverable || !zoneEvaluation?.eligible || !routeSummary) return;
		orderId = `FM-${Math.floor(10000 + Math.random() * 89999)}`;
		orderLifecycle = 'confirmed';
		startCourierAnimation(true);
	}

	async function handleValidateAndRoute(targetAddress: string) {
		if (!libs || !mapInstance || !deliveryPolygon) return;
		const trimmed = targetAddress.trim();
		if (!trimmed) return;

		stopCourierAnimation();
		courierProgress = 0;
		orderLifecycle = 'checkout';
		validationError = null;
		isLoading = true;

		try {
			const valResult = await validateDeliveryAddress(libs, trimmed);
			validation = valResult;
			addressInput = valResult.standardizedAddress;

			if (!valResult.coordinates) {
				routeSummary = null;
				zoneEvaluation = null;
				clearRoutePolylines();
				if (customerMarker) customerMarker.map = null;
				if (courierMarker) courierMarker.map = null;
				return;
			}

			const dropOffCoords = valResult.coordinates;
			const isInsidePolygon = libs.geometry.poly.containsLocation(
				dropOffCoords,
				deliveryPolygon
			);

			const { summary, sdkRoute } = await computeDeliveryRoute(
				libs,
				KITCHEN_HUB.coords,
				dropOffCoords
			);
			routeSummary = summary;
			cumulativeDistances = buildCumulativeDistances(summary.path);

			const evalResult = evaluateDeliveryEligibility(summary.distanceMeters, isInsidePolygon);
			zoneEvaluation = evalResult;

			// Render route polyline on map
			clearRoutePolylines();
			if (sdkRoute) {
				const lines = sdkRoute.createPolylines({
					polylineOptions: {
						map: mapInstance,
						strokeColor: evalResult.eligible ? '#0f766e' : '#b91c1c',
						strokeOpacity: evalResult.eligible ? 0.92 : 0.7,
						strokeWeight: 5
					}
				});
				activePolylines = lines;
			} else {
				const fallbackLine = new libs.maps.Polyline({
					map: mapInstance,
					path: summary.path,
					strokeColor: evalResult.eligible ? '#0f766e' : '#b91c1c',
					strokeOpacity: evalResult.eligible ? 0.92 : 0.7,
					strokeWeight: 5
				});
				activePolylines = [fallbackLine];
			}

			// Update Customer AdvancedMarkerElement
			if (customerMarker) {
				customerMarker.map = null;
			}
			const nextCustomerMarker = new libs.marker.AdvancedMarkerElement({
				map: mapInstance,
				position: dropOffCoords,
				title: valResult.standardizedAddress
			});
			nextCustomerMarker.append(createCustomerMarkerElement(evalResult.eligible));
			customerMarker = nextCustomerMarker;

			// Update Courier AdvancedMarkerElement at route origin
			if (courierMarker) {
				courierMarker.map = null;
			}
			const nextCourierMarker = new libs.marker.AdvancedMarkerElement({
				map: mapInstance,
				position: summary.path[0] ?? KITCHEN_HUB.coords,
				title: 'Delivery Courier'
			});
			nextCourierMarker.append(createCourierMarkerElement());
			courierMarker = nextCourierMarker;

			// Fit map camera cleanly around route & drop-off
			const bounds = new libs.core.LatLngBounds();
			bounds.extend(KITCHEN_HUB.coords);
			bounds.extend(dropOffCoords);
			for (const pt of summary.path) {
				bounds.extend(pt);
			}
			mapInstance.fitBounds(bounds, { top: 64, right: 64, bottom: 64, left: 64 });
		} catch (err) {
			validationError =
				err instanceof Error ? err.message : 'Unable to validate address and compute route.';
		} finally {
			isLoading = false;
		}
	}

	onMount(async () => {
		const apiKey = PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? '';
		if (!apiKey || apiKey === 'your_google_maps_api_key_here') {
			mapsInitError =
				'PUBLIC_GOOGLE_MAPS_API_KEY is not configured. Add a Google Maps API key or free Maps Demo Key to .env and restart.';
			return;
		}

		try {
			libs = await loadGoogleMapsLibraries(apiKey);
			if (!mapContainer) return;

			mapInstance = new libs.maps.Map(mapContainer, {
				center: KITCHEN_HUB.coords,
				zoom: 13,
				mapId: DEMO_MAP_ID,
				internalUsageAttributionIds: [USAGE_ATTRIBUTION_ID],
				mapTypeControl: false,
				streetViewControl: false,
				fullscreenControl: true
			});

			deliveryPolygon = new libs.maps.Polygon({
				map: mapInstance,
				paths: DELIVERY_ZONE_POLYGON,
				strokeColor: '#0f766e',
				strokeOpacity: 0.85,
				strokeWeight: 2,
				fillColor: '#14b8a6',
				fillOpacity: 0.1
			});

			const nextKitchenMarker = new libs.marker.AdvancedMarkerElement({
				map: mapInstance,
				position: KITCHEN_HUB.coords,
				title: KITCHEN_HUB.name
			});
			nextKitchenMarker.append(createKitchenMarkerElement());
			kitchenMarker = nextKitchenMarker;

			// Mount PlaceAutocompleteElement imperatively inside checkout container
			if (autocompleteContainer) {
				const autocompleteEl = new libs.places.PlaceAutocompleteElement({
					includedRegionCodes: ['us'],
					locationBias: { center: KITCHEN_HUB.coords, radius: 15000 }
				});
				autocompleteEl.placeholder = 'Search Chicago delivery address...';
				autocompleteEl.internalUsageAttributionIds = [USAGE_ATTRIBUTION_ID];

				autocompleteEl.addEventListener(
					'gmp-select',
					async (event: google.maps.places.PlacePredictionSelectEvent) => {
						const place = event.placePrediction.toPlace();
						await place.fetchFields({
							fields: ['displayName', 'formattedAddress', 'location', 'id']
						});
						const chosenAddress = place.formattedAddress ?? place.displayName ?? '';
						if (chosenAddress) {
							addressInput = chosenAddress;
							await handleValidateAndRoute(chosenAddress);
						}
					}
				);

				autocompleteContainer.replaceChildren(autocompleteEl);
			}

			// Seed initial checkout evaluation for 401 N Michigan Ave, Chicago, IL 60611
			await handleValidateAndRoute(SEED_CUSTOMER_ADDRESS);
		} catch (err) {
			mapsInitError =
				err instanceof Error ? err.message : 'Failed to initialize Google Maps JavaScript API.';
		}
	});

	onDestroy(() => {
		stopCourierAnimation();
		clearRoutePolylines();
		if (deliveryPolygon) deliveryPolygon.setMap(null);
		if (kitchenMarker) kitchenMarker.map = null;
		if (customerMarker) customerMarker.map = null;
		if (courierMarker) courierMarker.map = null;
	});

	const topStatusLabel = $derived.by(() => {
		if (mapsInitError) return 'API Key Required';
		if (orderLifecycle === 'delivered') return 'Delivered';
		if (orderLifecycle === 'en_route') return 'Courier En Route';
		if (zoneEvaluation && validation) {
			return zoneEvaluation.eligible && validation.isDeliverable
				? 'Zone Eligible'
				: 'Outside Delivery Zone';
		}
		return 'Initializing Chicago Hub';
	});

	const topStatusClass = $derived.by(() => {
		if (mapsInitError) return 'status-danger';
		if (orderLifecycle === 'delivered' || orderLifecycle === 'en_route') return 'status-active';
		if (zoneEvaluation && validation) {
			return zoneEvaluation.eligible && validation.isDeliverable
				? 'status-success'
				: 'status-danger';
		}
		return 'status-neutral';
	});
</script>

<div class="app-shell">
	<header class="topbar">
		<div class="brand">
			<div class="brand-mark" aria-hidden="true">FM</div>
			<div>
				<h1>Fulton Market Fresh</h1>
				<p class="brand-sub">Chicago On-Demand Delivery Checkout &amp; Live Tracker</p>
			</div>
		</div>

		<div class="topbar-badges">
			<span class="hub-badge">
				Kitchen Hub: {KITCHEN_HUB.address}
			</span>
			<span class="top-pill {topStatusClass}">
				{topStatusLabel}
			</span>
		</div>
	</header>

	<main class="workspace">
		<aside class="sidebar">
			<CheckoutAddressCard
				{addressInput}
				{isLoading}
				{validationError}
				{validation}
				{zoneEvaluation}
				bind:autocompleteContainer
				onAddressInputChange={(val) => {
					addressInput = val;
				}}
				onValidateAddress={handleValidateAndRoute}
			/>

			<DeliveryDispatchCard
				{validation}
				{routeSummary}
				{zoneEvaluation}
				{orderLifecycle}
				{courierProgress}
				{isSimulating}
				onPlaceOrder={handlePlaceOrder}
				onToggleSimulation={handleToggleSimulation}
			/>

			<OrderReceiptCard
				{orderId}
				{orderLifecycle}
				{validation}
				{routeSummary}
				{zoneEvaluation}
			/>
		</aside>

		<section class="map-panel">
			{#if mapsInitError}
				<div class="map-error-banner" role="alert">
					<strong>Google Maps Configuration Needed:</strong> {mapsInitError}
				</div>
			{/if}

			<div
				id="live-tracking-map"
				data-testid="live-tracking-map"
				class="map-canvas"
				bind:this={mapContainer}
			></div>

			{#if routeSummary && zoneEvaluation}
				<div class="floating-eta-badge">
					<span class="eta-kicker">
						{orderLifecycle === 'en_route'
							? 'Live Courier ETA'
							: orderLifecycle === 'delivered'
								? 'Order Status'
								: 'Estimated Delivery'}
					</span>
					<strong class="eta-main">
						{#if orderLifecycle === 'delivered'}
							Delivered • {routeSummary.formattedDistance}
						{:else}
							{routeSummary.formattedEta} • {routeSummary.formattedDistance}
						{/if}
					</strong>
					<span class="eta-tier">
						{zoneEvaluation.feeUsd !== null
							? `Fee $${zoneEvaluation.feeUsd.toFixed(2)} (${zoneEvaluation.tierLabel})`
							: zoneEvaluation.tierLabel}
					</span>
				</div>
			{/if}

			<div class="map-legend">
				<div class="legend-item">
					<span class="swatch swatch-zone"></span>
					<span>Chicago Delivery Zone (≤ 8 km)</span>
				</div>
				<div class="legend-item">
					<span class="swatch swatch-kitchen"></span>
					<span>Kitchen Hub</span>
				</div>
				<div class="legend-item">
					<span class="swatch swatch-dropoff"></span>
					<span>Customer Drop-off</span>
				</div>
				<div class="legend-item">
					<span class="swatch swatch-courier"></span>
					<span>Live Courier</span>
				</div>
			</div>
		</section>
	</main>
</div>

<style>
	.app-shell {
		height: 100vh;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		background: var(--bg-app);
	}

	.topbar {
		height: 64px;
		flex-shrink: 0;
		background: var(--bg-surface);
		border-bottom: 1px solid var(--border-subtle);
		padding: 0 20px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 12px;
	}

	.brand-mark {
		width: 36px;
		height: 36px;
		border-radius: 10px;
		background: var(--brand-primary);
		color: #ffffff;
		display: flex;
		align-items: center;
		justify-content: center;
		font-weight: 800;
		font-size: 14px;
		letter-spacing: 0.04em;
	}

	h1 {
		margin: 0;
		font-size: 16px;
		font-weight: 800;
		color: var(--text-primary);
		line-height: 1.2;
	}

	.brand-sub {
		margin: 0;
		font-size: 12px;
		color: var(--text-secondary);
	}

	.topbar-badges {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.hub-badge {
		font-size: 12px;
		font-weight: 600;
		color: var(--text-secondary);
		background: var(--bg-subtle);
		border: 1px solid var(--border-subtle);
		padding: 5px 10px;
		border-radius: 999px;
	}

	.top-pill {
		font-size: 12px;
		font-weight: 700;
		padding: 5px 12px;
		border-radius: 999px;
	}

	.status-success {
		background: var(--status-success-bg);
		color: var(--status-success);
	}

	.status-active {
		background: var(--brand-soft);
		color: var(--brand-primary);
	}

	.status-danger {
		background: var(--status-danger-bg);
		color: var(--status-danger);
	}

	.status-neutral {
		background: var(--bg-subtle);
		color: var(--text-secondary);
		border: 1px solid var(--border-subtle);
	}

	.workspace {
		flex: 1;
		display: flex;
		min-height: 0;
		overflow: hidden;
	}

	.sidebar {
		width: 440px;
		flex-shrink: 0;
		min-height: 0;
		overflow-y: auto;
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 14px;
		border-right: 1px solid var(--border-subtle);
		background: var(--bg-app);
	}

	.map-panel {
		flex: 1;
		min-width: 0;
		min-height: 560px;
		height: 100%;
		position: relative;
		background: #e2e8f0;
	}

	.map-canvas {
		width: 100%;
		height: 100%;
	}

	.map-error-banner {
		position: absolute;
		top: 16px;
		left: 16px;
		right: 16px;
		z-index: 20;
		background: var(--status-danger-bg);
		color: var(--status-danger);
		border: 1px solid #fecaca;
		border-radius: 10px;
		padding: 12px 14px;
		font-size: 13px;
		box-shadow: var(--shadow-md);
	}

	.floating-eta-badge {
		position: absolute;
		top: 16px;
		left: 16px;
		z-index: 10;
		background: rgba(255, 255, 255, 0.96);
		backdrop-filter: blur(8px);
		border: 1px solid var(--border-subtle);
		border-radius: 12px;
		padding: 10px 14px;
		box-shadow: var(--shadow-md);
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.eta-kicker {
		font-size: 10px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--brand-primary);
	}

	.eta-main {
		font-size: 15px;
		font-weight: 800;
		color: var(--text-primary);
	}

	.eta-tier {
		font-size: 11px;
		color: var(--text-secondary);
		font-weight: 600;
	}

	.map-legend {
		position: absolute;
		bottom: 20px;
		left: 16px;
		z-index: 10;
		background: rgba(255, 255, 255, 0.95);
		backdrop-filter: blur(8px);
		border: 1px solid var(--border-subtle);
		border-radius: 10px;
		padding: 8px 12px;
		box-shadow: var(--shadow-md);
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		font-size: 11px;
		font-weight: 600;
		color: var(--text-primary);
	}

	.legend-item {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.swatch {
		width: 11px;
		height: 11px;
		border-radius: 999px;
		display: inline-block;
	}

	.swatch-zone {
		background: rgba(20, 184, 166, 0.35);
		border: 2px solid #0f766e;
	}

	.swatch-kitchen {
		background: #0f766e;
	}

	.swatch-dropoff {
		background: #ea580c;
	}

	.swatch-courier {
		background: #0f172a;
		border: 2px solid #2dd4bf;
	}

	@media (max-width: 960px) {
		.app-shell {
			height: auto;
			overflow: visible;
		}

		.topbar {
			height: auto;
			padding: 12px 16px;
			flex-direction: column;
			align-items: flex-start;
		}

		.hub-badge {
			display: none;
		}

		.workspace {
			flex-direction: column;
			overflow: visible;
		}

		.sidebar {
			width: 100%;
			overflow-y: visible;
			border-right: none;
			border-bottom: 1px solid var(--border-subtle);
		}

		.map-panel {
			height: 560px;
			min-height: 560px;
		}
	}
</style>
