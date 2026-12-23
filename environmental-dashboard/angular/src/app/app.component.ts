import { CommonModule } from '@angular/common';
import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { GoogleMap, MapAdvancedMarker, MapRectangle } from '@angular/google-maps';
import {
  ActiveLocation,
  AirQualityIndex,
  AirQualityResponse,
  PollenForecastResponse,
  PollenTypeInfo,
  SolarBuildingInsightsResponse,
  UnitsSystem,
  WeatherCurrentResponse,
  WeatherForecastDay,
} from './models/environmental.models';
import { EnvironmentalApiService } from './services/environmental-api.service';
import { GoogleMapsLoaderService } from './services/google-maps-loader.service';

const PHOENIX_SEED = {
  lat: 33.4484,
  lng: -112.074,
  zoom: 16,
  query: 'Phoenix City Hall, Phoenix, AZ',
};

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, GoogleMap, MapAdvancedMarker, MapRectangle],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit, OnDestroy {
  private readonly mapsLoader = inject(GoogleMapsLoaderService);
  private readonly envApi = inject(EnvironmentalApiService);

  readonly mapsReady = this.mapsLoader.mapsReady;
  readonly mapsLoadError = this.mapsLoader.loadError;
  readonly apiKeyMissing = this.mapsLoader.apiKeyMissing;

  readonly unitsSystem = signal<UnitsSystem>('IMPERIAL');
  readonly mapTypeId = signal<'roadmap' | 'hybrid'>('roadmap');
  readonly googleMapTypeId = computed(
    () => this.mapTypeId() as unknown as google.maps.MapTypeId
  );
  readonly aqiOverlayEnabled = signal(false);

  readonly mapCenter = signal<google.maps.LatLngLiteral>({
    lat: PHOENIX_SEED.lat,
    lng: PHOENIX_SEED.lng,
  });
  readonly mapZoom = signal<number>(PHOENIX_SEED.zoom);

  readonly activeLocation = signal<ActiveLocation>({
    name: 'Phoenix City Hall',
    formattedAddress: 'Resolving Phoenix seed location...',
    lat: PHOENIX_SEED.lat,
    lng: PHOENIX_SEED.lng,
    source: 'seed',
  });

  readonly selectedPosition = computed<google.maps.LatLngLiteral>(() => ({
    lat: this.activeLocation().lat,
    lng: this.activeLocation().lng,
  }));

  readonly markerPin = computed<google.maps.marker.PinElement | null>(() => {
    if (!this.mapsReady()) return null;
    return this.mapsLoader.createMarkerPin('#0f766e', '#064e3b');
  });

  readonly mapOptions: google.maps.MapOptions = {
    mapId: 'DEMO_MAP_ID',
    internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
    clickableIcons: false,
    streetViewControl: false,
    mapTypeControl: false,
    fullscreenControl: true,
    zoomControl: true,
    gestureHandling: 'greedy',
  };

  readonly solarBoundsOptions: google.maps.RectangleOptions = {
    strokeColor: '#f59e0b',
    strokeOpacity: 0.95,
    strokeWeight: 2,
    fillColor: '#fbbf24',
    fillOpacity: 0.2,
    clickable: false,
  };

  // Live API states
  readonly weatherLoading = signal(false);
  readonly weatherError = signal<string | null>(null);
  readonly weatherCurrent = signal<WeatherCurrentResponse | null>(null);
  readonly weatherForecast = signal<WeatherForecastDay[]>([]);

  readonly airQualityLoading = signal(false);
  readonly airQualityError = signal<string | null>(null);
  readonly airQuality = signal<AirQualityResponse | null>(null);

  readonly pollenLoading = signal(false);
  readonly pollenError = signal<string | null>(null);
  readonly pollen = signal<PollenForecastResponse | null>(null);

  readonly solarLoading = signal(false);
  readonly solarError = signal<string | null>(null);
  readonly solar = signal<SolarBuildingInsightsResponse | null>(null);

  readonly solarBounds = computed<google.maps.LatLngBoundsLiteral | null>(() => {
    const data = this.solar();
    if (!data || data.available === false || !data.boundingBox) {
      return null;
    }
    return {
      south: data.boundingBox.sw.latitude,
      west: data.boundingBox.sw.longitude,
      north: data.boundingBox.ne.latitude,
      east: data.boundingBox.ne.longitude,
    };
  });

  readonly primaryAqi = computed<AirQualityIndex | null>(() => {
    const indexes = this.airQuality()?.indexes;
    if (!indexes?.length) return null;
    return indexes.find((idx) => idx.code === 'usa_epa') ?? indexes[0];
  });

  readonly universalAqi = computed<AirQualityIndex | null>(() => {
    const indexes = this.airQuality()?.indexes;
    if (!indexes?.length) return null;
    return indexes.find((idx) => idx.code === 'uaqi') ?? null;
  });

  readonly todayPollenTypes = computed<PollenTypeInfo[]>(() => {
    const types = this.pollen()?.dailyInfo?.[0]?.pollenTypeInfo ?? [];
    const order = ['TREE', 'GRASS', 'WEED'];
    return [...types].sort((a, b) => order.indexOf(a.code) - order.indexOf(b.code));
  });

  readonly activePollenPlants = computed(() => {
    const plants = this.pollen()?.dailyInfo?.[0]?.plantInfo ?? [];
    return plants.filter((p) => (p.indexInfo?.value ?? 0) > 0 || p.inSeason).slice(0, 4);
  });

  private mapInstance: google.maps.Map | null = null;
  private aqiTileLayer: google.maps.ImageMapType | null = null;
  private activeAbortController: AbortController | null = null;

  async ngOnInit(): Promise<void> {
    const ready = await this.mapsLoader.initialize();
    if (!ready) {
      return;
    }
    await this.loadPhoenixSeed();
  }

  ngOnDestroy(): void {
    this.activeAbortController?.abort();
  }

  onMapInitialized(map: google.maps.Map): void {
    this.mapInstance = map;
    this.syncAqiOverlay();
  }

  async loadPhoenixSeed(): Promise<void> {
    this.mapZoom.set(PHOENIX_SEED.zoom);
    let seedLat = PHOENIX_SEED.lat;
    let seedLng = PHOENIX_SEED.lng;
    let seedName = 'Phoenix City Hall';
    let seedAddress = '200 W Washington St, Phoenix, AZ 85003';
    let seedPlaceId: string | undefined;

    try {
      const resolved =
        (await this.mapsLoader.searchPlaceByText(PHOENIX_SEED.query)) ??
        (await this.resolveSeedViaBackend());
      if (resolved) {
        seedLat = resolved.lat;
        seedLng = resolved.lng;
        seedName = resolved.name;
        seedAddress = resolved.formattedAddress;
        seedPlaceId = resolved.placeId;
      }
    } catch {
      // Retain default Phoenix City Hall coordinates if Places lookup fails
    }

    this.setInspectionTarget(
      {
        name: seedName,
        formattedAddress: seedAddress,
        lat: seedLat,
        lng: seedLng,
        placeId: seedPlaceId,
        source: 'seed',
      },
      PHOENIX_SEED.zoom
    );
  }

  private async resolveSeedViaBackend() {
    try {
      const res = await this.envApi.searchText(PHOENIX_SEED.query);
      const first = res.places?.[0];
      if (!first?.location) return null;
      return {
        name: first.displayName?.text || PHOENIX_SEED.query,
        formattedAddress: first.formattedAddress || PHOENIX_SEED.query,
        lat: first.location.latitude,
        lng: first.location.longitude,
        placeId: first.id,
      };
    } catch {
      return null;
    }
  }

  async onPlaceSelect(event: Event): Promise<void> {
    const selectEvent = event as google.maps.places.PlacePredictionSelectEvent;
    const prediction = selectEvent.placePrediction;
    if (!prediction) return;

    try {
      const place = prediction.toPlace();
      await place.fetchFields({
        fields: ['id', 'displayName', 'formattedAddress', 'location', 'viewport'],
      });
      if (!place.location) return;

      const lat = place.location.lat();
      const lng = place.location.lng();
      if (place.viewport && this.mapInstance) {
        this.mapInstance.fitBounds(place.viewport);
      } else {
        this.mapZoom.set(17);
      }

      this.setInspectionTarget({
        name: place.displayName || place.formattedAddress || 'Selected Place',
        formattedAddress: place.formattedAddress || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        lat,
        lng,
        placeId: place.id,
        source: 'autocomplete',
      });
    } catch {
      // Ignore canceled or incomplete place selection
    }
  }

  async onMapClick(event: google.maps.MapMouseEvent | google.maps.IconMouseEvent): Promise<void> {
    if (!event.latLng) return;
    const lat = event.latLng.lat();
    const lng = event.latLng.lng();

    // Immediately show coordinates & start environmental fetches while reverse geocoding runs
    this.setInspectionTarget({
      name: 'Inspecting Coordinates...',
      formattedAddress: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      lat,
      lng,
      source: 'map-click',
    });

    const resolved = await this.mapsLoader.reverseGeocode(lat, lng);
    const current = this.activeLocation();
    if (Math.abs(current.lat - lat) < 1e-6 && Math.abs(current.lng - lng) < 1e-6) {
      this.activeLocation.set({
        name: resolved.name,
        formattedAddress: resolved.formattedAddress,
        lat,
        lng,
        placeId: resolved.placeId,
        source: 'map-click',
      });
    }
  }

  toggleUnits(): void {
    const next: UnitsSystem = this.unitsSystem() === 'IMPERIAL' ? 'METRIC' : 'IMPERIAL';
    this.unitsSystem.set(next);
    if (!this.apiKeyMissing()) {
      const { lat, lng } = this.activeLocation();
      this.fetchWeatherOnly(lat, lng, next);
    }
  }

  toggleMapType(): void {
    this.mapTypeId.set(this.mapTypeId() === 'roadmap' ? 'hybrid' : 'roadmap');
  }

  toggleAqiLayer(): void {
    this.aqiOverlayEnabled.set(!this.aqiOverlayEnabled());
    this.syncAqiOverlay();
  }

  private syncAqiOverlay(): void {
    if (!this.mapInstance) return;
    this.mapInstance.overlayMapTypes.clear();
    if (this.aqiOverlayEnabled()) {
      if (!this.aqiTileLayer) {
        this.aqiTileLayer = this.mapsLoader.createAqiHeatmapLayer();
      }
      if (this.aqiTileLayer) {
        this.mapInstance.overlayMapTypes.insertAt(0, this.aqiTileLayer);
      }
    }
  }

  private setInspectionTarget(location: ActiveLocation, zoom?: number): void {
    this.activeLocation.set(location);
    this.mapCenter.set({ lat: location.lat, lng: location.lng });
    if (zoom !== undefined) {
      this.mapZoom.set(zoom);
    }
    this.fetchAllEnvironmentalData(location.lat, location.lng, this.unitsSystem());
  }

  private fetchWeatherOnly(lat: number, lng: number, units: UnitsSystem): void {
    const controller = new AbortController();
    this.weatherLoading.set(true);
    this.weatherError.set(null);

    Promise.all([
      this.envApi.getWeatherCurrent(lat, lng, units, controller.signal),
      this.envApi.getWeatherForecast(lat, lng, units, 5, controller.signal),
    ])
      .then(([current, forecast]) => {
        this.weatherCurrent.set(current);
        this.weatherForecast.set((forecast.forecastDays ?? []).slice(0, 5));
        this.weatherLoading.set(false);
      })
      .catch((err: unknown) => {
        if ((err as Error)?.name === 'AbortError') return;
        this.weatherError.set(err instanceof Error ? err.message : 'Unable to load Weather data.');
        this.weatherLoading.set(false);
      });
  }

  private fetchAllEnvironmentalData(lat: number, lng: number, units: UnitsSystem): void {
    if (this.apiKeyMissing()) return;

    this.activeAbortController?.abort();
    const controller = new AbortController();
    this.activeAbortController = controller;
    const { signal } = controller;

    this.weatherLoading.set(true);
    this.weatherError.set(null);
    this.airQualityLoading.set(true);
    this.airQualityError.set(null);
    this.pollenLoading.set(true);
    this.pollenError.set(null);
    this.solarLoading.set(true);
    this.solarError.set(null);

    // 1. Weather Current + 5-day Forecast
    Promise.all([
      this.envApi.getWeatherCurrent(lat, lng, units, signal),
      this.envApi.getWeatherForecast(lat, lng, units, 5, signal),
    ])
      .then(([current, forecast]) => {
        if (signal.aborted) return;
        this.weatherCurrent.set(current);
        this.weatherForecast.set((forecast.forecastDays ?? []).slice(0, 5));
        this.weatherLoading.set(false);
      })
      .catch((err: unknown) => {
        if (signal.aborted || (err as Error)?.name === 'AbortError') return;
        this.weatherError.set(err instanceof Error ? err.message : 'Weather data unavailable.');
        this.weatherLoading.set(false);
      });

    // 2. Air Quality Current Conditions
    this.envApi
      .getAirQualityCurrent(lat, lng, signal)
      .then((aq) => {
        if (signal.aborted) return;
        this.airQuality.set(aq);
        this.airQualityLoading.set(false);
      })
      .catch((err: unknown) => {
        if (signal.aborted || (err as Error)?.name === 'AbortError') return;
        this.airQualityError.set(err instanceof Error ? err.message : 'Air quality data unavailable.');
        this.airQualityLoading.set(false);
      });

    // 3. Pollen 3-Day Forecast
    this.envApi
      .getPollenForecast(lat, lng, 3, signal)
      .then((pollenData) => {
        if (signal.aborted) return;
        this.pollen.set(pollenData);
        this.pollenLoading.set(false);
      })
      .catch((err: unknown) => {
        if (signal.aborted || (err as Error)?.name === 'AbortError') return;
        this.pollenError.set(err instanceof Error ? err.message : 'Pollen forecast unavailable.');
        this.pollenLoading.set(false);
      });

    // 4. Solar Building Insights
    this.envApi
      .getSolarBuildingInsights(lat, lng, signal)
      .then((solarData) => {
        if (signal.aborted) return;
        this.solar.set(solarData);
        this.solarLoading.set(false);
      })
      .catch((err: unknown) => {
        if (signal.aborted || (err as Error)?.name === 'AbortError') return;
        this.solarError.set(err instanceof Error ? err.message : 'Solar insights unavailable.');
        this.solarLoading.set(false);
      });
  }

  formatTemp(degrees?: number): string {
    if (degrees === undefined || degrees === null) return '--';
    return `${Math.round(degrees)}°${this.unitsSystem() === 'IMPERIAL' ? 'F' : 'C'}`;
  }

  formatWind(value?: number, unit?: string): string {
    if (value === undefined || value === null) return '--';
    const suffix = unit === 'KILOMETERS_PER_HOUR' ? 'km/h' : 'mph';
    return `${Math.round(value)} ${suffix}`;
  }

  formatPrecipQpf(quantity?: number, unit?: string): string {
    if (quantity === undefined || quantity === null) return '--';
    const suffix = unit === 'MILLIMETERS' ? 'mm' : 'in';
    return `${quantity.toFixed(2)} ${suffix}`;
  }

  formatForecastDate(day: WeatherForecastDay): string {
    const d = day.displayDate;
    if (!d) return '';
    const date = new Date(Date.UTC(d.year, d.month - 1, d.day));
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  }

  getWeatherIconUrl(iconBaseUri?: string): string {
    if (!iconBaseUri) return '';
    return `${iconBaseUri}.svg`;
  }

  getAqiBadgeColor(index?: AirQualityIndex | null): string {
    const c = index?.color;
    if (!c) return '#0f766e';
    const to255 = (v?: number) => {
      if (v === undefined) return 0;
      return v <= 1 ? Math.round(v * 255) : Math.round(v);
    };
    return `rgb(${to255(c.red)}, ${to255(c.green)}, ${to255(c.blue)})`;
  }

  getPollenColor(type: PollenTypeInfo): string {
    const val = type.indexInfo?.value ?? 0;
    if (val >= 4) return '#dc2626';
    if (val === 3) return '#d97706';
    if (val === 2) return '#ca8a04';
    if (val === 1) return '#16a34a';
    return '#64748b';
  }

  formatPollutantUnit(unit?: string): string {
    if (unit === 'MICROGRAMS_PER_CUBIC_METER') return 'µg/m³';
    if (unit === 'PARTS_PER_BILLION') return 'ppb';
    return unit ?? '';
  }

  getSolarArrayKw(): string {
    const sp = this.solar()?.solarPotential;
    if (!sp?.maxArrayPanelsCount) return '--';
    const watts = sp.panelCapacityWatts ?? 400;
    return ((sp.maxArrayPanelsCount * watts) / 1000).toFixed(1);
  }

  getSolarRoofArea(): string {
    const areaMeters2 = this.solar()?.solarPotential?.wholeRoofStats?.areaMeters2;
    if (areaMeters2 === undefined || areaMeters2 === null) return '--';
    if (this.unitsSystem() === 'IMPERIAL') {
      return `${Math.round(areaMeters2 * 10.7639).toLocaleString()} sq ft`;
    }
    return `${Math.round(areaMeters2).toLocaleString()} m²`;
  }

  getSolarYearlyKwh(): string {
    const configs = this.solar()?.solarPotential?.solarPanelConfigs;
    if (!configs?.length) return '--';
    const maxConfig = configs[configs.length - 1];
    return `${Math.round(maxConfig.yearlyEnergyDcKwh).toLocaleString()} kWh/yr`;
  }
}
