<script lang="ts">
	import { onMount } from 'svelte';
	import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
	import DiscoveryPanel from '#lib/components/DiscoveryPanel.svelte';
	import HeaderBar from '#lib/components/HeaderBar.svelte';
	import ItineraryPanel from '#lib/components/ItineraryPanel.svelte';
	import MapWorkspace from '#lib/components/MapWorkspace.svelte';
	import {
		computeDayRoute,
		fetchDestinationTimeZone,
		hasValidApiKey,
		loadGoogleMapsLibraries,
		searchDestinationPlaces,
		type LoadedMapsLibraries
	} from '#lib/maps.ts';
	import {
		DESTINATION_PRESETS,
		type DayId,
		type DestinationPreset,
		type DiscoveryCategory,
		type LatLngPoint,
		type PlaceItem,
		type RouteSummary,
		type TimeZoneInfo,
		type TravelModeChoice
	} from '#lib/types.ts';

	const initialPreset = DESTINATION_PRESETS[0]; // Tokyo

	let libs = $state<LoadedMapsLibraries | null>(null);
	let apiKeyMissing = $state(false);
	let initError = $state<string | null>(null);

	let activeDestinationName = $state(initialPreset.name);
	let selectedPresetId = $state(initialPreset.id);
	let destinationCenter = $state<LatLngPoint>({ ...initialPreset.center });
	let destinationZoom = $state(initialPreset.zoom);

	let timeZoneInfo = $state<TimeZoneInfo>({
		timeZoneId: 'Asia/Tokyo',
		timeZoneName: 'Japan Standard Time',
		rawOffsetSeconds: 9 * 3600,
		dstOffsetSeconds: 0,
		totalOffsetMinutes: 540,
		source: 'local-fallback'
	});

	let activeDay = $state<DayId>('day1');
	let travelMode = $state<TravelModeChoice>('DRIVE');
	let day1Stops = $state<PlaceItem[]>([]);
	let day2Stops = $state<PlaceItem[]>([]);

	let routeSummary = $state<RouteSummary | null>(null);
	let isComputingRoute = $state(false);

	let activeCategory = $state<DiscoveryCategory>('attractions');
	let discoveryCache = $state<Record<DiscoveryCategory, PlaceItem[]>>({
		attractions: [],
		restaurants: [],
		hotels: []
	});
	let isLoadingDiscovery = $state(false);
	let discoveryError = $state<string | null>(null);

	let inspectedPlace = $state<PlaceItem | null>(null);

	let destinationLoadSeq = 0;
	let routeLoadSeq = 0;

	const activeStops = $derived(activeDay === 'day1' ? day1Stops : day2Stops);
	const currentCategoryPlaces = $derived(discoveryCache[activeCategory]);
	const day1Ids = $derived(new Set(day1Stops.map((s) => s.id)));
	const day2Ids = $derived(new Set(day2Stops.map((s) => s.id)));

	async function refreshRoute(
		day: DayId,
		stops: PlaceItem[],
		mode: TravelModeChoice,
		optimize = false
	): Promise<void> {
		if (!libs) return;
		const seq = ++routeLoadSeq;

		if (stops.length < 2) {
			routeSummary = null;
			isComputingRoute = false;
			return;
		}

		isComputingRoute = true;
		try {
			const summary = await computeDayRoute(libs.routes, day, stops, mode, optimize);
			if (seq !== routeLoadSeq) return;

			if (
				optimize &&
				summary?.optimizedOrderApplied &&
				summary.optimizedIntermediateIndices.length === stops.length - 2
			) {
				const reorderedIntermediates = summary.optimizedIntermediateIndices.map(
					(idx) => stops[1 + idx]
				);
				const nextStops = [stops[0], ...reorderedIntermediates, stops[stops.length - 1]];
				if (day === 'day1') {
					day1Stops = nextStops;
				} else {
					day2Stops = nextStops;
				}
			}

			routeSummary = summary;
		} catch (err) {
			if (seq !== routeLoadSeq) return;
			routeSummary = {
				day,
				travelMode: mode,
				distanceMeters: 0,
				durationMillis: 0,
				path: [],
				legs: [],
				optimizedOrderApplied: false,
				optimizedIntermediateIndices: [],
				notice: err instanceof Error ? err.message : 'Unable to compute route.'
			};
		} finally {
			if (seq === routeLoadSeq) {
				isComputingRoute = false;
			}
		}
	}

	function seedItineraryFromLivePlaces(
		attractions: PlaceItem[],
		restaurants: PlaceItem[],
		hotels: PlaceItem[]
	): void {
		const usedDay1 = new Set<string>();
		const d1: PlaceItem[] = [];

		for (const item of attractions.slice(0, 3)) {
			if (!usedDay1.has(item.id)) {
				usedDay1.add(item.id);
				d1.push(item);
			}
		}
		if (restaurants[0] && !usedDay1.has(restaurants[0].id)) {
			usedDay1.add(restaurants[0].id);
			d1.push(restaurants[0]);
		}

		const usedDay2 = new Set<string>();
		const d2: PlaceItem[] = [];

		if (hotels[0]) {
			usedDay2.add(hotels[0].id);
			d2.push(hotels[0]);
		}
		for (const item of attractions.slice(3, 5)) {
			if (!usedDay2.has(item.id)) {
				usedDay2.add(item.id);
				d2.push(item);
			}
		}
		if (restaurants[1] && !usedDay2.has(restaurants[1].id)) {
			usedDay2.add(restaurants[1].id);
			d2.push(restaurants[1]);
		} else if (attractions[5] && !usedDay2.has(attractions[5].id)) {
			usedDay2.add(attractions[5].id);
			d2.push(attractions[5]);
		}

		day1Stops = d1;
		day2Stops = d2;
		inspectedPlace = d1[0] ?? hotels[0] ?? attractions[0] ?? null;
	}

	async function loadDestination(options: {
		name: string;
		center: LatLngPoint;
		zoom: number;
		presetId: string;
		utcOffsetMinutes?: number | null;
	}): Promise<void> {
		if (!libs) return;
		const seq = ++destinationLoadSeq;

		activeDestinationName = options.name;
		selectedPresetId = options.presetId;
		destinationCenter = { ...options.center };
		destinationZoom = options.zoom;
		isLoadingDiscovery = true;
		discoveryError = null;
		routeSummary = null;

		try {
			const [attractions, restaurants, hotels] = await Promise.all([
				searchDestinationPlaces(libs.places, options.name, options.center, 'attractions'),
				searchDestinationPlaces(libs.places, options.name, options.center, 'restaurants'),
				searchDestinationPlaces(libs.places, options.name, options.center, 'hotels')
			]);

			if (seq !== destinationLoadSeq) return;

			discoveryCache = {
				attractions,
				restaurants,
				hotels
			};

			const inferredOffset =
				options.utcOffsetMinutes ??
				attractions[0]?.utcOffsetMinutes ??
				hotels[0]?.utcOffsetMinutes ??
				restaurants[0]?.utcOffsetMinutes ??
				null;

			const tz = await fetchDestinationTimeZone(options.center, inferredOffset);
			if (seq !== destinationLoadSeq) return;
			timeZoneInfo = tz;

			seedItineraryFromLivePlaces(attractions, restaurants, hotels);
			const initialActive = activeDay === 'day1' ? day1Stops : day2Stops;
			await refreshRoute(activeDay, initialActive, travelMode, false);
		} catch (err) {
			if (seq !== destinationLoadSeq) return;
			discoveryError =
				err instanceof Error
					? err.message
					: 'Failed to load Places API (New) results for this destination.';
		} finally {
			if (seq === destinationLoadSeq) {
				isLoadingDiscovery = false;
			}
		}
	}

	onMount(() => {
		const apiKey = PUBLIC_GOOGLE_MAPS_API_KEY;
		if (!hasValidApiKey(apiKey)) {
			apiKeyMissing = true;
			return;
		}

		void loadGoogleMapsLibraries(apiKey!)
			.then((loaded) => {
				libs = loaded;
				return loadDestination({
					name: initialPreset.name,
					center: initialPreset.center,
					zoom: initialPreset.zoom,
					presetId: initialPreset.id
				});
			})
			.catch((err) => {
				initError =
					err instanceof Error ? err.message : 'Unable to initialize Google Maps Platform SDK.';
			});
	});

	function handleSelectPreset(preset: DestinationPreset) {
		void loadDestination({
			name: preset.name,
			center: preset.center,
			zoom: preset.zoom,
			presetId: preset.id
		});
	}

	function handleSelectAutocompletePlace(payload: {
		name: string;
		center: LatLngPoint;
		utcOffsetMinutes: number | null;
		viewport: google.maps.LatLngBounds | null;
	}) {
		const matchedPreset = DESTINATION_PRESETS.find(
			(p) => p.name.toLowerCase() === payload.name.toLowerCase()
		);
		void loadDestination({
			name: payload.name,
			center: payload.center,
			zoom: matchedPreset?.zoom ?? 13,
			presetId: matchedPreset?.id ?? 'custom',
			utcOffsetMinutes: payload.utcOffsetMinutes
		});
	}

	function handleSelectDay(day: DayId) {
		if (activeDay === day) return;
		activeDay = day;
		const nextStops = day === 'day1' ? day1Stops : day2Stops;
		if (nextStops[0]) {
			inspectedPlace = nextStops[0];
		}
		void refreshRoute(day, nextStops, travelMode, false);
	}

	function handleChangeTravelMode(mode: TravelModeChoice) {
		travelMode = mode;
		void refreshRoute(activeDay, activeStops, mode, false);
	}

	function handleOptimizeRoute() {
		void refreshRoute(activeDay, activeStops, travelMode, true);
	}

	function handleAddToDay(place: PlaceItem, day: DayId) {
		const current = day === 'day1' ? day1Stops : day2Stops;
		if (current.some((item) => item.id === place.id)) {
			inspectedPlace = place;
			if (activeDay !== day) {
				activeDay = day;
				void refreshRoute(day, current, travelMode, false);
			}
			return;
		}

		const updated = [...current, place];
		if (day === 'day1') {
			day1Stops = updated;
		} else {
			day2Stops = updated;
		}
		activeDay = day;
		inspectedPlace = place;
		void refreshRoute(day, updated, travelMode, false);
	}

	function handleRemoveStop(placeId: string) {
		const updated = activeStops.filter((s) => s.id !== placeId);
		if (activeDay === 'day1') {
			day1Stops = updated;
		} else {
			day2Stops = updated;
		}
		if (inspectedPlace?.id === placeId) {
			inspectedPlace = updated[0] ?? null;
		}
		void refreshRoute(activeDay, updated, travelMode, false);
	}

	function handleMoveStop(index: number, direction: -1 | 1) {
		const targetIndex = index + direction;
		if (targetIndex < 0 || targetIndex >= activeStops.length) return;
		const copy = [...activeStops];
		const [moved] = copy.splice(index, 1);
		copy.splice(targetIndex, 0, moved);
		if (activeDay === 'day1') {
			day1Stops = copy;
		} else {
			day2Stops = copy;
		}
		void refreshRoute(activeDay, copy, travelMode, false);
	}

	function handleInspectPlace(place: PlaceItem) {
		inspectedPlace = place;
	}
