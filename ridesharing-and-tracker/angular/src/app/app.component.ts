import { CommonModule } from '@angular/common';
import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { GoogleMap, MapAdvancedMarker, MapPolyline } from '@angular/google-maps';
import { PlaceAutocompleteInputComponent } from './components/place-autocomplete-input.component';
import {
  CandidateDriver,
  ComputedRouteInfo,
  DispatchPhase,
  DispatchSimulationState,
  EcoSavingsSummary,
  EmissionType,
  FareEstimate,
  FareTierId,
  PlacePoint,
  RouteOptionType,
} from './models/rideshare.models';
import { MapsLoaderService } from './services/maps-loader.service';
import {
  CANDIDATE_DRIVERS,
  LA_DEFAULT_CENTER,
  RideshareApiService,
  SEED_DROPOFF_QUERY,
  SEED_PICKUP_QUERY,
} from './services/rideshare-api.service';
import {
  LiveDriverMarkerHandle,
  createCandidateVehicleElement,
  createDropoffMarkerElement,
  createLiveDriverMarkerHandle,
  createPickupMarkerElement,
} from './utils/marker-elements';

interface CumulativePath {
  points: google.maps.LatLngLiteral[];
  cumulativeMeters: number[];
  totalMeters: number;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    GoogleMap,
    MapAdvancedMarker,
    MapPolyline,
    PlaceAutocompleteInputComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit, OnDestroy {
  @ViewChild('googleMapRef') private googleMapRef?: GoogleMap;

  protected readonly Math = Math;
  protected readonly mapsLoader = inject(MapsLoaderService);
  private readonly api = inject(RideshareApiService);
  private readonly ngZone = inject(NgZone);

  // Place & route signals
  readonly pickupQueryText = signal<string>(SEED_PICKUP_QUERY);
  readonly dropoffQueryText = signal<string>(SEED_DROPOFF_QUERY);
  readonly pickupPlace = signal<PlacePoint | null>(null);
  readonly dropoffPlace = signal<PlacePoint | null>(null);

  readonly emissionType = signal<EmissionType>('HYBRID');
  readonly selectedRouteType = signal<RouteOptionType>('eco');
  readonly selectedFareTier = signal<FareTierId>('green');

  readonly fastestRoute = signal<ComputedRouteInfo | null>(null);
  readonly ecoRoute = signal<ComputedRouteInfo | null>(null);
  readonly candidateDrivers = signal<CandidateDriver[]>(CANDIDATE_DRIVERS);

  readonly isLoadingTrip = signal<boolean>(true);
  readonly errorBanner = signal<string | null>(null);

  // Derived active route, eco savings, and transparent fare tiers
  readonly activeRoute = computed<ComputedRouteInfo | null>(() => {
    const fastest = this.fastestRoute();
    const eco = this.ecoRoute();
    if (this.selectedRouteType() === 'eco' && eco) return eco;
    return fastest ?? eco;
  });

  readonly ecoSavings = computed<EcoSavingsSummary | null>(() => {
    const fastest = this.fastestRoute();
    const eco = this.ecoRoute();
    if (!fastest || !eco) return null;
    return this.api.calculateEcoSavings(fastest, eco, this.emissionType());
  });

  readonly fareEstimates = computed<FareEstimate[]>(() => {
    const route = this.activeRoute();
    if (!route) return [];
    return this.api.calculateFareEstimates(route, this.ecoSavings());
  });

  // Live driver dispatch simulation state
  readonly simulation = signal<DispatchSimulationState>({
    phase: 'idle',
    isRunning: false,
    assignedDriver: null,
    approachPath: [],
    approachDurationSeconds: 0,
    approachDistanceMeters: 0,
    driverPosition: null,
    driverHeading: 0,
    remainingEtaSeconds: 0,
    remainingDistanceMeters: 0,
    progressPercent: 0,
    statusLabel: 'Finding closest driver...',
  });

  // Idle candidate drivers (excluding currently dispatched driver)
  readonly idleCandidateMarkers = computed(() => {
    const assignedId = this.simulation().assignedDriver?.id;
    return this.candidateDrivers()
      .filter((d) => d.id !== assignedId)
      .map((driver) => ({
        driver,
        content: createCandidateVehicleElement(driver),
      }));
  });

  // Memoized AdvancedMarker DOM elements
  readonly pickupMarkerContent = computed(() => {
    const p = this.pickupPlace();
    return p ? createPickupMarkerElement(p.displayName) : null;
  });

  readonly dropoffMarkerContent = computed(() => {
    const d = this.dropoffPlace();
    return d ? createDropoffMarkerElement(d.displayName) : null;
  });

  // Polyline styling options
  readonly fastestPolylineOptions = computed<google.maps.PolylineOptions>(() => {
    const isSelected = this.selectedRouteType() === 'fastest';
    return {
      strokeColor: isSelected ? '#2563eb' : '#94a3b8',
      strokeOpacity: isSelected ? 0.92 : 0.55,
      strokeWeight: isSelected ? 6 : 4,
      zIndex: isSelected ? 3 : 1,
    };
  });

  readonly ecoPolylineOptions = computed<google.maps.PolylineOptions>(() => {
    const isSelected = this.selectedRouteType() === 'eco';
    return {
      strokeColor: isSelected ? '#059669' : '#34d399',
      strokeOpacity: isSelected ? 0.94 : 0.65,
      strokeWeight: isSelected ? 6 : 4,
      zIndex: isSelected ? 4 : 2,
    };
  });

  readonly approachPolylineOptions: google.maps.PolylineOptions = {
    strokeColor: '#0284c7',
    strokeOpacity: 0,
    strokeWeight: 4,
    zIndex: 5,
    icons: [
      {
        icon: {
          path: 'M 0,-1 0,1',
          strokeOpacity: 0.9,
          strokeColor: '#0284c7',
          scale: 3,
        },
        offset: '0',
        repeat: '14px',
      },
    ],
  };

  // Map initialization options (includes mapId + mandatory usage attribution ID)
  readonly mapCenter: google.maps.LatLngLiteral = LA_DEFAULT_CENTER;
  readonly mapZoom = 12;
  readonly mapOptions: google.maps.MapOptions = {
    mapId: 'DEMO_MAP_ID',
    internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: true,
    clickableIcons: false,
  };

  // Live driver marker instance & animation state
  private driverAdvancedMarker: google.maps.marker.AdvancedMarkerElement | null = null;
  private driverMarkerHandle: LiveDriverMarkerHandle | null = null;
  readonly driverMarkerRoot = signal<HTMLElement | null>(null);

  private rafId: number | null = null;
  private lastFrameTs = 0;
  private lastUiSyncTs = 0;
  private simElapsedSec = 0;
  private approachCumPath: CumulativePath | null = null;
  private tripCumPath: CumulativePath | null = null;
  private currentPhaseDurationApproach = 18;
  private currentPhaseDurationTrip = 36;
  private geometryLib: google.maps.GeometryLibrary | null = null;
  private coreLib: google.maps.CoreLibrary | null = null;
  private tripRequestSeq = 0;

  async ngOnInit(): Promise<void> {
    try {
      const libs = await this.mapsLoader.ensureLoaded();
      this.geometryLib = libs.geometry;
      this.coreLib = libs.core;

      const [pickup, dropoff] = await Promise.all([
        this.api.resolvePlaceByText(SEED_PICKUP_QUERY),
        this.api.resolvePlaceByText(SEED_DROPOFF_QUERY),
      ]);

      this.pickupPlace.set(pickup);
      this.dropoffPlace.set(dropoff);
      this.pickupQueryText.set(pickup.displayName);
      this.dropoffQueryText.set(dropoff.displayName);

      await this.recomputeTripAndDispatch();
    } catch (err) {
      this.isLoadingTrip.set(false);
      const message =
        err instanceof Error ? err.message : 'Unable to initialize Google Maps trip planner.';
      this.errorBanner.set(message);
    }
  }

  ngOnDestroy(): void {
    this.stopAnimationLoop();
  }

  onMapInitialized(map: google.maps.Map): void {
    this.fitMapToActiveGeometry(map);
  }

  onDriverMarkerInitialized(marker: google.maps.marker.AdvancedMarkerElement): void {
    this.driverAdvancedMarker = marker;
    const pos = this.simulation().driverPosition;
    if (pos) {
      marker.position = pos;
    }
  }

  async onPickupSelected(place: PlacePoint): Promise<void> {
    this.pickupPlace.set(place);
    this.pickupQueryText.set(place.displayName);
    await this.recomputeTripAndDispatch();
  }

  async onDropoffSelected(place: PlacePoint): Promise<void> {
    this.dropoffPlace.set(place);
    this.dropoffQueryText.set(place.displayName);
    await this.recomputeTripAndDispatch();
  }

  async swapLocations(): Promise<void> {
    const currentPickup = this.pickupPlace();
    const currentDropoff = this.dropoffPlace();
    if (!currentPickup || !currentDropoff) return;

    this.pickupPlace.set(currentDropoff);
    this.dropoffPlace.set(currentPickup);
    this.pickupQueryText.set(currentDropoff.displayName);
    this.dropoffQueryText.set(currentPickup.displayName);
    await this.recomputeTripAndDispatch();
  }

  async onEmissionTypeChange(event: Event): Promise<void> {
    const value = (event.target as HTMLSelectElement).value as EmissionType;
    this.emissionType.set(value);
    if (value === 'GASOLINE' && this.selectedFareTier() === 'green') {
      this.selectedFareTier.set('economy');
    } else if (value !== 'GASOLINE' && this.selectedRouteType() === 'eco') {
      this.selectedFareTier.set('green');
    }
    await this.recomputeTripAndDispatch();
  }

  selectRouteOption(type: RouteOptionType): void {
    this.selectedRouteType.set(type);
    const active = this.activeRoute();
    if (active) {
      this.rebuildSimulationPaths(
        this.simulation().approachPath,
        active.path,
        this.simulation().approachDurationSeconds,
        active.durationSeconds,
      );
      this.fitMapToActiveGeometry();
    }
  }

  selectFareTier(tierId: FareTierId): void {
    this.selectedFareTier.set(tierId);
    if (tierId === 'green' && this.emissionType() === 'GASOLINE') {
      this.emissionType.set('ELECTRIC');
      this.selectedRouteType.set('eco');
      void this.recomputeTripAndDispatch();
    }
  }

  async dispatchDriver(): Promise<void> {
    const pickup = this.pickupPlace();
    const route = this.activeRoute();
    if (!pickup || !route) return;

    this.stopAnimationLoop();
    const ranked = await this.api.rankCandidateDrivers(CANDIDATE_DRIVERS, pickup.location);
    this.candidateDrivers.set(ranked);

    const closest = this.pickBestDriverForTier(ranked);
    const approach = await this.api.computeDriverApproachRoute(closest.location, pickup.location);

    this.startDriverSimulation(closest, approach, route);
    this.fitMapToActiveGeometry();
  }

  toggleSimulation(): void {
    const current = this.simulation();
    if (!current.assignedDriver) return;

    if (current.phase === 'completed') {
      void this.dispatchDriver();
      return;
    }

    if (current.isRunning) {
      this.stopAnimationLoop();
      this.simulation.update((s) => ({
        ...s,
        isRunning: false,
        statusLabel: s.phase === 'en_route_to_pickup' ? 'Paused en route to pickup' : 'Trip paused',
      }));
    } else {
      this.simulation.update((s) => ({
        ...s,
        isRunning: true,
        statusLabel: this.formatPhaseStatusLabel(s.phase, s.remainingEtaSeconds),
      }));
      this.startAnimationLoop();
    }
  }

  formatDuration(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds <= 0) return '1 min';
    const mins = Math.max(1, Math.round(seconds / 60));
    if (mins < 60) return `${mins} min`;
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem > 0 ? `${hrs} hr ${rem} min` : `${hrs} hr`;
  }

