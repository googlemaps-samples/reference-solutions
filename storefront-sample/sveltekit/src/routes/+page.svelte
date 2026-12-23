<script lang="ts">
	import { onDestroy, onMount, tick } from 'svelte';
	import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
	import { setOptions, importLibrary } from '@googlemaps/js-api-loader';

	import ClinicHeader from '../lib/components/ClinicHeader.svelte';
	import VenueDetailsCard from '../lib/components/VenueDetailsCard.svelte';
	import DirectionsPlanner from '../lib/components/DirectionsPlanner.svelte';
	import BookingForm from '../lib/components/BookingForm.svelte';
	import {
		ATTRIBUTION_ID,
		CLINIC_DEFAULT_CENTER,
		CLINIC_SEARCH_QUERY,
		DEFAULT_ORIGIN,
		DEMO_MAP_ID,
		INITIAL_ZOOM,
		SERVICE_AREA_RADIUS_METERS,
		type ClinicDetails,
		type OriginSelection,
		type RouteSummary,
		type TravelModeOption,
		type ViewMode
	} from '../lib/types';
	import {
		computeIsOpenNow,
		createClinicMarkerElement,
		formatDistanceFallback,
		formatDurationFallback
	} from '../lib/maps';

	const apiKey = (PUBLIC_GOOGLE_MAPS_API_KEY ?? '').trim();
	const hasApiKey = apiKey.length > 0;

	let clinic = $state<ClinicDetails | null>(null);
	let clinicPlaceRef: google.maps.places.Place | null = null;
	let loadingClinic = $state(hasApiKey);
	let clinicError = $state<string | null>(null);

	let origin = $state<OriginSelection>({
		label: DEFAULT_ORIGIN.label,
		location: { ...DEFAULT_ORIGIN.location }
	});
	let travelMode = $state<TravelModeOption>('DRIVING');
	let routeSummary = $state<RouteSummary | null>(null);
	let loadingRoute = $state(false);
	let routeError = $state<string | null>(null);
	let distanceFromClinicMeters = $state<number | null>(null);

	let showCoverageOverlay = $state(true);
	let viewMode = $state<ViewMode>('map');
	let streetViewAvailable = $state(false);

	let mapElement: HTMLDivElement | null = null;
	let streetViewElement: HTMLDivElement | null = null;
	let autocompleteHost = $state<HTMLDivElement | null>(null);

	let mapInstance: google.maps.Map | null = null;
	let panoramaInstance: google.maps.StreetViewPanorama | null = null;
	let coverageCircle: google.maps.Circle | null = null;
	let clinicMarker: google.maps.marker.AdvancedMarkerElement | null = null;
	let originMarker: google.maps.marker.AdvancedMarkerElement | null = null;
	let infoWindow: google.maps.InfoWindow | null = null;
	let activePolylines: google.maps.Polyline[] = [];
	let autocompleteEl: google.maps.places.PlaceAutocompleteElement | null = null;

	let RouteClass: typeof google.maps.routes.Route | null = null;
	let LatLngBoundsClass: typeof google.maps.LatLngBounds | null = null;
	let sphericalLib: typeof google.maps.geometry.spherical | null = null;
	let routeRequestCounter = 0;

	function clearActivePolylines() {
		for (const line of activePolylines) {
			line.setMap(null);
		}
		activePolylines = [];
	}

	function updateDistanceMetric(originLoc: google.maps.LatLngLiteral, clinicLoc: google.maps.LatLngLiteral) {
		if (!sphericalLib) return;
		distanceFromClinicMeters = Math.round(sphericalLib.computeDistanceBetween(originLoc, clinicLoc));
	}

	function openClinicInfoWindow(details: ClinicDetails) {
		if (!mapInstance || !clinicMarker || !infoWindow) return;

		const container = document.createElement('div');
		container.style.fontFamily = 'Inter, -apple-system, BlinkMacSystemFont, sans-serif';
		container.style.maxWidth = '240px';
		container.style.padding = '2px';

		const titleEl = document.createElement('strong');
		titleEl.textContent = details.displayName;
		titleEl.style.display = 'block';
		titleEl.style.fontSize = '13px';
		titleEl.style.color = '#0f172a';

		const addressEl = document.createElement('p');
		addressEl.textContent = details.formattedAddress;
		addressEl.style.margin = '4px 0 0';
		addressEl.style.fontSize = '12px';
		addressEl.style.color = '#475569';

		container.appendChild(titleEl);
		container.appendChild(addressEl);

		if (details.rating !== null) {
			const ratingEl = document.createElement('p');
			ratingEl.textContent = `★ ${details.rating.toFixed(1)} (${details.userRatingCount ?? 0} Google reviews)`;
			ratingEl.style.margin = '6px 0 0';
			ratingEl.style.fontSize = '11px';
			ratingEl.style.fontWeight = '600';
			ratingEl.style.color = '#0f766e';
			container.appendChild(ratingEl);
		}

		infoWindow.setContent(container);
		infoWindow.open({
			map: mapInstance,
			anchor: clinicMarker,
			shouldFocus: false
		});
	}

	async function computeActiveRoute(currentOrigin: OriginSelection, mode: TravelModeOption) {
		if (!RouteClass || !mapInstance || !LatLngBoundsClass) return;

		const requestId = ++routeRequestCounter;
		loadingRoute = true;
		routeError = null;

		const clinicLocation = clinic?.location ?? CLINIC_DEFAULT_CENTER;
		updateDistanceMetric(currentOrigin.location, clinicLocation);

		if (originMarker) {
			originMarker.position = currentOrigin.location;
			originMarker.title = currentOrigin.label;
		}

		try {
			const request: google.maps.routes.ComputeRoutesRequest = {
				origin: currentOrigin.place ?? currentOrigin.location,
				destination: clinicPlaceRef ?? clinicLocation,
				travelMode: mode,
				fields: ['path', 'legs', 'durationMillis', 'distanceMeters', 'localizedValues', 'viewport'],
				internalUsageAttributionIds: [ATTRIBUTION_ID]
			};

			const { routes } = await RouteClass.computeRoutes(request);
			if (requestId !== routeRequestCounter) return;

			clearActivePolylines();

			const primaryRoute = routes?.[0];
			if (!primaryRoute) {
				routeSummary = null;
				routeError = `No ${mode.toLowerCase()} route found for this origin.`;
				return;
			}

			const polylineColor =
				mode === 'DRIVING' ? '#0f766e' : mode === 'WALKING' ? '#2563eb' : '#7c3aed';

			const polylines = primaryRoute.createPolylines(
				mode === 'TRANSIT'
					? undefined
					: {
							polylineOptions: {
								strokeColor: polylineColor,
								strokeOpacity: 0.9,
								strokeWeight: 5
							}
						}
			);

			for (const line of polylines) {
				line.setMap(mapInstance);
			}
			activePolylines = polylines;

			const durationText =
				primaryRoute.localizedValues?.duration ?? formatDurationFallback(primaryRoute.durationMillis);
			const distanceText =
				primaryRoute.localizedValues?.distance ?? formatDistanceFallback(primaryRoute.distanceMeters);

			routeSummary = {
				mode,
				durationText,
				distanceText,
				durationMillis: primaryRoute.durationMillis ?? null,
				distanceMeters: primaryRoute.distanceMeters ?? null
			};

			const bounds = new LatLngBoundsClass();
			bounds.extend(currentOrigin.location);
			bounds.extend(clinicLocation);
			if (primaryRoute.path && primaryRoute.path.length > 0) {
				for (const pt of primaryRoute.path) {
					bounds.extend({ lat: pt.lat, lng: pt.lng });
				}
			}
			mapInstance.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
		} catch (err) {
			if (requestId !== routeRequestCounter) return;
			routeSummary = null;
			routeError =
				err instanceof Error
					? err.message
					: 'Unable to calculate directions for the selected mode.';
		} finally {
			if (requestId === routeRequestCounter) {
				loadingRoute = false;
			}
		}
	}

	async function setupStreetView(
		clinicLocation: google.maps.LatLngLiteral,
		StreetViewPanorama: typeof google.maps.StreetViewPanorama,
		StreetViewService: typeof google.maps.StreetViewService,
		StreetViewSource: typeof google.maps.StreetViewSource
	) {
		if (!streetViewElement || !mapInstance) return;

		panoramaInstance = new StreetViewPanorama(streetViewElement, {
			position: clinicLocation,
			pov: { heading: 0, pitch: 5 },
			addressControl: true,
			linksControl: true,
			panControl: true,
			enableCloseButton: false,
			visible: true
		});
		mapInstance.setStreetView(panoramaInstance);

		const svService = new StreetViewService();
		try {
			const response = await svService.getPanorama({
				location: clinicLocation,
				radius: 75,
				sources: [StreetViewSource.OUTDOOR]
			});
			const panoLocation = response.data.location;
			if (panoLocation?.pano && panoLocation.latLng && panoramaInstance) {
				const heading = sphericalLib
					? sphericalLib.computeHeading(panoLocation.latLng, clinicLocation)
					: 0;
				panoramaInstance.setPano(panoLocation.pano);
				panoramaInstance.setPov({ heading, pitch: 6 });
				streetViewAvailable = true;
			}
		} catch {
			try {
				const fallback = await svService.getPanorama({
					location: clinicLocation,
					radius: 150
				});
				const panoLocation = fallback.data.location;
				if (panoLocation?.pano && panoLocation.latLng && panoramaInstance) {
					const heading = sphericalLib
						? sphericalLib.computeHeading(panoLocation.latLng, clinicLocation)
						: 0;
					panoramaInstance.setPano(panoLocation.pano);
					panoramaInstance.setPov({ heading, pitch: 6 });
					streetViewAvailable = true;
				}
			} catch {
				streetViewAvailable = false;
			}
		}
	}

	async function syncViewportSizes() {
		await tick();
		if (mapInstance) {
			google.maps.event.trigger(mapInstance, 'resize');
		}
		if (panoramaInstance) {
			google.maps.event.trigger(panoramaInstance, 'resize');
		}
	}

	function handleToggleCoverage() {
		showCoverageOverlay = !showCoverageOverlay;
		if (coverageCircle) {
			coverageCircle.setMap(showCoverageOverlay ? mapInstance : null);
		}
	}

	function handleEnsureCoverageVisible() {
		if (!showCoverageOverlay) {
			showCoverageOverlay = true;
			if (coverageCircle) {
				coverageCircle.setMap(mapInstance);
			}
		}
	}

	async function handleToggleStreetView() {
		viewMode = viewMode === 'map' ? 'split' : 'map';
		await syncViewportSizes();
	}

	async function handleSetViewMode(mode: ViewMode) {
		viewMode = mode;
		await syncViewportSizes();
	}

	async function handleSelectTravelMode(mode: TravelModeOption) {
		travelMode = mode;
		if (hasApiKey) {
			await computeActiveRoute(origin, mode);
		}
	}

	async function handleResetOrigin() {
		origin = {
			label: DEFAULT_ORIGIN.label,
			location: { ...DEFAULT_ORIGIN.location }
		};
		if (autocompleteEl) {
			autocompleteEl.value = DEFAULT_ORIGIN.label;
		}
		if (hasApiKey) {
			await computeActiveRoute(origin, travelMode);
		}
	}

	onMount(async () => {
		if (!hasApiKey || !mapElement) {
			loadingClinic = false;
			return;
		}

		try {
			setOptions({
				key: apiKey,
				v: 'weekly',
				language: 'en',
				region: 'US'
			});

			const [
				coreLib,
				mapsLib,
				markerLib,
				placesLib,
				routesLib,
				streetViewLib,
				geometryLib
			] = await Promise.all([
				importLibrary('core'),
				importLibrary('maps'),
				importLibrary('marker'),
				importLibrary('places'),
				importLibrary('routes'),
				importLibrary('streetView'),
				importLibrary('geometry')
			]);

			LatLngBoundsClass = coreLib.LatLngBounds;
			RouteClass = routesLib.Route;
			sphericalLib = geometryLib.spherical;

			const { Map, Circle, InfoWindow } = mapsLib;
			const { AdvancedMarkerElement, PinElement } = markerLib;
			const { Place, PlaceAutocompleteElement } = placesLib;
			const { StreetViewPanorama, StreetViewService, StreetViewSource } = streetViewLib;

			mapInstance = new Map(mapElement, {
				center: CLINIC_DEFAULT_CENTER,
				zoom: INITIAL_ZOOM,
				mapId: DEMO_MAP_ID,
				internalUsageAttributionIds: [ATTRIBUTION_ID],
				mapTypeControl: false,
				fullscreenControl: true,
				streetViewControl: true
			});

			infoWindow = new InfoWindow();

			coverageCircle = new Circle({
				map: showCoverageOverlay ? mapInstance : null,
				center: CLINIC_DEFAULT_CENTER,
				radius: SERVICE_AREA_RADIUS_METERS,
				strokeColor: '#0f766e',
				strokeOpacity: 0.78,
				strokeWeight: 2,
				fillColor: '#14b8a6',
				fillOpacity: 0.12
			});

			const clinicMarkerContent = createClinicMarkerElement('450 Sutter Dental');
			clinicMarker = new AdvancedMarkerElement({
				map: mapInstance,
				position: CLINIC_DEFAULT_CENTER,
				title: '450 Sutter Dental Studio',
				content: clinicMarkerContent
			});

			clinicMarkerContent.addEventListener('click', () => {
				if (clinic) {
					mapInstance?.panTo(clinic.location);
					openClinicInfoWindow(clinic);
				}
			});

			const originPin = new PinElement({
				background: '#1e293b',
				borderColor: '#0f172a',
				glyphColor: '#ffffff',
				glyphText: 'A'
			});

			originMarker = new AdvancedMarkerElement({
				map: mapInstance,
				position: DEFAULT_ORIGIN.location,
				title: DEFAULT_ORIGIN.label,
				content: originPin
			});

			if (autocompleteHost) {
				autocompleteEl = new PlaceAutocompleteElement({
					locationBias: new Circle({ center: CLINIC_DEFAULT_CENTER, radius: 15_000 }),
					includedRegionCodes: ['us'],
					internalUsageAttributionIds: [ATTRIBUTION_ID]
				});
				autocompleteEl.placeholder = 'Search San Francisco starting address…';
				autocompleteEl.value = DEFAULT_ORIGIN.label;
				autocompleteHost.replaceChildren(autocompleteEl);

				autocompleteEl.addEventListener('gmp-select', async (event) => {
					const place = event.placePrediction.toPlace();
					await place.fetchFields({
						fields: ['id', 'displayName', 'formattedAddress', 'location']
					});
					if (!place.location) return;
					const nextLoc = {
						lat: place.location.lat(),
						lng: place.location.lng()
					};
					const nextLabel =
						place.displayName || place.formattedAddress || 'Selected San Francisco origin';
					origin = {
						label: nextLabel,
						location: nextLoc,
						place
					};
					await computeActiveRoute(origin, travelMode);
				});
			}

			// Fetch live clinic details via Places API (New)
			loadingClinic = true;
			try {
				const { places } = await Place.searchByText({
					textQuery: CLINIC_SEARCH_QUERY,
					fields: [
						'id',
						'displayName',
						'formattedAddress',
						'location',
						'rating',
						'userRatingCount',
						'regularOpeningHours',
						'reviews',
						'photos',
						'nationalPhoneNumber',
						'websiteURI',
						'googleMapsURI',
						'businessStatus',
						'utcOffsetMinutes'
					],
					locationBias: CLINIC_DEFAULT_CENTER,
					language: 'en-US',
					region: 'us',
					maxResultCount: 1
				});

				const found = places?.[0];
				if (found) {
					clinicPlaceRef = found;
					const clinicLocation: google.maps.LatLngLiteral = found.location
						? { lat: found.location.lat(), lng: found.location.lng() }
						: CLINIC_DEFAULT_CENTER;

					const mappedPhotos = (found.photos ?? []).slice(0, 4).map((photo) => ({
						uri: photo.getURI({ maxWidth: 640, maxHeight: 420 }),
						widthPx: photo.widthPx ?? 640,
						heightPx: photo.heightPx ?? 420,
						attributions: (photo.authorAttributions ?? []).map((attr) => ({
							displayName: attr.displayName ?? 'Google Maps Contributor',
							uri: attr.uri ?? null
						}))
					}));

					const mappedReviews = (found.reviews ?? []).slice(0, 5).map((rev) => ({
						authorName: rev.authorAttribution?.displayName ?? 'Google User',
						authorUri: rev.authorAttribution?.uri ?? null,
						authorPhotoUri: rev.authorAttribution?.photoURI ?? null,
						rating: rev.rating ?? 5,
						relativeTime: rev.relativePublishTimeDescription ?? '',
						text: rev.text ?? ''
					}));

					clinic = {
						id: found.id,
						displayName: found.displayName ?? '450 Sutter Dental',
						formattedAddress: found.formattedAddress ?? '450 Sutter St, San Francisco, CA',
						location: clinicLocation,
						rating: found.rating ?? null,
						userRatingCount: found.userRatingCount ?? null,
						isOpenNow: computeIsOpenNow(
							found.regularOpeningHours?.periods,
							found.utcOffsetMinutes
						),
						weekdayDescriptions: found.regularOpeningHours?.weekdayDescriptions ?? [],
						nationalPhoneNumber: found.nationalPhoneNumber ?? null,
						websiteUri: found.websiteURI ?? null,
						googleMapsURI: found.googleMapsURI ?? null,
						businessStatus: found.businessStatus ?? null,
						photos: mappedPhotos,
						reviews: mappedReviews
					};

					if (clinicMarker) {
						clinicMarker.position = clinicLocation;
						clinicMarker.title = clinic.displayName;
					}
					if (coverageCircle) {
						coverageCircle.setCenter(clinicLocation);
					}
					mapInstance.setCenter(clinicLocation);

					await setupStreetView(
						clinicLocation,
						StreetViewPanorama,
						StreetViewService,
						StreetViewSource
					);
				} else {
					clinicError = 'No matching San Francisco clinic listing was returned.';
					await setupStreetView(
						CLINIC_DEFAULT_CENTER,
						StreetViewPanorama,
						StreetViewService,
						StreetViewSource
					);
				}
			} catch (err) {
				clinicError =
					err instanceof Error ? err.message : 'Unable to fetch clinic details from Places API.';
				await setupStreetView(
					CLINIC_DEFAULT_CENTER,
					StreetViewPanorama,
					StreetViewService,
					StreetViewSource
				);
			} finally {
				loadingClinic = false;
			}

			// Compute initial route from pre-seeded San Francisco origin
			await computeActiveRoute(origin, travelMode);
		} catch (err) {
			loadingClinic = false;
			clinicError =
				err instanceof Error ? err.message : 'Failed to initialize Google Maps JavaScript API.';
		}
	});

	onDestroy(() => {
		clearActivePolylines();
		if (coverageCircle) coverageCircle.setMap(null);
		if (clinicMarker) clinicMarker.map = null;
		if (originMarker) originMarker.map = null;
	});
