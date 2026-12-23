<script lang="ts">
	import { MarkerClusterer } from '@googlemaps/markerclusterer';
	import { TerraDraw, TerraDrawPolygonMode, TerraDrawSelectMode } from 'terra-draw';
	import { TerraDrawGoogleMapsAdapter } from 'terra-draw-google-maps-adapter';
	import {
		SF_DEFAULT_CENTER,
		SF_DEFAULT_ZOOM,
		formatPriceShort
	} from '#lib/data/sfProperties';
	import { GMP_ATTRIBUTION_ID, type LoadedGmpLibraries } from '#lib/maps/gmpLoader';
	import type {
		CommuteSummary,
		LatLngPoint,
		PropertyListing
	} from '#lib/types/realEstate';

	interface Props {
		libs: LoadedGmpLibraries | null;
		loadError: string | null;
		allProperties: PropertyListing[];
		visibleProperties: PropertyListing[];
		selectedProperty: PropertyListing | null;
		hoveredPropertyId: string | null;
		drawnPolygonPath: LatLngPoint[] | null;
		commuteSummary: CommuteSummary | null;
		focusPlace: google.maps.places.Place | null;
		onMapReady: (map: google.maps.Map) => void;
		onSelectProperty: (property: PropertyListing) => void;
		onHoverChange: (propertyId: string | null) => void;
		onPolygonDrawn: (path: LatLngPoint[] | null, matchingIds: string[] | null) => void;
	}

	let {
		libs,
		loadError,
		allProperties,
		visibleProperties,
		selectedProperty,
		hoveredPropertyId,
		drawnPolygonPath,
		commuteSummary,
		focusPlace,
		onMapReady,
		onSelectProperty,
		onHoverChange,
		onPolygonDrawn
	}: Props = $props();

	let mapContainer: HTMLDivElement | undefined = $state();
	let map: google.maps.Map | null = null;
	let clusterer: MarkerClusterer | null = null;
	let terraDraw: TerraDraw | null = null;
	let isDrawing = $state(false);
	let mapType = $state<'roadmap' | 'satellite'>('roadmap');

	// Track per-property AdvancedMarkerElement + custom price pill DOM element
	const markerRegistry = new Map<
		string,
		{ marker: google.maps.marker.AdvancedMarkerElement; pill: HTMLButtonElement }
	>();
	let parcelPolygon: google.maps.Polygon | null = null;
	let commutePolyline: google.maps.Polyline | null = null;
	let workplaceMarker: google.maps.marker.AdvancedMarkerElement | null = null;

	function createPricePillElement(property: PropertyListing): HTMLButtonElement {
		const btn = document.createElement('button');
		btn.type = 'button';
		btn.className = 'gmp-price-pill';
		btn.textContent = formatPriceShort(property.price);
		btn.setAttribute('aria-label', `${property.address}, ${formatPriceShort(property.price)}`);
		btn.dataset.propertyId = property.id;

		btn.addEventListener('mouseenter', () => {
			onHoverChange(property.id);
		});
		btn.addEventListener('mouseleave', () => {
			onHoverChange(null);
		});
		btn.addEventListener('click', (ev) => {
			ev.stopPropagation();
			onSelectProperty(property);
		});
		return btn;
	}

	function evaluateDrawnPolygon(ring: number[][]) {
		if (!libs || ring.length < 3) return;
		const path: LatLngPoint[] = ring.map((coord) => ({
			lat: coord[1],
			lng: coord[0]
		}));
		const gPolygon = new libs.maps.Polygon({ paths: path });
		const matchingIds = allProperties
			.filter((prop) =>
				libs.geometry.poly.containsLocation(new libs.core.LatLng(prop.lat, prop.lng), gPolygon)
			)
			.map((prop) => prop.id);
		onPolygonDrawn(path, matchingIds);
	}

	function setupTerraDraw(mapObj: google.maps.Map) {
		if (terraDraw) return;

		terraDraw = new TerraDraw({
			adapter: new TerraDrawGoogleMapsAdapter({
				map: mapObj,
				lib: google.maps,
				coordinatePrecision: 9
			}),
			modes: [
				new TerraDrawPolygonMode({
					styles: {
						fillColor: '#0f766e',
						fillOpacity: 0.16,
						outlineColor: '#0f766e',
						outlineWidth: 2.5,
						closingPointColor: '#0f766e',
						closingPointWidth: 5
					}
				}),
				new TerraDrawSelectMode({
					flags: {
						polygon: {
							feature: {
								draggable: false,
								coordinates: { midpoints: false, draggable: false, deletable: false }
							}
						}
					}
				})
			]
		});

		terraDraw.start();

		terraDraw.on('finish', (id) => {
			if (!terraDraw) return;
			const snapshot = terraDraw.getSnapshot();
			const finishedFeature =
				snapshot.find((f) => f.id === id && f.geometry.type === 'Polygon') ??
				snapshot.findLast((f) => f.geometry.type === 'Polygon');

			if (finishedFeature && finishedFeature.geometry.type === 'Polygon') {
				const ring = finishedFeature.geometry.coordinates[0];
				if (Array.isArray(ring) && ring.length >= 3) {
					evaluateDrawnPolygon(ring as number[][]);
				}
			}

			isDrawing = false;
			terraDraw.setMode('static');
		});
	}

	// Initialize Map, AdvancedMarkers, Clusterer, and Terra Draw once libs are loaded
	$effect(() => {
		if (!libs || !mapContainer || map) return;

		const mapObj = new libs.maps.Map(mapContainer, {
			center: SF_DEFAULT_CENTER,
			zoom: SF_DEFAULT_ZOOM,
			mapId: 'DEMO_MAP_ID',
			internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
			mapTypeId: 'roadmap',
			mapTypeControl: false,
			streetViewControl: true,
			fullscreenControl: false,
			clickableIcons: true
		});
		map = mapObj;
		onMapReady(mapObj);

		// Create AdvancedMarkerElement price pills for all SF properties
		const markers: google.maps.marker.AdvancedMarkerElement[] = [];
		for (const property of allProperties) {
			const pill = createPricePillElement(property);
			const marker = new libs.marker.AdvancedMarkerElement({
				position: { lat: property.lat, lng: property.lng },
				title: `${property.address} — ${formatPriceShort(property.price)}`,
				content: pill
			});
			markerRegistry.set(property.id, { marker, pill });
			markers.push(marker);
		}

		clusterer = new MarkerClusterer({
			map: mapObj,
			markers
		});

		if (mapObj.getProjection()) {
			setupTerraDraw(mapObj);
		} else {
			libs.core.event.addListenerOnce(mapObj, 'projection_changed', () => {
				setupTerraDraw(mapObj);
			});
		}

		return () => {
			clusterer?.clearMarkers();
			clusterer = null;
			for (const entry of markerRegistry.values()) {
				entry.marker.map = null;
			}
			markerRegistry.clear();
			parcelPolygon?.setMap(null);
			commutePolyline?.setMap(null);
			if (workplaceMarker) workplaceMarker.map = null;
			terraDraw?.stop();
			terraDraw = null;
			map = null;
		};
	});

	// Synchronize visible filtered markers with MarkerClusterer
	$effect(() => {
		if (!map || !clusterer) return;
		const visibleSet = new Set(visibleProperties.map((p) => p.id));
		const activeMarkers: google.maps.marker.AdvancedMarkerElement[] = [];

		for (const [id, entry] of markerRegistry.entries()) {
			if (visibleSet.has(id)) {
				activeMarkers.push(entry.marker);
			} else {
				entry.marker.map = null;
			}
		}

		clusterer.clearMarkers();
		clusterer.addMarkers(activeMarkers);
	});

	// Update bidirectional hover + selected styling on AdvancedMarkerElement price pills
	$effect(() => {
		const selectedId = selectedProperty?.id ?? null;
		const hoveredId = hoveredPropertyId;

		for (const [id, entry] of markerRegistry.entries()) {
			const isSel = id === selectedId;
			const isHov = id === hoveredId;
			entry.pill.classList.toggle('is-selected', isSel);
			entry.pill.classList.toggle('is-hovered', isHov);
			entry.marker.zIndex = isSel ? 300 : isHov ? 250 : 10;
		}
	});

	// Render Cadastral Parcel Polygon outline for selected property
	$effect(() => {
		if (!libs || !map) return;

		parcelPolygon?.setMap(null);
		parcelPolygon = null;

		if (!selectedProperty) return;

		parcelPolygon = new libs.maps.Polygon({
			paths: selectedProperty.parcelBoundary,
			strokeColor: '#0f766e',
			strokeOpacity: 0.95,
			strokeWeight: 2.5,
			fillColor: '#14b8a6',
			fillOpacity: 0.28,
			clickable: false,
			map
		});

		map.panTo({ lat: selectedProperty.lat, lng: selectedProperty.lng });
		const currentZoom = map.getZoom() ?? SF_DEFAULT_ZOOM;
		if (currentZoom < 16) {
			map.setZoom(17);
		}
	});

	// Render optional commute route Polyline + destination marker
	$effect(() => {
		if (!libs || !map) return;

		commutePolyline?.setMap(null);
		commutePolyline = null;
		if (workplaceMarker) {
			workplaceMarker.map = null;
			workplaceMarker = null;
		}

		if (!commuteSummary) return;

		const destBadge = document.createElement('div');
		destBadge.className = 'gmp-workplace-pin';
		destBadge.textContent = 'Work';

		workplaceMarker = new libs.marker.AdvancedMarkerElement({
			map,
			position: commuteSummary.destinationPoint,
			title: commuteSummary.destinationLabel,
			content: destBadge,
			zIndex: 280
		});

		if (commuteSummary.routePath.length > 1) {
			commutePolyline = new libs.maps.Polyline({
				path: commuteSummary.routePath,
				strokeColor: '#1d4ed8',
				strokeOpacity: 0.85,
				strokeWeight: 4.5,
				map
			});

			const bounds = new libs.core.LatLngBounds();
			for (const pt of commuteSummary.routePath) {
				bounds.extend(pt);
			}
			bounds.extend(commuteSummary.destinationPoint);
			map.fitBounds(bounds, 72);
		}
	});

	// Pan/zoom map when user picks a place in TopFilterBar PlaceAutocompleteElement
	$effect(() => {
		if (!map || !focusPlace) return;
		if (focusPlace.viewport) {
			map.fitBounds(focusPlace.viewport);
		} else if (focusPlace.location) {
			map.panTo(focusPlace.location);
			map.setZoom(15);
		}
	});

	// Clear Terra Draw overlay when drawnPolygonPath is reset externally (e.g., Reset button)
	$effect(() => {
		if (!terraDraw) return;
		if (drawnPolygonPath === null && !isDrawing) {
			terraDraw.clear();
			terraDraw.setMode('static');
		}
	});

	function handleStartDrawArea() {
		if (!terraDraw) return;
		terraDraw.clear();
		onPolygonDrawn(null, null);
		terraDraw.setMode('polygon');
		isDrawing = true;
	}

	function handleClearArea() {
		if (terraDraw) {
			terraDraw.clear();
			terraDraw.setMode('static');
		}
		isDrawing = false;
		onPolygonDrawn(null, null);
	}

	function handleToggleMapType() {
		const nextType = mapType === 'roadmap' ? 'satellite' : 'roadmap';
		mapType = nextType;
		if (map) {
			map.setMapTypeId(nextType);
		}
	}
