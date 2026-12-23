import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GoogleMap, MapAdvancedMarker, MapPolyline } from '@angular/google-maps';
import { ElevationProfileComponent } from './components/elevation-profile/elevation-profile.component';
import {
  ElevationSample,
  LoadedMapsLibraries,
  MapsLoaderService,
  PlaceSummary,
  TrailElevationSummary,
} from './services/maps-loader.service';
import {
  ATTRIBUTION_ID,
  CameraState,
  INITIAL_CENTER,
  LAKE_TAHOE_TRAIL_PATH,
  SEED_SEARCH_QUERY,
  TOUR_CHAPTERS,
  TourChapter,
} from './trail-data';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    GoogleMap,
    MapAdvancedMarker,
    MapPolyline,
    ElevationProfileComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly mapsLoader = inject(MapsLoaderService);
  private readonly ngZone = inject(NgZone);

  @ViewChild('map3dElement', { static: false })
  private map3dRef?: ElementRef<google.maps.maps3d.Map3DElement>;

  @ViewChild('autocompleteHost', { static: false })
  private autocompleteHostRef?: ElementRef<HTMLDivElement>;

  readonly Math = Math;
  readonly chapters = TOUR_CHAPTERS;
  readonly trailPath2d: google.maps.LatLngLiteral[] = LAKE_TAHOE_TRAIL_PATH.map((p) => ({
    lat: p.lat,
    lng: p.lng,
  }));

  readonly polyline2dOptions: google.maps.PolylineOptions = {
    strokeColor: 'rgb(255, 0, 0)',
    strokeOpacity: 0.95,
    strokeWeight: 5,
    geodesic: true,
  };

  readonly map2dOptions: google.maps.MapOptions = {
    mapId: 'DEMO_MAP_ID',
    mapTypeId: 'hybrid',
    disableDefaultUI: false,
    gestureHandling: 'greedy',
    internalUsageAttributionIds: [ATTRIBUTION_ID],
  };

  // Reactive UI state
  readonly mapsReady = signal(false);
  readonly missingApiKey = signal(false);
  readonly map3dUnavailableReason = signal<string | null>(null);
  readonly viewMode = signal<'3d' | '2d'>('3d');
  readonly sidebarCollapsed = signal(false);

  readonly activeChapterId = signal<TourChapter['id']>('overview');
  readonly autoPlayActive = signal(false);
  readonly cameraState = signal<CameraState>(TOUR_CHAPTERS[0].camera);

  readonly elevationSummary = signal<TrailElevationSummary | null>(null);
  readonly elevationLoading = signal(false);
  readonly elevationError = signal<string | null>(null);

  readonly selectedPlace = signal<PlaceSummary | null>(null);
  readonly placeLoading = signal(false);
  readonly placeError = signal<string | null>(null);

  searchQuery = '';
  readonly searchBusy = signal(false);

  readonly activeChapter = computed(
    () =>
      this.chapters.find((c) => c.id === this.activeChapterId()) ?? this.chapters[0]
  );

  readonly map2dCenter = computed<google.maps.LatLngLiteral>(() => ({
    lat: this.cameraState().center.lat,
    lng: this.cameraState().center.lng,
  }));

  readonly map2dZoom = computed(() => {
    const range = this.cameraState().range;
    if (range > 2600) return 14;
    if (range > 1600) return 15;
    return 16;
  });

  private libs: LoadedMapsLibraries | null = null;
  private searchedMarker3d: google.maps.maps3d.Marker3DInteractiveElement | null = null;
  private searchedPopover3d: google.maps.maps3d.PopoverElement | null = null;
  private focusMarker3d: google.maps.maps3d.Marker3DElement | null = null;
  private autoPlayTimer: ReturnType<typeof setInterval> | null = null;
  private placeCache = new Map<string, PlaceSummary>();
  private cleanupListeners: Array<() => void> = [];
  private destroyed = false;

  ngOnInit(): void {
    if (!this.mapsLoader.hasValidApiKey()) {
      this.missingApiKey.set(true);
      this.elevationError.set('Add GOOGLE_MAPS_API_KEY in .env for live Elevation API data');
      this.placeError.set('Add GOOGLE_MAPS_API_KEY in .env to enable live Places API search.');
      return;
    }
  }

  async ngAfterViewInit(): Promise<void> {
    if (this.missingApiKey()) {
      return;
    }
    await this.initializeGoogleMaps();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stopAutoPlay();
    for (const unlisten of this.cleanupListeners) {
      unlisten();
    }
    this.cleanupListeners = [];
  }

  private async initializeGoogleMaps(): Promise<void> {
    try {
      const libs = await this.mapsLoader.loadLibraries();
      if (this.destroyed) {
        return;
      }
      this.libs = libs;
      this.mapsReady.set(true);

      await this.setupMap3D(libs);
      this.setupPlaceAutocomplete(libs);
      void this.loadElevationProfile();
      void this.loadSeedPlace();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to load Google Maps Platform libraries.';
      this.map3dUnavailableReason.set(message);
    }
  }

  private async setupMap3D(libs: LoadedMapsLibraries): Promise<void> {
    if (typeof customElements !== 'undefined' && customElements.whenDefined) {
      await customElements.whenDefined('gmp-map-3d');
    }
    const map3d = this.map3dRef?.nativeElement;
    if (!map3d || this.destroyed) {
      return;
    }

    map3d.internalUsageAttributionIds = [ATTRIBUTION_ID];

    const onMapError = () => {
      this.ngZone.run(() => {
        this.map3dUnavailableReason.set(
          'Photorealistic 3D WebGL context could not initialize in this browser. Switch to 2D Topo Map or enable hardware WebGL2.'
        );
      });
    };
    map3d.addEventListener('gmp-error', onMapError);
    this.cleanupListeners.push(() => map3d.removeEventListener('gmp-error', onMapError));

    const syncCameraTelemetry = () => {
      this.ngZone.run(() => {
        const current = this.cameraState();
        const center = map3d.center;
        this.cameraState.set({
          center: center
            ? {
                lat: center.lat,
                lng: center.lng,
                altitude: center.altitude ?? current.center.altitude,
              }
            : current.center,
          heading:
            typeof map3d.heading === 'number' && Number.isFinite(map3d.heading)
              ? map3d.heading
              : current.heading,
          tilt:
            typeof map3d.tilt === 'number' && Number.isFinite(map3d.tilt)
              ? map3d.tilt
              : current.tilt,
          range:
            typeof map3d.range === 'number' && Number.isFinite(map3d.range)
              ? map3d.range
              : current.range,
        });
      });
    };

    const telemetryEvents = [
      'gmp-headingchange',
      'gmp-tiltchange',
      'gmp-rangechange',
      'gmp-centerchange',
    ] as const;
    for (const evtName of telemetryEvents) {
      map3d.addEventListener(evtName, syncCameraTelemetry);
      this.cleanupListeners.push(() => map3d.removeEventListener(evtName, syncCameraTelemetry));
    }

    // Extruded bright-red RGB(255, 0, 0) 3D trail polyline
    const { Polyline3DElement, Marker3DInteractiveElement, PopoverElement } = libs.maps3d;
    const { PinElement } = libs.marker;

    const trailPolyline = new Polyline3DElement({
      path: LAKE_TAHOE_TRAIL_PATH.map((pt) => ({
        lat: pt.lat,
        lng: pt.lng,
        altitude: 18,
      })),
      strokeColor: 'rgb(255, 0, 0)',
      outerColor: 'rgba(255, 255, 255, 0.85)',
      outerWidth: 0.25,
      strokeWidth: 8,
      altitudeMode: 'RELATIVE_TO_GROUND',
      extruded: true,
      drawsOccludedSegments: true,
    });
    map3d.append(trailPolyline);

    // Interactive 3D trailhead and viewpoint markers
    for (const chapter of this.chapters) {
      const pin = new PinElement({
        glyphText: String(chapter.stepNumber),
        scale: 1.2,
        background: '#dc2626',
        borderColor: '#ffffff',
        glyphColor: '#ffffff',
      });

      const popover = new PopoverElement();
      const header = document.createElement('span');
      header.slot = 'header';
      header.textContent = chapter.shortTitle;

      const body = document.createElement('div');
      body.textContent = `${chapter.subtitle} — ${chapter.description}`;
      popover.append(header, body);

      const marker = new Marker3DInteractiveElement({
        position: chapter.markerPosition,
        altitudeMode: 'RELATIVE_TO_GROUND',
        extruded: true,
        title: chapter.label,
        gmpPopoverTargetElement: popover,
      });
      marker.append(pin);

      const onMarkerClick = () => {
        this.ngZone.run(() => {
          this.selectChapter(chapter, false);
        });
      };
      marker.addEventListener('gmp-click', onMarkerClick);
      this.cleanupListeners.push(() => marker.removeEventListener('gmp-click', onMarkerClick));

      map3d.append(marker);
      map3d.append(popover);
    }
  }

  private setupPlaceAutocomplete(libs: LoadedMapsLibraries): void {
    const host = this.autocompleteHostRef?.nativeElement;
    if (!host || this.destroyed) {
      return;
    }

    const { PlaceAutocompleteElement } = libs.places;
    const autocomplete = new PlaceAutocompleteElement({
      locationBias: {
        center: { lat: INITIAL_CENTER.lat, lng: INITIAL_CENTER.lng },
        radius: 35000,
      },
      placeholder: 'Autocomplete Lake Tahoe landmark...',
      internalUsageAttributionIds: [ATTRIBUTION_ID],
    });

    const onSelect = async (event: Event) => {
      const selectEvent = event as google.maps.places.PlacePredictionSelectEvent;
      if (!selectEvent.placePrediction) {
        return;
      }
      this.stopAutoPlay();
      this.ngZone.run(() => {
        this.searchBusy.set(true);
        this.placeError.set(null);
      });
      try {
        const place = selectEvent.placePrediction.toPlace();
        const summary = await this.mapsLoader.hydrateSelectedPlace(place);
        if (summary && !this.destroyed) {
          this.ngZone.run(() => {
            this.searchQuery = summary.displayName;
            this.focusSearchedPlace(summary);
          });
        }
      } catch (err) {
        this.ngZone.run(() => {
          this.placeError.set(
            err instanceof Error ? err.message : 'Unable to fetch selected place details.'
          );
        });
      } finally {
        this.ngZone.run(() => this.searchBusy.set(false));
      }
    };

    autocomplete.addEventListener('gmp-select', onSelect);
    this.cleanupListeners.push(() => autocomplete.removeEventListener('gmp-select', onSelect));

    host.replaceChildren(autocomplete);
  }

  private async loadElevationProfile(): Promise<void> {
    this.elevationLoading.set(true);
    this.elevationError.set(null);
    try {
      const summary = await this.mapsLoader.fetchTrailElevationProfile(LAKE_TAHOE_TRAIL_PATH, 64);
      if (!this.destroyed) {
        this.elevationSummary.set(summary);
      }
    } catch (error) {
      if (!this.destroyed) {
        this.elevationError.set(
          error instanceof Error ? error.message : 'Elevation profile request failed.'
        );
      }
    } finally {
      if (!this.destroyed) {
        this.elevationLoading.set(false);
      }
    }
  }

  private async loadSeedPlace(): Promise<void> {
    await this.enrichViewpointPlace(SEED_SEARCH_QUERY, 'overview');
  }

  private async enrichViewpointPlace(query: string, cacheKey?: string): Promise<void> {
    if (!this.mapsLoader.hasValidApiKey()) {
      return;
    }
    if (cacheKey && this.placeCache.has(cacheKey)) {
      this.selectedPlace.set(this.placeCache.get(cacheKey)!);
      this.placeError.set(null);
      return;
    }

    this.placeLoading.set(true);
    this.placeError.set(null);
    try {
      const summary = await this.mapsLoader.searchPlaceByText(query);
      if (summary && !this.destroyed) {
        if (cacheKey) {
          this.placeCache.set(cacheKey, summary);
        }
        this.selectedPlace.set(summary);
      }
    } catch (error) {
      if (!this.destroyed) {
        this.placeError.set(
          error instanceof Error ? error.message : 'Places API lookup unavailable.'
        );
      }
    } finally {
      if (!this.destroyed) {
        this.placeLoading.set(false);
      }
    }
  }

  selectChapter(chapter: TourChapter, fromAutoPlay = false): void {
    if (!fromAutoPlay) {
      this.stopAutoPlay();
    }

    this.activeChapterId.set(chapter.id);
    this.cameraState.set({ ...chapter.camera });
    this.flyToCamera(chapter.camera, 2400);
    void this.enrichViewpointPlace(chapter.placeQuery, chapter.id);
  }

  toggleAutoPlay(): void {
    if (this.autoPlayActive()) {
      this.stopAutoPlay();
      return;
    }
    this.autoPlayActive.set(true);
    this.advanceAutoPlayStep();
    this.autoPlayTimer = setInterval(() => {
      this.advanceAutoPlayStep();
    }, 4200);
  }

  private advanceAutoPlayStep(): void {
    const idx = this.chapters.findIndex((c) => c.id === this.activeChapterId());
    const nextChapter = this.chapters[(idx + 1) % this.chapters.length];
    this.selectChapter(nextChapter, true);
  }

  private stopAutoPlay(): void {
    if (this.autoPlayTimer !== null) {
      clearInterval(this.autoPlayTimer);
      this.autoPlayTimer = null;
    }
    this.autoPlayActive.set(false);
  }

  async onSearchSubmit(): Promise<void> {
    const query = this.searchQuery.trim();
    if (!query || !this.mapsLoader.hasValidApiKey()) {
      return;
    }
    this.stopAutoPlay();
    this.searchBusy.set(true);
    this.placeError.set(null);
    try {
      const summary = await this.mapsLoader.searchPlaceByText(query);
      if (!summary) {
        this.placeError.set(`No place found for "${query}". Try a Lake Tahoe landmark.`);
        return;
      }
      this.focusSearchedPlace(summary);
    } catch (error) {
      this.placeError.set(
        error instanceof Error ? error.message : 'Unable to complete landmark search.'
      );
    } finally {
      this.searchBusy.set(false);
    }
  }

  private focusSearchedPlace(summary: PlaceSummary): void {
    this.selectedPlace.set(summary);
    this.placeError.set(null);

    const altitude = typeof summary.elevationM === 'number' ? summary.elevationM + 35 : 1950;
    const targetCamera: CameraState = {
      center: {
        lat: summary.location.lat,
        lng: summary.location.lng,
        altitude,
      },
      heading: 25,
      tilt: 66,
      range: 1300,
    };

    this.cameraState.set(targetCamera);
    this.flyToCamera(targetCamera, 2600);
    this.upsertSearchedMarker3D(summary);
  }

  private upsertSearchedMarker3D(summary: PlaceSummary): void {
    const map3d = this.map3dRef?.nativeElement;
    if (!map3d || !this.libs) {
      return;
    }

    if (this.searchedMarker3d) {
      this.searchedMarker3d.remove();
      this.searchedMarker3d = null;
    }
    if (this.searchedPopover3d) {
      this.searchedPopover3d.remove();
      this.searchedPopover3d = null;
    }

    const { Marker3DInteractiveElement, PopoverElement } = this.libs.maps3d;
    const { PinElement } = this.libs.marker;

    const pin = new PinElement({
      glyphText: '★',
      scale: 1.3,
      background: '#0ea5e9',
      borderColor: '#ffffff',
      glyphColor: '#ffffff',
    });

    const popover = new PopoverElement({ open: true });
    const header = document.createElement('span');
    header.slot = 'header';
    header.textContent = summary.displayName;
    const body = document.createElement('div');
    body.textContent = summary.formattedAddress || 'Searched Lake Tahoe Landmark';
    popover.append(header, body);

    const marker = new Marker3DInteractiveElement({
      position: {
        lat: summary.location.lat,
        lng: summary.location.lng,
        altitude: 45,
      },
      altitudeMode: 'RELATIVE_TO_GROUND',
      extruded: true,
      title: summary.displayName,
      gmpPopoverTargetElement: popover,
    });
    marker.append(pin);

    map3d.append(marker);
    map3d.append(popover);
    this.searchedMarker3d = marker;
    this.searchedPopover3d = popover;
  }

  onElevationSampleSelected(sample: ElevationSample): void {
    this.stopAutoPlay();
    const targetCamera: CameraState = {
      center: {
        lat: sample.lat,
        lng: sample.lng,
        altitude: sample.elevationM + 30,
      },
      heading: this.cameraState().heading,
      tilt: 68,
      range: 950,
    };

    this.cameraState.set(targetCamera);
    this.flyToCamera(targetCamera, 1600);
    this.upsertElevationFocusMarker(sample);
  }

  private upsertElevationFocusMarker(sample: ElevationSample): void {
    const map3d = this.map3dRef?.nativeElement;
    if (!map3d || !this.libs) {
      return;
    }
    const { Marker3DElement } = this.libs.maps3d;
    const { PinElement } = this.libs.marker;

    if (this.focusMarker3d) {
      this.focusMarker3d.remove();
      this.focusMarker3d = null;
    }

    const pin = new PinElement({
      glyphText: `${Math.round(sample.elevationM)}`,
      scale: 1.0,
      background: '#f59e0b',
      borderColor: '#0f172a',
      glyphColor: '#0f172a',
    });

    const marker = new Marker3DElement({
      position: {
        lat: sample.lat,
        lng: sample.lng,
        altitude: 28,
      },
      altitudeMode: 'RELATIVE_TO_GROUND',
      extruded: true,
      label: `${Math.round(sample.elevationM)} m`,
    });
    marker.append(pin);
    map3d.append(marker);
    this.focusMarker3d = marker;
  }

  private flyToCamera(camera: CameraState, durationMillis: number): void {
    const map3d = this.map3dRef?.nativeElement;
    if (!map3d || typeof map3d.flyCameraTo !== 'function') {
      return;
    }
    try {
      if (typeof map3d.stopCameraAnimation === 'function') {
        map3d.stopCameraAnimation();
      }
      map3d.flyCameraTo({
        endCamera: {
          center: {
            lat: camera.center.lat,
            lng: camera.center.lng,
            altitude: camera.center.altitude,
          },
          heading: camera.heading,
          tilt: camera.tilt,
          range: camera.range,
        },
        durationMillis,
      });
    } catch {
      // Fallback to direct property updates if flyCameraTo cannot run (e.g. headless WebGL absent)
      map3d.center = camera.center;
      map3d.heading = camera.heading;
      map3d.tilt = camera.tilt;
      map3d.range = camera.range;
    }
  }

  setViewMode(mode: '3d' | '2d'): void {
    this.viewMode.set(mode);
  }

  toggleSidebar(): void {
    this.sidebarCollapsed.update((v) => !v);
  }

  formatHeading(deg: number): string {
    const normalized = ((Math.round(deg) % 360) + 360) % 360;
    return `${normalized}°`;
  }

  formatRange(meters: number): string {
    if (meters >= 1000) {
      return `${(meters / 1000).toFixed(2)} km`;
    }
    return `${Math.round(meters)} m`;
  }
}
