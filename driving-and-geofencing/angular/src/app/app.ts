import { CommonModule } from '@angular/common';
import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  NgZone,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  GoogleMap,
  MapAdvancedMarker,
  MapInfoWindow,
  MapPolygon,
  MapPolyline,
} from '@angular/google-maps';
import { TerraDraw, TerraDrawPolygonMode, TerraDrawSelectMode } from 'terra-draw';
import { TerraDrawGoogleMapsAdapter } from 'terra-draw-google-maps-adapter';
import {
  AUSTIN_CENTER,
  AUSTIN_DEFAULT_ZOOM,
  DEFAULT_AUDIT_SEARCH_QUERY,
  GMP_ATTRIBUTION_ID,
  SEEDED_GEOFENCES,
  WORKER_PRESETS,
} from './data/austin-seed.data';
import {
  AuditStop,
  GeofenceTransition,
  GeofenceZone,
  InfoWindowData,
  LatLngPoint,
  RouteSummaryInfo,
  TerraDrawModeName,
  WorkerPreset,
} from './models/workforce.models';
import { GoogleMapsLoaderService } from './services/google-maps-loader.service';
import { WorkforceMapsService } from './services/workforce-maps.service';

interface StopMarkerView {
  stop: AuditStop;
  pin: google.maps.marker.PinElement;
}

