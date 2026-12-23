<script lang="ts">
  import { onMount } from 'svelte';
  import { PUBLIC_GOOGLE_MAPS_API_KEY } from '$app/env/public';
  import HeaderBar from '#lib/components/HeaderBar.svelte';
  import EnvironmentalSidebar from '#lib/components/EnvironmentalSidebar.svelte';
  import MapCanvas from '#lib/components/MapCanvas.svelte';
  import type {
    AirQualityResponse,
    BaseMapType,
    PlacesSearchTextResponse,
    PollenForecastResponse,
    SelectedLocation,
    SolarBuildingInsightsResponse,
    UnitsSystem,
    WeatherCurrentResponse,
    WeatherForecastResponse
  } from '#lib/types/environmental';

  const PHOENIX_SEED: SelectedLocation = {
    name: 'Phoenix City Hall',
    formattedAddress: '200 W Washington St, Phoenix, AZ 85003, USA',
    lat: 33.4484,
    lng: -112.074,
    source: 'seed'
  };

  let location = $state<SelectedLocation>({ ...PHOENIX_SEED });
  let units = $state<UnitsSystem>('IMPERIAL');
  let aqiOverlayEnabled = $state<boolean>(false);
  let mapType = $state<BaseMapType>('roadmap');
  let hasApiKey = $state<boolean>(false);
  let autocompleteHost = $state<HTMLDivElement | null>(null);

  let loading = $state<boolean>(false);
  let weatherCurrent = $state<WeatherCurrentResponse | null>(null);
  let weatherForecast = $state<WeatherForecastResponse | null>(null);
  let weatherError = $state<string | null>(null);

  let airQuality = $state<AirQualityResponse | null>(null);
  let airQualityError = $state<string | null>(null);

  let pollen = $state<PollenForecastResponse | null>(null);
  let pollenError = $state<string | null>(null);

  let solar = $state<SolarBuildingInsightsResponse | null>(null);
  let solarError = $state<string | null>(null);

  let activeRequestId = 0;

  async function fetchJsonSafe<T>(input: RequestInfo | URL, init?: RequestInit): Promise<{
    ok: boolean;
    data?: T;
    errorMessage?: string;
  }> {
    try {
      const response = await fetch(input, init);
      const data = (await response.json()) as T & { message?: string };
      if (!response.ok) {
        return {
          ok: false,
          errorMessage: data?.message ?? `Request failed with HTTP ${response.status}`
        };
      }
      return { ok: true, data };
    } catch (err) {
      return {
        ok: false,
        errorMessage: err instanceof Error ? err.message : 'Network error'
      };
    }
  }

  async function fetchWeatherOnly(lat: number, lng: number, activeUnits: UnitsSystem) {
    const reqId = ++activeRequestId;
    const [curRes, fcRes] = await Promise.all([
      fetchJsonSafe<WeatherCurrentResponse>(
        `/api/weather/current?lat=${lat}&lng=${lng}&unitsSystem=${activeUnits}`
      ),
      fetchJsonSafe<WeatherForecastResponse>(
        `/api/weather/forecast?lat=${lat}&lng=${lng}&unitsSystem=${activeUnits}`
      )
    ]);

    if (reqId !== activeRequestId) return;

    if (curRes.ok && curRes.data) {
      weatherCurrent = curRes.data;
      weatherError = null;
    } else {
      weatherError = curRes.errorMessage ?? 'Weather data unavailable.';
    }

    if (fcRes.ok && fcRes.data) {
      weatherForecast = fcRes.data;
    }
  }

  async function fetchEnvironmentalData(lat: number, lng: number, activeUnits: UnitsSystem) {
    if (!hasApiKey) {
      weatherError = 'Configure PUBLIC_GOOGLE_MAPS_API_KEY in .env to load live Weather data.';
      airQualityError = 'Configure PUBLIC_GOOGLE_MAPS_API_KEY in .env to load live AQI data.';
      pollenError = 'Configure PUBLIC_GOOGLE_MAPS_API_KEY in .env to load live Pollen data.';
      solarError = 'Configure PUBLIC_GOOGLE_MAPS_API_KEY in .env to load live Solar insights.';
      return;
    }

    const reqId = ++activeRequestId;
    loading = true;
    weatherError = null;
    airQualityError = null;
    pollenError = null;
    solarError = null;

    const [curRes, fcRes, aqRes, pollenRes, solarRes] = await Promise.all([
      fetchJsonSafe<WeatherCurrentResponse>(
        `/api/weather/current?lat=${lat}&lng=${lng}&unitsSystem=${activeUnits}`
      ),
      fetchJsonSafe<WeatherForecastResponse>(
        `/api/weather/forecast?lat=${lat}&lng=${lng}&unitsSystem=${activeUnits}`
      ),
      fetchJsonSafe<AirQualityResponse>('/api/air-quality/current', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat, lng })
      }),
      fetchJsonSafe<PollenForecastResponse>(`/api/pollen/forecast?lat=${lat}&lng=${lng}`),
      fetchJsonSafe<SolarBuildingInsightsResponse>(
        `/api/solar/building-insights?lat=${lat}&lng=${lng}`
      )
    ]);

    if (reqId !== activeRequestId) return;

    if (curRes.ok && curRes.data) {
      weatherCurrent = curRes.data;
    } else {
      weatherCurrent = null;
      weatherError = curRes.errorMessage ?? 'Weather data unavailable for this location.';
    }

    if (fcRes.ok && fcRes.data) {
      weatherForecast = fcRes.data;
    } else {
      weatherForecast = null;
    }

    if (aqRes.ok && aqRes.data) {
      airQuality = aqRes.data;
    } else {
      airQuality = null;
      airQualityError = aqRes.errorMessage ?? 'Air quality data unavailable for this location.';
    }

    if (pollenRes.ok && pollenRes.data) {
      pollen = pollenRes.data;
    } else {
      pollen = null;
      pollenError = pollenRes.errorMessage ?? 'Pollen forecast unavailable for this location.';
    }

    if (solarRes.ok && solarRes.data) {
      solar = solarRes.data;
    } else {
      solar = null;
      solarError = solarRes.errorMessage ?? 'Solar building insights unavailable.';
    }

    loading = false;
  }

  async function seedPhoenixLocation() {
    if (!hasApiKey) {
      location = { ...PHOENIX_SEED };
      await fetchEnvironmentalData(PHOENIX_SEED.lat, PHOENIX_SEED.lng, units);
      return;
    }

    const searchRes = await fetchJsonSafe<PlacesSearchTextResponse>('/api/places/search-text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ textQuery: 'Phoenix City Hall, Phoenix, AZ' })
    });

    const firstPlace = searchRes.data?.places?.[0];
    if (searchRes.ok && firstPlace?.location) {
      location = {
        name: firstPlace.displayName?.text ?? PHOENIX_SEED.name,
        formattedAddress: firstPlace.formattedAddress ?? PHOENIX_SEED.formattedAddress,
        lat: firstPlace.location.latitude,
        lng: firstPlace.location.longitude,
        placeId: firstPlace.id,
        source: 'seed'
      };
    } else {
      location = { ...PHOENIX_SEED };
    }

    await fetchEnvironmentalData(location.lat, location.lng, units);
  }

  function handleSelectLocation(nextLocation: SelectedLocation) {
    location = nextLocation;
    void fetchEnvironmentalData(nextLocation.lat, nextLocation.lng, units);
  }

  function handleResetPhoenix() {
    void seedPhoenixLocation();
  }

  function handleToggleUnits() {
    units = units === 'IMPERIAL' ? 'METRIC' : 'IMPERIAL';
    if (hasApiKey) {
      void fetchWeatherOnly(location.lat, location.lng, units);
    }
  }

  function handleToggleAqiLayer() {
    aqiOverlayEnabled = !aqiOverlayEnabled;
  }

  function handleToggleMapType() {
    mapType = mapType === 'roadmap' ? 'hybrid' : 'roadmap';
  }

  function handleApiKeyStatus(configured: boolean) {
    hasApiKey = configured;
  }

  onMount(() => {
    const key = PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? '';
    hasApiKey = Boolean(key && key !== 'your_google_maps_api_key_here');
    void seedPhoenixLocation();
  });
</script>

<div class="app-shell">
  <HeaderBar
    {location}
    {units}
    {aqiOverlayEnabled}
    {mapType}
    {hasApiKey}
    bind:autocompleteHost
    onResetPhoenix={handleResetPhoenix}
    onToggleUnits={handleToggleUnits}
    onToggleAqiLayer={handleToggleAqiLayer}
    onToggleMapType={handleToggleMapType}
  />

  <main class="workspace">
    <EnvironmentalSidebar
      {location}
      {units}
      {loading}
      {weatherCurrent}
      {weatherForecast}
      {weatherError}
      {airQuality}
      {airQualityError}
      {pollen}
      {pollenError}
      {solar}
      {solarError}
    />

    <MapCanvas
      {location}
      {mapType}
      {aqiOverlayEnabled}
      solarBoundingBox={solar?.covered && solar.boundingBox ? solar.boundingBox : null}
      {autocompleteHost}
      onSelectLocation={handleSelectLocation}
      onApiKeyStatus={handleApiKeyStatus}
    />
  </main>
</div>