  formatEtaClock(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = Math.max(0, Math.round(seconds % 60));
    if (mins === 0) return `${secs}s`;
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }

  formatMiles(meters: number): string {
    const miles = meters / 1609.344;
    return `${miles.toFixed(1)} mi`;
  }

  formatFuelOrEnergy(route: ComputedRouteInfo): string {
    if (!route.fuelConsumptionMicroliters) return 'Est. N/A';
    const liters = route.fuelConsumptionMicroliters / 1_000_000;
    if (this.emissionType() === 'ELECTRIC') {
      const kwh = liters * 3.4;
      return `${kwh.toFixed(2)} kWh eq.`;
    }
    const gal = liters * 0.264172;
    return `${gal.toFixed(2)} gal (${liters.toFixed(2)} L)`;
  }

  formatCurrency(amount: number): string {
    return `$${amount.toFixed(2)}`;
  }

  private async recomputeTripAndDispatch(): Promise<void> {
    const pickup = this.pickupPlace();
    const dropoff = this.dropoffPlace();
    if (!pickup || !dropoff) return;

    const seq = ++this.tripRequestSeq;
    this.isLoadingTrip.set(true);
    this.errorBanner.set(null);

    try {
      const [{ fastest, eco }, rankedDrivers] = await Promise.all([
        this.api.computeTripRoutes(pickup.location, dropoff.location, this.emissionType()),
        this.api.rankCandidateDrivers(CANDIDATE_DRIVERS, pickup.location),
      ]);

      if (seq !== this.tripRequestSeq) return;

      this.fastestRoute.set(fastest);
      this.ecoRoute.set(eco);
      this.candidateDrivers.set(rankedDrivers);

      const closestDriver = this.pickBestDriverForTier(rankedDrivers);
      const approachRoute = await this.api.computeDriverApproachRoute(
        closestDriver.location,
        pickup.location,
      );

      if (seq !== this.tripRequestSeq) return;

      const selectedRoute = this.selectedRouteType() === 'eco' ? eco : fastest;
      this.startDriverSimulation(closestDriver, approachRoute, selectedRoute);
      this.fitMapToActiveGeometry();
    } catch (err) {
      if (seq !== this.tripRequestSeq) return;
      this.errorBanner.set(
        err instanceof Error ? err.message : 'Error computing Los Angeles routes.',
      );
    } finally {
      if (seq === this.tripRequestSeq) {
        this.isLoadingTrip.set(false);
      }
    }
  }

