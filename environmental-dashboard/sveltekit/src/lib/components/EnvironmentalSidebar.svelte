<script lang="ts">
  import {
    AlertTriangle,
    CloudSun,
    Flower2,
    MapPin,
    Sun,
    Wind
  } from '@lucide/svelte';
  import type {
    AirQualityResponse,
    PollenForecastResponse,
    SelectedLocation,
    SolarBuildingInsightsResponse,
    UnitsSystem,
    WeatherCurrentResponse,
    WeatherForecastResponse
  } from '#lib/types/environmental';
  import {
    formatAqiColor,
    formatArea,
    formatCoords,
    formatForecastDayName,
    formatHealthGroupLabel,
    formatNumber,
    formatPollenColor,
    formatTemp,
    formatWind,
    getPrimaryAqiIndex
  } from '#lib/utils/formatters';

  interface Props {
    location: SelectedLocation;
    units: UnitsSystem;
    loading: boolean;
    weatherCurrent: WeatherCurrentResponse | null;
    weatherForecast: WeatherForecastResponse | null;
    weatherError: string | null;
    airQuality: AirQualityResponse | null;
    airQualityError: string | null;
    pollen: PollenForecastResponse | null;
    pollenError: string | null;
    solar: SolarBuildingInsightsResponse | null;
    solarError: string | null;
  }

  let {
    location,
    units,
    loading,
    weatherCurrent,
    weatherForecast,
    weatherError,
    airQuality,
    airQualityError,
    pollen,
    pollenError,
    solar,
    solarError
  }: Props = $props();

  let primaryAqi = $derived(getPrimaryAqiIndex(airQuality));
  let todayPollen = $derived(pollen?.dailyInfo?.[0] ?? null);
  let activePlants = $derived(
    (todayPollen?.plantInfo ?? []).filter((plant) => plant.inSeason || plant.indexInfo)
  );
  let healthRecommendations = $derived(
    Object.entries(airQuality?.healthRecommendations ?? {}).filter(([, text]) => Boolean(text))
  );

  let solarCapacityKw = $derived.by(() => {
    const panels = solar?.solarPotential?.maxArrayPanelsCount;
    const watts = solar?.solarPotential?.panelCapacityWatts;
    if (typeof panels !== 'number' || typeof watts !== 'number') return null;
    return (panels * watts) / 1000;
  });

  let bestSolarConfig = $derived.by(() => {
    const configs = solar?.solarPotential?.solarPanelConfigs;
    if (!configs?.length) return null;
    return configs[configs.length - 1];
  });

  let annualCo2Kg = $derived.by(() => {
    const kwh = bestSolarConfig?.yearlyEnergyDcKwh;
    const factor = solar?.solarPotential?.carbonOffsetFactorKgPerMwh;
    if (typeof kwh !== 'number' || typeof factor !== 'number') return null;
    return (kwh / 1000) * factor;
  });
</script>

