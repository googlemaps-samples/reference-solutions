<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
	import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
	import {
		CANDIDATE_DRIVERS,
		LA_CENTER,
		LA_INITIAL_ZOOM,
		SEED_DROPOFF_QUERY,
		SEED_PICKUP_QUERY,
		calculateEcoMetrics,
		calculateFareEstimates,
		formatDistanceMiles,
		formatDuration
	} from '#lib/rideshare';
	import {
		createActiveDriverElement,
		createCandidateVehicleElement,
		createWaypointMarkerElement
	} from '#lib/map-markers';
	import type {
		CandidateDriver,
		ComputedRoute,
		DispatchPhase,
		EmissionType,
		FareTierKey,
		LatLngLiteral,
		ResolvedPlace,
		RouteOptionKey
	} from '#lib/types';

	const USAGE_ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

	// Reactive UI state
	let mapEl: HTMLDivElement | undefined = $state();
	let pickupContainerEl: HTMLDivElement | undefined = $state();
	let dropoffContainerEl: HTMLDivElement | undefined = $state();

	let apiKeyMissing = $state(false);
	let errorMessage = $state<string | null>(null);
	let isInitializing = $state(true);
	let isComputingRoutes = $state(false);

	let pickupPlace = $state<ResolvedPlace | null>(null);
	let dropoffPlace = $state<ResolvedPlace | null>(null);

	let emissionType = $state<EmissionType>('GASOLINE');
	let fastestRoute = $state<ComputedRoute | null>(null);
	let ecoRoute = $state<ComputedRoute | null>(null);
	let selectedRouteKey = $state<RouteOptionKey>('fastest');
	let selectedTier = $state<FareTierKey>('economy');

	let candidateDrivers = $state<CandidateDriver[]>(CANDIDATE_DRIVERS);
	let dispatchedDriver = $state<CandidateDriver | null>(null);
	let approachRoute = $state<ComputedRoute | null>(null);

	let dispatchPhase = $state<DispatchPhase>('IDLE');
	let simulationRunning = $state(false);
	let legProgress = $state(0);
	let liveEtaSeconds = $state(0);
	let liveRemainingMeters = $state(0);

	// Derived calculations
	let activeTripRoute = $derived(
		selectedRouteKey === 'eco' && ecoRoute ? ecoRoute : fastestRoute
	);

	let ecoMetrics = $derived(calculateEcoMetrics(fastestRoute, ecoRoute, emissionType));

	let fareEstimates = $derived(calculateFareEstimates(activeTripRoute, ecoMetrics));

	let dispatchStatusLabel = $derived.by(() => {
		switch (dispatchPhase) {
			case 'DISPATCHING':
				return 'Matching closest LA driver…';
			case 'EN_ROUTE_TO_PICKUP':
				return 'En route to pickup';
			case 'ARRIVED_AT_PICKUP':
				return 'Driver arrived at pickup';
			case 'IN_TRANSIT_TO_DROPOFF':
				return 'Trip in progress to drop-off';
			case 'COMPLETED':
				return 'Arrived at destination';
			default:
				return 'Ready to dispatch';
		}
	});

	// Non-reactive imperative Google Maps objects
	let map: google.maps.Map | null = null;
	let AdvancedMarkerCtor: typeof google.maps.marker.AdvancedMarkerElement | null = null;
	let PolylineCtor: typeof google.maps.Polyline | null = null;
	let LatLngBoundsCtor: typeof google.maps.LatLngBounds | null = null;
	let CircleCtor: typeof google.maps.Circle | null = null;
	let PlaceCtor: typeof google.maps.places.Place | null = null;
	let RouteCtor: typeof google.maps.routes.Route | null = null;
	let geometryEncoding: typeof google.maps.geometry.encoding | null = null;
	let geometrySpherical: typeof google.maps.geometry.spherical | null = null;

	let pickupAutocompleteEl: google.maps.places.PlaceAutocompleteElement | null = null;
	let dropoffAutocompleteEl: google.maps.places.PlaceAutocompleteElement | null = null;

	let pickupMarker: google.maps.marker.AdvancedMarkerElement | null = null;
	let dropoffMarker: google.maps.marker.AdvancedMarkerElement | null = null;
	let candidateMarkers: google.maps.marker.AdvancedMarkerElement[] = [];
	let activeDriverMarker: google.maps.marker.AdvancedMarkerElement | null = null;
	let activeDriverRotor: HTMLDivElement | null = null;

	let fastestPolyline: google.maps.Polyline | null = null;
	let ecoPolyline: google.maps.Polyline | null = null;
	let approachPolyline: google.maps.Polyline | null = null;

	// Animation state
	interface DecodedLeg {
		points: google.maps.LatLng[];
		cumDistances: number[];
		totalMeters: number;
		durationSeconds: number;
	}

	let approachLeg: DecodedLeg | null = null;
	let tripLeg: DecodedLeg | null = null;
	let rafId: number | null = null;
	let lastFrameTime = 0;
	let lastUiSyncTime = 0;
	let currentLegProgress = 0;
	let arrivalDwellRemainingMs = 0;
	let activeTripRequestId = 0;

	// Speed up simulated driving so live movement & ETA countdown are clearly visible in real time
	const APPROACH_ANIM_DURATION_SEC = 14;
	const TRIP_ANIM_DURATION_SEC = 34;

	function buildDecodedLeg(encodedPolyline: string, durationSeconds: number, fallbackStart?: LatLngLiteral, fallbackEnd?: LatLngLiteral): DecodedLeg | null {
		if (!geometryEncoding || !geometrySpherical) return null;
		let points: google.maps.LatLng[] = [];

		if (encodedPolyline) {
			points = geometryEncoding.decodePath(encodedPolyline);
		} else if (fallbackStart && fallbackEnd) {
			points = [
				new google.maps.LatLng(fallbackStart.lat, fallbackStart.lng),
				new google.maps.LatLng(fallbackEnd.lat, fallbackEnd.lng)
			];
		}

		if (points.length < 2) return null;

		const cumDistances: number[] = [0];
		let totalMeters = 0;
		for (let i = 0; i < points.length - 1; i++) {
			const seg = geometrySpherical.computeDistanceBetween(points[i], points[i + 1]);
			totalMeters += seg;
			cumDistances.push(totalMeters);
		}

		return {
			points,
			cumDistances,
			totalMeters: Math.max(1, totalMeters),
			durationSeconds: Math.max(30, durationSeconds)
		};
	}

	function sampleLegAtFraction(leg: DecodedLeg, fraction: number): {
		position: google.maps.LatLng;
		heading: number;
	} {
		const clamped = Math.max(0, Math.min(1, fraction));
		const targetDist = clamped * leg.totalMeters;
		const { points, cumDistances } = leg;

		let segIndex = 0;
		for (let i = 0; i < cumDistances.length - 1; i++) {
			if (targetDist <= cumDistances[i + 1] || i === cumDistances.length - 2) {
				segIndex = i;
				break;
			}
		}

		const segStartDist = cumDistances[segIndex];
		const segEndDist = cumDistances[segIndex + 1];
		const segLen = Math.max(0.001, segEndDist - segStartDist);
		const segFrac = Math.max(0, Math.min(1, (targetDist - segStartDist) / segLen));

		const pA = points[segIndex];
		const pB = points[segIndex + 1];
		const position = geometrySpherical!.interpolate(pA, pB, segFrac);
		const heading = geometrySpherical!.computeHeading(pA, pB);

		return { position, heading };
	}

	function stopAnimation() {
		if (rafId !== null) {
			cancelAnimationFrame(rafId);
			rafId = null;
		}
		lastFrameTime = 0;
	}

	function positionActiveDriver(position: google.maps.LatLng | LatLngLiteral, heading: number) {
		if (!activeDriverMarker) return;
		activeDriverMarker.position = position;
		if (activeDriverRotor) {
			activeDriverRotor.style.transform = `rotate(${Math.round(heading)}deg)`;
		}
	}

	function startAnimationLoop() {
		stopAnimation();
		if (!simulationRunning) return;

		const tick = (now: number) => {
			if (!simulationRunning) return;

			if (!lastFrameTime) {
				lastFrameTime = now;
				lastUiSyncTime = now;
			}

			const dtMs = Math.min(100, Math.max(0, now - lastFrameTime));
			lastFrameTime = now;

			if (dispatchPhase === 'EN_ROUTE_TO_PICKUP' && approachLeg) {
				currentLegProgress = Math.min(
					1,
					currentLegProgress + dtMs / 1000 / APPROACH_ANIM_DURATION_SEC
				);
				const { position, heading } = sampleLegAtFraction(approachLeg, currentLegProgress);
				positionActiveDriver(position, heading);

				if (now - lastUiSyncTime >= 80 || currentLegProgress >= 1) {
					lastUiSyncTime = now;
					legProgress = currentLegProgress;
					liveEtaSeconds = Math.max(
						0,
						Math.round(approachLeg.durationSeconds * (1 - currentLegProgress))
					);
					liveRemainingMeters = Math.max(
						0,
						Math.round(approachLeg.totalMeters * (1 - currentLegProgress))
					);
				}

				if (currentLegProgress >= 1) {
					dispatchPhase = 'ARRIVED_AT_PICKUP';
					arrivalDwellRemainingMs = 900;
					liveEtaSeconds = 0;
					liveRemainingMeters = 0;
				}
			} else if (dispatchPhase === 'ARRIVED_AT_PICKUP') {
				arrivalDwellRemainingMs -= dtMs;
				if (arrivalDwellRemainingMs <= 0) {
					if (tripLeg) {
						dispatchPhase = 'IN_TRANSIT_TO_DROPOFF';
						currentLegProgress = 0;
						legProgress = 0;
						liveEtaSeconds = tripLeg.durationSeconds;
						liveRemainingMeters = Math.round(tripLeg.totalMeters);
						if (approachPolyline) {
							approachPolyline.setOptions({ strokeOpacity: 0.25 });
						}
					} else {
						dispatchPhase = 'COMPLETED';
						simulationRunning = false;
						stopAnimation();
						return;
					}
				}
			} else if (dispatchPhase === 'IN_TRANSIT_TO_DROPOFF' && tripLeg) {
				currentLegProgress = Math.min(
					1,
					currentLegProgress + dtMs / 1000 / TRIP_ANIM_DURATION_SEC
				);
				const { position, heading } = sampleLegAtFraction(tripLeg, currentLegProgress);
				positionActiveDriver(position, heading);

				if (now - lastUiSyncTime >= 80 || currentLegProgress >= 1) {
					lastUiSyncTime = now;
					legProgress = currentLegProgress;
					liveEtaSeconds = Math.max(
						0,
						Math.round(tripLeg.durationSeconds * (1 - currentLegProgress))
					);
					liveRemainingMeters = Math.max(
						0,
						Math.round(tripLeg.totalMeters * (1 - currentLegProgress))
					);
				}

				if (currentLegProgress >= 1) {
					dispatchPhase = 'COMPLETED';
					simulationRunning = false;
					liveEtaSeconds = 0;
					liveRemainingMeters = 0;
					legProgress = 1;
					stopAnimation();
					return;
				}
			}

			rafId = requestAnimationFrame(tick);
		};

		rafId = requestAnimationFrame(tick);
	}

	function toggleSimulation() {
		if (dispatchPhase === 'COMPLETED') {
			void dispatchClosestDriver();
			return;
		}
		simulationRunning = !simulationRunning;
		if (simulationRunning) {
			startAnimationLoop();
		} else {
			stopAnimation();
		}
	}

	async function resolveTextPlace(textQuery: string): Promise<ResolvedPlace | null> {
		try {
			const res = await fetch('/api/places/search', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ textQuery })
			});
			if (res.ok) {
				const data = (await res.json()) as { places?: ResolvedPlace[] };
				if (data.places && data.places.length > 0) {
					return data.places[0];
				}
			}
		} catch {
			// Fall back to Places JS SDK below
		}

		if (PlaceCtor && CircleCtor) {
			try {
				const { places } = await PlaceCtor.searchByText({
					textQuery,
					fields: ['id', 'displayName', 'formattedAddress', 'location'],
					locationBias: new CircleCtor({ center: LA_CENTER, radius: 45000 }),
					maxResultCount: 1
				});
				const p = places?.[0];
				if (p?.location) {
					return {
						id: p.id ?? '',
						displayName: p.displayName || p.formattedAddress || textQuery,
						formattedAddress: p.formattedAddress || p.displayName || '',
						location: { lat: p.location.lat(), lng: p.location.lng() }
					};
				}
			} catch {
				// handled by caller
			}
		}

		return null;
	}

	async function fetchRoutesBetween(
		origin: LatLngLiteral,
		destination: LatLngLiteral,
		vehicleEmission: EmissionType,
		includeEcoReference: boolean
	): Promise<{ fastest: ComputedRoute | null; eco: ComputedRoute | null }> {
		try {
			const res = await fetch('/api/routes/compute', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					origin,
					destination,
					emissionType: vehicleEmission,
					includeEcoReference
				})
			});
			if (res.ok) {
				const data = (await res.json()) as {
					fastest?: ComputedRoute | null;
					eco?: ComputedRoute | null;
				};
				if (data.fastest) {
					return { fastest: data.fastest, eco: data.eco ?? data.fastest };
				}
			}
		} catch {
			// Fall back to Maps JS SDK Route.computeRoutes below
		}

		if (RouteCtor && geometryEncoding) {
			try {
				const { routes } = await RouteCtor.computeRoutes({
					origin,
					destination,
					travelMode: 'DRIVING',
					routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
					fields: ['path', 'distanceMeters', 'durationMillis'],
					internalUsageAttributionIds: [USAGE_ATTRIBUTION_ID]
				});
				const r = routes?.[0];
				if (r?.path && r.path.length > 0) {
					const encodedPolyline = geometryEncoding.encodePath(r.path);
					const durationSeconds = Math.round((r.durationMillis ?? 0) / 1000);
					const fastest: ComputedRoute = {
						key: 'fastest',
						label: 'Fastest (Traffic-Aware)',
						routeLabels: ['DEFAULT_ROUTE'],
						distanceMeters: r.distanceMeters ?? 0,
						durationSeconds,
						staticDurationSeconds: durationSeconds,
						encodedPolyline,
						fuelConsumptionMicroliters: 0
					};
					return { fastest, eco: includeEcoReference ? fastest : null };
				}
			} catch {
				// handled by caller
			}
		}

		return { fastest: null, eco: null };
	}

	function clearPolylines() {
		fastestPolyline?.setMap(null);
		ecoPolyline?.setMap(null);
		approachPolyline?.setMap(null);
		fastestPolyline = null;
		ecoPolyline = null;
		approachPolyline = null;
	}

	function updatePolylineStyles() {
		const isEcoSelected = selectedRouteKey === 'eco';
		if (fastestPolyline) {
			fastestPolyline.setOptions({
				strokeColor: '#2563eb',
				strokeOpacity: isEcoSelected ? 0.45 : 0.92,
				strokeWeight: isEcoSelected ? 4 : 6,
				zIndex: isEcoSelected ? 2 : 4
			});
		}
		if (ecoPolyline) {
			ecoPolyline.setOptions({
				strokeColor: '#059669',
				strokeOpacity: isEcoSelected ? 0.94 : 0.55,
				strokeWeight: isEcoSelected ? 6 : 4,
				zIndex: isEcoSelected ? 5 : 3
			});
		}
	}

	function renderWaypointMarkers(pickup: ResolvedPlace, dropoff: ResolvedPlace) {
		if (!map || !AdvancedMarkerCtor) return;

		if (!pickupMarker) {
			pickupMarker = new AdvancedMarkerCtor({ map });
		}
		pickupMarker.position = pickup.location;
		pickupMarker.map = map;
		pickupMarker.content = createWaypointMarkerElement('pickup', pickup.displayName);

		if (!dropoffMarker) {
			dropoffMarker = new AdvancedMarkerCtor({ map });
		}
		dropoffMarker.position = dropoff.location;
		dropoffMarker.map = map;
		dropoffMarker.content = createWaypointMarkerElement('dropoff', dropoff.displayName);
	}

	function renderTripPolylines(fastest: ComputedRoute | null, eco: ComputedRoute | null) {
		if (!map || !PolylineCtor || !geometryEncoding || !LatLngBoundsCtor) return;

		fastestPolyline?.setMap(null);
		ecoPolyline?.setMap(null);

		const bounds = new LatLngBoundsCtor();

		if (fastest?.encodedPolyline) {
			const path = geometryEncoding.decodePath(fastest.encodedPolyline);
			path.forEach((pt) => bounds.extend(pt));
			fastestPolyline = new PolylineCtor({
				map,
				path,
				geodesic: true
			});
		}

		if (eco?.encodedPolyline) {
			const path = geometryEncoding.decodePath(eco.encodedPolyline);
			path.forEach((pt) => bounds.extend(pt));
			ecoPolyline = new PolylineCtor({
				map,
				path,
				geodesic: true
			});
		}

		updatePolylineStyles();

		if (!bounds.isEmpty()) {
			map.fitBounds(bounds, { top: 48, right: 48, bottom: 72, left: 48 });
		}
	}

	async function dispatchClosestDriver() {
		if (!pickupPlace || !dropoffPlace || !map || !AdvancedMarkerCtor) return;
		const reqId = ++activeTripRequestId;

		stopAnimation();
		dispatchPhase = 'DISPATCHING';

		// 1. Evaluate all candidate drivers via Compute Route Matrix
		let rankedDrivers = [...CANDIDATE_DRIVERS];
		try {
			const res = await fetch('/api/routes/matrix', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					origins: CANDIDATE_DRIVERS.map((d) => d.location),
					destination: pickupPlace.location
				})
			});
			if (res.ok) {
				const data = (await res.json()) as {
					elements?: Array<{
						originIndex: number;
						durationSeconds: number;
						distanceMeters: number;
						condition: string;
					}>;
				};
				const byIndex = new Map((data.elements ?? []).map((el) => [el.originIndex, el]));
				rankedDrivers = CANDIDATE_DRIVERS.map((drv, idx) => {
					const m = byIndex.get(idx);
					return {
						...drv,
						etaSeconds: m?.durationSeconds ?? 300,
						distanceMeters: m?.distanceMeters ?? 2000
					};
				});
			}
		} catch {
			// Fallback to spherical distance ranking if matrix proxy is unavailable
			if (geometrySpherical) {
				const pickupLatLng = new google.maps.LatLng(
					pickupPlace.location.lat,
					pickupPlace.location.lng
				);
				rankedDrivers = CANDIDATE_DRIVERS.map((drv) => {
					const dist = geometrySpherical!.computeDistanceBetween(
						new google.maps.LatLng(drv.location.lat, drv.location.lng),
						pickupLatLng
					);
					return {
						...drv,
						distanceMeters: Math.round(dist),
						etaSeconds: Math.max(60, Math.round(dist / 9))
					};
				});
			}
		}

		if (reqId !== activeTripRequestId) return;

		rankedDrivers.sort(
			(a, b) => (a.etaSeconds ?? 9999) - (b.etaSeconds ?? 9999)
		);
		candidateDrivers = rankedDrivers;
		const closest = rankedDrivers[0];
		dispatchedDriver = closest;

		// Render idle candidate vehicle markers for the remaining drivers
		candidateMarkers.forEach((m) => {
			m.map = null;
		});
		candidateMarkers = rankedDrivers.slice(1).map((drv) => {
			const marker = new AdvancedMarkerCtor!({
				map,
				position: drv.location,
				title: `${drv.name} • ${drv.vehicle}`
			});
			marker.content = createCandidateVehicleElement(`${drv.name} (${drv.vehicle})`);
			return marker;
		});

		// 2. Compute approach polyline from closest driver to pickup
		const { fastest: approach } = await fetchRoutesBetween(
			closest.location,
			pickupPlace.location,
			closest.emissionType,
			false
		);
		if (reqId !== activeTripRequestId) return;

		approachRoute = approach;
		approachPolyline?.setMap(null);
		if (approach?.encodedPolyline && PolylineCtor && geometryEncoding) {
			const path = geometryEncoding.decodePath(approach.encodedPolyline);
			approachPolyline = new PolylineCtor({
				map,
				path,
				geodesic: true,
				strokeOpacity: 0,
				icons: [
					{
						icon: {
							path: 'M 0,-1 0,1',
							strokeOpacity: 0.9,
							strokeColor: '#f59e0b',
							scale: 3
						},
						offset: '0',
						repeat: '14px'
					}
				],
				zIndex: 4
			});
		}

		// 3. Create or reposition active driver AdvancedMarkerElement
		if (!activeDriverMarker) {
			const { root, rotor } = createActiveDriverElement();
			activeDriverRotor = rotor;
			activeDriverMarker = new AdvancedMarkerCtor({
				map,
				position: closest.location,
				title: `${closest.name} • ${closest.vehicle}`,
				zIndex: 20
			});
			activeDriverMarker.content = root;
		} else {
			activeDriverMarker.map = map;
			activeDriverMarker.position = closest.location;
		}

		// 4. Prepare decoded legs and begin smooth animation
		approachLeg = buildDecodedLeg(
			approach?.encodedPolyline ?? '',
			approach?.durationSeconds || closest.etaSeconds || 240,
			closest.location,
			pickupPlace.location
		);

		const tripRoute = activeTripRoute;
		tripLeg = tripRoute
			? buildDecodedLeg(
					tripRoute.encodedPolyline,
					tripRoute.durationSeconds,
					pickupPlace.location,
					dropoffPlace.location
				)
			: null;

		currentLegProgress = 0;
		legProgress = 0;
		if (approachLeg) {
			dispatchPhase = 'EN_ROUTE_TO_PICKUP';
			liveEtaSeconds = approachLeg.durationSeconds;
			liveRemainingMeters = Math.round(approachLeg.totalMeters);
			const initial = sampleLegAtFraction(approachLeg, 0);
			positionActiveDriver(initial.position, initial.heading);
			simulationRunning = true;
			startAnimationLoop();
		} else {
			dispatchPhase = 'IDLE';
			simulationRunning = false;
		}
	}

	async function recomputeTrip(andDispatch = true) {
		if (!pickupPlace || !dropoffPlace) return;
		isComputingRoutes = true;
		errorMessage = null;

		try {
			renderWaypointMarkers(pickupPlace, dropoffPlace);
			const { fastest, eco } = await fetchRoutesBetween(
				pickupPlace.location,
				dropoffPlace.location,
				emissionType,
				true
			);

			if (!fastest) {
				errorMessage =
					'Unable to compute driving routes for the selected locations. Verify Routes API is enabled on your key.';
				clearPolylines();
				return;
			}

			fastestRoute = fastest;
			ecoRoute = eco ?? fastest;
			renderTripPolylines(fastestRoute, ecoRoute);

			// Update trip leg if active
			const currentTrip = selectedRouteKey === 'eco' && ecoRoute ? ecoRoute : fastestRoute;
			tripLeg = currentTrip
				? buildDecodedLeg(
						currentTrip.encodedPolyline,
						currentTrip.durationSeconds,
						pickupPlace.location,
						dropoffPlace.location
					)
				: null;

			if (andDispatch) {
				await dispatchClosestDriver();
			}
		} finally {
			isComputingRoutes = false;
		}
	}

	function selectRouteOption(option: RouteOptionKey) {
		selectedRouteKey = option;
		updatePolylineStyles();

		const chosen = option === 'eco' && ecoRoute ? ecoRoute : fastestRoute;
		if (chosen && pickupPlace && dropoffPlace) {
			tripLeg = buildDecodedLeg(
				chosen.encodedPolyline,
				chosen.durationSeconds,
				pickupPlace.location,
				dropoffPlace.location
			);
			if (dispatchPhase === 'IN_TRANSIT_TO_DROPOFF' && tripLeg) {
				liveEtaSeconds = Math.max(
					0,
					Math.round(tripLeg.durationSeconds * (1 - currentLegProgress))
				);
				liveRemainingMeters = Math.max(
					0,
					Math.round(tripLeg.totalMeters * (1 - currentLegProgress))
				);
			}
		}
	}

	function selectFareTier(tier: FareTierKey) {
		selectedTier = tier;
		if (tier === 'green' && ecoRoute) {
			selectRouteOption('eco');
		}
	}

	async function swapLocations() {
		if (!pickupPlace || !dropoffPlace) return;
		const prevPickup = pickupPlace;
		const prevDropoff = dropoffPlace;
		pickupPlace = prevDropoff;
		dropoffPlace = prevPickup;

		if (pickupAutocompleteEl) {
			pickupAutocompleteEl.value = pickupPlace.displayName;
		}
		if (dropoffAutocompleteEl) {
			dropoffAutocompleteEl.value = dropoffPlace.displayName;
		}

		await recomputeTrip(true);
	}

	async function handleEmissionChange(event: Event) {
		const target = event.currentTarget as HTMLSelectElement;
		emissionType = target.value as EmissionType;
		await recomputeTrip(false);
	}

	onMount(async () => {
		const apiKey = (PUBLIC_GOOGLE_MAPS_API_KEY || '').trim();
		if (!apiKey || apiKey === 'your_google_maps_api_key_here') {
			apiKeyMissing = true;
			isInitializing = false;
			return;
		}

		try {
			setOptions({
				key: apiKey,
				v: 'weekly',
				language: 'en',
				region: 'US'
			});

			const [coreLib, mapsLib, markerLib, placesLib, routesLib, geometryLib] =
				await Promise.all([
					importLibrary('core'),
					importLibrary('maps'),
					importLibrary('marker'),
					importLibrary('places'),
					importLibrary('routes'),
					importLibrary('geometry')
				]);

			LatLngBoundsCtor = coreLib.LatLngBounds;
			const { Map } = mapsLib;
			PolylineCtor = mapsLib.Polyline;
			CircleCtor = mapsLib.Circle;
			AdvancedMarkerCtor = markerLib.AdvancedMarkerElement;
			PlaceCtor = placesLib.Place;
			const { PlaceAutocompleteElement } = placesLib;
			RouteCtor = routesLib.Route;
			geometryEncoding = geometryLib.encoding;
			geometrySpherical = geometryLib.spherical;

			if (!mapEl) return;

			map = new Map(mapEl, {
				center: LA_CENTER,
				zoom: LA_INITIAL_ZOOM,
				mapId: 'DEMO_MAP_ID',
				mapTypeControl: false,
				streetViewControl: false,
				fullscreenControl: true,
				internalUsageAttributionIds: [USAGE_ATTRIBUTION_ID]
			});

			const laBias = new CircleCtor({
				center: LA_CENTER,
				radius: 45000
			});

			// Mount PlaceAutocompleteElement for Pickup
			if (pickupContainerEl) {
				const el = new PlaceAutocompleteElement({
					locationBias: laBias,
					requestedLanguage: 'en',
					requestedRegion: 'us',
					placeholder: 'Enter Los Angeles pickup location'
				});
				el.internalUsageAttributionIds = [USAGE_ATTRIBUTION_ID];
				el.addEventListener('gmp-select', async (ev) => {
					const prediction = ev.placePrediction;
					if (!prediction) return;
					const place = prediction.toPlace();
					await place.fetchFields({
						fields: ['id', 'displayName', 'formattedAddress', 'location', 'viewport']
					});
					if (!place.location) return;
					pickupPlace = {
						id: place.id ?? '',
						displayName: place.displayName || place.formattedAddress || 'Pickup',
						formattedAddress: place.formattedAddress || place.displayName || '',
						location: { lat: place.location.lat(), lng: place.location.lng() }
					};
					await recomputeTrip(true);
				});
				pickupContainerEl.replaceChildren(el);
				pickupAutocompleteEl = el;
			}

			// Mount PlaceAutocompleteElement for Drop-off
			if (dropoffContainerEl) {
				const el = new PlaceAutocompleteElement({
					locationBias: laBias,
					requestedLanguage: 'en',
					requestedRegion: 'us',
					placeholder: 'Enter Los Angeles drop-off destination'
				});
				el.internalUsageAttributionIds = [USAGE_ATTRIBUTION_ID];
				el.addEventListener('gmp-select', async (ev) => {
					const prediction = ev.placePrediction;
					if (!prediction) return;
					const place = prediction.toPlace();
					await place.fetchFields({
						fields: ['id', 'displayName', 'formattedAddress', 'location', 'viewport']
					});
					if (!place.location) return;
					dropoffPlace = {
						id: place.id ?? '',
						displayName: place.displayName || place.formattedAddress || 'Drop-off',
						formattedAddress: place.formattedAddress || place.displayName || '',
						location: { lat: place.location.lat(), lng: place.location.lng() }
					};
					await recomputeTrip(true);
				});
				dropoffContainerEl.replaceChildren(el);
				dropoffAutocompleteEl = el;
			}

			// Pre-seed Los Angeles pickup and drop-off via live Places API (New)
			const [seedPickup, seedDropoff] = await Promise.all([
				resolveTextPlace(SEED_PICKUP_QUERY),
				resolveTextPlace(SEED_DROPOFF_QUERY)
			]);

			if (seedPickup && seedDropoff) {
				pickupPlace = seedPickup;
				dropoffPlace = seedDropoff;
				if (pickupAutocompleteEl) pickupAutocompleteEl.value = seedPickup.displayName;
				if (dropoffAutocompleteEl) dropoffAutocompleteEl.value = seedDropoff.displayName;
				await recomputeTrip(true);
			} else {
				errorMessage =
					'Could not resolve initial Los Angeles locations via Places API (New). Verify Places API (New) is enabled on your key.';
			}
		} catch (err) {
			errorMessage =
				err instanceof Error
					? `Google Maps failed to initialize: ${err.message}`
					: 'Google Maps failed to initialize.';
		} finally {
			isInitializing = false;
		}
	});

	onDestroy(() => {
		stopAnimation();
		clearPolylines();
		if (pickupMarker) pickupMarker.map = null;
		if (dropoffMarker) dropoffMarker.map = null;
		if (activeDriverMarker) activeDriverMarker.map = null;
		candidateMarkers.forEach((m) => {
			m.map = null;
		});
	});
