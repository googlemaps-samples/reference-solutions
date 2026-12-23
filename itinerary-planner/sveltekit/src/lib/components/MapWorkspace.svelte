<script lang="ts">
	import { onDestroy } from 'svelte';
	import { USAGE_ATTRIBUTION_ID, type LoadedMapsLibraries } from '#lib/maps.ts';
	import { DAY_META, type DayId, type LatLngPoint, type PlaceItem, type RouteSummary } from '#lib/types.ts';

	interface Props {
		libs: LoadedMapsLibraries | null;
		activeDay: DayId;
		activeStops: PlaceItem[];
		discoveryPlaces: PlaceItem[];
		routeSummary: RouteSummary | null;
		destinationCenter: LatLngPoint;
		destinationZoom: number;
		inspectedPlace: PlaceItem | null;
		apiKeyMissing: boolean;
		initError: string | null;
		onSelectPlace: (place: PlaceItem) => void;
	}

	let {
		libs,
		activeDay,
		activeStops,
		discoveryPlaces,
		routeSummary,
		destinationCenter,
		destinationZoom,
		inspectedPlace,
		apiKeyMissing,
		initError,
		onSelectPlace
	}: Props = $props();

	let mapHost: HTMLDivElement | undefined = $state();
	let panoHost: HTMLDivElement | undefined = $state();

	let mapInstance: google.maps.Map | null = null;
	let infoWindow: google.maps.InfoWindow | null = null;
	let activeMarkers: google.maps.marker.AdvancedMarkerElement[] = [];
	let activePolyline: google.maps.Polyline | null = null;

	let panorama: google.maps.StreetViewPanorama | null = null;
	let svService: google.maps.StreetViewService | null = null;
	let streetViewStatus = $state<'loading' | 'ready' | 'unavailable'>('loading');
	let streetViewMessage = $state('Select a stop or discovery card to preview Street View.');
	let lastFittedKey = '';
	let streetViewRequestSeq = 0;

	onDestroy(() => {
		clearMarkers();
		if (activePolyline) {
			activePolyline.setMap(null);
			activePolyline = null;
		}
		infoWindow?.close();
	});

	function clearMarkers() {
		for (const marker of activeMarkers) {
			marker.map = null;
		}
		activeMarkers = [];
	}

	function buildInfoWindowContent(place: PlaceItem, stopIndex: number | null, dayLabel: string): HTMLElement {
		const container = document.createElement('div');
		container.style.maxWidth = '240px';
		container.style.fontFamily = 'system-ui, -apple-system, sans-serif';
		container.style.color = '#0f172a';

		const title = document.createElement('div');
		title.style.fontWeight = '700';
		title.style.fontSize = '13px';
		title.style.marginBottom = '3px';
		title.textContent =
			stopIndex !== null ? `${dayLabel} · Stop ${stopIndex + 1}: ${place.displayName}` : place.displayName;
		container.appendChild(title);

		if (place.rating !== null) {
			const ratingEl = document.createElement('div');
			ratingEl.style.fontSize = '12px';
			ratingEl.style.color = '#b45309';
			ratingEl.style.fontWeight = '600';
			const countText =
				place.userRatingCount !== null ? ` (${place.userRatingCount.toLocaleString()} reviews)` : '';
			ratingEl.textContent = `★ ${place.rating.toFixed(1)}${countText}`;
			container.appendChild(ratingEl);
		}

		if (place.formattedAddress) {
			const addrEl = document.createElement('div');
			addrEl.style.fontSize = '11px';
			addrEl.style.color = '#475569';
			addrEl.style.marginTop = '3px';
			addrEl.textContent = place.formattedAddress;
			container.appendChild(addrEl);
		}

		if (place.googleMapsUri) {
			const linkEl = document.createElement('a');
			linkEl.href = place.googleMapsUri;
			linkEl.target = '_blank';
			linkEl.rel = 'noopener noreferrer';
			linkEl.style.display = 'inline-block';
			linkEl.style.marginTop = '5px';
			linkEl.style.fontSize = '11px';
			linkEl.style.fontWeight = '600';
			linkEl.style.color = '#0f766e';
			linkEl.textContent = 'Open in Google Maps ↗';
			container.appendChild(linkEl);
		}

		return container;
	}

	// Initialize 2D Vector Map and StreetViewPanorama once Google Maps libraries load
	$effect(() => {
		if (!libs || !mapHost || !panoHost || mapInstance) {
			return;
		}

		const { Map, InfoWindow } = libs.maps;
		const { StreetViewPanorama, StreetViewService } = libs.streetView;

		const map = new Map(mapHost, {
			center: destinationCenter,
			zoom: destinationZoom,
			mapId: 'DEMO_MAP_ID',
			internalUsageAttributionIds: [USAGE_ATTRIBUTION_ID],
			mapTypeControl: false,
			streetViewControl: true,
			fullscreenControl: true
		});
		mapInstance = map;

		infoWindow = new InfoWindow();

		panorama = new StreetViewPanorama(panoHost, {
			position: destinationCenter,
			pov: { heading: 0, pitch: 5 },
			visible: true,
			addressControl: false,
			linksControl: true,
			panControl: true,
			enableCloseButton: false,
			motionTracking: false
		});

		svService = new StreetViewService();
		map.setStreetView(panorama);
	});

	// Sync markers, active-day route polyline, and camera bounds
	$effect(() => {
		if (!libs || !mapInstance) return;

		const { AdvancedMarkerElement, PinElement } = libs.marker;
		const { Polyline } = libs.maps;
		const { LatLngBounds } = libs.core;
		const dayMeta = DAY_META[activeDay];
		const selectedId = inspectedPlace?.id ?? null;

		clearMarkers();
		if (activePolyline) {
			activePolyline.setMap(null);
			activePolyline = null;
		}

		const stopIds = new Set(activeStops.map((s) => s.id));
		const bounds = new LatLngBounds();
		let hasBoundsPoints = false;

		// Subtle pins for discovery items not in active day stops
		for (const place of discoveryPlaces) {
			if (stopIds.has(place.id)) continue;
			const isSelected = selectedId === place.id;
			const pin = new PinElement({
				background: isSelected ? '#0f172a' : '#ffffff',
				borderColor: isSelected ? '#0f172a' : '#64748b',
				glyphColor: isSelected ? '#ffffff' : '#475569',
				glyphText: '•',
				scale: isSelected ? 1.0 : 0.78
			});

			const marker = new AdvancedMarkerElement({
				map: mapInstance,
				position: place.location,
				title: place.displayName,
				zIndex: isSelected ? 50 : 10
			});
			marker.append(pin);

			marker.addListener('click', () => {
				onSelectPlace(place);
				if (infoWindow && mapInstance) {
					infoWindow.setContent(buildInfoWindowContent(place, null, dayMeta.label));
					infoWindow.open({ map: mapInstance, anchor: marker, shouldFocus: false });
				}
			});

			activeMarkers.push(marker);
		}

		// Numbered day-colored pins for active day's stops
		activeStops.forEach((stop, index) => {
			const isSelected = selectedId === stop.id;
			const pin = new PinElement({
				background: dayMeta.color,
				borderColor: isSelected ? '#0f172a' : dayMeta.borderColor,
				glyphColor: '#ffffff',
				glyphText: String(index + 1),
				scale: isSelected ? 1.2 : 1.04
			});

			const marker = new AdvancedMarkerElement({
				map: mapInstance,
				position: stop.location,
				title: `${dayMeta.label} Stop ${index + 1}: ${stop.displayName}`,
				zIndex: isSelected ? 200 : 100 + (activeStops.length - index)
			});
			marker.append(pin);

			marker.addListener('click', () => {
				onSelectPlace(stop);
				if (infoWindow && mapInstance) {
					infoWindow.setContent(buildInfoWindowContent(stop, index, dayMeta.label));
					infoWindow.open({ map: mapInstance, anchor: marker, shouldFocus: false });
				}
			});

			activeMarkers.push(marker);
			bounds.extend(stop.location);
			hasBoundsPoints = true;
		});

		// Draw active day's Routes API polyline
		if (routeSummary && routeSummary.path.length > 1) {
			activePolyline = new Polyline({
				path: routeSummary.path,
				strokeColor: dayMeta.color,
				strokeWeight: 5,
				strokeOpacity: 0.86,
				geodesic: true,
				map: mapInstance
			});
			for (const pt of routeSummary.path) {
				bounds.extend(pt);
				hasBoundsPoints = true;
			}
		}

		const fitKey = `${activeDay}:${activeStops.map((s) => s.id).join(',')}:${destinationCenter.lat.toFixed(3)},${destinationCenter.lng.toFixed(3)}`;
		if (fitKey !== lastFittedKey) {
			lastFittedKey = fitKey;
			if (hasBoundsPoints) {
				mapInstance.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
			} else {
				mapInstance.setCenter(destinationCenter);
				mapInstance.setZoom(destinationZoom);
			}
		}
	});

	// Pan softly when a place is inspected
	$effect(() => {
		if (!mapInstance || !inspectedPlace) return;
		mapInstance.panTo(inspectedPlace.location);
	});

	// Update Street View Panorama when inspectedPlace or destinationCenter changes
	$effect(() => {
		if (!libs || !panorama || !svService) return;
		const targetLocation = inspectedPlace?.location ?? destinationCenter;
		const targetLabel = inspectedPlace?.displayName ?? 'Destination Center';
		const seq = ++streetViewRequestSeq;

		streetViewStatus = 'loading';
		streetViewMessage = `Loading Street View near ${targetLabel}…`;

		const { spherical } = libs.geometry;

		const queryPanorama = async (radius: number) => {
			return svService!.getPanorama({
				location: targetLocation,
				radius
			});
		};

		queryPanorama(150)
			.catch(() => queryPanorama(450))
			.then(({ data }) => {
				if (seq !== streetViewRequestSeq || !panorama) return;
				const panoId = data.location?.pano;
				const panoLatLng = data.location?.latLng;
				if (!panoId) {
					streetViewStatus = 'unavailable';
					streetViewMessage = `No Street View panorama available near ${targetLabel}.`;
					return;
				}

				const heading = panoLatLng ? spherical.computeHeading(panoLatLng, targetLocation) : 0;
				panorama.setPano(panoId);
				panorama.setPov({ heading, pitch: 5 });
				panorama.setVisible(true);
				streetViewStatus = 'ready';
			})
			.catch(() => {
				if (seq !== streetViewRequestSeq) return;
				streetViewStatus = 'unavailable';
				streetViewMessage = `Street View imagery is unavailable near ${targetLabel}.`;
			});
	});