interface PolygonViewItem {
  zone: GeofenceZone;
  isActive: boolean;
  options: google.maps.PolygonOptions;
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
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit, OnDestroy {
  private readonly mapsLoader = inject(GoogleMapsLoaderService);
  private readonly workforceMaps = inject(WorkforceMapsService);
  private readonly ngZone = inject(NgZone);

  readonly googleMapRef = viewChild(GoogleMap);
  readonly infoWindowRef = viewChild(MapInfoWindow);
  readonly stopMarkerRefs = viewChildren<MapAdvancedMarker>('stopMarker');

  // Loader & API readiness signals
  readonly mapsLoaded = this.mapsLoader.isLoaded;
  readonly mapsLoading = this.mapsLoader.isLoading;
  readonly hasApiKey = this.mapsLoader.hasApiKey;
  readonly mapLoadError = this.mapsLoader.loadError;

  // Map configuration
  readonly mapCenter = signal<google.maps.LatLngLiteral>(AUSTIN_CENTER);
  readonly mapZoom = signal<number>(AUSTIN_DEFAULT_ZOOM);
  readonly mapOptions: google.maps.MapOptions = {
    mapId: 'DEMO_MAP_ID',
    internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: true,
    clickableIcons: false,
  };

  readonly routePolylineOptions: google.maps.PolylineOptions = {
    strokeColor: '#1A73E8',
    strokeOpacity: 0.9,
    strokeWeight: 5,
    zIndex: 40,
  };

  // Geofence & Terra Draw state
  readonly seededZones = signal<GeofenceZone[]>(SEEDED_GEOFENCES);
  readonly drawnZones = signal<GeofenceZone[]>([]);
  readonly allZones = computed<GeofenceZone[]>(() => [
    ...this.seededZones(),
    ...this.drawnZones(),
  ]);
  readonly drawMode = signal<TerraDrawModeName>('static');
  readonly terraDrawReady = signal(false);

  // Worker GPS & Attendance state
  readonly workerPresets: WorkerPreset[] = WORKER_PRESETS;
  readonly selectedPresetId = signal<string>(WORKER_PRESETS[0].id);
  readonly workerPosition = signal<LatLngPoint>(WORKER_PRESETS[0].position);
  readonly workerAddress = signal<string>('Resolving Austin street address...');
  readonly geocodingBusy = signal(false);
  readonly activeZone = signal<GeofenceZone | null>(null);
  readonly lastZoneName = signal<string | null>(null);
  readonly transitionState = signal<GeofenceTransition>('steady');
  readonly clockedInAt = signal<string | null>(null);
  readonly clockedInZone = signal<string | null>(null);

  readonly isInsideGeofence = computed(() => this.activeZone() !== null);
  readonly canClockIn = computed(() => this.isInsideGeofence() && this.clockedInAt() === null);

  // Audit stops & Routes API optimization state
  readonly searchQuery = signal<string>(DEFAULT_AUDIT_SEARCH_QUERY);
  readonly searchBusy = signal(false);
  readonly routeBusy = signal(false);
  readonly auditError = signal<string | null>(null);
  readonly auditStops = signal<AuditStop[]>([]);
  readonly routePath = signal<LatLngPoint[]>([]);
  readonly routeSummary = signal<RouteSummaryInfo | null>(null);
  readonly selectedStopId = signal<string | null>(null);
  readonly selectedInfo = signal<InfoWindowData | null>(null);

  // Computed visual map primitives (re-created only when dependencies change)
  readonly seededPolygonViews = computed<PolygonViewItem[]>(() => {
    const activeId = this.activeZone()?.id ?? null;
    return this.seededZones().map((zone) => {
      const isActive = zone.id === activeId;
      return {
        zone,
        isActive,
        options: {
          fillColor: zone.color,
          fillOpacity: isActive ? 0.3 : 0.16,
          strokeColor: zone.color,
          strokeOpacity: 0.95,
          strokeWeight: isActive ? 3 : 2,
          clickable: true,
          zIndex: isActive ? 15 : 10,
        },
      };
    });
  });

  readonly workerPin = computed<google.maps.marker.PinElement | null>(() => {
    if (!this.mapsLoaded() || !google.maps.marker?.PinElement) {
      return null;
    }
    const inside = this.isInsideGeofence();
    return new google.maps.marker.PinElement({
      background: inside ? '#0F9D58' : '#D93025',
      borderColor: inside ? '#0B6E3D' : '#A51D15',
      glyphColor: '#FFFFFF',
      glyphText: 'W',
      scale: 1.15,
    });
  });

  readonly stopMarkerViews = computed<StopMarkerView[]>(() => {
    if (!this.mapsLoaded() || !google.maps.marker?.PinElement) {
      return [];
    }
    return this.auditStops().map((stop) => {
      const pin = new google.maps.marker.PinElement({
        background: '#1A73E8',
        borderColor: '#0D47A1',
        glyphColor: '#FFFFFF',
        glyphText: String(stop.optimizedOrder),
        scale: 1.0,
      });
      return { stop, pin };
    });
  });

  private terraDraw: TerraDraw | null = null;
  private mapInstance: google.maps.Map | null = null;
  private previousActiveZoneId: string | null = null;
  private destroyed = false;
  private paneObserver: MutationObserver | null = null;
  private idleListener: google.maps.MapsEventListener | null = null;
  private tilesListener: google.maps.MapsEventListener | null = null;

  async ngOnInit(): Promise<void> {
    const ok = await this.mapsLoader.ensureLoaded();
    if (!ok) {
      return;
    }

    this.evaluateWorkerGeofence(false);
    await Promise.all([
      this.refreshWorkerAddress(this.workerPosition()),
      this.searchAndOptimizeSites(),
    ]);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.cleanupMapPaneWatchers();
    if (this.terraDraw) {
      try {
        this.terraDraw.stop();
      } catch {
        // Ignore teardown errors if map was already destroyed.
      }
      this.terraDraw = null;
    }
  }

  onMapInitialized(map: google.maps.Map): void {
    this.mapInstance = map;
    this.waitForMapPaneAndInitTerraDraw(map);
  }

  private waitForMapPaneAndInitTerraDraw(map: google.maps.Map): void {
    this.cleanupMapPaneWatchers();

    const hasEventPane = (): boolean =>
      Boolean(map.getDiv().querySelector('div[style*="z-index: 3;"]'));

    if (hasEventPane()) {
      this.initTerraDraw(map);
      return;
    }

    let initialized = false;
    const tryInit = () => {
      if (initialized || this.destroyed) return;
      if (hasEventPane()) {
        initialized = true;
        this.cleanupMapPaneWatchers();
        this.initTerraDraw(map);
      }
    };

    this.idleListener = google.maps.event.addListenerOnce(map, 'idle', tryInit);
    this.tilesListener = google.maps.event.addListenerOnce(map, 'tilesloaded', tryInit);

    this.paneObserver = new MutationObserver(() => tryInit());
    this.paneObserver.observe(map.getDiv(), {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style'],
    });
  }

  private cleanupMapPaneWatchers(): void {
    if (this.paneObserver) {
      this.paneObserver.disconnect();
      this.paneObserver = null;
    }
    if (this.idleListener) {
      this.idleListener.remove();
      this.idleListener = null;
    }
    if (this.tilesListener) {
      this.tilesListener.remove();
      this.tilesListener = null;
    }
  }

  onMapAuthFailure(): void {
    this.ngZone.run(() => {
      this.mapsLoader.loadError.set(
        'Google Maps authentication failed. Verify GOOGLE_MAPS_API_KEY in .env and ensure Maps JavaScript API is enabled.'
      );
    });
  }

  async onWorkerPresetChange(presetId: string): Promise<void> {
    const preset = this.workerPresets.find((p) => p.id === presetId);
    if (!preset) return;

    this.selectedPresetId.set(preset.id);
    this.workerPosition.set(preset.position);
    this.evaluateWorkerGeofence(true);

    if (this.mapInstance) {
      this.mapInstance.panTo(preset.position);
    }

    await this.refreshWorkerAddress(preset.position);

    if (this.auditStops().length > 0) {
      await this.optimizeRoute();
    }
  }

  recordClockIn(): void {
    const zone = this.activeZone();
    if (!zone) return;

    const now = new Date();
    const formattedTime = now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    this.clockedInAt.set(formattedTime);
    this.clockedInZone.set(zone.name);
  }

  setTerraDrawMode(mode: TerraDrawModeName): void {
    if (!this.terraDraw || !this.terraDrawReady()) return;
    try {
      this.terraDraw.setMode(mode);
      this.drawMode.set(mode);
    } catch (err) {
      this.auditError.set(
        err instanceof Error ? err.message : 'Unable to switch Terra Draw mode.'
      );
    }
  }

  clearDrawnGeofences(): void {
    if (this.terraDraw && this.terraDrawReady()) {
      this.terraDraw.clear();
      this.terraDraw.setMode('static');
    }
    this.drawMode.set('static');
    this.drawnZones.set([]);
    this.evaluateWorkerGeofence(true);
  }

  focusZone(zone: GeofenceZone): void {
    if (!this.mapInstance || zone.paths.length === 0) return;
    const bounds = new google.maps.LatLngBounds();
    for (const pt of zone.paths) {
      bounds.extend(pt);
    }
    this.mapInstance.fitBounds(bounds, 72);
  }

  async searchAndOptimizeSites(): Promise<void> {
    if (!this.mapsLoaded()) return;

    const query = this.searchQuery().trim();
    if (!query) {
      this.auditError.set('Enter a store or site search query in Austin.');
      return;
    }

    this.searchBusy.set(true);
    this.auditError.set(null);

    try {
      const discovered = await this.workforceMaps.searchAuditSites(query);
      this.auditStops.set(discovered);

      if (discovered.length === 0) {
        this.routePath.set([]);
        this.routeSummary.set(null);
        this.auditError.set(`No live audit sites found for "${query}".`);
        return;
      }

      await this.optimizeRoute();
    } catch (err) {
      this.auditError.set(
        err instanceof Error
          ? err.message
          : 'Places Text Search failed. Ensure Places API (New) is enabled on your key.'
      );
    } finally {
      this.searchBusy.set(false);
    }
  }

  async optimizeRoute(): Promise<void> {
    const stops = this.auditStops();
    if (!this.mapsLoaded() || stops.length === 0) return;

    this.routeBusy.set(true);
    this.auditError.set(null);

    try {
      const result = await this.workforceMaps.computeOptimizedAuditRoute(
        this.workerPosition(),
        stops
      );
      this.auditStops.set(result.orderedStops);
      this.routePath.set(result.path);
      this.routeSummary.set(result.summary);

      if (this.mapInstance && result.path.length > 0) {
        const bounds = new google.maps.LatLngBounds();
        bounds.extend(this.workerPosition());
        for (const stop of result.orderedStops) {
          bounds.extend(stop.location);
        }
        this.mapInstance.fitBounds(bounds, { top: 64, right: 40, bottom: 40, left: 40 });
      }
    } catch (err) {
      this.auditError.set(
        err instanceof Error
          ? err.message
          : 'Route optimization failed. Ensure Routes API is enabled on your key.'
      );
    } finally {
      this.routeBusy.set(false);
    }
  }

  openStopInfo(stop: AuditStop, markerRef: MapAdvancedMarker): void {
    this.selectedStopId.set(stop.id);
    this.selectedInfo.set({
      title: `Stop #${stop.optimizedOrder}: ${stop.name}`,
      subtitle: stop.category,
      address: stop.address,
      badgeText:
        stop.legDurationText && stop.legDistanceText
          ? `Leg: ${stop.legDurationText} • ${stop.legDistanceText}`
          : 'Audit Site',
      coordinates: `${stop.location.lat.toFixed(5)}, ${stop.location.lng.toFixed(5)}`,
    });
    this.infoWindowRef()?.open(markerRef, false);
  }

  focusAuditStop(stop: AuditStop, index: number): void {
    if (this.mapInstance) {
      this.mapInstance.panTo(stop.location);
    }
    const markerRef = this.stopMarkerRefs()[index];
    if (markerRef) {
      this.openStopInfo(stop, markerRef);
    }
  }

  openWorkerInfo(markerRef: MapAdvancedMarker): void {
    const zone = this.activeZone();
    const pos = this.workerPosition();
    this.selectedInfo.set({
      title: 'Simulated Field Worker GPS',
      subtitle: zone ? `Inside ${zone.name}` : 'Outside Active Geofences',
      address: this.workerAddress(),
      badgeText: this.clockedInAt()
        ? `Clocked In (${this.clockedInAt()})`
        : zone
          ? 'Verified Clock-In Eligible'
          : 'Clock-In Locked',
      coordinates: `${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}`,
    });
    this.infoWindowRef()?.open(markerRef, false);
  }

  private initTerraDraw(map: google.maps.Map): void {
    if (this.terraDraw) {
      try {
        this.terraDraw.stop();
      } catch {
        // Ignore cleanup errors.
      }
      this.terraDraw = null;
    }

    const draw = new TerraDraw({
      adapter: new TerraDrawGoogleMapsAdapter({
        lib: google.maps,
        map,
        coordinatePrecision: 9,
      }),
      modes: [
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
        new TerraDrawPolygonMode({
          editable: true,
          styles: {
            fillColor: '#E37400',
            fillOpacity: 0.25,
            outlineColor: '#E37400',
            outlineWidth: 2.5,
            outlineOpacity: 0.95,
          },
        }),
      ],
    });

    draw.on('ready', () => {
      this.ngZone.run(() => {
        this.terraDrawReady.set(true);
        this.drawMode.set('static');
      });
    });

    draw.on('finish', () => {
      this.ngZone.run(() => {
        this.syncDrawnZonesFromSnapshot(draw);
        draw.setMode('static');
        this.drawMode.set('static');
      });
    });

    draw.on('change', () => {
      this.ngZone.run(() => {
        this.syncDrawnZonesFromSnapshot(draw);
      });
    });

    try {
      draw.start();
      this.terraDraw = draw;
    } catch (err) {
      this.terraDrawReady.set(false);
      this.auditError.set(
        err instanceof Error ? err.message : 'Terra Draw initialization deferred.'
      );
    }
  }

  private syncDrawnZonesFromSnapshot(draw: TerraDraw): void {
    const snapshot = draw.getSnapshot();
    const polygonFeatures = snapshot.filter(
      (feature) =>
        feature.geometry.type === 'Polygon' &&
        feature.properties?.['mode'] !== 'select' &&
        Array.isArray(feature.geometry.coordinates?.[0]) &&
        feature.geometry.coordinates[0].length >= 4
    );

    const nextDrawn: GeofenceZone[] = polygonFeatures.map((feature, idx) => {
      const ring = feature.geometry.coordinates[0] as number[][];
      const paths: LatLngPoint[] = ring.slice(0, -1).map(([lng, lat]) => ({
        lat,
        lng,
      }));
      return {
        id: `drawn-${String(feature.id ?? idx)}`,
        name: `Supervisor Zone ${idx + 1}`,
        district: 'Custom Terra Draw Geofence',
        source: 'drawn',
        color: '#E37400',
        paths,
      };
    });

    this.drawnZones.set(nextDrawn);
    this.evaluateWorkerGeofence(true);
  }

  private evaluateWorkerGeofence(trackTransition: boolean): void {
    const matchedZone = this.workforceMaps.evaluateContainment(
      this.workerPosition(),
      this.allZones()
    );
    const nextId = matchedZone?.id ?? null;

    if (trackTransition) {
      if (!this.previousActiveZoneId && nextId) {
        this.transitionState.set('entered');
      } else if (this.previousActiveZoneId && !nextId) {
        this.transitionState.set('exited');
        const prev = this.allZones().find((z) => z.id === this.previousActiveZoneId);
        this.lastZoneName.set(prev?.name ?? null);
      } else if (this.previousActiveZoneId && nextId && this.previousActiveZoneId !== nextId) {
        this.transitionState.set('entered');
      } else {
        this.transitionState.set('steady');
      }
    }

    if (!matchedZone) {
      this.clockedInAt.set(null);
      this.clockedInZone.set(null);
    } else if (this.clockedInZone() && this.clockedInZone() !== matchedZone.name) {
      this.clockedInAt.set(null);
      this.clockedInZone.set(null);
    }

    this.previousActiveZoneId = nextId;
    this.activeZone.set(matchedZone);
  }

  private async refreshWorkerAddress(position: LatLngPoint): Promise<void> {
    this.geocodingBusy.set(true);
    try {
      const result = await this.workforceMaps.reverseGeocode(position);
      this.workerAddress.set(result.formattedAddress);
    } catch {
      this.workerAddress.set(
        `${position.lat.toFixed(5)}, ${position.lng.toFixed(5)} (Austin, TX)`
      );
    } finally {
      this.geocodingBusy.set(false);
    }
  }
}