</script>

<div class="app-shell">
	<HeaderBar
		placesLib={libs?.places ?? null}
		{activeDestinationName}
		{selectedPresetId}
		{timeZoneInfo}
		onSelectPreset={handleSelectPreset}
		onSelectAutocompletePlace={handleSelectAutocompletePlace}
	/>

	<main class="split-workspace">
		<aside class="left-sidebar" aria-label="Itinerary and place discovery">
			<ItineraryPanel
				{activeDay}
				{day1Stops}
				{day2Stops}
				{travelMode}
				{routeSummary}
				{isComputingRoute}
				selectedPlaceId={inspectedPlace?.id ?? null}
				onSelectDay={handleSelectDay}
				onChangeTravelMode={handleChangeTravelMode}
				onOptimizeRoute={handleOptimizeRoute}
				onMoveStop={handleMoveStop}
				onRemoveStop={handleRemoveStop}
				onInspectStop={handleInspectPlace}
			/>

			<DiscoveryPanel
				{activeCategory}
				places={currentCategoryPlaces}
				isLoading={isLoadingDiscovery}
				errorMessage={discoveryError}
				{day1Ids}
				{day2Ids}
				selectedPlaceId={inspectedPlace?.id ?? null}
				onSelectCategory={(cat) => (activeCategory = cat)}
				onAddToDay={handleAddToDay}
				onInspectStreetView={handleInspectPlace}
			/>
		</aside>

		<MapWorkspace
			{libs}
			{activeDay}
			{activeStops}
			discoveryPlaces={currentCategoryPlaces}
			{routeSummary}
			{destinationCenter}
			{destinationZoom}
			{inspectedPlace}
			{apiKeyMissing}
			{initError}
			onSelectPlace={handleInspectPlace}
		/>
	</main>
</div>

<style>
	.app-shell {
		height: 100vh;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		background: #f8fafc;
	}

	.split-workspace {
		flex: 1;
		min-height: 0;
		display: flex;
		overflow: hidden;
	}

	.left-sidebar {
		width: 420px;
		flex-shrink: 0;
		min-height: 0;
		overflow-y: auto;
		border-right: 1px solid #e2e8f0;
		background: #ffffff;
	}

	@media (max-width: 960px) {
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
			border-right: none;
			border-bottom: 1px solid #e2e8f0;
			overflow-y: visible;
		}
	}
</style>
