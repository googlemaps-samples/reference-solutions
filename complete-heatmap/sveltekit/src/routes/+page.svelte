<script lang="ts">
	import { onMount } from 'svelte';
	import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
	import { GoogleMapsOverlay } from '@deck.gl/google-maps';
	import { HeatmapLayer } from '@deck.gl/aggregation-layers';
	import {
		DEFAULT_SHELTER_QUERY,
		FLOOD_ZONES,
		GMP_ATTRIBUTION_ID,
		INCIDENT_TYPE_OPTIONS,
		INITIAL_ZOOM,
		MIAMI_CENTER,
		SEED_INCIDENTS
	} from '../lib/miamiData';
	import {
		checkPointInFloodZones,
		formatDistance,
		formatDuration,
		hasWebGL2Support,
		toLatLngPoint,
		type FloodPolygonEntry
	} from '../lib/geoUtils';
	import {
		computeSafeEvacuationRoute,
		fetchCurrentWeather,
		fetchPointElevation,
		loadMapsLibraries,
		reverseGeocodePoint,
		searchNearbyShelters,
		type LoadedMapsLibraries
	} from '../lib/mapsClient';
	import type {
		EvacuationRouteSummary,
		HazardIncident,
		IncidentEnrichment,
		IncidentType,
		LatLngPoint,
		ShelterResult
	} from '../lib/types';

	const apiKey = (PUBLIC_GOOGLE_MAPS_API_KEY ?? '').trim();
	const hasValidKey = apiKey.length > 0 && apiKey !== 'your_google_maps_api_key_here';

	// DOM Bindings
	let mapContainerEl = $state<HTMLDivElement | null>(null);
	let autocompleteHostEl = $state<HTMLDivElement | null>(null);

	// Reactive UI State
	let mapReady = $state(false);
	let mapError = $state<string | null>(null);
	let webgl2FallbackActive = $state(false);

	let showHeatmap = $state(true);
	let showPolygons = $state(true);
	let avoidFloodZones = $state(true);

	let incidents = $state<HazardIncident[]>([...SEED_INCIDENTS]);
	let selectedIncidentType = $state<IncidentType>('street_flooding');
	let incidentNotes = $state('');
	let reportSubmitMessage = $state<string | null>(null);

	let activeOrigin = $state<LatLngPoint>({ ...MIAMI_CENTER });
	let enrichment = $state<IncidentEnrichment | null>(null);
	let enrichingPoint = $state(false);

	let shelterQuery = $state(DEFAULT_SHELTER_QUERY);
	let shelters = $state<ShelterResult[]>([]);
	let loadingShelters = $state(false);
	let shelterSearchError = $state<string | null>(null);
	let selectedShelterId = $state<string | null>(null);

	let routeSummary = $state<EvacuationRouteSummary | null>(null);
	let computingRoute = $state(false);
	let routeError = $state<string | null>(null);

	// Non-reactive Google Maps / deck.gl imperative handles
	let libs: LoadedMapsLibraries | null = null;
	let map: google.maps.Map | null = null;
	let infoWindow: google.maps.InfoWindow | null = null;
	let geocoder: google.maps.Geocoder | null = null;
	let elevator: google.maps.ElevationService | null = null;

	let originMarker: google.maps.marker.AdvancedMarkerElement | null = null;
	let floodPolygonEntries: FloodPolygonEntry[] = [];
	let shelterMarkers: google.maps.marker.AdvancedMarkerElement[] = [];
	let userIncidentMarkers: google.maps.marker.AdvancedMarkerElement[] = [];
	let routePolylines: google.maps.Polyline[] = [];
	let routeViaMarker: google.maps.marker.AdvancedMarkerElement | null = null;

	let googleMapsOverlay: GoogleMapsOverlay | null = null;
	let heatmapLayer: HeatmapLayer<HazardIncident> | null = null;
	let fallbackHeatCircles: google.maps.Circle[] = [];

	function buildSafeInfoContent(title: string, lines: string[], badgeText?: string): HTMLElement {
		const wrapper = document.createElement('div');
		wrapper.style.fontFamily = 'Inter, system-ui, sans-serif';
		wrapper.style.maxWidth = '240px';
		wrapper.style.color = '#0f172a';

		const heading = document.createElement('div');
		heading.style.fontWeight = '700';
		heading.style.fontSize = '13px';
		heading.style.marginBottom = '4px';
		heading.textContent = title;
		wrapper.appendChild(heading);

		if (badgeText) {
			const badge = document.createElement('div');
			badge.style.display = 'inline-block';
			badge.style.fontSize = '11px';
			badge.style.fontWeight = '600';
			badge.style.padding = '2px 6px';
			badge.style.borderRadius = '999px';
			badge.style.background = '#e0f2fe';
			badge.style.color = '#0369a1';
			badge.style.marginBottom = '5px';
			badge.textContent = badgeText;
			wrapper.appendChild(badge);
		}

		for (const line of lines) {
			const p = document.createElement('div');
			p.style.fontSize = '12px';
			p.style.color = '#475569';
			p.style.lineHeight = '1.35';
			p.style.marginBottom = '2px';
			p.textContent = line;
			wrapper.appendChild(p);
		}
		return wrapper;
	}

	function createHeatmapLayer(data: HazardIncident[], visible: boolean): HeatmapLayer<HazardIncident> {
		return new HeatmapLayer<HazardIncident>({
			id: 'miami-hazard-heatmap',
			data,
			visible,
			getPosition: (d: HazardIncident) => [d.lng, d.lat],
			getWeight: (d: HazardIncident) => d.weight,
			radiusPixels: 42,
			intensity: 1.4,
			threshold: 0.05,
			colorRange: [
				[254, 240, 138, 130],
				[253, 186, 116, 170],
				[249, 115, 22, 200],
				[239, 68, 68, 225],
				[185, 28, 28, 245]
			]
		});
	}

	function syncFallbackHeatCircles() {
		if (!libs || !map) return;
		for (const c of fallbackHeatCircles) {
			c.setMap(null);
		}
		fallbackHeatCircles = [];
		if (!showHeatmap) return;

		for (const inc of incidents) {
			const ratio = Math.min(1, Math.max(0.2, inc.weight / 10));
			const circle = new libs.maps.Circle({
				map,
				center: { lat: inc.lat, lng: inc.lng },
				radius: 150 + inc.weight * 28,
				strokeWeight: 0,
				fillColor: inc.weight >= 8 ? '#dc2626' : inc.weight >= 6 ? '#f97316' : '#facc15',
				fillOpacity: 0.14 + ratio * 0.2,
				clickable: false,
				zIndex: 1
			});
			fallbackHeatCircles.push(circle);
		}
	}

	function syncHeatmapDisplay() {
		if (webgl2FallbackActive) {
			syncFallbackHeatCircles();
			return;
		}
		if (googleMapsOverlay && heatmapLayer) {
			try {
				heatmapLayer = heatmapLayer.clone({
					data: incidents,
					visible: showHeatmap
				});
				googleMapsOverlay.setProps({ layers: [heatmapLayer] });
			} catch {
				webgl2FallbackActive = true;
				syncFallbackHeatCircles();
			}
		}
	}

	function toggleHeatmapLayer() {
		showHeatmap = !showHeatmap;
		syncHeatmapDisplay();
	}

	function toggleFloodPolygons() {
		showPolygons = !showPolygons;
		for (const entry of floodPolygonEntries) {
			entry.polygon.setMap(showPolygons ? map : null);
		}
	}

	function renderFloodPolygons() {
		if (!libs || !map) return;
		for (const entry of floodPolygonEntries) {
			entry.polygon.setMap(null);
		}
		floodPolygonEntries = [];

		for (const zone of FLOOD_ZONES) {
			const polygon = new libs.maps.Polygon({
				paths: zone.paths,
				strokeColor: zone.strokeColor,
				strokeOpacity: 0.9,
				strokeWeight: 2,
				fillColor: zone.fillColor,
				fillOpacity: zone.severity === 'severe' ? 0.28 : 0.2,
				map: showPolygons ? map : null,
				clickable: true,
				zIndex: 2
			});

			polygon.addListener('click', (ev: google.maps.PolyMouseEvent) => {
				if (ev.latLng) {
					const pt = toLatLngPoint(ev.latLng);
					void handleLocationSelect(pt);
				}
				if (infoWindow && map && ev.latLng) {
					infoWindow.setPosition(ev.latLng);
					infoWindow.setContent(
						buildSafeInfoContent(
							zone.name,
							[zone.advisory],
							`${zone.severity.toUpperCase()} FLOOD HAZARD`
						)
					);
					infoWindow.open({ map, shouldFocus: false });
				}
			});

			floodPolygonEntries.push({ def: zone, polygon });
		}
	}

	function clearRouteOverlays() {
		for (const poly of routePolylines) {
			poly.setMap(null);
		}
		routePolylines = [];
		if (routeViaMarker) {
			routeViaMarker.map = null;
			routeViaMarker = null;
		}
	}

	function renderShelterMarkers(list: ShelterResult[]) {
		if (!libs || !map) return;
		for (const m of shelterMarkers) {
			m.map = null;
		}
		shelterMarkers = [];

		const { AdvancedMarkerElement, PinElement } = libs.marker;

		for (const shelter of list) {
			const isSelected = shelter.id === selectedShelterId;
			const pin = new PinElement({
				background: shelter.insideFloodZone
					? '#d97706'
					: shelter.category === 'hospital'
						? '#059669'
						: '#0d9488',
				borderColor: isSelected ? '#0f172a' : '#ffffff',
				glyphText: shelter.category === 'hospital' ? 'H' : 'S',
				glyphColor: '#ffffff',
				scale: isSelected ? 1.25 : 1.0
			});

			const marker = new AdvancedMarkerElement({
				map,
				position: shelter.location,
				title: shelter.name,
				zIndex: isSelected ? 50 : 20
			});
			marker.append(pin);

			marker.addListener('click', () => {
				void selectShelterAndRoute(shelter);
				if (infoWindow && map) {
					const ratingLine =
						shelter.rating !== null
							? `Rating: ${shelter.rating.toFixed(1)} (${shelter.userRatingCount ?? 0} reviews)`
							: 'Emergency shelter / medical facility';
					infoWindow.setContent(
						buildSafeInfoContent(
							shelter.name,
							[
								shelter.address,
								ratingLine,
								shelter.insideFloodZone
									? 'Caution: Located near active flood zone'
									: 'Located outside active flood zones'
							],
							shelter.category === 'hospital' ? 'HOSPITAL' : 'COMMUNITY SHELTER'
						)
					);
					infoWindow.open({ map, anchor: marker, shouldFocus: false });
				}
			});

			shelterMarkers.push(marker);
		}
	}

	async function handleLocationSelect(point: LatLngPoint, presetAddress?: string) {
		if (!libs || !map || !geocoder || !elevator) return;
		activeOrigin = point;
		reportSubmitMessage = null;
		enrichingPoint = true;

		if (!originMarker) {
			const pin = new libs.marker.PinElement({
				background: '#e11d48',
				borderColor: '#881337',
				glyphText: '!',
				glyphColor: '#ffffff',
				scale: 1.15
			});
			originMarker = new libs.marker.AdvancedMarkerElement({
				map,
				position: point,
				title: 'Selected Incident / Evacuation Origin',
				zIndex: 60
			});
			originMarker.append(pin);
		} else {
			originMarker.position = point;
		}

		const insideZones = checkPointInFloodZones(
			point,
			floodPolygonEntries,
			libs.geometry,
			libs.core.LatLng
		);

		try {
			const [resolvedAddress, elevData, weatherData] = await Promise.all([
				presetAddress ? Promise.resolve(presetAddress) : reverseGeocodePoint(geocoder, point),
				fetchPointElevation(elevator, point),
				fetchCurrentWeather(apiKey, point)
			]);

			enrichment = {
				location: point,
				address: resolvedAddress,
				elevationMeters: elevData.elevationMeters,
				elevationResolutionMeters: elevData.resolutionMeters,
				weather: weatherData,
				insideFloodZones: insideZones,
				enrichedAt: new Date().toLocaleTimeString()
			};
		} finally {
			enrichingPoint = false;
		}

		// Recompute evacuation route from updated origin if a shelter is selected
		const target = shelters.find((s) => s.id === selectedShelterId) ?? shelters[0];
		if (target) {
			await selectShelterAndRoute(target, false);
		}
	}

	function submitIncidentReport() {
		if (!libs || !map) return;
		const meta =
			INCIDENT_TYPE_OPTIONS.find((opt) => opt.value === selectedIncidentType) ??
			INCIDENT_TYPE_OPTIONS[0];
		const pt = enrichment?.location ?? activeOrigin;
		const addr = enrichment?.address ?? `${pt.lat.toFixed(5)}, ${pt.lng.toFixed(5)} (Miami, FL)`;

		const newIncident: HazardIncident = {
			id: `citizen-${Date.now()}`,
			lat: pt.lat,
			lng: pt.lng,
			weight: meta.defaultWeight,
			type: selectedIncidentType,
			address: addr,
			elevationMeters: enrichment?.elevationMeters ?? null,
			reportedAt: new Date().toISOString(),
			notes: incidentNotes.trim() || `Resident reported ${meta.label.toLowerCase()}.`,
			userSubmitted: true
		};

		incidents = [newIncident, ...incidents];
		syncHeatmapDisplay();

		const pin = new libs.marker.PinElement({
			background: meta.badgeColor,
			borderColor: '#ffffff',
			glyphText: 'R',
			glyphColor: '#ffffff',
			scale: 0.95
		});
		const marker = new libs.marker.AdvancedMarkerElement({
			map,
			position: { lat: newIncident.lat, lng: newIncident.lng },
			title: `${meta.label}: ${newIncident.address}`,
			zIndex: 35
		});
		marker.append(pin);
		marker.addListener('click', () => {
			if (infoWindow && map) {
				infoWindow.setContent(
					buildSafeInfoContent(
						meta.label,
						[
							newIncident.address,
							newIncident.elevationMeters !== null
								? `Elevation: ${newIncident.elevationMeters} m`
								: 'Elevation: N/A',
							newIncident.notes
						],
						'RESIDENT REPORT'
					)
				);
				infoWindow.open({ map, anchor: marker, shouldFocus: false });
			}
		});
		userIncidentMarkers.push(marker);

		if (infoWindow && map) {
			infoWindow.setContent(
				buildSafeInfoContent(
					`Logged: ${meta.label}`,
					[newIncident.address, 'Heatmap updated with new hazard report.'],
					'REPORT RECORDED'
				)
			);
			infoWindow.open({ map, anchor: marker, shouldFocus: false });
		}

		incidentNotes = '';
		reportSubmitMessage = `Report logged at ${addr} and added to HeatmapLayer.`;
	}

	async function handleFindShelters(autoRoute = true) {
		if (!libs || !map) return;
		loadingShelters = true;
		shelterSearchError = null;

		try {
			const found = await searchNearbyShelters(
				libs.places,
				libs.geometry,
				libs.core.LatLng,
				shelterQuery,
				activeOrigin,
				floodPolygonEntries
			);
			shelters = found;

			if (found.length === 0) {
				shelterSearchError = 'No matching shelters found nearby. Try broadening your query.';
				renderShelterMarkers([]);
				return;
			}

			const firstSafe = found.find((s) => !s.insideFloodZone) ?? found[0];
			if (autoRoute && firstSafe) {
				await selectShelterAndRoute(firstSafe, true);
			} else {
				renderShelterMarkers(found);
			}
		} catch (err) {
			shelterSearchError =
				err instanceof Error
					? `Shelter search failed: ${err.message}`
					: 'Unable to query Places API (New).';
		} finally {
			loadingShelters = false;
		}
	}

	async function selectShelterAndRoute(shelter: ShelterResult, fitViewport = true) {
		if (!libs || !map) return;
		selectedShelterId = shelter.id;
		renderShelterMarkers(shelters);
		computingRoute = true;
		routeError = null;

		try {
			const result = await computeSafeEvacuationRoute(
				libs.routes,
				libs.geometry,
				libs.core.LatLng,
				activeOrigin,
				shelter,
				avoidFloodZones,
				floodPolygonEntries
			);

			clearRouteOverlays();

			if (!result) {
				routeSummary = null;
				routeError = 'No drivable evacuation route returned for this shelter.';
				return;
			}

			routeSummary = result.summary;

			const polylines = result.route.createPolylines({
				polylineOptions: {
					map,
					strokeColor: result.summary.intersectsFloodZone ? '#dc2626' : '#0284c7',
					strokeWeight: 6,
					strokeOpacity: 0.92,
					zIndex: 40
				}
			});
			for (const poly of polylines) {
				poly.setMap(map);
				routePolylines.push(poly);
			}

			if (result.summary.viaWaypointUsed) {
				const viaPin = new libs.marker.PinElement({
					background: '#0284c7',
					borderColor: '#ffffff',
					glyphText: 'B',
					glyphColor: '#ffffff',
					scale: 0.85
				});
				routeViaMarker = new libs.marker.AdvancedMarkerElement({
					map,
					position: result.summary.viaWaypointUsed,
					title: 'Safe Flood-Zone Bypass Waypoint',
					zIndex: 45
				});
				routeViaMarker.append(viaPin);
			}

			if (fitViewport && result.route.path && result.route.path.length > 0) {
				const bounds = new libs.core.LatLngBounds();
				bounds.extend(activeOrigin);
				bounds.extend(shelter.location);
				for (const pt of result.route.path) {
					bounds.extend(toLatLngPoint(pt));
				}
				map.fitBounds(bounds, { top: 48, bottom: 72, left: 48, right: 48 });
			}
		} catch (err) {
			routeError =
				err instanceof Error
					? `Route calculation failed: ${err.message}`
					: 'Unable to calculate evacuation route via Routes API.';
		} finally {
			computingRoute = false;
		}
	}

	function handleAvoidFloodToggle() {
		avoidFloodZones = !avoidFloodZones;
		const current = shelters.find((s) => s.id === selectedShelterId) ?? shelters[0];
		if (current) {
			void selectShelterAndRoute(current, false);
		}
	}

	onMount(() => {
		let cancelled = false;

		async function bootstrap() {
			if (!hasValidKey) {
				mapError =
					'Missing PUBLIC_GOOGLE_MAPS_API_KEY. Copy .env.example to .env and add your Maps Demo Key or Google Cloud API key.';
				return;
			}
			if (!mapContainerEl) return;

			try {
				libs = await loadMapsLibraries(apiKey);
				if (cancelled || !mapContainerEl) return;

				map = new libs.maps.Map(mapContainerEl, {
					center: MIAMI_CENTER,
					zoom: INITIAL_ZOOM,
					mapId: 'DEMO_MAP_ID',
					mapTypeControl: false,
					streetViewControl: false,
					fullscreenControl: true,
					clickableIcons: false,
					internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
				});

				infoWindow = new libs.maps.InfoWindow();
				geocoder = new libs.geocoding.Geocoder();
				elevator = new libs.elevation.ElevationService();

				// Render flood-hazard polygons first so click enrichment can test containment
				renderFloodPolygons();

				// Mount deck.gl HeatmapLayer via GoogleMapsOverlay (with WebGL2 headless fallback)
				if (hasWebGL2Support()) {
					try {
						heatmapLayer = createHeatmapLayer(incidents, showHeatmap);
						googleMapsOverlay = new GoogleMapsOverlay({
							layers: [heatmapLayer],
							interleaved: false
						});
						googleMapsOverlay.setMap(map);
					} catch {
						webgl2FallbackActive = true;
						syncFallbackHeatCircles();
					}
				} else {
					webgl2FallbackActive = true;
					syncFallbackHeatCircles();
				}

				// Mount native PlaceAutocompleteElement (gmp-select) for address lookup
				if (autocompleteHostEl) {
					const autocomplete = new libs.places.PlaceAutocompleteElement({
						includedRegionCodes: ['us'],
						locationBias: { center: MIAMI_CENTER, radius: 18000 },
						internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
					});
					autocomplete.id = 'incident-address-autocomplete';
					autocompleteHostEl.replaceChildren(autocomplete);

					autocomplete.addEventListener('gmp-select', async (ev: Event) => {
						const selectEv = ev as google.maps.places.PlacePredictionSelectEvent;
						const place = selectEv.placePrediction.toPlace();
						await place.fetchFields({
							fields: ['displayName', 'formattedAddress', 'location']
						});
						if (place.location && map) {
							const pt = toLatLngPoint(place.location);
							map.panTo(pt);
							await handleLocationSelect(
								pt,
								place.formattedAddress ?? place.displayName ?? undefined
							);
						}
					});
				}

				// Click anywhere on the map to populate geotagged civic incident report
				map.addListener('click', (event: google.maps.MapMouseEvent) => {
					if (event.latLng) {
						void handleLocationSelect(toLatLngPoint(event.latLng));
					}
				});

				mapReady = true;

				// Initial enrichment + shelter search + safe evacuation route
				await handleLocationSelect(MIAMI_CENTER);
				await handleFindShelters(true);
			} catch (err) {
				mapError =
					err instanceof Error
						? `Failed to initialize Google Maps Platform: ${err.message}`
						: 'Failed to initialize Google Maps Platform.';
			}
		}

		void bootstrap();

		return () => {
			cancelled = true;
			clearRouteOverlays();
			for (const m of shelterMarkers) m.map = null;
			for (const m of userIncidentMarkers) m.map = null;
			if (originMarker) originMarker.map = null;
			for (const c of fallbackHeatCircles) c.setMap(null);
			for (const entry of floodPolygonEntries) entry.polygon.setMap(null);
			if (googleMapsOverlay) {
				googleMapsOverlay.setMap(null);
				googleMapsOverlay.finalize();
				googleMapsOverlay = null;
			}
		};
	});
