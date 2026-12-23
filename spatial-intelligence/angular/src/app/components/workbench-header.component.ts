import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  input,
  output,
} from '@angular/core';
import type { BasemapType, DeckGlMode } from '../models/gis.models';
import {
  PlaceAutocompleteJumperComponent,
  type AutocompleteJumpResult,
} from './place-autocomplete-jumper.component';

@Component({
  selector: 'app-workbench-header',
  standalone: true,
  imports: [PlaceAutocompleteJumperComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <header class="workbench-header" data-testid="workbench-header">
      <div class="brand-group">
        <div class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
            <path
              d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z"
              stroke="#38bdf8"
              stroke-width="2"
              fill="#0284c7"
              fill-opacity="0.3"
            />
            <circle cx="12" cy="12" r="2.75" fill="#38bdf8" />
          </svg>
        </div>
        <div class="brand-text">
          <span class="brand-title">NYC Spatial Intelligence</span>
          <span class="brand-subtitle">Enterprise GIS Workbench</span>
        </div>
      </div>

      <div class="header-search">
        <app-place-autocomplete-jumper
          [mapsReady]="mapsReady()"
          (placeSelected)="placeSelected.emit($event)"
        />
      </div>

      <div class="controls-cluster">
        <div
          class="segmented-group"
          role="group"
          aria-label="Basemap switcher"
          data-testid="basemap-switcher"
        >
          @for (item of basemapOptions; track item.id) {
            <button
              type="button"
              class="seg-btn"
              [class.active]="basemapType() === item.id"
              [attr.data-testid]="'basemap-btn-' + item.id"
              [attr.aria-pressed]="basemapType() === item.id"
              (click)="basemapChanged.emit(item.id)"
            >
              {{ item.label }}
            </button>
          }
        </div>

        <div
          class="segmented-group"
          role="group"
          aria-label="Deck.gl and GeoJSON layer controls"
          data-testid="deckgl-layer-controls"
        >
          <button
            type="button"
            class="seg-btn"
            [class.active]="deckglMode() === 'scatterplot'"
            data-testid="deckgl-mode-scatterplot"
            [attr.aria-pressed]="deckglMode() === 'scatterplot'"
            (click)="deckglModeChanged.emit('scatterplot')"
          >
            Scatterplot
          </button>
          <button
            type="button"
            class="seg-btn"
            [class.active]="deckglMode() === 'hexagon'"
            data-testid="deckgl-mode-hexagon"
            [attr.aria-pressed]="deckglMode() === 'hexagon'"
            (click)="deckglModeChanged.emit('hexagon')"
          >
            Hexagon
          </button>
          <button
            type="button"
            class="seg-btn geojson-toggle"
            [class.active]="showGeoJson()"
            data-testid="toggle-geojson-btn"
            [attr.aria-pressed]="showGeoJson()"
            (click)="geoJsonToggled.emit()"
          >
            {{ showGeoJson() ? 'Districts: On' : 'Districts: Off' }}
          </button>
        </div>
      </div>
    </header>
  `,
  styles: `
    .workbench-header {
      height: 56px;
      min-height: 56px;
      padding: 0 16px;
      background: #0f172a;
      color: #f8fafc;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      border-bottom: 1px solid #1e293b;
      z-index: 20;
    }

    .brand-group {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }

    .brand-mark {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      background: rgba(56, 189, 248, 0.12);
      border: 1px solid rgba(56, 189, 248, 0.3);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .brand-text {
      display: flex;
      flex-direction: column;
      line-height: 1.15;
    }

    .brand-title {
      font-size: 14px;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: #f8fafc;
    }

    .brand-subtitle {
      font-size: 11px;
      color: #94a3b8;
      font-weight: 500;
    }

    .header-search {
      display: flex;
      align-items: center;
      flex: 0 1 280px;
    }

    .controls-cluster {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: nowrap;
      overflow-x: auto;
    }

    .segmented-group {
      display: inline-flex;
      align-items: center;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 3px;
      gap: 2px;
    }

    .seg-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: #cbd5e1;
      font-size: 12px;
      font-weight: 600;
      padding: 5px 10px;
      border-radius: 6px;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 0.15s ease, color 0.15s ease;
    }

    .seg-btn:hover {
      color: #ffffff;
      background: rgba(148, 163, 184, 0.14);
    }

    .seg-btn.active {
      background: #0284c7;
      color: #ffffff;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
    }

    .seg-btn.geojson-toggle.active {
      background: #0d9488;
    }

    @media (max-width: 1100px) {
      .workbench-header {
        height: auto;
        min-height: 56px;
        padding: 8px 12px;
        flex-wrap: wrap;
      }
      .controls-cluster {
        width: 100%;
        justify-content: flex-start;
      }
    }
  `,
})
export class WorkbenchHeaderComponent {
  readonly mapsReady = input.required<boolean>();
  readonly basemapType = input.required<BasemapType>();
  readonly deckglMode = input.required<DeckGlMode>();
  readonly showGeoJson = input.required<boolean>();

  readonly basemapChanged = output<BasemapType>();
  readonly deckglModeChanged = output<DeckGlMode>();
  readonly geoJsonToggled = output<void>();
  readonly placeSelected = output<AutocompleteJumpResult>();

  protected readonly basemapOptions: Array<{ id: BasemapType; label: string }> = [
    { id: 'roadmap', label: 'Roadmap' },
    { id: 'satellite', label: 'Satellite' },
    { id: 'hybrid', label: 'Hybrid' },
    { id: 'terrain', label: 'Terrain' },
  ];
}