  private pickBestDriverForTier(ranked: CandidateDriver[]): CandidateDriver {
    if (this.selectedFareTier() === 'green') {
      const greenCandidate = ranked.find(
        (d) => d.emissionType === 'ELECTRIC' || d.emissionType === 'HYBRID',
      );
      if (greenCandidate) return greenCandidate;
    }
    return ranked[0];
  }

  private startDriverSimulation(
    driver: CandidateDriver,
    approachRoute: ComputedRouteInfo,
    tripRoute: ComputedRouteInfo,
  ): void {
    this.stopAnimationLoop();

    this.driverMarkerHandle = createLiveDriverMarkerHandle(driver.name);
    this.driverMarkerRoot.set(this.driverMarkerHandle.root);

    this.rebuildSimulationPaths(
      approachRoute.path,
      tripRoute.path,
      approachRoute.durationSeconds,
      tripRoute.durationSeconds,
    );

    const startPos = approachRoute.path[0] ?? driver.location;
    this.simElapsedSec = 0;

    this.simulation.set({
      phase: 'en_route_to_pickup',
      isRunning: true,
      assignedDriver: driver,
      approachPath: approachRoute.path,
      approachDurationSeconds: approachRoute.durationSeconds,
      approachDistanceMeters: approachRoute.distanceMeters,
      driverPosition: startPos,
      driverHeading: 0,
      remainingEtaSeconds: approachRoute.durationSeconds,
      remainingDistanceMeters: approachRoute.distanceMeters,
      progressPercent: 0,
      statusLabel: this.formatPhaseStatusLabel('en_route_to_pickup', approachRoute.durationSeconds),
    });

    if (this.driverAdvancedMarker) {
      this.driverAdvancedMarker.position = startPos;
    }

    this.startAnimationLoop();
  }

