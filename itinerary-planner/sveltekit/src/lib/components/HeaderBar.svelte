<script lang="ts">
	import { onDestroy } from 'svelte';
	import { formatDestinationClock } from '#lib/maps.ts';
	import {
		DESTINATION_PRESETS,
		type DestinationPreset,
		type LatLngPoint,
		type TimeZoneInfo
	} from '#lib/types.ts';

	interface Props {
		placesLib: google.maps.PlacesLibrary | null;
		activeDestinationName: string;
		selectedPresetId: string;
		timeZoneInfo: TimeZoneInfo;
		onSelectPreset: (preset: DestinationPreset) => void;
		onSelectAutocompletePlace: (payload: {
			name: string;
			center: LatLngPoint;
			utcOffsetMinutes: number | null;
			viewport: google.maps.LatLngBounds | null;
		}) => void;
	}

	let {
		placesLib,
		activeDestinationName,
		selectedPresetId,
		timeZoneInfo,
		onSelectPreset,
		onSelectAutocompletePlace
	}: Props = $props();

	let autocompleteHost: HTMLDivElement | undefined = $state();
	let mountedAutocomplete: google.maps.places.PlaceAutocompleteElement | null = null;
	let nowMs = $state(Date.now());

	const clockTimer = setInterval(() => {
		nowMs = Date.now();
	}, 1000);

	onDestroy(() => {
		clearInterval(clockTimer);
		if (mountedAutocomplete) {
			mountedAutocomplete.remove();
			mountedAutocomplete = null;
		}
	});

	$effect(() => {
		if (!placesLib || !autocompleteHost || mountedAutocomplete) {
			return;
		}

		const { PlaceAutocompleteElement } = placesLib;
		const autocompleteEl = new PlaceAutocompleteElement({
			requestedLanguage: 'en'
		});
		autocompleteEl.setAttribute('placeholder', 'Search city or landmark...');
		autocompleteEl.style.width = '100%';
		autocompleteEl.style.colorScheme = 'light';

		autocompleteEl.addEventListener('gmp-select', async (evt: Event) => {
			const selectEvent = evt as google.maps.places.PlacePredictionSelectEvent;
			if (!selectEvent.placePrediction) return;

			const place = selectEvent.placePrediction.toPlace();
			await place.fetchFields({
				fields: [
					'id',
					'displayName',
					'formattedAddress',
					'location',
					'viewport',
					'utcOffsetMinutes'
				]
			});

			if (!place.location) return;
			onSelectAutocompletePlace({
				name: place.displayName ?? place.formattedAddress ?? 'Selected Destination',
				center: {
					lat: place.location.lat(),
					lng: place.location.lng()
				},
				utcOffsetMinutes: typeof place.utcOffsetMinutes === 'number' ? place.utcOffsetMinutes : null,
				viewport: place.viewport ?? null
			});
		});

		autocompleteHost.replaceChildren(autocompleteEl);
		mountedAutocomplete = autocompleteEl;
	});

	const formattedClock = $derived(formatDestinationClock(nowMs, timeZoneInfo));

	function handleQuickSelect(event: Event) {
		const target = event.currentTarget as HTMLSelectElement;
		const preset = DESTINATION_PRESETS.find((item) => item.id === target.value);
		if (preset) {
			onSelectPreset(preset);
		}
	}
</script>