</script>

<div class="workspace-right">
	<div class="map-frame">
		<div class="map-canvas" data-testid="map-container" bind:this={mapHost}></div>

		{#if apiKeyMissing || initError}
			<div class="map-overlay" role="alert">
				<div class="overlay-card">
					<h3>{apiKeyMissing ? 'Google Maps API Key Required' : 'Map Initialization Notice'}</h3>
					{#if apiKeyMissing}
						<p>
							Set <code>PUBLIC_GOOGLE_MAPS_API_KEY</code> in your <code>.env</code> file to enable
							live Places, Routes, Time Zone, and Street View rendering.
						</p>
						<p class="overlay-sub">
							Get a free zero-billing Maps Demo Key at
							<a
								href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
								target="_blank"
								rel="noopener noreferrer"
							>
								mapsplatform.google.com/maps-demo-key
							</a>.
						</p>
					{:else}
						<p>{initError}</p>
					{/if}
				</div>
			</div>
		{/if}
	</div>

	<section class="street-view-dock" aria-label="Street View preview">
		<div class="sv-header">
			<div class="sv-title">
				<span class="sv-badge">Street View</span>
				<strong>{inspectedPlace ? inspectedPlace.displayName : 'Destination Preview'}</strong>
				{#if inspectedPlace?.formattedAddress}
					<span class="sv-addr">{inspectedPlace.formattedAddress}</span>
				{/if}
			</div>
			{#if inspectedPlace?.googleMapsUri}
				<a
					class="sv-link"
					href={inspectedPlace.googleMapsUri}
					target="_blank"
					rel="noopener noreferrer"
				>
					Google Maps ↗
				</a>
			{/if}
		</div>

		<div class="sv-canvas-wrap" data-testid="street-view-panel">
			<div class="sv-canvas" bind:this={panoHost}></div>
			{#if !libs || streetViewStatus !== 'ready'}
				<div class="sv-status-overlay">
					<span>
						{apiKeyMissing
							? 'Configure PUBLIC_GOOGLE_MAPS_API_KEY to preview Street View.'
							: streetViewMessage}
					</span>
				</div>
			{/if}
		</div>
	</section>
</div>

<style>
	.workspace-right {
		flex: 1;
		min-width: 0;
		min-height: 0;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		background: #e2e8f0;
	}

	.map-frame {
		position: relative;
		flex: 1;
		min-height: 360px;
		width: 100%;
	}

	.map-canvas {
		width: 100%;
		height: 100%;
	}

	.map-overlay {
		position: absolute;
		inset: 0;
		background: rgba(248, 250, 252, 0.92);
		display: grid;
		place-items: center;
		padding: 24px;
		z-index: 10;
	}

	.overlay-card {
		max-width: 440px;
		background: #ffffff;
		border: 1px solid #cbd5e1;
		border-radius: 14px;
		padding: 20px;
		box-shadow: 0 10px 25px rgba(15, 23, 42, 0.08);
	}

	.overlay-card h3 {
		margin: 0 0 8px;
		font-size: 16px;
		color: #0f172a;
	}

	.overlay-card p {
		margin: 0;
		font-size: 13px;
		line-height: 1.5;
		color: #475569;
	}

	.overlay-sub {
		margin-top: 10px !important;
	}

	.overlay-card a {
		color: #0f766e;
		font-weight: 600;
	}

	.street-view-dock {
		height: 240px;
		min-height: 240px;
		flex-shrink: 0;
		display: flex;
		flex-direction: column;
		background: #0f172a;
		border-top: 1px solid #cbd5e1;
	}

	.sv-header {
		height: 36px;
		min-height: 36px;
		padding: 0 14px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		background: #ffffff;
		border-bottom: 1px solid #e2e8f0;
	}

	.sv-title {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
		font-size: 12px;
		color: #0f172a;
	}

	.sv-badge {
		font-size: 10px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		padding: 2px 7px;
		border-radius: 999px;
		background: #0f766e;
		color: #ffffff;
		flex-shrink: 0;
	}

	.sv-addr {
		color: #64748b;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.sv-link {
		font-size: 11px;
		font-weight: 600;
		color: #0f766e;
		text-decoration: none;
		flex-shrink: 0;
	}

	.sv-link:hover {
		text-decoration: underline;
	}

	.sv-canvas-wrap {
		position: relative;
		flex: 1;
		min-height: 0;
		width: 100%;
	}

	.sv-canvas {
		width: 100%;
		height: 100%;
	}

	.sv-status-overlay {
		position: absolute;
		inset: 0;
		background: rgba(15, 23, 42, 0.72);
		color: #e2e8f0;
		display: grid;
		place-items: center;
		padding: 12px;
		font-size: 12px;
		text-align: center;
		pointer-events: none;
	}

	@media (max-width: 960px) {
		.map-frame {
			height: 420px;
			min-height: 360px;
			flex: none;
		}
	}
</style>