</script>

<div class="map-pane">
	<div id="map-container" data-testid="map-container" bind:this={mapContainer} class="map-canvas"></div>

	<div class="map-controls-overlay">
		<button
			type="button"
			id="draw-area-btn"
			data-testid="draw-area-btn"
			class={['map-tool-btn', isDrawing && 'active']}
			onclick={handleStartDrawArea}
			disabled={!libs}
		>
			{isDrawing ? 'Drawing Polygon...' : 'Draw Search Area'}
		</button>

		<button
			type="button"
			id="clear-area-btn"
			data-testid="clear-area-btn"
			class="map-tool-btn"
			onclick={handleClearArea}
			disabled={!libs || (!drawnPolygonPath && !isDrawing)}
		>
			Clear Area
		</button>

		<button
			type="button"
			id="map-type-toggle"
			data-testid="map-type-toggle"
			class="map-tool-btn"
			onclick={handleToggleMapType}
			disabled={!libs}
		>
			{mapType === 'roadmap' ? 'Satellite View' : 'Roadmap View'}
		</button>
	</div>

	{#if isDrawing}
		<div class="map-status-banner">
			Click on the map to add vertices. Double-click or click the first point to filter listings inside your area.
		</div>
	{:else if drawnPolygonPath}
		<div class="map-status-banner">
			Search area active · Showing {visibleProperties.length} matching {visibleProperties.length === 1 ? 'home' : 'homes'} inside drawn polygon
		</div>
	{/if}

	{#if loadError}
		<div class="map-fallback-overlay">
			<div class="fallback-card">
				<h3>Google Maps Platform Setup Required</h3>
				<p>{loadError}</p>
				<p class="fallback-hint">
					For zero-cost prototyping, obtain a free <strong>Maps Demo Key</strong> at
					<a
						href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
						target="_blank"
						rel="noopener noreferrer"
					>
						mapsplatform.google.com/maps-demo-key
					</a>
					and set <code>PUBLIC_GOOGLE_MAPS_API_KEY</code> in <code>.env</code>.
				</p>
			</div>
		</div>
	{/if}
</div>

<style>
	.map-pane {
		flex: 1;
		min-width: 0;
		min-height: 0;
		height: 100%;
		position: relative;
		background: #e2e8f0;
	}

	.map-canvas {
		width: 100%;
		height: 100%;
		min-height: 300px;
	}

	.map-controls-overlay {
		position: absolute;
		top: 14px;
		left: 14px;
		z-index: 10;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.map-tool-btn {
		height: 36px;
		padding: 0 13px;
		border: 1px solid #cbd5e1;
		border-radius: 9px;
		background: rgba(255, 255, 255, 0.96);
		color: #0f172a;
		font-size: 12.5px;
		font-weight: 700;
		cursor: pointer;
		box-shadow: 0 2px 8px rgba(15, 23, 42, 0.14);
		transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
	}

	.map-tool-btn:hover:not(:disabled) {
		background: #f8fafc;
		border-color: #0f766e;
		color: #0f766e;
	}

	.map-tool-btn.active {
		background: #0f766e;
		border-color: #0f766e;
		color: #ffffff;
	}

	.map-tool-btn:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}

	.map-status-banner {
		position: absolute;
		bottom: 18px;
		left: 50%;
		transform: translateX(-50%);
		z-index: 10;
		background: rgba(15, 23, 42, 0.9);
		color: #f8fafc;
		padding: 8px 14px;
		border-radius: 999px;
		font-size: 12px;
		font-weight: 600;
		box-shadow: 0 4px 12px rgba(15, 23, 42, 0.25);
		white-space: nowrap;
		max-width: calc(100% - 32px);
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.map-fallback-overlay {
		position: absolute;
		inset: 0;
		z-index: 15;
		background: rgba(241, 245, 249, 0.92);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 24px;
	}

	.fallback-card {
		max-width: 460px;
		background: #ffffff;
		border: 1px solid #cbd5e1;
		border-radius: 14px;
		padding: 22px;
		box-shadow: 0 12px 30px rgba(15, 23, 42, 0.1);
		color: #1e293b;
	}

	.fallback-card h3 {
		margin: 0 0 8px;
		font-size: 16px;
		color: #0f172a;
	}

	.fallback-card p {
		margin: 0 0 10px;
		font-size: 13px;
		line-height: 1.5;
	}

	.fallback-hint {
		color: #475569;
	}

	.fallback-hint a {
		color: #0f766e;
		font-weight: 600;
	}

	.fallback-hint code {
		background: #f1f5f9;
		padding: 1px 5px;
		border-radius: 4px;
		font-size: 12px;
	}

	:global(.gmp-price-pill) {
		border: 1.5px solid #ffffff;
		background: #0f172a;
		color: #ffffff;
		font-family: system-ui, -apple-system, sans-serif;
		font-size: 12px;
		font-weight: 800;
		padding: 4px 9px;
		border-radius: 999px;
		cursor: pointer;
		box-shadow: 0 2px 8px rgba(15, 23, 42, 0.35);
		transition: transform 0.14s ease, background 0.14s ease, color 0.14s ease;
	}

	:global(.gmp-price-pill.is-hovered) {
		background: #0d9488;
		transform: scale(1.12);
	}

	:global(.gmp-price-pill.is-selected) {
		background: #0f766e;
		border-color: #99f6e4;
		transform: scale(1.16);
	}

	:global(.gmp-workplace-pin) {
		background: #1d4ed8;
		color: #ffffff;
		border: 2px solid #ffffff;
		font-family: system-ui, -apple-system, sans-serif;
		font-size: 11px;
		font-weight: 800;
		padding: 4px 8px;
		border-radius: 8px;
		box-shadow: 0 3px 10px rgba(29, 78, 216, 0.4);
	}
</style>