  private rebuildSimulationPaths(
    approachPath: google.maps.LatLngLiteral[],
    tripPath: google.maps.LatLngLiteral[],
    approachRealDurationSec: number,
    tripRealDurationSec: number,
  ): void {
    this.approachCumPath = this.buildCumulativePath(approachPath);
    this.tripCumPath = this.buildCumulativePath(tripPath);

    // Smooth visual playback timescale (~12-20s for pickup approach, ~28-40s for LA trip)
    this.currentPhaseDurationApproach = Math.max(
      10,
      Math.min(20, Math.round(approachRealDurationSec / 25)),
    );
    this.currentPhaseDurationTrip = Math.max(
      22,
      Math.min(42, Math.round(tripRealDurationSec / 45)),
    );
  }

  private startAnimationLoop(): void {
    this.stopAnimationLoop();
    this.lastFrameTs = performance.now();
    this.lastUiSyncTs = 0;

    this.ngZone.runOutsideAngular(() => {
      const tick = (now: number) => {
        const dtSec = Math.min(0.1, (now - this.lastFrameTs) / 1000);
        this.lastFrameTs = now;
        this.simElapsedSec += dtSec;

        const simState = this.simulation();
        const totalSimDuration =
          this.currentPhaseDurationApproach + this.currentPhaseDurationTrip;

        let phase: DispatchPhase = 'en_route_to_pickup';
        let pos: google.maps.LatLngLiteral | null = simState.driverPosition;
        let heading = simState.driverHeading;
        let remainingEtaSec = 0;
        let remainingDistMeters = 0;
        let progressPercent = 0;

        if (this.simElapsedSec < this.currentPhaseDurationApproach && this.approachCumPath) {
          phase = 'en_route_to_pickup';
          const frac = this.simElapsedSec / this.currentPhaseDurationApproach;
          const sampled = this.sampleAlongPath(this.approachCumPath, frac);
          pos = sampled.position;
          heading = sampled.heading;
          remainingEtaSec = Math.max(1, Math.round(simState.approachDurationSeconds * (1 - frac)));
          remainingDistMeters = Math.max(
            0,
            Math.round(simState.approachDistanceMeters * (1 - frac)),
          );
          progressPercent = Math.round((this.simElapsedSec / totalSimDuration) * 100);
        } else if (this.simElapsedSec < totalSimDuration && this.tripCumPath) {
          phase = 'in_trip';
          const tripElapsed = this.simElapsedSec - this.currentPhaseDurationApproach;
          const frac = tripElapsed / this.currentPhaseDurationTrip;
          const sampled = this.sampleAlongPath(this.tripCumPath, frac);
          pos = sampled.position;
          heading = sampled.heading;
          const activeTrip = this.activeRoute();
          const tripDur = activeTrip?.durationSeconds ?? 1800;
          const tripDist = activeTrip?.distanceMeters ?? 25000;
          remainingEtaSec = Math.max(1, Math.round(tripDur * (1 - frac)));
          remainingDistMeters = Math.max(0, Math.round(tripDist * (1 - frac)));
          progressPercent = Math.round((this.simElapsedSec / totalSimDuration) * 100);
        } else {
          phase = 'completed';
          const dropoff = this.dropoffPlace();
          pos = dropoff?.location ?? pos;
          remainingEtaSec = 0;
          remainingDistMeters = 0;
          progressPercent = 100;
        }

        // Update AdvancedMarkerElement position & heading directly at 60fps
        if (this.driverAdvancedMarker && pos) {
          this.driverAdvancedMarker.position = pos;
        }
        if (this.driverMarkerHandle) {
          this.driverMarkerHandle.rotatableCar.style.transform = `rotate(${Math.round(heading)}deg)`;
        }

        // Sync Angular UI telemetry ~4 times/sec or on phase completion
        if (phase === 'completed' || now - this.lastUiSyncTs >= 250) {
          this.lastUiSyncTs = now;
          this.ngZone.run(() => {
            this.simulation.update((s) => ({
              ...s,
              phase,
              isRunning: phase !== 'completed',
              driverPosition: pos,
              driverHeading: heading,
              remainingEtaSeconds: remainingEtaSec,
              remainingDistanceMeters: remainingDistMeters,
              progressPercent,
              statusLabel: this.formatPhaseStatusLabel(phase, remainingEtaSec),
            }));
          });
        }

        if (phase !== 'completed') {
          this.rafId = requestAnimationFrame(tick);
        } else {
          this.rafId = null;
        }
      };

      this.rafId = requestAnimationFrame(tick);
    });
  }

