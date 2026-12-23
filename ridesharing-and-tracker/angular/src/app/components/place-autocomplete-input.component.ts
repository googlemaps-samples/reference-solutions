import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  ViewChild,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { PlacePoint } from '../models/rideshare.models';
import { MapsLoaderService } from '../services/maps-loader.service';
import { LA_DEFAULT_CENTER } from '../services/rideshare-api.service';

@Component({
  selector: 'app-place-autocomplete-input',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div class="autocomplete-shell" [attr.data-testid]="testId()">
      <div #mountHost class="autocomplete-host">
        @if (!mapsLoader.isReady()) {
          <input
            type="text"
            class="fallback-input"
            [value]="value()"
            [placeholder]="placeholder()"
            readonly
            [attr.aria-label]="ariaLabel()"
          />
        }
      </div>
    </div>
  `,
  styles: [
    `
      .autocomplete-shell {
        width: 100%;
      }

      .autocomplete-host {
        width: 100%;
        min-height: 40px;
      }

      .fallback-input {
        width: 100%;
        height: 40px;
        padding: 0 12px;
        border-radius: 10px;
        border: 1px solid #cbd5e1;
        background: #f8fafc;
        color: #0f172a;
        font-size: 13px;
        font-family: inherit;
        outline: none;
      }
    `,
  ],
})
export class PlaceAutocompleteInputComponent implements OnDestroy {
  readonly testId = input.required<string>();
  readonly placeholder = input<string>('Search Los Angeles location...');
  readonly ariaLabel = input<string>('Place search');
  readonly value = input<string>('');
  readonly placeSelected = output<PlacePoint>();

  @ViewChild('mountHost', { static: true })
  private mountHostRef?: ElementRef<HTMLDivElement>;

  protected readonly mapsLoader = inject(MapsLoaderService);
  private readonly ngZone = inject(NgZone);

  private autocompleteEl: google.maps.places.PlaceAutocompleteElement | null = null;
  private selectListener:
    | ((ev: google.maps.places.PlacePredictionSelectEvent) => void)
    | null = null;

  constructor() {
    effect(() => {
      const ready = this.mapsLoader.isReady();
      const currentVal = this.value();

      if (ready && !this.autocompleteEl) {
        void this.mountAutocompleteElement(currentVal);
      } else if (this.autocompleteEl && currentVal && this.autocompleteEl.value !== currentVal) {
        this.autocompleteEl.value = currentVal;
      }
    });
  }

  ngOnDestroy(): void {
    if (this.autocompleteEl && this.selectListener) {
      this.autocompleteEl.removeEventListener('gmp-select', this.selectListener);
    }
    this.autocompleteEl = null;
    this.selectListener = null;
  }

  private async mountAutocompleteElement(initialValue: string): Promise<void> {
    const host = this.mountHostRef?.nativeElement;
    if (!host || this.autocompleteEl) return;

    const libs = await this.mapsLoader.ensureLoaded();
    const { PlaceAutocompleteElement } = libs.places;

    const el = new PlaceAutocompleteElement({
      includedRegionCodes: ['us'],
      locationBias: {
        center: LA_DEFAULT_CENTER,
        radius: 40000,
      },
    });

    el.placeholder = this.placeholder();
    el.internalUsageAttributionIds = ['gmp_git_agentsamples_v1.0.0'];
    if (initialValue) {
      el.value = initialValue;
    }

    const handleSelect = async (event: google.maps.places.PlacePredictionSelectEvent) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
        });

        if (!place.location) return;
        const point: PlacePoint = {
          id: place.id,
          displayName: place.displayName ?? place.formattedAddress ?? 'Selected Location',
          formattedAddress: place.formattedAddress ?? '',
          location: {
            lat: place.location.lat(),
            lng: place.location.lng(),
          },
        };

        this.ngZone.run(() => {
          this.placeSelected.emit(point);
        });
      } catch (err) {
        console.error('Failed to fetch selected place details:', err);
      }
    };

    this.selectListener = (ev) => {
      void handleSelect(ev);
    };
    el.addEventListener('gmp-select', this.selectListener);

    host.replaceChildren(el);
    this.autocompleteEl = el;
  }
}
