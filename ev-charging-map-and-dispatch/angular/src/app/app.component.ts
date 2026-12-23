import { CommonModule } from '@angular/common';
import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  OnInit,
  QueryList,
  ViewChild,
  ViewChildren,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  GoogleMap,
  MapAdvancedMarker,
  MapCircle,
  MapInfoWindow,
  MapPolyline,
} from '@angular/google-maps';
import {
  ActiveRouteInfo,
  CategoryFilter,
  LatLngPoint,
  RadiusKm,
  ServiceProvider,
} from './models/dispatch.models';
import {
  GMP_ATTRIBUTION_ID,
  GoogleMapsDispatchService,
  SEATTLE_CENTER,
} from './services/google-maps-dispatch.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    GoogleMap,
    MapAdvancedMarker,
    MapCircle,
    MapPolyline,
    MapInfoWindow,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit, OnDestroy {
  private readonly dispatchService = inject(GoogleMapsDispatchService);
  private readonly ngZone = inject(NgZone);

  @ViewChild(GoogleMap) googleMapRef?: GoogleMap;
  @ViewChild(MapInfoWindow) infoWindowRef?: MapInfoWindow;
  @ViewChildren('providerMarker') providerMarkerRefs?: QueryList<MapAdvancedMarker>;

  private autocompleteContainerEl: HTMLElement | null = null;
  private autocompleteEl: google.maps.places.PlaceAutocompleteElement | null = null;
  private autocompleteSelectHandler: ((ev: Event) => void) | null = null;
  private searchSeq = 0;
  private routeSeq = 0;

  @ViewChild('autocompleteContainer')
  set autocompleteContainer(ref: ElementRef<HTMLElement> | undefined) {
    const el = ref?.nativeElement ?? null;
    if (el && el !== this.autocompleteContainerEl) {
      this.autocompleteContainerEl = el;
      this.mountPlaceAutocomplete(el);
    }
  }

  readonly mapsReady = signal(false);
  readonly missingApiKey = signal(false);
  readonly initError = signal<string | null>(null);
  readonly searchWarning = signal<string | null>(null);

  readonly driverLocation = signal<LatLngPoint>({ ...SEATTLE_CENTER });
  readonly mapCenter = signal<LatLngPoint>({ ...SEATTLE_CENTER });
  readonly mapZoom = signal<number>(12);
  readonly driverAddress = signal<string>('Downtown Seattle, WA (locating…)');

  readonly radiusKm = signal<RadiusKm>(10);
  readonly radiusMeters = computed(() => this.radiusKm() * 1000);
  readonly categoryFilter = signal<CategoryFilter>('all');

  readonly allProviders = signal<ServiceProvider[]>([]);
  readonly isSearching = signal(false);
  readonly isRouting = signal(false);

  readonly selectedProviderId = signal<string | null>(null);
  readonly infoWindowProvider = signal<ServiceProvider | null>(null);
  readonly activeRoute = signal<ActiveRouteInfo | null>(null);
  readonly stepsExpanded = signal<boolean>(true);

  readonly filteredProviders = computed(() => {
    const filter = this.categoryFilter();
    const list = this.allProviders();
    if (filter === 'all') return list;
    return list.filter((p) => p.category === filter);
  });

  readonly evCount = computed(
    () => this.allProviders().filter((p) => p.category === 'ev_charging').length
  );
  readonly repairCount = computed(
    () => this.allProviders().filter((p) => p.category === 'auto_repair').length
  );

  readonly activeRoutePath = computed<google.maps.LatLngLiteral[]>(
    () => this.activeRoute()?.path ?? []
  );

  driverPinContent: google.maps.marker.PinElement | null = null;

  readonly mapOptions: google.maps.MapOptions = {
    mapId: 'DEMO_MAP_ID',
    internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: true,
    clickableIcons: false,
  };

  readonly circleOptions: google.maps.CircleOptions = {
    strokeColor: '#1a73e8',
    strokeOpacity: 0.75,
    strokeWeight: 2,
    fillColor: '#1a73e8',
    fillOpacity: 0.08,
    clickable: false,
  };

  readonly routePolylineOptions: google.maps.PolylineOptions = {
    strokeColor: '#1a73e8',
    strokeOpacity: 0.92,
    strokeWeight: 6,
    geodesic: true,
  };

  async ngOnInit(): Promise<void> {
    try {
      const loaded = await this.dispatchService.ensureLoaded();
      if (!loaded) {
        this.missingApiKey.set(true);
        return;
      }

      this.driverPinContent = this.dispatchService.createDriverPin();
      this.mapsReady.set(true);
      if (this.autocompleteContainerEl) {
        this.mountPlaceAutocomplete(this.autocompleteContainerEl);
      }

      await this.relocateDriver(this.driverLocation(), undefined, false);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to load Google Maps Platform libraries.';
      this.initError.set(msg);
    }
  }

  ngOnDestroy(): void {
    if (this.autocompleteEl && this.autocompleteSelectHandler) {
      this.autocompleteEl.removeEventListener(
        'gmp-select',
        this.autocompleteSelectHandler
      );
    }
  }

  private mountPlaceAutocomplete(container: HTMLElement): void {
    if (!this.mapsReady() || this.autocompleteEl) return;

    const { PlaceAutocompleteElement } = this.dispatchService.getPlacesLibrary();
    const autocomplete = new PlaceAutocompleteElement({
      locationBias: {
        center: this.driverLocation(),
        radius: 25_000,
      },
      requestedLanguage: 'en',
      requestedRegion: 'us',
      placeholder: 'Search Seattle address or intersection…',
      internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
    });
    autocomplete.id = 'place-autocomplete-input';
    autocomplete.setAttribute(
      'aria-label',
      'Search Seattle address or intersection'
    );

    const handler = (event: Event) => {
      const selectEvent = event as google.maps.places.PlacePredictionSelectEvent;
      void this.handleAutocompleteSelect(selectEvent);
    };

    autocomplete.addEventListener('gmp-select', handler);
    this.autocompleteEl = autocomplete;
    this.autocompleteSelectHandler = handler;
    container.replaceChildren(autocomplete);
  }

  private async handleAutocompleteSelect(
    event: google.maps.places.PlacePredictionSelectEvent
  ): Promise<void> {
    try {
      const place = event.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
      });
      if (!place.location) return;

      const nextLocation: LatLngPoint = {
        lat: place.location.lat(),
        lng: place.location.lng(),
      };
      const label = place.formattedAddress || place.displayName || undefined;

      this.ngZone.run(() => {
        void this.relocateDriver(nextLocation, label, true);
      });
    } catch {
      this.ngZone.run(() => {
        this.searchWarning.set(
          'Could not resolve selected address details. Try another Seattle location.'
        );
      });
    }
  }

  onMapClick(event: google.maps.MapMouseEvent | google.maps.IconMouseEvent): void {
    if (!event.latLng) return;
    const nextLocation: LatLngPoint = {
      lat: event.latLng.lat(),
      lng: event.latLng.lng(),
    };
    void this.relocateDriver(nextLocation, undefined, false);
  }

  onDriverDragEnd(event: google.maps.MapMouseEvent): void {
    if (!event.latLng) return;
    const nextLocation: LatLngPoint = {
      lat: event.latLng.lat(),
      lng: event.latLng.lng(),
    };
    void this.relocateDriver(nextLocation, undefined, false);
  }

  useMapCenterAsDriverLocation(): void {
    const center = this.googleMapRef?.getCenter();
    if (!center) return;
    const nextLocation: LatLngPoint = {
      lat: center.lat(),
      lng: center.lng(),
    };
    void this.relocateDriver(nextLocation, undefined, false);
  }

  setCategoryFilter(filter: CategoryFilter): void {
    this.categoryFilter.set(filter);
    const infoProvider = this.infoWindowProvider();
    if (
      infoProvider &&
      filter !== 'all' &&
      infoProvider.category !== filter
    ) {
      this.infoWindowRef?.close();
      this.infoWindowProvider.set(null);
    }
  }

  onRadiusSelectChange(value: string | number): void {
    const num = Number(value);
    if (num === 5 || num === 10 || num === 15) {
      this.setRadiusKm(num);
    }
  }

  setRadiusKm(km: RadiusKm): void {
    if (this.radiusKm() === km && this.allProviders().length > 0) return;
    this.radiusKm.set(km);
    this.clearRoute();
    void this.refreshNearbyProviders(this.driverLocation());
  }

  async relocateDriver(
    location: LatLngPoint,
    knownAddress?: string,
    panMap = true
  ): Promise<void> {
    this.driverLocation.set(location);
    if (panMap) {
      this.mapCenter.set(location);
      this.googleMapRef?.panTo(location);
      if ((this.googleMapRef?.getZoom() ?? 12) < 13) {
        this.mapZoom.set(13);
      }
    }

    if (this.autocompleteEl) {
      this.autocompleteEl.locationBias = {
        center: location,
        radius: 25_000,
      };
    }

    this.clearRoute();
    this.driverAddress.set(knownAddress || 'Resolving street address…');

    const addressPromise = knownAddress
      ? Promise.resolve(knownAddress)
      : this.dispatchService.reverseGeocode(location);

    const [resolvedAddress] = await Promise.all([
      addressPromise,
      this.refreshNearbyProviders(location),
    ]);

    this.driverAddress.set(resolvedAddress);
  }

  private async refreshNearbyProviders(center: LatLngPoint): Promise<void> {
    const currentSeq = ++this.searchSeq;
    this.isSearching.set(true);
    this.searchWarning.set(null);

    try {
      const { providers, warning } =
        await this.dispatchService.discoverNearbyProviders(
          center,
          this.radiusMeters()
        );
      if (currentSeq !== this.searchSeq) return;

      this.allProviders.set(providers);
      this.searchWarning.set(warning);
    } catch {
      if (currentSeq !== this.searchSeq) return;
      this.searchWarning.set(
        'Unable to search nearby EV stations and auto repair providers. Check API key permissions.'
      );
    } finally {
      if (currentSeq === this.searchSeq) {
        this.isSearching.set(false);
      }
    }
  }

  async selectAndRouteProvider(
    provider: ServiceProvider,
    markerRef?: MapAdvancedMarker
  ): Promise<void> {
    const currentSeq = ++this.routeSeq;
    this.selectedProviderId.set(provider.id);
    this.updateProviderPinSelection(provider.id);
    this.infoWindowProvider.set(provider);

    const resolvedMarker =
      markerRef ?? this.findMarkerRefForProvider(provider.id);
    if (resolvedMarker && this.infoWindowRef) {
      this.infoWindowRef.open(resolvedMarker);
    }

    this.isRouting.set(true);
    this.searchWarning.set(null);

    try {
      const routeInfo = await this.dispatchService.computeDispatchRoute(
        this.driverLocation(),
        provider
      );
      if (currentSeq !== this.routeSeq) return;

      this.activeRoute.set(routeInfo);
      this.stepsExpanded.set(true);
      this.fitMapToRoute(routeInfo, provider.location);
    } catch {
      if (currentSeq !== this.routeSeq) return;
      this.searchWarning.set(
        `Could not compute driving route to ${provider.name}. Verify Routes API is enabled.`
      );
    } finally {
      if (currentSeq === this.routeSeq) {
        this.isRouting.set(false);
      }
    }
  }

  clearRoute(): void {
    this.routeSeq += 1;
    this.activeRoute.set(null);
    this.selectedProviderId.set(null);
    this.updateProviderPinSelection(null);
    this.infoWindowProvider.set(null);
    this.infoWindowRef?.close();
  }

  toggleSteps(): void {
    this.stepsExpanded.update((prev) => !prev);
  }

  trackByProviderId(_index: number, provider: ServiceProvider): string {
    return provider.id;
  }

  private findMarkerRefForProvider(
    providerId: string
  ): MapAdvancedMarker | undefined {
    const filtered = this.filteredProviders();
    const index = filtered.findIndex((p) => p.id === providerId);
    if (index === -1 || !this.providerMarkerRefs) return undefined;
    return this.providerMarkerRefs.get(index);
  }

  private updateProviderPinSelection(selectedId: string | null): void {
    const updated = this.allProviders().map((provider) => ({
      ...provider,
      pinContent: this.dispatchService.createProviderPin(
        provider.category,
        provider.id === selectedId
      ),
    }));
    this.allProviders.set(updated);
  }

  private fitMapToRoute(
    routeInfo: ActiveRouteInfo,
    destination: LatLngPoint
  ): void {
    const map = this.googleMapRef;
    if (!map) return;

    const { LatLngBounds } = this.dispatchService.getCoreLibrary();
    const bounds = new LatLngBounds();
    bounds.extend(this.driverLocation());
    bounds.extend(destination);

    if (routeInfo.viewport) {
      bounds.union(routeInfo.viewport);
    } else {
      for (const point of routeInfo.path) {
        bounds.extend(point);
      }
    }

    map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
  }
}
