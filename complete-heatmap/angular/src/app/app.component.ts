import { CommonModule } from '@angular/common';
import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  GoogleMap,
  MapAdvancedMarker,
  MapInfoWindow,
  MapPolygon,
  MapPolyline,
} from '@angular/google-maps';
import { HeatmapLayer } from '@deck.gl/aggregation-layers';
import { GoogleMapsOverlay } from '@deck.gl/google-maps';
import {
  ATTRIBUTION_ID,
  DEFAULT_SHELTER_QUERY,
  FLOOD_HAZARD_ZONES,
  INITIAL_ZOOM,
  MIAMI_CENTER,
  SEED_HEATMAP_INCIDENTS,
} from './data/miami-hazard-seed';
import {
  ActiveInfoWindowData,
  EmergencyShelter,
  EvacuationRouteSummary,
  FloodZone,
  HazardType,
  HeatmapPoint,
  IncidentDraft,
  WeatherReadout,
} from './models/hazard.models';
import { GmpLoaderService, LoadedGmpLibraries } from './services/gmp-loader.service';
import { HazardApiService } from './services/hazard-api.service';

interface ShelterMarkerVm {
  shelter: EmergencyShelter;
  pin: google.maps.marker.PinElement;
}

interface LoggedIncidentMarkerVm {
  point: HeatmapPoint;
  pin: google.maps.marker.PinElement;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    GoogleMap,
    MapAdvancedMarker,
    MapPolygon,
    MapPolyline,
    MapInfoWindow,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit, OnDestroy {
  private readonly gmpLoader = inject(GmpLoaderService);
  private readonly hazardApi = inject(HazardApiService);

  @ViewChild('mapInstance') mapComponent?: GoogleMap;
  @ViewChild('infoWindow') infoWindowComponent?: MapInfoWindow;
  @ViewChild('fallbackCanvas') fallbackCanvasRef?: ElementRef<HTMLCanvasElement>;

  readonly hazardTypes: HazardType[] = [
    'Flash Flooding',
    'Storm Surge',
    'Drainage Overflow',
    'Road Obstruction',
    'Downed Power Line',
  ];

  readonly floodZones: FloodZone[] = FLOOD_HAZARD_ZONES;

  // App readiness & status signals
  readonly hasApiKey = signal<boolean>(false);
  readonly mapsReady = signal<boolean>(false);
  readonly loadError = signal<string | null>(null);
  readonly mobileSidebarOpen = signal<boolean>(false);

  // Map configuration signals
  readonly mapCenter = signal<google.maps.LatLngLiteral>(MIAMI_CENTER);
  readonly mapZoom = signal<number>(INITIAL_ZOOM);
  readonly mapOptions = signal<google.maps.MapOptions>({
    mapId: 'DEMO_MAP_ID',
    internalUsageAttributionIds: [ATTRIBUTION_ID],
    clickableIcons: false,
    streetViewControl: false,
    mapTypeControl: false,
    fullscreenControl: true,
    gestureHandling: 'greedy',
  });

  // Layer toggles
  readonly showHeatmap = signal<boolean>(true);
  readonly showPolygons = signal<boolean>(true);
  readonly webglFallbackActive = signal<boolean>(false);

  // Miami header weather pill
  readonly headerWeather = signal<WeatherReadout | null>(null);

  // Heatmap points (seed telemetry + user-logged reports)
  readonly heatmapPoints = signal<HeatmapPoint[]>([...SEED_HEATMAP_INCIDENTS]);
  readonly userSubmittedCount = computed(
    () => this.heatmapPoints().filter((p) => p.isUserReported).length
  );

  // Incident reporter draft
  readonly incidentDraft = signal<IncidentDraft>({
    lat: MIAMI_CENTER.lat,
    lng: MIAMI_CENTER.lng,
    address: 'Click anywhere on the map to enrich street address...',
    elevationMeters: null,
    weather: null,
    hazardType: 'Flash Flooding',
    notes: '',
    enriching: false,
  });
  readonly reportSubmittedNotice = signal<string | null>(null);

  // Emergency shelters & search
  readonly shelterQuery = signal<string>(DEFAULT_SHELTER_QUERY);
  readonly sheltersLoading = signal<boolean>(false);
  readonly shelterError = signal<string | null>(null);
  readonly shelters = signal<EmergencyShelter[]>([]);
  readonly selectedShelterId = signal<string | null>(null);

  // Evacuation routing
  readonly avoidFlood = signal<boolean>(true);
  readonly routeLoading = signal<boolean>(false);
  readonly routeError = signal<string | null>(null);
  readonly activeRoute = signal<EvacuationRouteSummary | null>(null);

  // InfoWindow state
  readonly infoWindowData = signal<ActiveInfoWindowData | null>(null);

  // Markers with dedicated PinElement instances
  readonly shelterMarkers = signal<ShelterMarkerVm[]>([]);
  readonly loggedIncidentMarkers = signal<LoggedIncidentMarkerVm[]>([]);
  readonly activeIncidentPin = signal<google.maps.marker.PinElement | null>(null);
  readonly bypassWaypointPin = signal<google.maps.marker.PinElement | null>(null);

  // Polyline styling options
  readonly routeHaloOptions: google.maps.PolylineOptions = {
    strokeColor: '#0f172a',
    strokeOpacity: 0.45,
    strokeWeight: 9,
    zIndex: 40,
  };

  readonly routeStrokeOptions = computed<google.maps.PolylineOptions>(() => {
    const route = this.activeRoute();
    const isWarning = route?.intersectsFloodZone ?? false;
    return {
      strokeColor: isWarning ? '#f59e0b' : '#06b6d4',
      strokeOpacity: 0.98,
      strokeWeight: 5,
      zIndex: 45,
    };
  });

  private loadedLibs: LoadedGmpLibraries | null = null;
  private googleMap: google.maps.Map | null = null;
  private deckOverlay: GoogleMapsOverlay | null = null;
  private boundsListener: google.maps.MapsEventListener | null = null;
  private resizeObserver: ResizeObserver | null = null;

  ngOnInit(): void {
    void this.bootstrapMaps();
  }

  ngOnDestroy(): void {
    this.boundsListener?.remove();
    this.resizeObserver?.disconnect();
    if (this.deckOverlay) {
      try {
        this.deckOverlay.setMap(null);
        this.deckOverlay.finalize();
      } catch {
        // Ignore cleanup errors during teardown
      }
      this.deckOverlay = null;
    }
  }

  async bootstrapMaps(): Promise<void> {
    if (!this.gmpLoader.hasValidApiKey()) {
      this.hasApiKey.set(false);
      this.mapsReady.set(false);
      return;
    }

    this.hasApiKey.set(true);
    try {
      const libs = await this.gmpLoader.loadAllLibraries();
      this.loadedLibs = libs;
      this.activeIncidentPin.set(
        new libs.marker.PinElement({
          background: '#dc2626',
          borderColor: '#7f1d1d',
          glyphColor: '#ffffff',
          glyphText: '!',
          scale: 1.12,
        })
      );
      this.bypassWaypointPin.set(
        new libs.marker.PinElement({
          background: '#0891b2',
          borderColor: '#164e63',
          glyphColor: '#ffffff',
          glyphText: 'VIA',
          scale: 0.9,
        })
      );
      this.mapsReady.set(true);

      // Load header weather, initial location enrichment, and emergency shelters in parallel
      void this.loadHeaderWeather();
      void this.enrichDraftAt(MIAMI_CENTER.lat, MIAMI_CENTER.lng);
      void this.findSafeShelters(true);
    } catch (err) {
      this.loadError.set(
        err instanceof Error ? err.message : 'Unable to initialize Google Maps Platform libraries.'
      );
    }
  }

  onMapInitialized(map: google.maps.Map): void {
    this.googleMap = map;
    this.initializeHeatmapOverlay(map);

    this.boundsListener?.remove();
    this.boundsListener = map.addListener('bounds_changed', () => {
      if (this.webglFallbackActive()) {
        this.drawFallbackHeatmap();
      }
    });

    if (typeof ResizeObserver !== 'undefined' && this.fallbackCanvasRef?.nativeElement) {
      const parent = this.fallbackCanvasRef.nativeElement.parentElement;
      if (parent) {
        this.resizeObserver?.disconnect();
        this.resizeObserver = new ResizeObserver(() => {
          if (this.webglFallbackActive()) {
            this.drawFallbackHeatmap();
          }
        });
        this.resizeObserver.observe(parent);
      }
    }
  }

  onMapClick(event: google.maps.MapMouseEvent | google.maps.IconMouseEvent): void {
    if (!event.latLng) {
      return;
    }
    const lat = Number(event.latLng.lat().toFixed(6));
    const lng = Number(event.latLng.lng().toFixed(6));
    this.reportSubmittedNotice.set(null);
    void this.enrichDraftAt(lat, lng);
  }

  async enrichDraftAt(lat: number, lng: number): Promise<void> {
    this.incidentDraft.update((prev) => ({
      ...prev,
      lat,
      lng,
      address: 'Resolving street address, elevation & weather...',
      enriching: true,
    }));

    try {
      const enrichment = await this.hazardApi.enrichLocation(lat, lng);
      this.incidentDraft.update((prev) => ({
        ...prev,
        lat,
        lng,
        address: enrichment.address,
        elevationMeters: enrichment.elevationMeters,
        weather: enrichment.weather,
        enriching: false,
      }));
    } catch {
      this.incidentDraft.update((prev) => ({
        ...prev,
        address: `${lat.toFixed(5)}, ${lng.toFixed(5)} (Miami, FL)`,
        enriching: false,
      }));
    }
  }

  updateDraftHazardType(hazardType: HazardType): void {
    this.incidentDraft.update((prev) => ({ ...prev, hazardType }));
  }

  updateDraftNotes(notes: string): void {
    this.incidentDraft.update((prev) => ({ ...prev, notes }));
  }

  submitHazardReport(): void {
    const draft = this.incidentDraft();
    const weightByType: Record<HazardType, number> = {
      'Storm Surge': 1.0,
      'Flash Flooding': 0.95,
      'Drainage Overflow': 0.85,
      'Road Obstruction': 0.8,
      'Downed Power Line': 0.85,
    };

    const newPoint: HeatmapPoint = {
      id: `user-${Date.now()}`,
      lat: draft.lat,
      lng: draft.lng,
      weight: weightByType[draft.hazardType] ?? 0.9,
      type: draft.hazardType,
      address: draft.address,
      elevationMeters: draft.elevationMeters,
      notes: draft.notes.trim() || undefined,
      timestamp: new Date().toISOString(),
      isUserReported: true,
    };

    this.heatmapPoints.update((pts) => [...pts, newPoint]);

    if (this.loadedLibs) {
      const pin = new this.loadedLibs.marker.PinElement({
        background: '#f97316',
        borderColor: '#9a3412',
        glyphColor: '#ffffff',
        glyphText: 'R',
        scale: 0.95,
      });
      this.loggedIncidentMarkers.update((list) => [...list, { point: newPoint, pin }]);
    }

    this.incidentDraft.update((prev) => ({ ...prev, notes: '' }));
    this.reportSubmittedNotice.set(
      `Logged ${newPoint.type} at ${draft.address.split(',')[0]} and updated heatmap.`
    );
    this.syncHeatmapLayer();
  }

  toggleHeatmapLayer(): void {
    this.showHeatmap.update((v) => !v);
    this.syncHeatmapLayer();
  }

  togglePolygonLayer(): void {
    this.showPolygons.update((v) => !v);
  }

  toggleAvoidFlood(): void {
    this.avoidFlood.update((v) => !v);
    const currentRoute = this.activeRoute();
    if (currentRoute) {
      void this.routeToShelter(currentRoute.shelter);
    }
  }

  async findSafeShelters(autoRouteFirst = false): Promise<void> {
    if (!this.mapsReady()) {
      return;
    }
    this.sheltersLoading.set(true);
    this.shelterError.set(null);

    try {
      const draft = this.incidentDraft();
      const center = { lat: draft.lat, lng: draft.lng };
      const results = await this.hazardApi.searchEmergencyShelters(this.shelterQuery(), center);
      this.shelters.set(results);

      if (this.loadedLibs) {
        const markers: ShelterMarkerVm[] = results.map((shelter) => ({
          shelter,
          pin: new this.loadedLibs!.marker.PinElement({
            background: shelter.category === 'hospital' ? '#059669' : '#0284c7',
            borderColor: shelter.category === 'hospital' ? '#064e3b' : '#0c4a6e',
            glyphColor: '#ffffff',
            glyphText: shelter.category === 'hospital' ? 'H' : 'C',
            scale: 1.0,
          }),
        }));
        this.shelterMarkers.set(markers);
      }

      if (results.length === 0) {
        this.shelterError.set('No shelters matched that query in Miami. Try a broader term.');
      } else if (autoRouteFirst) {
        await this.routeToShelter(results[0]);
      }
    } catch (err) {
      this.shelterError.set(
        err instanceof Error ? err.message : 'Unable to search shelters via Places API (New).'
      );
    } finally {
      this.sheltersLoading.set(false);
    }
  }

  async routeToShelter(shelter: EmergencyShelter): Promise<void> {
    if (!this.mapsReady()) {
      return;
    }

    this.selectedShelterId.set(shelter.id);
    this.routeLoading.set(true);
    this.routeError.set(null);

    const draft = this.incidentDraft();
    const origin = { lat: draft.lat, lng: draft.lng };
    const originLabel = draft.address.startsWith('Resolving')
      ? `${draft.lat.toFixed(4)}, ${draft.lng.toFixed(4)}`
      : draft.address.split(',')[0];

    try {
      const summary = await this.hazardApi.computeEvacuationRoute(
        origin,
        originLabel,
        shelter,
        this.floodZones,
        this.avoidFlood()
      );
      this.activeRoute.set(summary);
      this.fitRouteBounds(summary);
    } catch (err) {
      this.routeError.set(
        err instanceof Error ? err.message : 'Failed to compute evacuation route.'
      );
    } finally {
      this.routeLoading.set(false);
    }
  }

  openShelterInfo(shelter: EmergencyShelter, markerRef: MapAdvancedMarker): void {
    const lines: string[] = [shelter.address];
    if (shelter.rating !== null) {
      const count = shelter.userRatingCount ? ` (${shelter.userRatingCount} reviews)` : '';
      lines.push(`Rating: ${shelter.rating.toFixed(1)} / 5${count}`);
    }
    if (shelter.businessStatus) {
      lines.push(`Status: ${shelter.businessStatus.replace(/_/g, ' ')}`);
    }

    this.infoWindowData.set({
      title: shelter.name,
      subtitle: shelter.category === 'hospital' ? 'Emergency Hospital' : 'Community Shelter',
      detailLines: lines,
      badge: shelter.category === 'hospital' ? 'HOSPITAL' : 'SHELTER',
    });
    this.infoWindowComponent?.open(markerRef);
  }

  openIncidentInfo(point: HeatmapPoint, markerRef: MapAdvancedMarker): void {
    const lines: string[] = [
      point.address ?? `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`,
    ];
    if (point.elevationMeters !== undefined && point.elevationMeters !== null) {
      lines.push(`Elevation: ${point.elevationMeters} m above MSL`);
    }
    if (point.notes) {
      lines.push(`Notes: ${point.notes}`);
    }

    this.infoWindowData.set({
      title: point.type,
      subtitle: 'Citizen Hazard Report',
      detailLines: lines,
      badge: 'REPORTED',
    });
    this.infoWindowComponent?.open(markerRef);
  }

  openActiveDraftInfo(markerRef: MapAdvancedMarker): void {
    const draft = this.incidentDraft();
    const lines: string[] = [draft.address];
    if (draft.elevationMeters !== null) {
      lines.push(`Terrain Elevation: ${draft.elevationMeters} m`);
    }
    if (draft.weather?.source === 'live') {
      lines.push(
        `Weather: ${draft.weather.conditionText}, Wind ${draft.weather.windSpeedMph ?? '--'} mph`
      );
    }
    this.infoWindowData.set({
      title: 'Selected Incident Origin',
      subtitle: `${draft.lat.toFixed(5)}, ${draft.lng.toFixed(5)}`,
      detailLines: lines,
      badge: 'ACTIVE POINT',
    });
    this.infoWindowComponent?.open(markerRef);
  }

  getPolygonOptions(zone: FloodZone): google.maps.PolygonOptions {
    return {
      fillColor: zone.fillColor,
      fillOpacity: zone.severity === 'critical' ? 0.28 : 0.22,
      strokeColor: zone.strokeColor,
      strokeOpacity: 0.85,
      strokeWeight: 2,
      clickable: false,
      zIndex: 10,
    };
  }

  formatCoordinate(value: number): string {
    return value.toFixed(5);
  }

  private async loadHeaderWeather(): Promise<void> {
    const readout = await this.hazardApi.fetchCurrentWeather(MIAMI_CENTER.lat, MIAMI_CENTER.lng);
    this.headerWeather.set(readout);
  }

  private fitRouteBounds(summary: EvacuationRouteSummary): void {
    if (!this.googleMap || !this.loadedLibs || summary.path.length === 0) {
      return;
    }
    const bounds = new this.loadedLibs.core.LatLngBounds();
    bounds.extend(summary.origin);
    bounds.extend(summary.shelter.location);
    for (const pt of summary.path) {
      bounds.extend(pt);
    }
    this.googleMap.fitBounds(bounds, { top: 48, right: 48, bottom: 84, left: 48 });
  }

  private checkWebGL2Support(): boolean {
    try {
      const canvas = document.createElement('canvas');
      return Boolean(canvas.getContext('webgl2'));
    } catch {
      return false;
    }
  }

  private initializeHeatmapOverlay(map: google.maps.Map): void {
    if (!this.checkWebGL2Support()) {
      this.webglFallbackActive.set(true);
      this.drawFallbackHeatmap();
      return;
    }

    try {
      this.deckOverlay = new GoogleMapsOverlay({
        interleaved: false,
        layers: this.showHeatmap() ? [this.createDeckHeatmapLayer()] : [],
        onError: () => {
          this.activateCanvasFallback();
        },
      });
      this.deckOverlay.setMap(map);
      this.webglFallbackActive.set(false);
    } catch {
      this.activateCanvasFallback();
    }
  }

  private activateCanvasFallback(): void {
    if (this.deckOverlay) {
      try {
        this.deckOverlay.setMap(null);
        this.deckOverlay.finalize();
      } catch {
        // Ignore cleanup failures when WebGL context is unavailable
      }
      this.deckOverlay = null;
    }
    this.webglFallbackActive.set(true);
    this.drawFallbackHeatmap();
  }

  private createDeckHeatmapLayer(): HeatmapLayer<HeatmapPoint> {
    return new HeatmapLayer<HeatmapPoint>({
      id: 'miami-flood-heatmap',
      data: this.heatmapPoints(),
      getPosition: (d) => [d.lng, d.lat],
      getWeight: (d) => d.weight,
      radiusPixels: 42,
      intensity: 1.35,
      threshold: 0.06,
      aggregation: 'SUM',
      colorRange: [
        [255, 255, 178, 170],
        [254, 217, 118, 195],
        [254, 178, 76, 210],
        [253, 141, 60, 225],
        [240, 59, 32, 235],
        [189, 0, 38, 245],
      ],
    });
  }

  private syncHeatmapLayer(): void {
    if (this.webglFallbackActive()) {
      this.drawFallbackHeatmap();
      return;
    }
    if (this.deckOverlay) {
      try {
        this.deckOverlay.setProps({
          layers: this.showHeatmap() ? [this.createDeckHeatmapLayer()] : [],
        });
      } catch {
        this.activateCanvasFallback();
      }
    }
  }

  private drawFallbackHeatmap(): void {
    const canvasEl = this.fallbackCanvasRef?.nativeElement;
    const map = this.googleMap;
    if (!canvasEl || !map) {
      return;
    }

    const parent = canvasEl.parentElement;
    const width = parent?.clientWidth ?? 800;
    const height = parent?.clientHeight ?? 600;
    if (canvasEl.width !== width || canvasEl.height !== height) {
      canvasEl.width = width;
      canvasEl.height = height;
    }

    const ctx = canvasEl.getContext('2d');
    if (!ctx) {
      return;
    }
    ctx.clearRect(0, 0, width, height);

    if (!this.showHeatmap()) {
      return;
    }

    const center = map.getCenter();
    const zoom = map.getZoom();
    if (!center || zoom === undefined) {
      return;
    }

    const scale = 256 * Math.pow(2, zoom);
    const project = (lat: number, lng: number): { x: number; y: number } => {
      const siny = Math.min(Math.max(Math.sin((lat * Math.PI) / 180), -0.9999), 0.9999);
      const x = ((lng + 180) / 360) * scale;
      const y = (0.5 - Math.log((1 + siny) / (1 - siny)) / (4 * Math.PI)) * scale;
      return { x, y };
    };

    const centerPx = project(center.lat(), center.lng());
    const radius = Math.max(22, Math.min(54, zoom * 3.1));

    for (const pt of this.heatmapPoints()) {
      const ptPx = project(pt.lat, pt.lng);
      const x = width / 2 + (ptPx.x - centerPx.x);
      const y = height / 2 + (ptPx.y - centerPx.y);
      if (x < -radius || y < -radius || x > width + radius || y > height + radius) {
        continue;
      }
      const alpha = Math.min(0.62, 0.25 + pt.weight * 0.35);
      const grad = ctx.createRadialGradient(x, y, 2, x, y, radius);
      grad.addColorStop(0, `rgba(189, 0, 38, ${alpha})`);
      grad.addColorStop(0.45, `rgba(253, 141, 60, ${alpha * 0.72})`);
      grad.addColorStop(1, 'rgba(255, 255, 178, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