</script>

<div class="app-shell">
	<header class="app-header">
		<div class="brand">
			<div class="brand-mark" aria-hidden="true">
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none">
					<path
						d="M5 12l2-5.5A2 2 0 0 1 8.9 5h6.2a2 2 0 0 1 1.9 1.5L19 12m-14 0v6a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h8v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-6m-14 0h14"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
			</div>
			<div>
				<div class="brand-title">LA RideFlow</div>
				<div class="brand-subtitle">Los Angeles Dispatch &amp; Eco Routing</div>
			</div>
		</div>

		{#if pickupPlace && dropoffPlace}
			<div class="header-trip-pill" title="{pickupPlace.displayName} → {dropoffPlace.displayName}">
				<strong>{pickupPlace.displayName}</strong>
				<span>→</span>
				<strong>{dropoffPlace.displayName}</strong>
			</div>
		{/if}

		<div
			class={[
				'header-status-badge',
				(dispatchPhase === 'EN_ROUTE_TO_PICKUP' || dispatchPhase === 'IN_TRANSIT_TO_DROPOFF') &&
					'active',
				(dispatchPhase === 'IDLE' ||
					dispatchPhase === 'DISPATCHING' ||
					dispatchPhase === 'ARRIVED_AT_PICKUP' ||
					dispatchPhase === 'COMPLETED') &&
					'pending',
				apiKeyMissing && 'warning'
			]}
		>
			<span
				class={[
					'status-dot',
					simulationRunning &&
						(dispatchPhase === 'EN_ROUTE_TO_PICKUP' ||
							dispatchPhase === 'IN_TRANSIT_TO_DROPOFF') &&
						'pulse'
				]}
			></span>
			<span>{apiKeyMissing ? 'API Key Required' : dispatchStatusLabel}</span>
		</div>
	</header>

	<main class="workspace">
		<aside class="sidebar" aria-label="Rideshare booking and dispatch controls">
			{#if apiKeyMissing}
				<div class="notice-banner" role="alert">
					<strong>Missing <code>PUBLIC_GOOGLE_MAPS_API_KEY</code>.</strong> Copy
					<code>.env.example</code> to <code>.env</code> and add a free
					<a
						href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
						target="_blank"
						rel="noopener noreferrer"
					>
						Maps Demo Key
					</a>
					to load live Los Angeles places, routes, and driver tracking.
				</div>
			{/if}

			{#if errorMessage}
				<div class="notice-banner error" role="alert">
					{errorMessage}
				</div>
			{/if}

			<!-- 1. Trip Planner -->
			<section class="panel-card" aria-labelledby="trip-planner-heading">
				<div class="panel-header">
					<h2 id="trip-planner-heading" class="panel-title">Trip Planner</h2>
					<span class="panel-meta">Places API (New)</span>
				</div>

				<div class="trip-inputs">
					<div class="input-row">
						<div class="input-label-row">
							<span class="dot-label">
								<span class="pin-dot pickup"></span>
								Pickup Location
							</span>
						</div>
						<div
							class="autocomplete-shell"
							data-testid="pickup-autocomplete"
							bind:this={pickupContainerEl}
						></div>
						{#if pickupPlace}
							<div class="resolved-subtext" title={pickupPlace.formattedAddress}>
								{pickupPlace.formattedAddress}
							</div>
						{/if}
					</div>

					<div class="swap-row">
						<button
							type="button"
							class="btn-secondary"
							data-testid="swap-locations-btn"
							onclick={swapLocations}
							disabled={!pickupPlace || !dropoffPlace || isComputingRoutes}
						>
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
								<path
									d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4"
									stroke="currentColor"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>
							Swap Pickup &amp; Drop-off
						</button>
						{#if isComputingRoutes || isInitializing}
							<span class="panel-meta">Updating…</span>
						{/if}
					</div>

					<div class="input-row">
						<div class="input-label-row">
							<span class="dot-label">
								<span class="pin-dot dropoff"></span>
								Drop-off Destination
							</span>
						</div>
						<div
							class="autocomplete-shell"
							data-testid="dropoff-autocomplete"
							bind:this={dropoffContainerEl}
						></div>
						{#if dropoffPlace}
							<div class="resolved-subtext" title={dropoffPlace.formattedAddress}>
								{dropoffPlace.formattedAddress}
							</div>
						{/if}
					</div>
				</div>
			</section>

			<!-- 2. Route Comparison & Eco Savings -->
			<section class="panel-card" aria-labelledby="route-comparison-heading">
				<div class="panel-header">
					<h2 id="route-comparison-heading" class="panel-title">Route Comparison</h2>
					<span class="panel-meta">Routes API v2</span>
				</div>

				<div class="emission-row">
					<label for="emission-select" class="emission-label">Vehicle Powertrain</label>
					<select
						id="emission-select"
						class="emission-select"
						data-testid="emission-type-select"
						value={emissionType}
						onchange={handleEmissionChange}
						disabled={isComputingRoutes}
					>
						<option value="GASOLINE">Gasoline</option>
						<option value="HYBRID">Hybrid</option>
						<option value="ELECTRIC">Electric (EV)</option>
					</select>
				</div>

				<div class="route-cards">
					<button
						type="button"
						class={['route-card', selectedRouteKey === 'fastest' && 'selected-fastest']}
						data-testid="route-option-fastest"
						onclick={() => selectRouteOption('fastest')}
						disabled={!fastestRoute}
					>
						<span class="route-badge fastest">Fastest Traffic</span>
						<span class="route-duration">
							{fastestRoute ? formatDuration(fastestRoute.durationSeconds) : '—'}
						</span>
						<span class="route-metrics">
							{fastestRoute ? formatDistanceMiles(fastestRoute.distanceMeters) : '0.0 mi'}
							{#if fastestRoute && fastestRoute.fuelConsumptionMicroliters > 0}
								• {(fastestRoute.fuelConsumptionMicroliters / 1_000_000).toFixed(2)} L eq
							{/if}
						</span>
					</button>

					<button
						type="button"
						class={['route-card', selectedRouteKey === 'eco' && 'selected-eco']}
						data-testid="route-option-eco"
						onclick={() => selectRouteOption('eco')}
						disabled={!ecoRoute}
					>
						<span class="route-badge eco">Eco-Friendly</span>
						<span class="route-duration">
							{ecoRoute ? formatDuration(ecoRoute.durationSeconds) : '—'}
						</span>
						<span class="route-metrics">
							{ecoRoute ? formatDistanceMiles(ecoRoute.distanceMeters) : '0.0 mi'}
							{#if ecoRoute && ecoRoute.fuelConsumptionMicroliters > 0}
								• {(ecoRoute.fuelConsumptionMicroliters / 1_000_000).toFixed(2)} L eq
							{/if}
						</span>
					</button>
				</div>

				<div class="eco-banner" data-testid="eco-savings-banner">
					<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="flex-shrink:0;margin-top:1px;">
						<path
							d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10ZM2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"
							stroke="#059669"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
						/>
					</svg>
					<div>
						{#if !fastestRoute}
							<span>Computing live fuel &amp; energy consumption…</span>
						{:else if ecoMetrics.hasFuelData && ecoMetrics.savedLiters > 0.01}
							{#if emissionType === 'ELECTRIC'}
								<strong>Eco route saves {ecoMetrics.savedKwhEq.toFixed(2)} kWh</strong>
								({ecoMetrics.savedPercent.toFixed(1)}% less energy, ~{ecoMetrics.co2SavedKg.toFixed(2)} kg CO₂ avoided) vs. fastest route.
							{:else}
								<strong>Eco route saves {ecoMetrics.savedLiters.toFixed(2)} L</strong>
								({ecoMetrics.savedGallons.toFixed(2)} gal, {ecoMetrics.savedPercent.toFixed(1)}% fuel, ~{ecoMetrics.co2SavedKg.toFixed(2)} kg CO₂) vs. fastest route.
							{/if}
						{:else if ecoMetrics.hasFuelData}
							<strong>Optimal eco path matched:</strong> Fastest route is already the lowest-consumption route (~{ecoMetrics.ecoLiters.toFixed(2)} L eq).
						{:else}
							<strong>Eco comparison active:</strong> Select either route to compare live travel time and transparent fares.
						{/if}
					</div>
				</div>
			</section>

			<!-- 3. Transparent Fare Estimator -->
			<section class="panel-card" aria-labelledby="fare-estimator-heading">
				<div class="panel-header">
					<h2 id="fare-estimator-heading" class="panel-title">Fare Estimator</h2>
					<span class="panel-meta">
						{activeTripRoute ? `${formatDistanceMiles(activeTripRoute.distanceMeters)} • ${formatDuration(activeTripRoute.durationSeconds)}` : 'Awaiting route'}
					</span>
				</div>

				<div class="fare-list">
					{#each fareEstimates as tier (tier.key)}
						<button
							type="button"
							class={[
								'fare-card',
								selectedTier === tier.key && 'selected',
								tier.key === 'green' && 'green-tier'
							]}
							data-testid={`fare-tier-${tier.key}`}
							onclick={() => selectFareTier(tier.key)}
						>
							<div class="fare-top">
								<div class="fare-name-wrap">
									<span class="fare-name">{tier.name}</span>
									<span class={['fare-tag', tier.key === 'green' && 'green']}>{tier.badge}</span>
								</div>
								<span class="fare-price">${tier.totalFare.toFixed(2)}</span>
							</div>
							<div class="fare-breakdown">
								<span>{tier.subtitle}</span>
								<span>
									Base ${tier.baseFare.toFixed(2)} + Dist ${tier.distanceFare.toFixed(2)} + Time ${tier.timeFare.toFixed(2)}
								</span>
							</div>
						</button>
					{/each}
				</div>
			</section>

			<!-- 4. Live Driver Dispatch & ETA -->
			<section class="panel-card" aria-labelledby="driver-dispatch-heading">
				<div class="panel-header">
					<h2 id="driver-dispatch-heading" class="panel-title">Live Driver Dispatch</h2>
					<span class="panel-meta">Route Matrix + Geometry</span>
				</div>

				<div class="driver-box">
					{#if dispatchedDriver}
						<div class="driver-top">
							<div>
								<div class="driver-name">{dispatchedDriver.name}</div>
								<div class="driver-vehicle">
									{dispatchedDriver.vehicle} • {dispatchedDriver.plate}
								</div>
							</div>
							<span class="driver-rating">★ {dispatchedDriver.rating.toFixed(2)}</span>
						</div>
					{:else}
						<div class="driver-vehicle">Evaluating {candidateDrivers.length} nearby Los Angeles drivers…</div>
					{/if}

					<div class="eta-strip" data-testid="driver-live-eta">
						<div>
							<div
								class={[
									'eta-phase',
									(dispatchPhase === 'IN_TRANSIT_TO_DROPOFF' || dispatchPhase === 'COMPLETED') &&
										'eco'
								]}
							>
								{dispatchStatusLabel}
							</div>
							<div class="eta-sub">
								{#if dispatchPhase === 'EN_ROUTE_TO_PICKUP'}
									{formatDistanceMiles(liveRemainingMeters)} to pickup
								{:else if dispatchPhase === 'ARRIVED_AT_PICKUP'}
									Boarding passenger at {pickupPlace?.displayName ?? 'pickup'}
								{:else if dispatchPhase === 'IN_TRANSIT_TO_DROPOFF'}
									{formatDistanceMiles(liveRemainingMeters)} to {dropoffPlace?.displayName ?? 'drop-off'}
								{:else if dispatchPhase === 'COMPLETED'}
									Trip completed safely in Los Angeles
								{:else}
									Closest driver ready via Route Matrix
								{/if}
							</div>
						</div>
						<div class="eta-countdown">
							{#if dispatchPhase === 'COMPLETED'}
								Arrived
							{:else if dispatchPhase === 'ARRIVED_AT_PICKUP'}
								0 min
							{:else if liveEtaSeconds > 0}
								{formatDuration(liveEtaSeconds)}
							{:else}
								—
							{/if}
						</div>
					</div>

					<div class="progress-track" aria-hidden="true">
						<div class="progress-fill" style="width: {Math.round(legProgress * 100)}%"></div>
					</div>

					<div class="dispatch-actions">
						<button
							type="button"
							class="btn-primary"
							data-testid="dispatch-driver-btn"
							onclick={() => dispatchClosestDriver()}
							disabled={!pickupPlace || !dropoffPlace || isComputingRoutes}
						>
							{dispatchPhase === 'IDLE' ? 'Dispatch Closest Driver' : 'Re-dispatch Closest Driver'}
						</button>

						<button
							type="button"
							class="btn-secondary"
							data-testid="toggle-simulation-btn"
							onclick={toggleSimulation}
							disabled={!dispatchedDriver}
						>
							{#if dispatchPhase === 'COMPLETED'}
								Replay
							{:else if simulationRunning}
								Pause
							{:else}
								Resume
							{/if}
						</button>
					</div>
				</div>
			</section>
		</aside>

		<section class="map-pane" aria-label="Interactive Los Angeles rideshare map">
			<div class="map-canvas" data-testid="rideshare-map" bind:this={mapEl}></div>

			{#if apiKeyMissing}
				<div class="notice-banner map-overlay-notice">
					Interactive Google Map waiting for <code>PUBLIC_GOOGLE_MAPS_API_KEY</code> in
					<code>.env</code>.
				</div>
			{/if}

			<div class="map-legend" data-testid="map-route-legend">
				<span class="legend-item">
					<span class="legend-line fastest"></span>
					Fastest Route
				</span>
				<span class="legend-item">
					<span class="legend-line eco"></span>
					Eco Route
				</span>
				<span class="legend-item">
					<span class="legend-line approach"></span>
					Driver Approach
				</span>
				<span class="legend-item">
					<span class="legend-badge pickup">P</span>
					Pickup
				</span>
				<span class="legend-item">
					<span class="legend-badge dropoff">D</span>
					Drop-off
				</span>
				<span class="legend-item">
					<span class="legend-badge driver">▲</span>
					Live Driver
				</span>
			</div>
		</section>
	</main>
</div>