</script>

<div class="app-shell">
	<ClinicHeader
		{clinic}
		{loadingClinic}
		{showCoverageOverlay}
		{viewMode}
		{streetViewAvailable}
		onToggleCoverage={handleToggleCoverage}
		onToggleStreetView={handleToggleStreetView}
		onSetViewMode={handleSetViewMode}
	/>

	<main class="split-workspace">
		<aside class="left-sidebar">
			<VenueDetailsCard {clinic} loading={loadingClinic} errorMessage={clinicError} {hasApiKey} />

			<DirectionsPlanner
				{origin}
				{travelMode}
				{routeSummary}
				{loadingRoute}
				{routeError}
				{distanceFromClinicMeters}
				serviceRadiusMeters={SERVICE_AREA_RADIUS_METERS}
				{hasApiKey}
				bind:autocompleteHost
				onSelectTravelMode={handleSelectTravelMode}
				onResetOrigin={handleResetOrigin}
			/>

			<BookingForm
				clinicName={clinic?.displayName ?? '450 Sutter Dental Studio'}
				{origin}
				{distanceFromClinicMeters}
				serviceRadiusMeters={SERVICE_AREA_RADIUS_METERS}
				onEnsureCoverageVisible={handleEnsureCoverageVisible}
			/>
		</aside>

		<section class="right-stage" aria-label="Interactive Clinic Map and Street View">
			<div
				class={['map-pane', viewMode === 'streetview' && 'hidden']}
				data-testid="map-container"
				bind:this={mapElement}
			>
				{#if !hasApiKey}
					<div class="missing-key-overlay">
						<h2>Interactive Map Ready</h2>
						<p>
							Set <code>PUBLIC_GOOGLE_MAPS_API_KEY</code> in <code>.env</code> to render the
							Google Map, branded clinic Advanced Marker, 3.5 km home-visit circle, Street View
							entrance panorama, and live routes.
						</p>
					</div>
				{/if}
			</div>

			<div
				class={['street-view-pane', viewMode === 'map' && 'hidden']}
				data-testid="street-view-container"
				bind:this={streetViewElement}
			>
				{#if !hasApiKey}
					<div class="missing-key-overlay">
						<h2>Street View Entrance Preview</h2>
						<p>Waiting for <code>PUBLIC_GOOGLE_MAPS_API_KEY</code>.</p>
					</div>
				{/if}
			</div>
		</section>
	</main>
</div>

<style>
	.app-shell {
		position: relative;
		height: 100vh;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		background: #f8fafc;
	}

	.split-workspace {
		position: relative;
		flex: 1;
		min-height: 0;
		overflow: hidden;
		display: flex;
	}

	.left-sidebar {
		position: relative;
		width: 440px;
		flex-shrink: 0;
		min-height: 0;
		overflow-y: auto;
		padding: 16px;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 14px;
		background: #f8fafc;
		border-right: 1px solid #e2e8f0;
	}

	.right-stage {
		flex: 1;
		min-width: 0;
		min-height: 0;
		height: 100%;
		display: flex;
		background: #e2e8f0;
		position: relative;
	}

	.map-pane,
	.street-view-pane {
		flex: 1;
		min-width: 0;
		min-height: 520px;
		height: 100%;
		position: relative;
	}

	.street-view-pane {
		border-left: 1px solid #cbd5e1;
	}

	.hidden {
		display: none;
	}

	.missing-key-overlay {
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		text-align: center;
		padding: 32px;
		box-sizing: border-box;
		background: linear-gradient(145deg, #f0fdfa 0%, #e2e8f0 100%);
		color: #1e293b;
	}

	.missing-key-overlay h2 {
		margin: 0 0 8px;
		font-size: 20px;
	}

	.missing-key-overlay p {
		margin: 0;
		max-width: 460px;
		font-size: 14px;
		line-height: 1.5;
		color: #475569;
	}

	@media (max-width: 959px) {
		.app-shell {
			height: auto;
			overflow: visible;
		}

		.split-workspace {
			flex-direction: column;
			overflow: visible;
		}

		.left-sidebar {
			width: 100%;
			overflow-y: visible;
			border-right: none;
			border-bottom: 1px solid #e2e8f0;
		}

		.right-stage {
			flex-direction: column;
			height: auto;
		}

		.map-pane,
		.street-view-pane {
			width: 100%;
			height: 520px;
			min-height: 520px;
		}

		.street-view-pane {
			border-left: none;
			border-top: 1px solid #cbd5e1;
		}
	}
</style>