<aside class="environmental-sidebar" data-testid="environmental-sidebar">
  <!-- Selected Location Summary -->
  <section class="card" data-testid="selected-location-card">
    <div class="card-header">
      <div class="card-title-row">
        <span class="card-icon" style="background: #ccfbf1; color: #0f766e;">
          <MapPin size={15} />
        </span>
        <h2 class="card-title">Inspection Target</h2>
      </div>
      <span class="badge">
        {location.source === 'seed'
          ? 'Phoenix Seed'
          : location.source === 'autocomplete'
            ? 'Place Search'
            : 'Map Click'}
      </span>
    </div>

    <div style="font-size: 0.98rem; font-weight: 700; color: #0f172a; margin-bottom: 3px;">
      {location.name}
    </div>
    <div style="font-size: 0.8rem; color: #475569; line-height: 1.4; margin-bottom: 8px;">
      {location.formattedAddress}
    </div>
    <div
      style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 8px; border-top: 1px solid #e2e8f0; font-size: 0.74rem; color: #64748b;"
    >
      <span style="font-variant-numeric: tabular-nums;">
        Coords: <strong style="color: #0f172a;">{formatCoords(location.lat, location.lng)}</strong>
      </span>
      <span>Click any rooftop on map</span>
    </div>
  </section>

  <!-- Weather Current & 5-Day Forecast -->
  <section class="card" data-testid="weather-card">
    <div class="card-header">
      <div class="card-title-row">
        <span class="card-icon" style="background: #e0f2fe; color: #0284c7;">
          <CloudSun size={15} />
        </span>
        <h2 class="card-title">Weather & 5-Day Forecast</h2>
      </div>
      {#if weatherCurrent?.timeZone?.id}
        <span class="badge">{weatherCurrent.timeZone.id}</span>
      {/if}
    </div>

    {#if loading && !weatherCurrent}
      <div style="display: flex; flex-direction: column; gap: 8px;">
        <div class="skeleton-line" style="width: 60%;"></div>
        <div class="skeleton-line" style="width: 90%;"></div>
      </div>
    {:else if weatherError}
      <div class="status-banner warning">{weatherError}</div>
    {:else if weatherCurrent}
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
        <div style="display: flex; align-items: center; gap: 10px;">
          {#if weatherCurrent.weatherCondition?.iconBaseUri}
            <img
              src={`${weatherCurrent.weatherCondition.iconBaseUri}.svg`}
              alt={weatherCurrent.weatherCondition.description?.text ?? 'Weather condition'}
              width="40"
              height="40"
            />
          {/if}
          <div>
            <div style="font-size: 1.65rem; font-weight: 700; line-height: 1.05; color: #0f172a;">
              {formatTemp(weatherCurrent.temperature)}
            </div>
            <div style="font-size: 0.8rem; color: #475569;">
              {weatherCurrent.weatherCondition?.description?.text ?? 'Current conditions'}
            </div>
          </div>
        </div>
        <div style="text-align: right; font-size: 0.78rem; color: #475569;">
          <div>Feels like <strong style="color: #0f172a;">{formatTemp(weatherCurrent.feelsLikeTemperature)}</strong></div>
          <div>Cloud cover <strong style="color: #0f172a;">{weatherCurrent.cloudCover ?? 0}%</strong></div>
        </div>
      </div>

      <div class="metric-grid">
        <div class="metric-tile">
          <div class="metric-label">Humidity</div>
          <div class="metric-value">{weatherCurrent.relativeHumidity ?? '—'}%</div>
        </div>
        <div class="metric-tile">
          <div class="metric-label">UV Index</div>
          <div class="metric-value">{weatherCurrent.uvIndex ?? '—'}</div>
        </div>
        <div class="metric-tile">
          <div class="metric-label">Wind</div>
          <div class="metric-value">{formatWind(weatherCurrent.wind)}</div>
        </div>
        <div class="metric-tile">
          <div class="metric-label">Precipitation</div>
          <div class="metric-value">
            {weatherCurrent.precipitation?.probability?.percent ?? 0}%
          </div>
        </div>
      </div>

      {#if weatherForecast?.forecastDays?.length}
        <div class="forecast-strip" data-testid="weather-forecast-list">
          {#each weatherForecast.forecastDays.slice(0, 5) as day, i (`${day.displayDate?.year}-${day.displayDate?.month}-${day.displayDate?.day}-${i}`)}
            <div class="forecast-day">
              <span class="forecast-day-name">{formatForecastDayName(day.displayDate)}</span>
              {#if day.daytimeForecast?.weatherCondition?.iconBaseUri}
                <img
                  src={`${day.daytimeForecast.weatherCondition.iconBaseUri}.svg`}
                  alt={day.daytimeForecast.weatherCondition.description?.text ?? 'Forecast'}
                  width="24"
                  height="24"
                />
              {/if}
              <span class="forecast-temps">
                {formatTemp(day.maxTemperature)}
                <span class="forecast-low">/{formatTemp(day.minTemperature)}</span>
              </span>
            </div>
          {/each}
        </div>
      {/if}
    {:else}
      <div class="status-banner muted">No weather telemetry loaded yet.</div>
    {/if}
  </section>

  <!-- Air Quality Card -->
  <section class="card" data-testid="air-quality-card">
    <div class="card-header">
      <div class="card-title-row">
        <span class="card-icon" style="background: #dcfce7; color: #15803d;">
          <Wind size={15} />
        </span>
        <h2 class="card-title">Air Quality Index</h2>
      </div>
      {#if primaryAqi}
        <span
          class="badge"
          style={`background: ${formatAqiColor(primaryAqi.color)}; color: #0f172a;`}
        >
          {primaryAqi.displayName}: {primaryAqi.aqiDisplay ?? primaryAqi.aqi ?? '—'}
        </span>
      {/if}
    </div>

    {#if loading && !airQuality}
      <div style="display: flex; flex-direction: column; gap: 8px;">
        <div class="skeleton-line" style="width: 75%;"></div>
        <div class="skeleton-line" style="width: 55%;"></div>
      </div>
    {:else if airQualityError}
      <div class="status-banner warning">{airQualityError}</div>
    {:else if airQuality}
      <div style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 10px;">
        <div>
          <div style="font-size: 0.92rem; font-weight: 700; color: #0f172a;">
            {primaryAqi?.category ?? 'Air quality measured'}
          </div>
          {#if primaryAqi?.dominantPollutant}
            <div style="font-size: 0.76rem; color: #475569;">
              Dominant pollutant: <strong style="text-transform: uppercase;">{primaryAqi.dominantPollutant}</strong>
            </div>
          {/if}
        </div>
        {#if airQuality.regionCode}
          <span class="badge">Region: {airQuality.regionCode.toUpperCase()}</span>
        {/if}
      </div>

      {#if airQuality.pollutants?.length}
        <div class="metric-grid-3" style="margin-bottom: 10px;">
          {#each airQuality.pollutants.slice(0, 6) as pollutant (pollutant.code)}
            <div class="metric-tile" title={pollutant.additionalInfo?.sources ?? pollutant.fullName}>
              <div class="metric-label">{pollutant.displayName}</div>
              <div class="metric-value" style="font-size: 0.85rem;">
                {pollutant.concentration ? formatNumber(pollutant.concentration.value, 1) : '—'}
              </div>
              <div class="metric-sub">
                {pollutant.concentration?.units === 'MICROGRAMS_PER_CUBIC_METER' ? 'µg/m³' : 'ppb'}
              </div>
            </div>
          {/each}
        </div>
      {/if}

      {#if healthRecommendations.length}
        <div style="display: flex; flex-direction: column; gap: 6px;">
          {#each healthRecommendations.slice(0, 2) as [group, advice] (group)}
            <div class="status-banner muted" style="padding: 8px 10px; font-size: 0.76rem;">
              <strong style="color: #0f172a;">{formatHealthGroupLabel(group)}:</strong>
              {advice}
            </div>
          {/each}
        </div>
      {/if}
    {:else}
      <div class="status-banner muted">No air quality telemetry loaded yet.</div>
    {/if}
  </section>

  <!-- Pollen Card -->
  <section class="card" data-testid="pollen-card">
    <div class="card-header">
      <div class="card-title-row">
        <span class="card-icon" style="background: #fef3c7; color: #b45309;">
          <Flower2 size={15} />
        </span>
        <h2 class="card-title">Pollen & Allergens</h2>
      </div>
      {#if pollen?.regionCode}
        <span class="badge">UPI Scale 0–5</span>
      {/if}
    </div>

    {#if loading && !pollen}
      <div style="display: flex; flex-direction: column; gap: 8px;">
        <div class="skeleton-line" style="width: 70%;"></div>
        <div class="skeleton-line" style="width: 85%;"></div>
      </div>
    {:else if pollenError}
      <div class="status-banner warning">{pollenError}</div>
    {:else if todayPollen?.pollenTypeInfo?.length}
      <div class="metric-grid-3" style="margin-bottom: 10px;">
        {#each todayPollen.pollenTypeInfo as pollenType (pollenType.code)}
          <div class="metric-tile">
            <div class="metric-label">{pollenType.displayName}</div>
            <div class="metric-value" style="display: flex; align-items: center; gap: 5px;">
              <span
                style={`width: 8px; height: 8px; border-radius: 999px; background: ${formatPollenColor(pollenType.indexInfo?.color)}; display: inline-block;`}
              ></span>
              <span>{pollenType.indexInfo?.value ?? 0}/5</span>
            </div>
            <div class="metric-sub">
              {pollenType.indexInfo?.category ?? (pollenType.inSeason ? 'In season' : 'Low / Off')}
            </div>
          </div>
        {/each}
      </div>

      {#if activePlants.length}
        <div style="font-size: 0.75rem; color: #475569; margin-bottom: 8px;">
          <strong style="color: #0f172a;">Local species:</strong>
          {activePlants
            .slice(0, 4)
            .map((p) => `${p.displayName}${p.inSeason ? ' (In Season)' : ''}`)
            .join(' · ')}
        </div>
      {/if}

      {#if todayPollen.pollenTypeInfo.find((t) => t.healthRecommendations?.length)?.healthRecommendations?.[0]}
        <div class="status-banner muted" style="padding: 8px 10px; font-size: 0.76rem;">
          {todayPollen.pollenTypeInfo.find((t) => t.healthRecommendations?.length)?.healthRecommendations?.[0]}
        </div>
      {/if}
    {:else}
      <div class="status-banner muted">No pollen forecast data available for these coordinates.</div>
    {/if}
  </section>

  <!-- Rooftop Solar Potential Card -->
  <section class="card" data-testid="solar-card">
    <div class="card-header">
      <div class="card-title-row">
        <span class="card-icon" style="background: #ffedd5; color: #c2410c;">
          <Sun size={15} />
        </span>
        <h2 class="card-title">Rooftop Solar Potential</h2>
      </div>
      {#if solar?.covered && solar.imageryQuality}
        <span class="badge">{solar.imageryQuality} Imagery</span>
      {/if}
    </div>

    {#if loading && !solar}
      <div style="display: flex; flex-direction: column; gap: 8px;">
        <div class="skeleton-line" style="width: 65%;"></div>
        <div class="skeleton-line" style="width: 90%;"></div>
      </div>
    {:else if solarError}
      <div class="status-banner warning">{solarError}</div>
    {:else if solar && solar.covered === false}
      <div class="status-banner warning" data-testid="solar-non-coverage">
        <div style="display: flex; align-items: flex-start; gap: 8px;">
          <AlertTriangle size={16} style="flex-shrink: 0; margin-top: 2px;" />
          <div>
            <strong>No Building Solar Coverage</strong>
            <div style="margin-top: 2px;">
              {solar.message ??
                'No mapped building roof was found within 50m of this coordinate. Click directly on a building rooftop to inspect its solar array capacity.'}
            </div>
          </div>
        </div>
      </div>
    {:else if solar?.solarPotential}
      <div class="metric-grid">
        <div class="metric-tile">
          <div class="metric-label">Max Solar Panels</div>
          <div class="metric-value">
            {formatNumber(solar.solarPotential.maxArrayPanelsCount)} panels
          </div>
          <div class="metric-sub">
            {solarCapacityKw !== null ? `${formatNumber(solarCapacityKw, 1)} kW DC array` : '—'}
          </div>
        </div>

        <div class="metric-tile">
          <div class="metric-label">Annual Sunshine</div>
          <div class="metric-value">
            {formatNumber(solar.solarPotential.maxSunshineHoursPerYear)} hrs/yr
          </div>
          <div class="metric-sub">Peak rooftop exposure</div>
        </div>

        <div class="metric-tile">
          <div class="metric-label">Total Roof Area</div>
          <div class="metric-value">
            {formatArea(solar.solarPotential.wholeRoofStats?.areaMeters2, units)}
          </div>
          <div class="metric-sub">
            {bestSolarConfig
              ? `${formatNumber(bestSolarConfig.yearlyEnergyDcKwh)} kWh/yr max`
              : 'Whole roof footprint'}
          </div>
        </div>

        <div class="metric-tile">
          <div class="metric-label">Carbon Offset</div>
          <div class="metric-value">
            {formatNumber(solar.solarPotential.carbonOffsetFactorKgPerMwh)} kg/MWh
          </div>
          <div class="metric-sub">
            {annualCo2Kg !== null
              ? `~${formatNumber(annualCo2Kg / 1000, 1)} t CO₂/yr est.`
              : 'Grid displacement factor'}
          </div>
        </div>
      </div>
    {:else}
      <div class="status-banner muted">Select a building on the map to evaluate rooftop solar insights.</div>
    {/if}
  </section>
</aside>
