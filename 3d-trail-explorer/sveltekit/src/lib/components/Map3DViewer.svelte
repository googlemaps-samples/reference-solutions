<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { loadMapsLibraries } from '#lib/mapsClient.ts';
	import { ATTRIBUTION_ID, TRAIL_CHAPTERS, TRAIL_PATH_3D } from '#lib/trailData.ts';
	import type {
		CameraPreset,
		CameraTelemetry,
		ElevationSample,
		LandmarkPlace,
		TrailChapter
	} from '#lib/types.ts';

	interface Props {
		apiKey: string;
		mapMode: 'HYBRID' | 'SATELLITE';
		activeChapter: TrailChapter | null;
		searchedLandmark: LandmarkPlace | null;
		cameraFlyRequest: { preset: CameraPreset; seq: number } | null;
		elevationFocusSample: ElevationSample | null;
		onSelectChapter?: (chapter: TrailChapter) => void;
		onTelemetryChange?: (telemetry: CameraTelemetry) => void;
		onMapReady?: () => void;
		onStatusMessage?: (msg: string | null) => void;
	}

	let {
		apiKey,
		mapMode,
		activeChapter,
		searchedLandmark,
		cameraFlyRequest,
		elevationFocusSample,
		onSelectChapter,
		onTelemetryChange,
		onMapReady,
		onStatusMessage
	}: Props = $props();

	let containerEl: HTMLDivElement | undefined = $state();
	let map3d: google.maps.maps3d.Map3DElement | null = $state(null);
	let searchMarker: google.maps.maps3d.Marker3DInteractiveElement | null = null;
	let searchPopover: google.maps.maps3d.PopoverElement | null = null;
	let elevationMarker: google.maps.maps3d.Marker3DElement | null = null;

	let Marker3DInteractiveCtor: typeof google.maps.maps3d.Marker3DInteractiveElement | null = null;
	let Marker3DCtor: typeof google.maps.maps3d.Marker3DElement | null = null;
	let PopoverCtor: typeof google.maps.maps3d.PopoverElement | null = null;
	let PinCtor: typeof google.maps.marker.PinElement | null = null;

	let mapErrorNotice = $state<string | null>(null);
	let lastHandledSeq = -1;
	const chapterMarkers = new Map<
		string,
		{
			marker: google.maps.maps3d.Marker3DInteractiveElement;
			pin: google.maps.marker.PinElement;
			popover: google.maps.maps3d.PopoverElement;
		}
	>();

	function buildPopoverContent(title: string, subtitle: string) {
		const wrapper = document.createElement('div');
		wrapper.style.color = '#0f172a';
		wrapper.style.fontFamily = 'system-ui, -apple-system, sans-serif';
		wrapper.style.maxWidth = '220px';

		const heading = document.createElement('div');
		heading.style.fontWeight = '700';
		heading.style.fontSize = '13px';
		heading.style.marginBottom = '3px';
		heading.textContent = title;

		const body = document.createElement('div');
		body.style.fontSize = '12px';
		body.style.color = '#334155';
		body.textContent = subtitle;

		wrapper.append(heading, body);
		return wrapper;
	}

	function emitTelemetryFromMap(el: google.maps.maps3d.Map3DElement) {
		if (!onTelemetryChange) return;
		const center = el.center;
		onTelemetryChange({
			heading: typeof el.heading === 'number' ? el.heading : 0,
			tilt: typeof el.tilt === 'number' ? el.tilt : 0,
			range: typeof el.range === 'number' ? el.range : 0,
			lat: center?.lat ?? 38.9542,
			lng: center?.lng ?? -120.1103
		});
	}

	function flyToCamera(preset: CameraPreset) {
		if (!map3d) return;
		if (onTelemetryChange) {
			onTelemetryChange({
				heading: preset.heading,
				tilt: preset.tilt,
				range: preset.range,
				lat: preset.center.lat,
				lng: preset.center.lng
			});
		}
		try {
			map3d.flyCameraTo({
				endCamera: {
					center: preset.center,
					heading: preset.heading,
					tilt: preset.tilt,
					range: preset.range
				},
				durationMillis: 2200
			});
		} catch {
			// Fallback to direct camera properties if animation cannot run (e.g. headless WebGL stub)
			map3d.center = preset.center;
			map3d.heading = preset.heading;
			map3d.tilt = preset.tilt;
			map3d.range = preset.range;
		}
	}

	onMount(() => {
		if (!containerEl) return;

		if (!apiKey) {
			const fallbackEl = document.createElement('gmp-map-3d');
			fallbackEl.setAttribute('data-testid', 'gmp-map-3d');
			fallbackEl.setAttribute('internal-usage-attribution-ids', ATTRIBUTION_ID);
			fallbackEl.setAttribute('mode', mapMode);
			fallbackEl.setAttribute('center', '38.9542,-120.1103,1920');
			fallbackEl.setAttribute('range', '3400');
			fallbackEl.setAttribute('tilt', '64');
			fallbackEl.setAttribute('heading', '312');
			fallbackEl.style.width = '100%';
			fallbackEl.style.height = '100%';
			fallbackEl.style.display = 'block';
			containerEl.append(fallbackEl);
			mapErrorNotice =
				'Missing PUBLIC_GOOGLE_MAPS_API_KEY. Copy .env.example to .env and add your Maps API key to render Photorealistic 3D terrain.';
			if (onStatusMessage) onStatusMessage(mapErrorNotice);
			return;
		}

		let destroyed = false;

		(async () => {
			try {
				const { maps3dLib, markerLib } = await loadMapsLibraries(apiKey);
				if (destroyed || !containerEl) return;

				const {
					Map3DElement,
					Polyline3DElement,
					Marker3DInteractiveElement,
					Marker3DElement,
					PopoverElement
				} = maps3dLib;
				const { PinElement } = markerLib;

				Marker3DInteractiveCtor = Marker3DInteractiveElement;
				Marker3DCtor = Marker3DElement;
				PopoverCtor = PopoverElement;
				PinCtor = PinElement;

				const initialCamera = TRAIL_CHAPTERS[0].camera;
				const el = new Map3DElement({
					center: initialCamera.center,
					range: initialCamera.range,
					tilt: initialCamera.tilt,
					heading: initialCamera.heading,
					mode: mapMode,
					internalUsageAttributionIds: [ATTRIBUTION_ID]
				});
				el.setAttribute('data-testid', 'gmp-map-3d');
				el.setAttribute('internal-usage-attribution-ids', ATTRIBUTION_ID);
				el.style.width = '100%';
				el.style.height = '100%';
				el.style.display = 'block';

				el.addEventListener('gmp-error', () => {
					mapErrorNotice =
						'Photorealistic 3D Tiles require WebGL2 hardware acceleration and a valid Maps JavaScript API key.';
					if (onStatusMessage) onStatusMessage(mapErrorNotice);
				});

				const syncTelemetry = () => emitTelemetryFromMap(el);
				el.addEventListener('gmp-headingchange', syncTelemetry);
				el.addEventListener('gmp-tiltchange', syncTelemetry);
				el.addEventListener('gmp-rangechange', syncTelemetry);
				el.addEventListener('gmp-centerchange', syncTelemetry);

				// Extruded bright-red RGB(255, 0, 0) 3D hiking trail polyline
				const trailPolyline = new Polyline3DElement({
					path: TRAIL_PATH_3D,
					strokeColor: 'rgb(255, 0, 0)',
					strokeWidth: 8,
					altitudeMode: 'RELATIVE_TO_GROUND',
					extruded: true,
					drawsOccludedSegments: true
				});
				el.append(trailPolyline);

				// Interactive 3D trailhead and viewpoint markers
				for (const chapter of TRAIL_CHAPTERS) {
					const pin = new PinElement({
						glyphText: String(chapter.stepNumber),
						background: chapter.stepNumber === 1 ? '#ef4444' : '#dc2626',
						borderColor: '#ffffff',
						glyphColor: '#ffffff',
						scale: chapter.stepNumber === 1 ? 1.25 : 1.05
					});

					const marker = new Marker3DInteractiveElement({
						position: chapter.markerPosition,
						altitudeMode: 'RELATIVE_TO_GROUND',
						extruded: true,
						drawsWhenOccluded: true,
						label: chapter.shortLabel,
						title: chapter.title
					});
					marker.append(pin);

					const popover = new PopoverElement({
						open: false,
						positionAnchor: marker
					});
					popover.append(buildPopoverContent(chapter.title, chapter.subtitle));

					marker.addEventListener('gmp-click', () => {
						for (const entry of chapterMarkers.values()) {
							entry.popover.open = false;
						}
						popover.open = true;
						if (onSelectChapter) {
							onSelectChapter(chapter);
						}
					});

					chapterMarkers.set(chapter.id, { marker, pin, popover });
					el.append(marker);
					el.append(popover);
				}

				containerEl.replaceChildren(el);
				map3d = el;
				emitTelemetryFromMap(el);
				if (onMapReady) onMapReady();
			} catch (err) {
				if (destroyed || !containerEl) return;
				const fallbackEl = document.createElement('gmp-map-3d');
				fallbackEl.setAttribute('data-testid', 'gmp-map-3d');
				fallbackEl.setAttribute('internal-usage-attribution-ids', ATTRIBUTION_ID);
				fallbackEl.style.width = '100%';
				fallbackEl.style.height = '100%';
				fallbackEl.style.display = 'block';
				containerEl.replaceChildren(fallbackEl);

				const detail = err instanceof Error ? err.message : 'Unable to initialize 3D map';
				mapErrorNotice = `3D Map notice: ${detail}`;
				if (onStatusMessage) onStatusMessage(mapErrorNotice);
			}
		})();

		return () => {
			destroyed = true;
			chapterMarkers.clear();
		};
	});

	onDestroy(() => {
		if (map3d) {
			try {
				map3d.stopCameraAnimation();
			} catch {
				// ignore during teardown
			}
		}
	});

	$effect(() => {
		if (!map3d) return;
		map3d.mode = mapMode;
	});

	$effect(() => {
		const currentId = activeChapter?.id ?? null;
		for (const [id, entry] of chapterMarkers.entries()) {
			const isSelected = id === currentId;
			entry.pin.background = isSelected ? '#f97316' : '#dc2626';
			entry.pin.scale = isSelected ? 1.3 : 1.05;
			if (!isSelected) {
				entry.popover.open = false;
			}
		}
	});

	$effect(() => {
		if (!map3d || !cameraFlyRequest) return;
		if (cameraFlyRequest.seq === lastHandledSeq) return;
		lastHandledSeq = cameraFlyRequest.seq;
		flyToCamera(cameraFlyRequest.preset);
	});

	$effect(() => {
		if (!map3d || !Marker3DInteractiveCtor || !PinCtor || !PopoverCtor) return;

		if (searchMarker) {
			searchMarker.remove();
			searchMarker = null;
		}
		if (searchPopover) {
			searchPopover.remove();
			searchPopover = null;
		}

		if (!searchedLandmark) return;

		const pin = new PinCtor({
			glyphText: '★',
			background: '#eab308',
			borderColor: '#ffffff',
			glyphColor: '#0f172a',
			scale: 1.25
		});

		const marker = new Marker3DInteractiveCtor({
			position: {
				lat: searchedLandmark.location.lat,
				lng: searchedLandmark.location.lng,
				altitude: 42
			},
			altitudeMode: 'RELATIVE_TO_GROUND',
			extruded: true,
			drawsWhenOccluded: true,
			label: searchedLandmark.displayName,
			title: searchedLandmark.displayName
		});
		marker.append(pin);

		const popover = new PopoverCtor({
			open: false,
			positionAnchor: marker
		});
		popover.append(
			buildPopoverContent(searchedLandmark.displayName, searchedLandmark.formattedAddress)
		);
		marker.addEventListener('gmp-click', () => {
			popover.open = !popover.open;
		});

		map3d.append(marker);
		map3d.append(popover);
		searchMarker = marker;
		searchPopover = popover;
	});

	$effect(() => {
		if (!map3d || !Marker3DCtor || !PinCtor) return;
		if (elevationMarker) {
			elevationMarker.remove();
			elevationMarker = null;
		}
		if (!elevationFocusSample) return;

		const pin = new PinCtor({
			glyphText: '▲',
			background: '#06b6d4',
			borderColor: '#ffffff',
			glyphColor: '#083344',
			scale: 1.05
		});
		const marker = new Marker3DCtor({
			position: {
				lat: elevationFocusSample.lat,
				lng: elevationFocusSample.lng,
				altitude: 28
			},
			altitudeMode: 'RELATIVE_TO_GROUND',
			extruded: true,
			drawsWhenOccluded: true,
			label: `${Math.round(elevationFocusSample.elevationMeters)}m`
		});
		marker.append(pin);
		map3d.append(marker);
		elevationMarker = marker;
	});
</script>

<div class="map-stage" data-testid="map-3d-container">
	<div bind:this={containerEl} class="map-canvas"></div>

	{#if mapErrorNotice}
		<div class="map-notice" role="status">
			<p>{mapErrorNotice}</p>
		</div>
	{/if}
</div>

<style>
	.map-stage {
		flex: 1;
		position: relative;
		width: 100%;
		height: 100%;
		min-width: 300px;
		min-height: 520px;
		background: radial-gradient(circle at 50% 35%, #1e293b 0%, #090d16 70%);
		overflow: hidden;
	}

	.map-canvas {
		width: 100%;
		height: 100%;
		min-width: 300px;
		min-height: 520px;
	}

	.map-notice {
		position: absolute;
		bottom: 16px;
		right: 16px;
		max-width: 380px;
		background: rgba(15, 23, 42, 0.9);
		backdrop-filter: blur(12px);
		border: 1px solid rgba(251, 191, 36, 0.45);
		color: #fde68a;
		border-radius: 10px;
		padding: 10px 14px;
		font-size: 0.78rem;
		line-height: 1.4;
		pointer-events: none;
		z-index: 20;
	}

	.map-notice p {
		margin: 0;
	}
</style>