  private stopAnimationLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private buildCumulativePath(points: google.maps.LatLngLiteral[]): CumulativePath | null {
    if (!points.length || !this.geometryLib) return null;
    const cumulativeMeters: number[] = [0];
    let total = 0;

    for (let i = 1; i < points.length; i += 1) {
      total += this.geometryLib.spherical.computeDistanceBetween(points[i - 1], points[i]);
      cumulativeMeters.push(total);
    }

    return { points, cumulativeMeters, totalMeters: total };
  }

  private sampleAlongPath(
    cumPath: CumulativePath,
    fraction: number,
  ): { position: google.maps.LatLngLiteral; heading: number } {
    const clamped = Math.max(0, Math.min(1, fraction));
    const { points, cumulativeMeters, totalMeters } = cumPath;

    if (points.length === 1 || totalMeters === 0) {
      return { position: points[0], heading: 0 };
    }

    const targetDist = clamped * totalMeters;
    let segIdx = 0;
    for (let i = 1; i < cumulativeMeters.length; i += 1) {
      if (cumulativeMeters[i] >= targetDist) {
        segIdx = i - 1;
        break;
      }
      segIdx = i - 1;
    }

    const p1 = points[segIdx];
    const p2 = points[Math.min(points.length - 1, segIdx + 1)];
    const segStart = cumulativeMeters[segIdx];
    const segEnd = cumulativeMeters[Math.min(cumulativeMeters.length - 1, segIdx + 1)];
    const segLen = segEnd - segStart;
    const segFrac = segLen > 0 ? (targetDist - segStart) / segLen : 0;

    if (this.geometryLib) {
      const interpolated = this.geometryLib.spherical.interpolate(p1, p2, segFrac);
      const heading = this.geometryLib.spherical.computeHeading(p1, p2);
      return {
        position: { lat: interpolated.lat(), lng: interpolated.lng() },
        heading,
      };
    }

    return {
      position: {
        lat: p1.lat + (p2.lat - p1.lat) * segFrac,
        lng: p1.lng + (p2.lng - p1.lng) * segFrac,
      },
      heading: 0,
    };
  }

