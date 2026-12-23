import { DecimalPipe } from '@angular/common';
import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { GoogleMap, MapAdvancedMarker } from '@angular/google-maps';
import { HexagonLayer } from '@deck.gl/aggregation-layers';
import { GoogleMapsOverlay } from '@deck.gl/google-maps';
import { ScatterplotLayer } from '@deck.gl/layers';
import { TerraDraw, TerraDrawPolygonMode, TerraDrawSelectMode } from 'terra-draw';
import { TerraDrawGoogleMapsAdapter } from 'terra-draw-google-maps-adapter';
import { AnalyticsSidebarComponent } from './components/analytics-sidebar.component';
import type { AutocompleteJumpResult } from './components/place-autocomplete-jumper.component';
import { WorkbenchHeaderComponent } from './components/workbench-header.component';
import {
  INITIAL_ZOOM,
  NYC_CENTER,
  NYC_DISTRICTS_GEOJSON,
  SEED_SEARCH_QUERY,
  USAGE_ATTRIBUTION_ID,
  computePolygonAreaKm2,
  computePolygonBounds,
  generateDistrictSensors,
  getCapacityColor,
  getCapacityRgb,
  getSampleCoordinatesForPolygon,
  isPointInPolygon,
} from './data/nyc-spatial-data';
import type {
  BasemapType,
  CivicPlaceHub,
  DeckGlMode,
  DistrictFeature,
  ElevationProfileSummary,
  SelectedSearchPlace,
  SensorPoint,
  TerraDrawMode,
  ZoneAnalyticsSummary,
} from './models/gis.models';
import { GisApiService } from './services/gis-api.service';
import { GoogleMapsLoaderService } from './services/google-maps-loader.service';
import { checkWebGL2Support } from './utils/webgl-check';

