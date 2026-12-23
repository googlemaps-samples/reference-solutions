<script lang="ts">
  import { Layers, MapPin, RotateCcw, Satellite, SunMedium } from '@lucide/svelte';
  import type { BaseMapType, SelectedLocation, UnitsSystem } from '#lib/types/environmental';
  import { formatCoords } from '#lib/utils/formatters';

  interface Props {
    location: SelectedLocation;
    units: UnitsSystem;
    aqiOverlayEnabled: boolean;
    mapType: BaseMapType;
    hasApiKey: boolean;
    autocompleteHost?: HTMLDivElement | null;
    onResetPhoenix: () => void;
    onToggleUnits: () => void;
    onToggleAqiLayer: () => void;
    onToggleMapType: () => void;
  }

  let {
    location,
    units,
    aqiOverlayEnabled,
    mapType,
    hasApiKey,
    autocompleteHost = $bindable(null),
    onResetPhoenix,
    onToggleUnits,
    onToggleAqiLayer,
    onToggleMapType
  }: Props = $props();
</script>

<header class="top-header">
  <div class="brand-group">
    <div class="brand-icon" aria-hidden="true">
      <SunMedium size={18} />
    </div>
    <div>
      <h1 class="brand-title">Phoenix EcoPulse</h1>
      <p class="brand-subtitle">Weather · AQI · Pollen · Solar</p>
    </div>
  </div>

  <div class="search-wrapper">
    <div
      class="autocomplete-host"
      data-testid="places-autocomplete-container"
      bind:this={autocompleteHost}
    >
      {#if !hasApiKey}
        <div class="autocomplete-fallback">Configure PUBLIC_GOOGLE_MAPS_API_KEY to enable Place Search</div>
      {/if}
    </div>
  </div>

  <div class="header-controls">
    <div class="location-pill" data-testid="active-location-badge" title={location.formattedAddress}>
      <MapPin size={13} />
      <span class="location-pill-text">{location.name}</span>
      <span class="location-pill-coords">{formatCoords(location.lat, location.lng)}</span>
    </div>

    <button
      type="button"
      class="ctrl-btn"
      data-testid="reset-phoenix-btn"
      onclick={onResetPhoenix}
      title="Reset to Phoenix City Hall"
    >
      <RotateCcw size={14} />
      <span>Phoenix</span>
    </button>

    <button
      type="button"
      class="ctrl-btn"
      data-testid="units-toggle-btn"
      onclick={onToggleUnits}
      aria-pressed={units === 'METRIC'}
      title="Toggle Imperial / Metric units"
    >
      <span>{units === 'IMPERIAL' ? '°F · Imperial' : '°C · Metric'}</span>
    </button>

    <button
      type="button"
      class={['ctrl-btn', aqiOverlayEnabled && 'active']}
      data-testid="aqi-layer-toggle"
      onclick={onToggleAqiLayer}
      aria-pressed={aqiOverlayEnabled}
      title="Toggle US AQI heatmap overlay"
    >
      <Layers size={14} />
      <span>AQI Layer</span>
    </button>

    <button
      type="button"
      class={['ctrl-btn', mapType === 'hybrid' && 'active']}
      data-testid="map-type-toggle"
      onclick={onToggleMapType}
      aria-pressed={mapType === 'hybrid'}
      title="Switch between Roadmap and Satellite Hybrid"
    >
      <Satellite size={14} />
      <span>{mapType === 'hybrid' ? 'Hybrid' : 'Roadmap'}</span>
    </button>
  </div>
</header>
