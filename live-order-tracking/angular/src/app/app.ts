import { CommonModule } from '@angular/common';
import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  GoogleMap,
  MapAdvancedMarker,
  MapPolygon,
  MapPolyline,
} from '@angular/google-maps';
import {
  AddressValidationSummary,
  CHICAGO_DELIVERY_ZONE_PATH,
  CourierTrackingState,
  DeliveryFeeTier,
  GMP_ATTRIBUTION_ID,
  KITCHEN_HUB,
  MAX_DELIVERY_DISTANCE_KM,
  ORDER_CART_ITEMS,
  OrderReceipt,
  PRESET_IN_ZONE_ADDRESS,
  PRESET_OUT_OF_ZONE_ADDRESS,
  RouteComputationResult,
  SEED_ADDRESS,
  ZoneEligibilityResult,
  calculateDeliveryFeeTier,
  toLatLngLiteral,
} from './models/delivery.models';
import { DeliveryTrackingService } from './services/delivery-tracking.service';
import { MapsLoaderService } from './services/maps-loader.service';
import {
  createCourierMarkerContent,
  createCustomerMarkerContent,
  createKitchenMarkerContent,
} from './utils/marker-elements';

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
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit, OnDestroy {
  private readonly mapsLoader = inject(MapsLoaderService);
  private readonly trackingService = inject(DeliveryTrackingService);
  private readonly ngZone = inject(NgZone);

  readonly mapRef = viewChild<GoogleMap>('trackingMap');
  readonly placeAutocompleteRef =
    viewChild<ElementRef<google.maps.places.PlaceAutocompleteElement>>('placeAutocomplete');

  readonly kitchenHub = KITCHEN_HUB;
  readonly deliveryZonePath = CHICAGO_DELIVERY_ZONE_PATH;
  readonly maxDistanceKm = MAX_DELIVERY_DISTANCE_KM;
  readonly cartItems = ORDER_CART_ITEMS;
  readonly cartSubtotal = ORDER_CART_ITEMS.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0,
  );
  readonly presetInZoneAddress = PRESET_IN_ZONE_ADDRESS;
  readonly presetOutOfZoneAddress = PRESET_OUT_OF_ZONE_ADDRESS;

  readonly mapsReady = signal(false);
  readonly loadingError = signal<string | null>(null);
  readonly isEvaluating = signal(false);
  readonly evaluationError = signal<string | null>(null);
  readonly addressInput = signal(SEED_ADDRESS);
  readonly unitInput = signal('');

  readonly validationResult = signal<AddressValidationSummary | null>(null);
  readonly routeResult = signal<RouteComputationResult | null>(null);
  readonly insidePolygon = signal<boolean | null>(null);
  readonly customerLocation = signal<google.maps.LatLngLiteral | null>(null);
  readonly orderReceipt = signal<OrderReceipt | null>(null);
  readonly staticMapFailed = signal(false);

  readonly courierState = signal<CourierTrackingState>({
    active: false,
    paused: false,
    progress: 0,
    position: KITCHEN_HUB.location,
    stage: 'Preparing at Kitchen',
    remainingKm: 0,
    remainingMinutes: 0,
  });

  readonly traversedPath = signal<google.maps.LatLngLiteral[]>([]);

  readonly feeTier = computed<DeliveryFeeTier>(() => {
    const route = this.routeResult();
    if (!route) {
      return {
        label: 'Awaiting route distance',
        fee: null,
        eligible: false,
        tierCode: 'out-of-range',
      };
    }
    return calculateDeliveryFeeTier(route.distanceKm);
  });

  readonly eligibility = computed<ZoneEligibilityResult>(() => {
    const validation = this.validationResult();
    const route = this.routeResult();
    const inPoly = this.insidePolygon();

    if (!validation || !route || inPoly === null) {
      return {
        insidePolygon: false,
        withinDistanceLimit: false,
        addressDeliverable: false,
        eligible: false,
        reason: 'Enter or select a Chicago delivery address to verify eligibility.',
      };
    }

    const addressDeliverable = validation.isDeliverableGranularity;
    const withinDistanceLimit = route.distanceKm <= MAX_DELIVERY_DISTANCE_KM;
    const eligible = addressDeliverable && inPoly && withinDistanceLimit;

    let reason = 'Verified inside Fulton Market delivery zone and 8.0 km road limit.';
    if (!addressDeliverable) {
      reason = `Address granularity (${validation.validationGranularity}) is too coarse for curbside drop-off.`;
    } else if (!inPoly && !withinDistanceLimit) {
      reason = `Drop-off falls outside the Chicago polygon zone and exceeds the ${MAX_DELIVERY_DISTANCE_KM.toFixed(1)} km road limit (${route.distanceKm.toFixed(2)} km).`;
    } else if (!inPoly) {
      reason = 'Drop-off coordinate falls outside the Chicago delivery polygon.';
    } else if (!withinDistanceLimit) {
      reason = `Driving route (${route.distanceKm.toFixed(2)} km) exceeds the ${MAX_DELIVERY_DISTANCE_KM.toFixed(1)} km road-distance cap.`;
    }

    return {
      insidePolygon: inPoly,
      withinDistanceLimit,
      addressDeliverable,
      eligible,
      reason,
    };
  });

  readonly topStatusText = computed(() => {
    if (this.loadingError()) {
      return 'API Key Required';
    }
    if (!this.mapsReady() || this.isEvaluating()) {
      return 'Verifying Zone & Route...';
    }
    const elig = this.eligibility();
    const courier = this.courierState();
    if (!elig.eligible) {
      return 'Outside Delivery Zone';
    }
    if (courier.active) {
      return courier.paused
        ? `Courier Paused (${Math.round(courier.progress * 100)}%)`
        : `${courier.stage} · ${courier.remainingMinutes} min ETA`;
    }
    return 'Eligible · Ready to Dispatch';
  });

  readonly mapId = 'DEMO_MAP_ID';

  readonly mapOptions: google.maps.MapOptions = {
    mapId: this.mapId,
    internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
    center: KITCHEN_HUB.location,
    zoom: 13,
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: true,
    clickableIcons: false,
  };

  readonly polygonOptions: google.maps.PolygonOptions = {
    fillColor: '#0f766e',
    fillOpacity: 0.08,
    strokeColor: '#0f766e',
    strokeOpacity: 0.72,
    strokeWeight: 2,
    clickable: false,
  };

  readonly routePolylineOptions: google.maps.PolylineOptions = {
    strokeColor: '#0f766e',
    strokeOpacity: 0.45,
    strokeWeight: 6,
    geodesic: true,
    zIndex: 1,
  };

  readonly traversedPolylineOptions: google.maps.PolylineOptions = {
    strokeColor: '#ea580c',
    strokeOpacity: 0.96,
    strokeWeight: 6,
    geodesic: true,
    zIndex: 2,
  };

  kitchenMarkerContent: HTMLElement | null = null;
  customerMarkerContent: HTMLElement | null = null;
  courierMarkerContent: HTMLElement | null = null;

  private courierMarker: google.maps.marker.AdvancedMarkerElement | null = null;
  private animationFrameId: number | null = null;
  private lastFrameTimestamp = 0;
  private lastUiSyncTimestamp = 0;
  private currentProgress = 0;
  private cumulativeDistances: number[] = [];
  private autocompleteConfigured = false;
  private orderSequence = 8492;

  @ViewChild('placeAutocomplete')
  set placeAutocompleteSetter(
    ref: ElementRef<google.maps.places.PlaceAutocompleteElement> | undefined,
  ) {
    if (ref && !this.autocompleteConfigured) {
      this.configureAutocompleteElement(ref.nativeElement);
    }
  }

  constructor() {
    effect(() => {
      const ref = this.placeAutocompleteRef();
      if (ref && !this.autocompleteConfigured) {
        this.configureAutocompleteElement(ref.nativeElement);
      }
    });
  }

  async ngOnInit(): Promise<void> {
    if (!this.mapsLoader.hasApiKey()) {
      this.loadingError.set(
        'GOOGLE_MAPS_API_KEY is not configured. Copy .env.example to .env, add your key, and restart the server.',
      );
      return;
    }

    try {
      await this.mapsLoader.load();
      this.kitchenMarkerContent = createKitchenMarkerContent();
      this.courierMarkerContent = createCourierMarkerContent();
      this.mapsReady.set(true);

      await this.evaluateAddress(SEED_ADDRESS, { autoDispatch: true });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to initialize Google Maps Platform APIs.';
      this.loadingError.set(message);
    }
  }

  ngOnDestroy(): void {
    this.stopAnimationLoop();
  }

  private configureAutocompleteElement(
    el: google.maps.places.PlaceAutocompleteElement,
  ): void {
    this.autocompleteConfigured = true;
    el.includedRegionCodes = ['us'];
    el.locationBias = {
      center: KITCHEN_HUB.location,
      radius: 15000,
    };
    el.internalUsageAttributionIds = [GMP_ATTRIBUTION_ID];
    el.value = this.addressInput();
  }

  async onPlaceSelected(event: Event): Promise<void> {
    const selectEvent = event as google.maps.places.PlacePredictionSelectEvent;
    const prediction = selectEvent.placePrediction;
    if (!prediction) {
      return;
    }

    try {
      const place = prediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'id'],
      });

      const selectedAddress =
        place.formattedAddress || place.displayName || this.addressInput();
      this.addressInput.set(selectedAddress);
      const fallbackCoord = place.location ? toLatLngLiteral(place.location) : undefined;
      await this.evaluateAddress(selectedAddress, {
        fallbackLocation: fallbackCoord,
        autoDispatch: false,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to fetch details for selected place.';
      this.evaluationError.set(msg);
    }
  }

  async onValidateClicked(): Promise<void> {
    const autocompleteVal = this.placeAutocompleteRef()?.nativeElement?.value?.trim();
    const typed = this.addressInput().trim();
    const baseAddress = typed || autocompleteVal || SEED_ADDRESS;
    const unit = this.unitInput().trim();
    const fullAddress = unit ? `${baseAddress}, ${unit}` : baseAddress;

    await this.evaluateAddress(fullAddress, { autoDispatch: false });
  }

  async selectPreset(address: string): Promise<void> {
    this.unitInput.set('');
    this.addressInput.set(address);
    const el = this.placeAutocompleteRef()?.nativeElement;
    if (el) {
      el.value = address;
    }
    await this.evaluateAddress(address, { autoDispatch: false });
  }

  async evaluateAddress(
    addressLine: string,
    options: { fallbackLocation?: google.maps.LatLngLiteral; autoDispatch?: boolean } = {},
  ): Promise<void> {
    if (!this.mapsReady()) {
      return;
    }

    this.isEvaluating.set(true);
    this.evaluationError.set(null);
    this.staticMapFailed.set(false);
    this.stopAnimationLoop();

    try {
      const validation = await this.trackingService.validateAddress(addressLine);
      const dropoff = validation.location ?? options.fallbackLocation ?? null;

      if (!dropoff) {
        this.validationResult.set(validation);
        this.customerLocation.set(null);
        this.insidePolygon.set(false);
        this.routeResult.set(null);
        this.evaluationError.set(
          'Address Validation could not resolve coordinates for this address. Try including street number, city, and ZIP.',
        );
        return;
      }

      const [inPolygon, route] = await Promise.all([
        this.trackingService.isInsideDeliveryZone(dropoff),
        this.trackingService.computeRoute(dropoff),
      ]);

      this.validationResult.set(validation);
      this.customerLocation.set(dropoff);
      this.insidePolygon.set(inPolygon);
      this.routeResult.set(route);
      this.addressInput.set(validation.formattedAddress);

      const el = this.placeAutocompleteRef()?.nativeElement;
      if (el) {
        el.value = validation.formattedAddress;
      }

      const tier = calculateDeliveryFeeTier(route.distanceKm);
      const isEligible =
        validation.isDeliverableGranularity && inPolygon && tier.eligible;

      this.customerMarkerContent = createCustomerMarkerContent(isEligible);
      this.cumulativeDistances = this.trackingService.computeCumulativeDistances(route.path);
      this.fitMapToRoute(route.path, dropoff);

      if (isEligible) {
        const shouldDispatch = Boolean(options.autoDispatch || this.orderReceipt());
        if (shouldDispatch) {
          this.dispatchOrder(validation.formattedAddress, dropoff, route, tier.fee ?? 2.99);
        } else {
          this.resetCourierToKitchen(route);
        }
      } else {
        this.courierState.set({
          active: false,
          paused: false,
          progress: 0,
          position: KITCHEN_HUB.location,
          stage: 'Preparing at Kitchen',
          remainingKm: route.distanceKm,
          remainingMinutes: route.etaMinutes,
        });
        this.traversedPath.set([]);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Address validation or route computation failed.';
      this.evaluationError.set(msg);
    } finally {
      this.isEvaluating.set(false);
    }
  }

  placeOrder(): void {
    const validation = this.validationResult();
    const route = this.routeResult();
    const dropoff = this.customerLocation();
    const tier = this.feeTier();
    const elig = this.eligibility();

    if (!validation || !route || !dropoff || !elig.eligible || tier.fee === null) {
      return;
    }

    this.dispatchOrder(validation.formattedAddress, dropoff, route, tier.fee);
  }

  toggleCourierSimulation(): void {
    const state = this.courierState();
    const route = this.routeResult();
    if (!route || !this.eligibility().eligible) {
      return;
    }

    if (!state.active) {
      this.placeOrder();
      return;
    }

    if (state.paused) {
      if (this.currentProgress >= 1) {
        this.currentProgress = 0;
      }
      this.courierState.update((prev) => ({ ...prev, paused: false }));
      this.startAnimationLoop();
    } else {
      this.stopAnimationLoop();
      this.courierState.update((prev) => ({ ...prev, paused: true }));
    }
  }

  onCourierMarkerInit(marker: google.maps.marker.AdvancedMarkerElement): void {
    this.courierMarker = marker;
    marker.position = this.courierState().position;
  }

  onStaticMapError(): void {
    this.staticMapFailed.set(true);
  }

  private dispatchOrder(
    destinationAddress: string,
    destination: google.maps.LatLngLiteral,
    route: RouteComputationResult,
    deliveryFee: number,
  ): void {
    this.orderSequence += 1;
    const staticMapUrl = this.trackingService.buildStaticReceiptMapUrl(
      destination,
      route.encodedPath,
    );
    this.staticMapFailed.set(false);

    this.orderReceipt.set({
      orderId: `FD-${this.orderSequence}`,
      placedAt: new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      destinationAddress,
      items: this.cartItems,
      subtotal: this.cartSubtotal,
      deliveryFee,
      total: this.cartSubtotal + deliveryFee,
      distanceKm: route.distanceKm,
      etaMinutes: route.etaMinutes,
      staticMapUrl,
    });

    this.currentProgress = 0.04;
    const { position, traversedPath } = this.trackingService.interpolateAlongPath(
      route.path,
      this.cumulativeDistances,
      this.currentProgress,
    );

    if (this.courierMarker) {
      this.courierMarker.position = position;
    }

    this.traversedPath.set(traversedPath);
    this.courierState.set({
      active: true,
      paused: false,
      progress: this.currentProgress,
      position,
      stage: this.trackingService.getCourierStage(this.currentProgress),
      remainingKm: Math.max(0, route.distanceKm * (1 - this.currentProgress)),
      remainingMinutes: Math.max(1, Math.round(route.etaMinutes * (1 - this.currentProgress))),
    });

    this.startAnimationLoop();
  }

  private resetCourierToKitchen(route: RouteComputationResult): void {
    this.currentProgress = 0;
    this.traversedPath.set([]);
    if (this.courierMarker) {
      this.courierMarker.position = KITCHEN_HUB.location;
    }
    this.courierState.set({
      active: false,
      paused: false,
      progress: 0,
      position: KITCHEN_HUB.location,
      stage: 'Preparing at Kitchen',
      remainingKm: route.distanceKm,
      remainingMinutes: route.etaMinutes,
    });
  }

  private startAnimationLoop(): void {
    this.stopAnimationLoop();
    const route = this.routeResult();
    if (!route || route.path.length < 2) {
      return;
    }

    this.lastFrameTimestamp = performance.now();
    this.lastUiSyncTimestamp = 0;

    // Complete full route simulation in ~22 seconds for crisp visual verification, then loop smoothly or pause at Delivered
    const totalSimulationMs = 22000;

    const tick = (now: number): void => {
      const dt = Math.min(100, Math.max(0, now - this.lastFrameTimestamp));
      this.lastFrameTimestamp = now;

      this.currentProgress = Math.min(1, this.currentProgress + dt / totalSimulationMs);

      const { position, traversedPath } = this.trackingService.interpolateAlongPath(
        route.path,
        this.cumulativeDistances,
        this.currentProgress,
      );

      // Update AdvancedMarkerElement position directly every frame at 60fps
      if (this.courierMarker) {
        this.courierMarker.position = position;
      }

      if (now - this.lastUiSyncTimestamp >= 120 || this.currentProgress >= 1) {
        this.lastUiSyncTimestamp = now;
        this.ngZone.run(() => {
          this.traversedPath.set(traversedPath);
          const remainingRatio = 1 - this.currentProgress;
          this.courierState.set({
            active: true,
            paused: this.currentProgress >= 1,
            progress: this.currentProgress,
            position,
            stage: this.trackingService.getCourierStage(this.currentProgress),
            remainingKm: Math.max(0, Math.round(route.distanceKm * remainingRatio * 100) / 100),
            remainingMinutes:
              this.currentProgress >= 1
                ? 0
                : Math.max(1, Math.ceil(route.etaMinutes * remainingRatio)),
          });
        });
      }

      if (this.currentProgress < 1) {
        this.animationFrameId = requestAnimationFrame(tick);
      } else {
        this.animationFrameId = null;
      }
    };

    this.ngZone.runOutsideAngular(() => {
      this.animationFrameId = requestAnimationFrame(tick);
    });
  }

  private stopAnimationLoop(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  private fitMapToRoute(
    path: google.maps.LatLngLiteral[],
    destination: google.maps.LatLngLiteral,
  ): void {
    const mapInstance = this.mapRef()?.googleMap;
    if (!mapInstance) {
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    bounds.extend(KITCHEN_HUB.location);
    bounds.extend(destination);
    for (const pt of path) {
      bounds.extend(pt);
    }
    mapInstance.fitBounds(bounds, { top: 64, right: 56, bottom: 64, left: 56 });
  }
}