<header class="app-header">
	<div class="brand">
		<div class="brand-badge" aria-hidden="true">✈</div>
		<div class="brand-copy">
			<h1>Trip Itinerary Planner</h1>
			<p>Hotels, Attractions &amp; Time Zone Hub · <span>{activeDestinationName}</span></p>
		</div>
	</div>

	<div class="header-controls">
		<div class="search-shell" data-testid="destination-search-input">
			<div class="autocomplete-host" bind:this={autocompleteHost}>
				<input
					type="text"
					class="fallback-search-input"
					placeholder="Search destination city or landmark..."
					aria-label="Search destination city or landmark"
					disabled
				/>
			</div>
		</div>

		<label class="quick-select-wrap">
			<span class="sr-only">Quick destination selector</span>
			<select
				class="quick-select"
				data-testid="destination-quick-select"
				value={selectedPresetId}
				onchange={handleQuickSelect}
			>
				{#each DESTINATION_PRESETS as preset (preset.id)}
					<option value={preset.id}>{preset.name}, {preset.country}</option>
				{/each}
				{#if selectedPresetId === 'custom'}
					<option value="custom">{activeDestinationName}</option>
				{/if}
			</select>
		</label>

		<div class="timezone-pill" data-testid="timezone-hub" aria-live="polite">
			<div class="tz-top">
				<span class="tz-dot" aria-hidden="true"></span>
				<strong class="tz-time">{formattedClock.timeText}</strong>
				<span class="tz-offset">{formattedClock.offsetText}</span>
			</div>
			<div class="tz-meta">
				<span>{formattedClock.dateText}</span>
				<span aria-hidden="true">·</span>
				<span class="tz-name" title={timeZoneInfo.timeZoneId || timeZoneInfo.timeZoneName}>
					{timeZoneInfo.timeZoneName}
				</span>
			</div>
		</div>
	</div>
</header>

<style>
	.app-header {
		height: 64px;
		min-height: 64px;
		padding: 0 18px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		background: #ffffff;
		border-bottom: 1px solid #e2e8f0;
		z-index: 20;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
		flex-shrink: 0;
	}

	.brand-badge {
		width: 36px;
		height: 36px;
		border-radius: 10px;
		background: linear-gradient(135deg, #0f766e, #115e59);
		color: #ffffff;
		display: grid;
		place-items: center;
		font-size: 16px;
		font-weight: 700;
		box-shadow: 0 2px 6px rgba(15, 118, 110, 0.25);
	}

	.brand-copy h1 {
		margin: 0;
		font-size: 15px;
		font-weight: 700;
		color: #0f172a;
		line-height: 1.2;
		letter-spacing: -0.01em;
	}

	.brand-copy p {
		margin: 2px 0 0;
		font-size: 12px;
		color: #64748b;
		line-height: 1.2;
		white-space: nowrap;
	}

	.brand-copy p span {
		color: #0f766e;
		font-weight: 600;
	}

	.header-controls {
		display: flex;
		align-items: center;
		gap: 10px;
		flex: 1;
		justify-content: flex-end;
		min-width: 0;
	}

	.search-shell {
		width: 300px;
		max-width: 100%;
		min-width: 180px;
	}

	.autocomplete-host {
		width: 100%;
		border: 1px solid #cbd5e1;
		border-radius: 10px;
		background: #f8fafc;
		overflow: visible;
		min-height: 38px;
		display: flex;
		align-items: center;
	}

	.fallback-search-input {
		width: 100%;
		height: 36px;
		border: none;
		background: transparent;
		padding: 0 12px;
		font-size: 13px;
		color: #64748b;
	}

	.quick-select {
		height: 38px;
		padding: 0 12px;
		border: 1px solid #cbd5e1;
		border-radius: 10px;
		background: #f8fafc;
		color: #0f172a;
		font-size: 13px;
		font-weight: 500;
		cursor: pointer;
	}

	.quick-select:focus-visible {
		outline: 2px solid #0f766e;
		outline-offset: 1px;
	}

	.timezone-pill {
		display: flex;
		flex-direction: column;
		justify-content: center;
		padding: 5px 12px;
		border-radius: 10px;
		background: #f0fdfa;
		border: 1px solid #99f6e4;
		min-width: 188px;
		flex-shrink: 0;
	}

	.tz-top {
		display: flex;
		align-items: center;
		gap: 6px;
		line-height: 1.2;
	}

	.tz-dot {
		width: 7px;
		height: 7px;
		border-radius: 999px;
		background: #0f766e;
		flex-shrink: 0;
	}

	.tz-time {
		font-size: 13px;
		font-weight: 700;
		color: #0f172a;
		font-variant-numeric: tabular-nums;
	}

	.tz-offset {
		margin-left: auto;
		font-size: 11px;
		font-weight: 700;
		color: #0f766e;
		background: #ccfbf1;
		padding: 1px 6px;
		border-radius: 999px;
	}

	.tz-meta {
		display: flex;
		align-items: center;
		gap: 5px;
		font-size: 11px;
		color: #475569;
		margin-top: 2px;
		white-space: nowrap;
	}

	.tz-name {
		max-width: 135px;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}

	@media (max-width: 960px) {
		.app-header {
			height: auto;
			padding: 12px 14px;
			flex-direction: column;
			align-items: stretch;
			gap: 10px;
		}

		.header-controls {
			flex-wrap: wrap;
			justify-content: flex-start;
		}

		.search-shell {
			flex: 1 1 220px;
			width: auto;
		}
	}
</style>
