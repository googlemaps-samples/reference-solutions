import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import { importLibrary } from '@googlemaps/js-api-loader';
import { USAGE_ATTRIBUTION_ID } from '../data/nyc-spatial-data';
import type { LatLngLiteral } from '../models/gis.models';

export interface AutocompleteJumpResult {
  displayName: string;
  formattedAddress: string;
  location: LatLngLiteral;
  viewport: google.maps.LatLngBounds | null;
}

@Component({
  selector: 'app-place-autocomplete-jumper',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div class="autocomplete-shell" #hostContainer>
      @if (!mapsReady()) {
        <input
          type="text"
          class="autocomplete-fallback"
          placeholder="Search NYC locations (API key required)..."
          disabled
          aria-label="Search NYC locations"
        />
      }
    </div>
  `,
  styles: `
    .autocomplete-shell {
      display: flex;
      align-items: center;
      width: 280px;
      max-width: 100%;
    }

    .autocomplete-fallback {
      width: 100%;
      height: 36px;
      padding: 0 12px;
      border-radius: 8px;
      border: 1px solid #334155;
      background: #1e293b;
      color: #94a3b8;
      font-size: 13px;
    }

    @media (max-width: 1200px) {
      .autocomplete-shell {
        width: 220px;
      }
    }
  `,
})
export class PlaceAutocompleteJumperComponent implements OnDestroy {
  readonly mapsReady = input.required<boolean>();
  readonly placeSelected = output<AutocompleteJumpResult>();

  private readonly hostContainer =
    viewChild<ElementRef<HTMLDivElement>>('hostContainer');
  private autocompleteEl: google.maps.places.PlaceAutocompleteElement | null =
    null;
  private mounted = false;

  private readonly selectListener = async (
    event: Event
  ): Promise<void> => {
    const selectEvent = event as google.maps.places.PlacePredictionSelectEvent;
    const prediction = selectEvent.placePrediction;
    if (!prediction) {
      return;
    }

    try {
      const place = prediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
      });
      if (!place.location) {
        return;
      }
      this.placeSelected.emit({
        displayName: place.displayName ?? 'Selected Location',
        formattedAddress: place.formattedAddress ?? 'New York, NY',
        location: {
          lat: place.location.lat(),
          lng: place.location.lng(),
        },
        viewport: place.viewport ?? null,
      });
    } catch {
      // Gracefully ignore aborted autocomplete selections
    }
  };

  constructor() {
    effect(() => {
      const ready = this.mapsReady();
      const containerRef = this.hostContainer();
      if (ready && containerRef && !this.mounted) {
        void this.mountElement(containerRef.nativeElement);
      }
    });
  }

  private async mountElement(container: HTMLDivElement): Promise<void> {
    this.mounted = true;
    try {
      const { PlaceAutocompleteElement } = await importLibrary('places');
      const el = new PlaceAutocompleteElement({
        includedRegionCodes: ['us'],
        locationBias: {
          north: 40.9176,
          south: 40.4774,
          east: -73.7004,
          west: -74.2591,
        },
        internalUsageAttributionIds: [USAGE_ATTRIBUTION_ID],
      });
      el.setAttribute('aria-label', 'Jump to NYC place or address');
      el.addEventListener('gmp-select', this.selectListener);
      container.replaceChildren(el);
      this.autocompleteEl = el;
    } catch {
      this.mounted = false;
    }
  }

  ngOnDestroy(): void {
    if (this.autocompleteEl) {
      this.autocompleteEl.removeEventListener('gmp-select', this.selectListener);
      this.autocompleteEl.remove();
      this.autocompleteEl = null;
    }
  }
}