const CITYWIDE_TOTAL_AREA_KM2 = Number(
  NYC_DISTRICTS_GEOJSON.features
    .reduce(
      (sum, f) => sum + computePolygonAreaKm2(f.geometry.coordinates[0]),
      0
    )
    .toFixed(2)
);

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    DecimalPipe,
    GoogleMap,
    MapAdvancedMarker,
    WorkbenchHeaderComponent,
    AnalyticsSidebarComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div class="workbench-shell">
      <app-workbench-header
        [mapsReady]="mapsReady()"
        [basemapType]="basemapType()"
        [deckglMode]="deckglMode()"
        [showGeoJson]="showGeoJson()"
        (basemapChanged)="onBasemapChanged($event)"
        (deckglModeChanged)="onDeckglModeChanged($event)"
        (geoJsonToggled)="onToggleGeoJson()"
        (placeSelected)="onAutocompletePlaceSelected($event)"
      />

      <main class="workbench-body">
        <app-analytics-sidebar
          [mapsReady]="mapsReady()"
          [analytics]="zoneAnalytics()"
          [elevation]="elevationProfile()"
          [districts]="districts"
          [selectedDistrictId]="selectedDistrictId()"
          [civicHubs]="civicHubs()"
          [selectedHubId]="selectedHubId()"
          [placesLoading]="placesLoading()"
          [placesError]="placesError()"
          (districtSelected)="onSelectDistrict($event)"
          (hubSelected)="onSelectHub($event)"
          (sampleElevation)="sampleActiveZoneElevation()"
          (resetScope)="onResetScope()"
        />

        <section
          class="map-pane"
          data-testid="map-canvas"
          aria-label="Interactive NYC GIS map canvas"
        >
          <!-- Floating Terra Draw Study-Zone Toolbar -->
          <div
            class="terradraw-toolbar"
            data-testid="terradraw-toolbar"
            role="toolbar"
            aria-label="Terra Draw study zone tools"
          >
            <button
              type="button"
              class="td-btn"
              [class.active]="terraDrawMode() === 'polygon'"
              data-testid="terradraw-polygon-btn"
              [disabled]="!terraDrawReady()"
              (click)="setTerraDrawMode('polygon')"
            >
              Draw Polygon
            </button>
            <button
              type="button"
              class="td-btn"
              [class.active]="terraDrawMode() === 'select'"
              data-testid="terradraw-select-btn"
              [disabled]="!terraDrawReady()"
              (click)="setTerraDrawMode('select')"
            >
              Select / Edit
            </button>
            <button
              type="button"
              class="td-btn danger"
              data-testid="terradraw-clear-btn"
              [disabled]="!terraDrawReady()"
              (click)="clearTerraDrawZone()"
            >
              Clear Zone
            </button>
          </div>

          @if (mapsReady()) {
            <google-map
              width="100%"
              height="100%"
              [center]="initialCenter"
              [zoom]="initialZoom"
              [mapTypeId]="mapTypeId()"
              [options]="mapOptions"
              (mapInitialized)="onMapInitialized($event)"
            >
              @for (hub of civicHubs(); track hub.id) {
                <map-advanced-marker
                  #hubMarker="mapAdvancedMarker"
                  [position]="hub.location"
                  [title]="hub.displayName"
                  [content]="getHubMarkerContent(hub)"
                  (mapClick)="onSelectHub(hub, hubMarker)"
                />
              }

              @if (searchMarker(); as searched) {
                <map-advanced-marker
                  #searchMarkerRef="mapAdvancedMarker"
                  [position]="searched.location"
                  [title]="searched.displayName"
                  [content]="getSearchMarkerContent(searched)"
                  (mapClick)="openSearchInfoWindow(searched, searchMarkerRef)"
                />
              }
            </google-map>
          } @else {
            <div class="map-placeholder">
              <div class="placeholder-card">
                @if (loaderLoading()) {
                  <h2>Initializing Google Maps Platform...</h2>
                  <p>Loading Maps JS API, Places API (New), and Elevation API.</p>
                } @else {
                  <h2>Google Maps API Key Required</h2>
                  <p>
                    {{ loadError() || 'Set GOOGLE_MAPS_API_KEY in your .env file to render the NYC GIS map.' }}
                  </p>
                  <p class="placeholder-hint">
                    Prototype without billing using a free
                    <a
                      href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Maps Demo Key
                    </a>
                    in <code>.env</code>, then restart <code>serve-dist.mjs</code>.
                  </p>
                }
              </div>
            </div>
          }

          <!-- Floating Bottom-Left Capacity & Layer Legend -->
          <div class="map-legend" aria-label="Capacity and sensor layer legend">
            <div class="legend-title">District Capacity Load</div>
            <div class="legend-scale">
              <span class="legend-item">
                <i class="swatch" style="background:#10b981"></i>&lt;60%
              </span>
              <span class="legend-item">
                <i class="swatch" style="background:#0284c7"></i>60–74%
              </span>
              <span class="legend-item">
                <i class="swatch" style="background:#f59e0b"></i>75–87%
              </span>
              <span class="legend-item">
                <i class="swatch" style="background:#dc2626"></i>&ge;88%
              </span>
            </div>
            <div class="legend-footer">
              <span>
                Layer: <strong>{{ deckglMode() === 'scatterplot' ? 'ScatterplotLayer' : 'HexagonLayer' }}</strong>
                ({{ filteredSensors().length | number }} sensors)
              </span>
              @if (!webgl2Supported()) {
                <span class="webgl-badge">Headless / No WebGL2 fallback</span>
              }
            </div>
          </div>
        </section>
      </main>
    </div>
  `,
  styles: `
    .workbench-shell {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100vh;
      overflow: hidden;
      background: #f1f5f9;
    }

    .workbench-body {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: row;
      overflow: hidden;
    }

    .map-pane {
      position: relative;
      flex: 1;
      min-width: 0;
      min-height: 560px;
      height: 100%;
      background: #e2e8f0;
    }

    .map-pane google-map {
      display: block;
      width: 100%;
      height: 100%;
    }

    .terradraw-toolbar {
      position: absolute;
      top: 14px;
      left: 14px;
      z-index: 15;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: rgba(15, 23, 42, 0.92);
      backdrop-filter: blur(8px);
      padding: 5px;
      border-radius: 10px;
      border: 1px solid rgba(148, 163, 184, 0.25);
      box-shadow: 0 8px 20px rgba(15, 23, 42, 0.22);
    }

    .td-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: #e2e8f0;
      font-size: 12px;
      font-weight: 600;
      padding: 6px 11px;
      border-radius: 7px;
      cursor: pointer;
      transition: background-color 0.15s ease, color 0.15s ease;
    }

    .td-btn:hover:not(:disabled) {
      background: rgba(148, 163, 184, 0.18);
      color: #ffffff;
    }

    .td-btn.active {
      background: #f59e0b;
      color: #0f172a;
    }

    .td-btn.danger:hover:not(:disabled) {
      background: rgba(239, 68, 68, 0.24);
      color: #fecaca;
    }

    .td-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    .map-legend {
      position: absolute;
      bottom: 18px;
      left: 14px;
      z-index: 12;
      background: rgba(255, 255, 255, 0.94);
      backdrop-filter: blur(8px);
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 10px 12px;
      box-shadow: 0 6px 18px rgba(15, 23, 42, 0.12);
      max-width: calc(100% - 28px);
    }

    .legend-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #334155;
      margin-bottom: 6px;
    }

    .legend-scale {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      font-size: 11px;
      font-weight: 600;
      color: #1e293b;
    }

    .legend-item {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    .swatch {
      display: inline-block;
      width: 10px;
      height: 10px;
      border-radius: 3px;
    }

    .legend-footer {
      margin-top: 7px;
      padding-top: 6px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      font-size: 11px;
      color: #475569;
    }

    .webgl-badge {
      background: #fef3c7;
      color: #92400e;
      border: 1px solid #fde68a;
      border-radius: 9999px;
      padding: 1px 7px;
      font-size: 10px;
      font-weight: 600;
    }

    .map-placeholder {
      width: 100%;
      height: 100%;
      min-height: 560px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: radial-gradient(circle at top right, #e0f2fe, #f1f5f9 65%);
    }

    .placeholder-card {
      max-width: 460px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 24px;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
    }

    .placeholder-card h2 {
      margin: 0 0 8px;
      font-size: 18px;
      color: #0f172a;
    }

    .placeholder-card p {
      margin: 0 0 10px;
      font-size: 13px;
      line-height: 1.5;
      color: #475569;
    }

    .placeholder-hint a {
      color: #0284c7;
      font-weight: 600;
    }

    @media (max-width: 960px) {
      .workbench-shell {
        height: auto;
        overflow: visible;
      }

      .workbench-body {
        flex-direction: column;
        overflow: visible;
      }

      .map-pane {
        height: 560px;
        min-height: 560px;
      }
    }
  `,
})
export class AppComponent implements OnInit, OnDestroy {
  private readonly mapsLoader = inject(GoogleMapsLoaderService);
  private readonly gisApi = inject(GisApiService);

  readonly initialCenter = NYC_CENTER;
  readonly initialZoom = INITIAL_ZOOM;
  readonly districts = NYC_DISTRICTS_GEOJSON.features;
  readonly allSensors: SensorPoint[] = generateDistrictSensors(this.districts, 300);

  readonly mapsReady = this.mapsLoader.mapsReady;
  readonly loaderLoading = this.mapsLoader.loading;
  readonly loadError = this.mapsLoader.loadError;

  readonly basemapType = signal<BasemapType>('roadmap');
  readonly mapTypeId = computed(
    () => this.basemapType() as google.maps.MapTypeId
  );
  readonly deckglMode = signal<DeckGlMode>('scatterplot');
  readonly showGeoJson = signal(true);
  readonly selectedDistrictId = signal<string | null>(null);
  readonly customPolygonRing = signal<number[][] | null>(null);
  readonly terraDrawMode = signal<TerraDrawMode>('static');
  readonly terraDrawReady = signal(false);
  readonly webgl2Supported = signal<boolean>(checkWebGL2Support());

  readonly civicHubs = signal<CivicPlaceHub[]>([]);
  readonly selectedHubId = signal<string | null>(null);
  readonly placesLoading = signal(false);
  readonly placesError = signal<string | null>(null);
  readonly searchMarker = signal<SelectedSearchPlace | null>(null);

  readonly elevationProfile = signal<ElevationProfileSummary>({
    status: 'idle',
    minMeters: 0,
    meanMeters: 0,
    maxMeters: 0,
    resolutionMeters: 0,
    sampleCount: 0,
    samples: [],
  });

  readonly mapOptions: google.maps.MapOptions = {
    mapId: 'DEMO_MAP_ID',
    internalUsageAttributionIds: [USAGE_ATTRIBUTION_ID],
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: true,
    zoomControl: true,
    clickableIcons: false,
  };

  readonly selectedDistrict = computed<DistrictFeature | null>(() => {
    const id = this.selectedDistrictId();
    if (!id) {
      return null;
    }
    return this.districts.find((d) => d.properties.id === id) ?? null;
  });

  readonly filteredSensors = computed<SensorPoint[]>(() => {
    const customRing = this.customPolygonRing();
    if (customRing && customRing.length >= 3) {
      return this.allSensors.filter((s) =>
        isPointInPolygon(s.lng, s.lat, customRing)
      );
    }
    const districtId = this.selectedDistrictId();
    if (districtId) {
      return this.allSensors.filter((s) => s.districtId === districtId);
    }
    return this.allSensors;
  });

  readonly zoneAnalytics = computed<ZoneAnalyticsSummary>(() => {
    const sensors = this.filteredSensors();
    const customRing = this.customPolygonRing();
    const district = this.selectedDistrict();

    let scopeType: ZoneAnalyticsSummary['scopeType'] = 'citywide';
    let scopeLabel = 'New York City (All Districts)';
    let areaKm2 = CITYWIDE_TOTAL_AREA_KM2;

    if (customRing && customRing.length >= 3) {
      scopeType = 'custom';
      scopeLabel = 'Custom Terra Draw Study Zone';
      areaKm2 = computePolygonAreaKm2(customRing);
    } else if (district) {
      scopeType = 'district';
      scopeLabel = district.properties.name;
      areaKm2 = computePolygonAreaKm2(district.geometry.coordinates[0]);
    }

    const sensorCount = sensors.length;
    if (sensorCount === 0) {
      return {
        scopeType,
        scopeLabel,
        sensorCount: 0,
        avgLoadPct: 0,
        peakLoadPct: 0,
        criticalCount: 0,
        areaKm2,
      };
    }

    let loadSum = 0;
    let peakLoad = 0;
    let criticalCount = 0;
    for (const sensor of sensors) {
      loadSum += sensor.capacityLoad;
      if (sensor.capacityLoad > peakLoad) {
        peakLoad = sensor.capacityLoad;
      }
      if (sensor.capacityLoad >= 88) {
        criticalCount += 1;
      }
    }

    return {
      scopeType,
      scopeLabel,
      sensorCount,
      avgLoadPct: loadSum / sensorCount,
      peakLoadPct: peakLoad,
      criticalCount,
      areaKm2,
    };
  });

  private mapInstance: google.maps.Map | null = null;
  private districtDataLayer: google.maps.Data | null = null;
  private deckOverlay: GoogleMapsOverlay | null = null;
  private terraDraw: TerraDraw | null = null;
  private infoWindow: google.maps.InfoWindow | null = null;
  private projectionListener: google.maps.MapsEventListener | null = null;
  private readonly hubMarkerElements = new Map<string, HTMLElement>();
  private searchMarkerElement: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const sensors = this.filteredSensors();
      const mode = this.deckglMode();
      this.syncDeckOverlayLayers(sensors, mode);
    });

    effect(() => {
      const visible = this.showGeoJson();
      const selectedId = this.selectedDistrictId();
      this.syncDistrictLayerStyle(visible, selectedId);
    });
  }

  async ngOnInit(): Promise<void> {
    const loaded = await this.mapsLoader.ensureLoaded();
    if (loaded) {
      void this.loadSeedCivicHubs();
      void this.sampleActiveZoneElevation();
    }
  }

  ngOnDestroy(): void {
    this.projectionListener?.remove();
    this.projectionListener = null;

    if (this.terraDraw) {
      try {
        this.terraDraw.stop();
      } catch {
        // Ignore teardown errors
      }
      this.terraDraw = null;
    }

    if (this.deckOverlay) {
      try {
        this.deckOverlay.setMap(null);
        this.deckOverlay.finalize();
      } catch {
        // Ignore teardown errors
      }
      this.deckOverlay = null;
    }

    if (this.districtDataLayer) {
      this.districtDataLayer.setMap(null);
      this.districtDataLayer = null;
    }
  }

  onMapInitialized(map: google.maps.Map): void {
    this.mapInstance = map;
    this.infoWindow = new google.maps.InfoWindow();

    this.initDistrictGeoJsonLayer(map);
    this.initDeckGlOverlay(map);
    this.initTerraDrawWhenReady(map);
  }

  private initDistrictGeoJsonLayer(map: google.maps.Map): void {
    const layer = new google.maps.Data({ map });
    layer.addGeoJson(NYC_DISTRICTS_GEOJSON);
    layer.addListener('click', (event: google.maps.Data.MouseEvent) => {
      const featureId = event.feature.getProperty('id');
      if (typeof featureId === 'string') {
        const matched = this.districts.find(
          (d) => d.properties.id === featureId
        );
        if (matched) {
          this.onSelectDistrict(matched);
        }
      }
    });
    this.districtDataLayer = layer;
    this.syncDistrictLayerStyle(this.showGeoJson(), this.selectedDistrictId());
  }

  private syncDistrictLayerStyle(
    visible: boolean,
    selectedId: string | null
  ): void {
    if (!this.districtDataLayer) {
      return;
    }
    this.districtDataLayer.setMap(visible ? this.mapInstance : null);
    if (!visible) {
      return;
    }

    this.districtDataLayer.setStyle((feature) => {
      const id = feature.getProperty('id');
      const util = Number(feature.getProperty('capacityUtilization') ?? 65);
      const isSelected = typeof id === 'string' && id === selectedId;
      const fillColor = getCapacityColor(util);

      return {
        fillColor,
        fillOpacity: isSelected ? 0.34 : 0.16,
        strokeColor: isSelected ? '#0f172a' : fillColor,
        strokeWeight: isSelected ? 3 : 1.75,
        strokeOpacity: isSelected ? 0.95 : 0.85,
        zIndex: isSelected ? 4 : 2,
      };
    });
  }

  private initDeckGlOverlay(map: google.maps.Map): void {
    if (!this.webgl2Supported()) {
      return;
    }
    try {
      const overlay = new GoogleMapsOverlay({
        interleaved: false,
        layers: this.buildDeckLayers(this.filteredSensors(), this.deckglMode()),
      });
      overlay.setMap(map);
      this.deckOverlay = overlay;
    } catch {
      this.webgl2Supported.set(false);
      this.deckOverlay = null;
    }
  }

  private syncDeckOverlayLayers(
    sensors: SensorPoint[],
    mode: DeckGlMode
  ): void {
    if (!this.deckOverlay || !this.webgl2Supported()) {
      return;
    }
    try {
      this.deckOverlay.setProps({
        layers: this.buildDeckLayers(sensors, mode),
      });
    } catch {
      // Gracefully handle lost WebGL context
    }
  }

  private buildDeckLayers(sensors: SensorPoint[], mode: DeckGlMode) {
    if (mode === 'hexagon') {
      return [
        new HexagonLayer<SensorPoint>({
          id: 'nyc-sensor-hexagon-layer',
          data: sensors,
          getPosition: (d) => [d.lng, d.lat],
          getColorWeight: (d) => d.capacityLoad,
          colorAggregation: 'MEAN',
          getElevationWeight: (d) => d.capacityLoad,
          elevationAggregation: 'SUM',
          radius: 260,
          coverage: 0.86,
          elevationScale: 3.5,
          extruded: true,
          pickable: true,
          opacity: 0.78,
          colorRange: [
            [16, 185, 129],
            [56, 189, 248],
            [2, 132, 199],
            [245, 158, 11],
            [249, 115, 22],
            [220, 38, 38],
          ],
        }),
      ];
    }

    return [
      new ScatterplotLayer<SensorPoint>({
        id: 'nyc-sensor-scatterplot-layer',
        data: sensors,
        getPosition: (d) => [d.lng, d.lat],
        getRadius: (d) => 28 + (d.capacityLoad / 100) * 40,
        radiusUnits: 'meters',
        radiusMinPixels: 3,
        radiusMaxPixels: 13,
        filled: true,
        stroked: true,
        lineWidthMinPixels: 1,
        getFillColor: (d) => {
          const [r, g, b] = getCapacityRgb(d.capacityLoad);
          return [r, g, b, 210];
        },
        getLineColor: [255, 255, 255, 180],
        pickable: true,
      }),
    ];
  }

  private initTerraDrawWhenReady(map: google.maps.Map): void {
    const startDraw = () => {
      if (this.terraDraw) {
        return;
      }
      const adapter = new TerraDrawGoogleMapsAdapter({
        map,
        lib: google.maps,
        coordinatePrecision: 9,
        isolatedData: true,
      });

      const draw = new TerraDraw({
        adapter,
        modes: [
          new TerraDrawPolygonMode({
            editable: true,
            styles: {
              fillColor: '#f59e0b',
              fillOpacity: 0.22,
              outlineColor: '#d97706',
              outlineWidth: 2.5,
              closingPointColor: '#0f172a',
              closingPointOutlineColor: '#ffffff',
              closingPointOutlineWidth: 2,
              closingPointWidth: 5,
            },
          }),
          new TerraDrawSelectMode({
            flags: {
              polygon: {
                feature: {
                  draggable: true,
                  coordinates: {
                    midpoints: true,
                    draggable: true,
                    deletable: true,
                  },
                },
              },
            },
          }),
        ],
      });

      draw.on('ready', () => {
        this.terraDrawReady.set(true);
      });

      draw.on('finish', () => {
        this.syncCustomPolygonFromTerraDraw();
      });

      draw.on('change', (_ids, type) => {
        if (type === 'delete' || type === 'update') {
          this.syncCustomPolygonFromTerraDraw();
        }
      });

      draw.start();
      this.terraDraw = draw;
      this.terraDrawReady.set(true);
    };

    if (map.getProjection()) {
      startDraw();
      return;
    }

    this.projectionListener = map.addListener('projection_changed', () => {
      this.projectionListener?.remove();
      this.projectionListener = null;
      startDraw();
    });
  }

  private syncCustomPolygonFromTerraDraw(): void {
    if (!this.terraDraw) {
      return;
    }
    const snapshot = this.terraDraw.getSnapshot();
    const polygonFeatures = snapshot.filter(
      (f) => f.geometry.type === 'Polygon' && Array.isArray(f.geometry.coordinates[0])
    );

    if (polygonFeatures.length === 0) {
      this.customPolygonRing.set(null);
      return;
    }

    const latest = polygonFeatures[polygonFeatures.length - 1];
    const ring = latest.geometry.coordinates[0] as number[][];
    if (ring.length >= 4) {
      this.customPolygonRing.set(ring);
      this.selectedDistrictId.set(null);
      void this.sampleActiveZoneElevation();
    }
  }

  setTerraDrawMode(mode: TerraDrawMode): void {
    this.terraDrawMode.set(mode);
    if (!this.terraDraw) {
      return;
    }
    try {
      this.terraDraw.setMode(mode);
    } catch {
      // Ignore if Terra Draw is still mounting
    }
  }

  clearTerraDrawZone(): void {
    this.customPolygonRing.set(null);
    this.terraDrawMode.set('static');
    if (this.terraDraw) {
      try {
        this.terraDraw.clear();
        this.terraDraw.setMode('static');
      } catch {
        // Ignore clear errors
      }
    }
    void this.sampleActiveZoneElevation();
  }

  onBasemapChanged(basemap: BasemapType): void {
    this.basemapType.set(basemap);
    if (this.mapInstance) {
      this.mapInstance.setMapTypeId(basemap);
    }
  }

  onDeckglModeChanged(mode: DeckGlMode): void {
    this.deckglMode.set(mode);
  }

  onToggleGeoJson(): void {
    this.showGeoJson.update((v) => !v);
  }

  onSelectDistrict(district: DistrictFeature): void {
    this.customPolygonRing.set(null);
    if (this.terraDraw) {
      try {
        this.terraDraw.clear();
        this.terraDraw.setMode('static');
        this.terraDrawMode.set('static');
      } catch {
        // Ignore if not initialized
      }
    }

    this.selectedDistrictId.set(district.properties.id);

    if (this.mapInstance) {
      const bounds = computePolygonBounds(district.geometry.coordinates[0]);
      this.mapInstance.fitBounds(bounds, 48);
    }

    void this.sampleActiveZoneElevation();
  }

  onResetScope(): void {
    this.selectedDistrictId.set(null);
    this.clearTerraDrawZone();
    if (this.mapInstance) {
      this.mapInstance.panTo(NYC_CENTER);
      this.mapInstance.setZoom(INITIAL_ZOOM);
    }
    void this.sampleActiveZoneElevation();
  }

  async sampleActiveZoneElevation(): Promise<void> {
    if (!this.mapsReady()) {
      return;
    }

    this.elevationProfile.update((prev) => ({
      ...prev,
      status: 'loading',
      errorMessage: undefined,
    }));

    const customRing = this.customPolygonRing();
    const district = this.selectedDistrict();

    let points: Array<{ lat: number; lng: number; label: string }>;
    if (customRing && customRing.length >= 3) {
      points = getSampleCoordinatesForPolygon(customRing, 5);
    } else if (district) {
      points = getSampleCoordinatesForPolygon(
        district.geometry.coordinates[0],
        5
      );
    } else {
      points = this.districts.slice(0, 6).map((d) => ({
        lat: d.properties.center.lat,
        lng: d.properties.center.lng,
        label: d.properties.code,
      }));
    }

    try {
      const summary = await this.gisApi.sampleTerrainElevation(points);
      this.elevationProfile.set(summary);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Elevation API request failed.';
      this.elevationProfile.set({
        status: 'error',
        minMeters: 0,
        meanMeters: 0,
        maxMeters: 0,
        resolutionMeters: 0,
        sampleCount: 0,
        samples: [],
        errorMessage: message,
      });
    }
  }

  private async loadSeedCivicHubs(): Promise<void> {
    this.placesLoading.set(true);
    this.placesError.set(null);
    try {
      const hubs = await this.gisApi.fetchCivicReferenceHubs(SEED_SEARCH_QUERY);
      this.civicHubs.set(hubs);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to fetch NYC civic reference hubs.';
      this.placesError.set(message);
    } finally {
      this.placesLoading.set(false);
    }
  }

  onSelectHub(hub: CivicPlaceHub, markerRef?: MapAdvancedMarker): void {
    this.selectedHubId.set(hub.id);
    if (!this.mapInstance) {
      return;
    }
    this.mapInstance.panTo(hub.location);
    const currentZoom = this.mapInstance.getZoom() ?? INITIAL_ZOOM;
    if (currentZoom < 14) {
      this.mapInstance.setZoom(14);
    }

    if (this.infoWindow) {
      const content = this.buildSafeInfoContent(
        hub.displayName,
        hub.formattedAddress,
        hub.types.slice(0, 2).join(' · ') || 'Civic Transit Hub'
      );
      this.infoWindow.setContent(content);
      if (markerRef?.advancedMarker) {
        this.infoWindow.open({
          map: this.mapInstance,
          anchor: markerRef.advancedMarker,
          shouldFocus: false,
        });
      } else {
        this.infoWindow.setPosition(hub.location);
        this.infoWindow.open({ map: this.mapInstance, shouldFocus: false });
      }
    }
  }

  onAutocompletePlaceSelected(result: AutocompleteJumpResult): void {
    this.searchMarker.set({
      displayName: result.displayName,
      formattedAddress: result.formattedAddress,
      location: result.location,
    });

    if (!this.mapInstance) {
      return;
    }

    if (result.viewport) {
      this.mapInstance.fitBounds(result.viewport, 40);
    } else {
      this.mapInstance.panTo(result.location);
      this.mapInstance.setZoom(15);
    }

    if (this.infoWindow) {
      this.infoWindow.setContent(
        this.buildSafeInfoContent(
          result.displayName,
          result.formattedAddress,
          'Autocomplete Target'
        )
      );
      this.infoWindow.setPosition(result.location);
      this.infoWindow.open({ map: this.mapInstance, shouldFocus: false });
    }
  }

  openSearchInfoWindow(
    searched: SelectedSearchPlace,
    markerRef: MapAdvancedMarker
  ): void {
    if (!this.mapInstance || !this.infoWindow) {
      return;
    }
    this.infoWindow.setContent(
      this.buildSafeInfoContent(
        searched.displayName,
        searched.formattedAddress,
        'Autocomplete Target'
      )
    );
    this.infoWindow.open({
      map: this.mapInstance,
      anchor: markerRef.advancedMarker,
      shouldFocus: false,
    });
  }

  getHubMarkerContent(hub: CivicPlaceHub): HTMLElement {
    const cached = this.hubMarkerElements.get(hub.id);
    if (cached) {
      return cached;
    }
    const badge = document.createElement('div');
    badge.style.display = 'inline-flex';
    badge.style.alignItems = 'center';
    badge.style.gap = '5px';
    badge.style.padding = '4px 8px';
    badge.style.borderRadius = '9999px';
    badge.style.background = '#0f172a';
    badge.style.color = '#f8fafc';
    badge.style.border = '2px solid #38bdf8';
    badge.style.fontSize = '11px';
    badge.style.fontWeight = '700';
    badge.style.boxShadow = '0 4px 10px rgba(15, 23, 42, 0.32)';
    badge.style.whiteSpace = 'nowrap';

    const dot = document.createElement('span');
    dot.style.width = '7px';
    dot.style.height = '7px';
    dot.style.borderRadius = '50%';
    dot.style.background = '#38bdf8';

    const label = document.createElement('span');
    label.textContent =
      hub.displayName.length > 22
        ? `${hub.displayName.slice(0, 21)}…`
        : hub.displayName;

    badge.append(dot, label);
    this.hubMarkerElements.set(hub.id, badge);
    return badge;
  }

  getSearchMarkerContent(searched: SelectedSearchPlace): HTMLElement {
    if (!this.searchMarkerElement) {
      const pin = document.createElement('div');
      pin.style.padding = '5px 10px';
      pin.style.borderRadius = '8px';
      pin.style.background = '#0284c7';
      pin.style.color = '#ffffff';
      pin.style.border = '2px solid #ffffff';
      pin.style.fontSize = '11px';
      pin.style.fontWeight = '700';
      pin.style.boxShadow = '0 4px 12px rgba(2, 132, 199, 0.45)';
      this.searchMarkerElement = pin;
    }
    this.searchMarkerElement.textContent = searched.displayName;
    return this.searchMarkerElement;
  }

  private buildSafeInfoContent(
    title: string,
    subtitle: string,
    category: string
  ): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.style.maxWidth = '240px';
    wrapper.style.fontFamily = 'Inter, system-ui, sans-serif';
    wrapper.style.padding = '2px 0';

    const catEl = document.createElement('div');
    catEl.style.fontSize = '10px';
    catEl.style.fontWeight = '700';
    catEl.style.textTransform = 'uppercase';
    catEl.style.color = '#0284c7';
    catEl.style.marginBottom = '3px';
    catEl.textContent = category;

    const titleEl = document.createElement('div');
    titleEl.style.fontSize = '13px';
    titleEl.style.fontWeight = '700';
    titleEl.style.color = '#0f172a';
    titleEl.style.marginBottom = '3px';
    titleEl.textContent = title;

    const addrEl = document.createElement('div');
    addrEl.style.fontSize = '12px';
    addrEl.style.color = '#475569';
    addrEl.style.lineHeight = '1.35';
    addrEl.textContent = subtitle;

    wrapper.append(catEl, titleEl, addrEl);
    return wrapper;
  }
}