  private formatPhaseStatusLabel(phase: DispatchPhase, remainingEtaSec: number): string {
    switch (phase) {
      case 'idle':
        return 'Ready to dispatch';
      case 'en_route_to_pickup':
        return `Driver en route · ${this.formatEtaClock(remainingEtaSec)} to pickup`;
      case 'in_trip':
        return `Trip in progress · ${this.formatEtaClock(remainingEtaSec)} to drop-off`;
      case 'completed':
        return 'Arrived at destination';
    }
  }

  private fitMapToActiveGeometry(explicitMap?: google.maps.Map): void {
    const map = explicitMap ?? this.googleMapRef?.googleMap;
    if (!map || !this.coreLib) return;

    const bounds = new this.coreLib.LatLngBounds();
    let hasPoints = false;

    const addPoints = (pts: google.maps.LatLngLiteral[]) => {
      for (const pt of pts) {
        bounds.extend(pt);
        hasPoints = true;
      }
    };

    const pickup = this.pickupPlace();
    const dropoff = this.dropoffPlace();
    if (pickup) {
      bounds.extend(pickup.location);
      hasPoints = true;
    }
    if (dropoff) {
      bounds.extend(dropoff.location);
      hasPoints = true;
    }
    const fastest = this.fastestRoute();
    const eco = this.ecoRoute();
    if (fastest) addPoints(fastest.path);
    if (eco) addPoints(eco.path);
    const approach = this.simulation().approachPath;
    if (approach.length) addPoints(approach);

    if (hasPoints) {
      map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
    }
  }
}