</script>

<div class="app-shell">
	<!-- Top Command Header -->
	<header class="top-header">
		<div class="brand-group">
			<div class="brand-badge" aria-hidden="true">
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2">
					<path d="M12 2L2 7l10 5 10-5-10-5z" />
					<path d="M2 17l10 5 10-5" />
					<path d="M2 12l10 5 10-5" />
				</svg>
			</div>
			<div class="brand-titles">
				<h1 class="brand-title">Miami Disaster Hazard &amp; Safe Shelter Portal</h1>
				<span class="brand-subtitle">
					Storm/Flood Heatmap · Citizen Incident Reporter · Flood-Bypass Evacuation Router
				</span>
			</div>
		</div>

		<div class="header-actions">
			<div class="weather-pill" title="Live Miami meteorological conditions">
				<span class="weather-dot"></span>
				{#if enrichment?.weather.isAvailable}
					<span>
						Miami: {enrichment.weather.conditionText} · {enrichment.weather.temperatureLabel} · Wind {enrichment.weather.windSpeedLabel}
					</span>
				{:else}
					<span>Miami Hazard Watch · {incidents.length} Reports</span>
				{/if}
			</div>

			<button
				id="layer-toggle-heatmap"
				data-testid="layer-toggle-heatmap"
				type="button"
				class="layer-toggle-btn {showHeatmap ? 'active' : ''}"
				aria-pressed={showHeatmap}
				onclick={toggleHeatmapLayer}
			>
				Heatmap {showHeatmap ? 'ON' : 'OFF'}
			</button>

			<button
				id="layer-toggle-polygons"
				data-testid="layer-toggle-polygons"
				type="button"
				class="layer-toggle-btn {showPolygons ? 'active' : ''}"
				aria-pressed={showPolygons}
				onclick={toggleFloodPolygons}
			>
				Flood Zones {showPolygons ? 'ON' : 'OFF'}
			</button>

			<button
				id="find-shelter-btn"
				data-testid="find-shelter-btn"
				type="button"
				class="cta-btn"
				disabled={!mapReady || loadingShelters}
				onclick={() => handleFindShelters(true)}
			>
				{loadingShelters ? 'Searching...' : 'Find Safe Shelter'}
			</button>
		</div>
	</header>

	<!-- Split-Screen Workspace -->
	<div class="workspace">
		<!-- Left Control Sidebar -->
		<aside class="sidebar">
			<!-- [A] Civic Incident Reporter -->
			<section id="incident-report-panel" data-testid="incident-report-panel" class="card">
				<div class="card-header">
					<h2 class="card-title">Civic Incident Reporter</h2>
					<span class="badge badge-info">
						{enrichingPoint ? 'Enriching...' : 'Click Map to Pin'}
					</span>
				</div>

				<div class="autocomplete-wrapper">
					<span class="field-label">Jump to Address (Places Autocomplete)</span>
					<div bind:this={autocompleteHostEl} class="autocomplete-host"></div>
				</div>

				{#if enrichment && enrichment.insideFloodZones.length > 0}
					<div class="zone-alert-banner">
						Flood Hazard Warning: Location falls inside {enrichment.insideFloodZones[0].name}
					</div>
				{/if}

				<div class="telemetry-grid">
					<div class="telemetry-box full">
						<div class="telemetry-k">Reverse-Geocoded Street Address</div>
						<div class="telemetry-v">
							{enrichment?.address ?? 'Click anywhere on the Miami map to geocode...'}
						</div>
						<div class="telemetry-sub">
							Coords: {activeOrigin.lat.toFixed(5)}, {activeOrigin.lng.toFixed(5)}
						</div>
					</div>

					<div class="telemetry-box">
						<div class="telemetry-k">Terrain Elevation</div>
						<div class="telemetry-v">
							{#if enrichment?.elevationMeters !== null && enrichment?.elevationMeters !== undefined}
								{enrichment.elevationMeters} m
							{:else}
								--
							{/if}
						</div>
						<div class="telemetry-sub">
							{#if enrichment?.elevationMeters !== null && enrichment?.elevationMeters !== undefined}
								{enrichment.elevationMeters < 1.5 ? 'Low-lying surge risk' : 'Above baseline surge'}
							{:else}
								Elevation API
							{/if}
						</div>
					</div>

					<div class="telemetry-box">
						<div class="telemetry-k">Wind &amp; Gusts</div>
						<div class="telemetry-v">
							{enrichment?.weather.windSpeedLabel ?? '--'}
							{#if enrichment?.weather.windDirection && enrichment.weather.windDirection !== '--'}
								({enrichment.weather.windDirection})
							{/if}
						</div>
						<div class="telemetry-sub">
							Gust: {enrichment?.weather.windGustLabel ?? '--'}
						</div>
					</div>

					<div class="telemetry-box full">
						<div class="telemetry-k">Live Precipitation &amp; Conditions (Weather API)</div>
						<div class="telemetry-v">
							{enrichment?.weather.conditionText ?? 'Awaiting telemetry'} · Prob:{' '}
							{enrichment?.weather.precipitationChance ?? '--'} · QPF:{' '}
							{enrichment?.weather.precipitationAmount ?? '--'}
						</div>
					</div>
				</div>

				<div class="form-row">
					<div class="form-col">
						<label class="field-label" for="incident-type-select">Hazard Type</label>
						<select
							id="incident-type-select"
							data-testid="incident-type-select"
							class="select-input"
							bind:value={selectedIncidentType}
						>
							{#each INCIDENT_TYPE_OPTIONS as option}
								<option value={option.value}>{option.label}</option>
							{/each}
						</select>
					</div>
				</div>

				<div class="form-row">
					<div class="form-col">
						<label class="field-label" for="incident-notes-input">Field Notes (Optional)</label>
						<input
							id="incident-notes-input"
							type="text"
							class="text-input"
							placeholder="e.g., Water 12 in deep blocking eastbound lane"
							bind:value={incidentNotes}
						/>
					</div>
				</div>

				<button
					id="incident-submit-btn"
					data-testid="incident-submit-btn"
					type="button"
					class="btn-primary"
					disabled={!mapReady}
					onclick={submitIncidentReport}
				>
					Log Hazard Report to Heatmap
				</button>

				{#if reportSubmitMessage}
					<div class="feedback-banner" role="status">{reportSubmitMessage}</div>
				{/if}
			</section>

			<!-- [B] Safe Shelter Evacuation Route Summary -->
			<section id="route-summary-card" data-testid="route-summary-card" class="card">
				<div class="card-header">
					<h2 class="card-title">Safe Shelter Evacuation Route</h2>
					{#if routeSummary}
						{#if routeSummary.intersectsFloodZone}
							<span class="badge badge-warn">Intersects Flood Zone</span>
						{:else if routeSummary.bypassApplied}
							<span class="badge badge-safe">Flood-Zone Bypass Verified</span>
						{:else}
							<span class="badge badge-safe">Clear of Flood Zones</span>
						{/if}
					{/if}
				</div>

				<label class="toggle-row">
					<span>Avoid Active Flood-Hazard Zones</span>
					<input
						id="avoid-flood-toggle"
						data-testid="avoid-flood-toggle"
						type="checkbox"
						checked={avoidFloodZones}
						onchange={handleAvoidFloodToggle}
					/>
				</label>

				{#if computingRoute}
					<div class="telemetry-sub">Computing flood-aware evacuation route via Routes API...</div>
				{:else if routeError}
					<div class="zone-alert-banner">{routeError}</div>
				{:else if routeSummary}
					<div class="telemetry-box">
						<div class="telemetry-k">Destination Shelter</div>
						<div class="telemetry-v">{routeSummary.shelterName}</div>
						<div class="telemetry-sub">{routeSummary.shelterAddress}</div>
					</div>

					<div class="route-metrics">
						<div class="telemetry-box">
							<div class="telemetry-k">Est. Travel Time</div>
							<div class="telemetry-v">{formatDuration(routeSummary.durationMillis)}</div>
						</div>
						<div class="telemetry-box">
							<div class="telemetry-k">Evacuation Distance</div>
							<div class="telemetry-v">{formatDistance(routeSummary.distanceMeters)}</div>
						</div>
					</div>

					{#if routeSummary.viaWaypointUsed}
						<div class="feedback-banner">
							Detour routed around hazard perimeter via safe waypoint ({routeSummary.viaWaypointUsed.lat.toFixed(4)}, {routeSummary.viaWaypointUsed.lng.toFixed(4)}).
						</div>
					{/if}

					{#if routeSummary.steps.length > 0}
						<ol class="route-steps">
							{#each routeSummary.steps as step}
								<li>{step.instruction} ({step.distanceText})</li>
							{/each}
						</ol>
					{/if}
				{:else}
					<div class="telemetry-sub">
						Click "Find Safe Shelter" or select a shelter below to draw an evacuation route.
					</div>
				{/if}
			</section>

			<!-- [C] Nearby Emergency Shelters List -->
			<section id="shelter-list" data-testid="shelter-list" class="card">
				<div class="card-header">
					<h2 class="card-title">Nearby Emergency Shelters</h2>
					<span class="badge badge-info">{shelters.length} Found</span>
				</div>

				<form
					class="search-row"
					onsubmit={(e) => {
						e.preventDefault();
						void handleFindShelters(true);
					}}
				>
					<input
						id="shelter-search-input"
						data-testid="shelter-search-input"
						type="text"
						class="text-input"
						aria-label="Search nearby hospitals or community centers"
						placeholder="Search hospitals or community centers..."
						bind:value={shelterQuery}
					/>
					<button type="submit" class="btn-secondary" disabled={!mapReady || loadingShelters}>
						Search
					</button>
				</form>

				{#if shelterSearchError}
					<div class="zone-alert-banner">{shelterSearchError}</div>
				{/if}

				<div class="shelter-items">
					{#each shelters as shelter}
						<div class="shelter-item {shelter.id === selectedShelterId ? 'selected' : ''}">
							<div class="shelter-top">
								<div>
									<h3 class="shelter-name">{shelter.name}</h3>
									<p class="shelter-addr">{shelter.address}</p>
								</div>
								<button
									type="button"
									class="route-btn"
									onclick={() => selectShelterAndRoute(shelter, true)}
								>
									Route Here
								</button>
							</div>
							<div class="shelter-meta">
								<span class="badge {shelter.insideFloodZone ? 'badge-amber' : 'badge-safe'}">
									{shelter.insideFloodZone ? 'Near Flood Zone' : 'Safe Elevation Zone'}
								</span>
								<span>{formatDistance(shelter.distanceFromOriginMeters)}</span>
								{#if shelter.rating !== null}
									<span>★ {shelter.rating.toFixed(1)} ({shelter.userRatingCount ?? 0})</span>
								{/if}
								{#if shelter.businessStatus === 'OPERATIONAL'}
									<span>Operational</span>
								{/if}
							</div>
						</div>
					{/each}
				</div>
			</section>
		</aside>

		<!-- Right Interactive Map Canvas -->
		<main class="map-pane">
			<div id="map-container" data-testid="map-container" bind:this={mapContainerEl}></div>

			{#if mapError}
				<div class="map-error-overlay" role="alert">
					<div class="map-error-box">
						<h2>Google Maps Configuration Required</h2>
						<p>{mapError}</p>
						<p>
							Set <code>PUBLIC_GOOGLE_MAPS_API_KEY</code> in your local <code>.env</code> file
							using a free Maps Demo Key or Google Cloud API key, then restart the server.
						</p>
					</div>
				</div>
			{/if}

			{#if mapReady && enrichingPoint}
				<div class="map-overlay-banner">
					Enriching location via Geocoding, Elevation, and Weather APIs...
				</div>
			{/if}

			<!-- Bottom-Left Map Legend & Disclaimer -->
			<div class="map-legend">
				<div class="legend-title">
					<span>Hazard &amp; Evacuation Legend</span>
					{#if webgl2FallbackActive}
						<span class="badge badge-amber">2D Fallback</span>
					{/if}
				</div>
				<div class="legend-items">
					<div class="legend-item">
						<span class="swatch swatch-heat"></span>
						<span>Incident Density</span>
					</div>
					<div class="legend-item">
						<span class="swatch swatch-zone"></span>
						<span>Flood Hazard Zone</span>
					</div>
					<div class="legend-item">
						<span class="swatch swatch-shelter"></span>
						<span>Safe Shelter / Hospital</span>
					</div>
					<div class="legend-item">
						<span class="swatch swatch-route"></span>
						<span>Evacuation Route</span>
					</div>
				</div>
				<div class="legend-disclaimer">
					Civic planning visualization powered by Google Maps Platform. During an active
					emergency, follow official Miami-Dade Emergency Management directives.
				</div>
			</div>
		</main>
	</div>
</div>
