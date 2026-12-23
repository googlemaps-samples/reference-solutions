import { DecimalPipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { getCapacityColor } from '../data/nyc-spatial-data';
import type {
  CivicPlaceHub,
  DistrictFeature,
  ElevationProfileSummary,
  ZoneAnalyticsSummary,
} from '../models/gis.models';

@Component({
  selector: 'app-analytics-sidebar',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    <aside class="sidebar" aria-label="Spatial analytics sidebar">
      <!-- 1. Zone Analytics KPI Card -->
      <section class="card" data-testid="zone-analytics-panel">
        <div class="card-header">
          <div>
            <p class="eyebrow">Active Study Scope</p>
            <h2 class="card-title">{{ analytics().scopeLabel }}</h2>
          </div>
          @if (analytics().scopeType !== 'citywide') {
            <button
              type="button"
              class="reset-chip"
              (click)="resetScope.emit()"
            >
              Reset
            </button>
          }
        </div>

        <div class="scope-pill" [attr.data-scope]="analytics().scopeType">
          @switch (analytics().scopeType) {
            @case ('custom') {
              <span>Terra Draw Custom Polygon</span>
            }
            @case ('district') {
              <span>GeoJSON District Filter</span>
            }
            @default {
              <span>Citywide Sensor Telemetry</span>
            }
          }
        </div>

        <div class="kpi-grid">
          <div class="kpi-tile">
            <span class="kpi-label">Filtered Sensors</span>
            <span class="kpi-value">{{ analytics().sensorCount | number }}</span>
          </div>
          <div class="kpi-tile">
            <span class="kpi-label">Avg Capacity Load</span>
            <span class="kpi-value">{{ analytics().avgLoadPct | number: '1.1-1' }}%</span>
          </div>
          <div class="kpi-tile">
            <span class="kpi-label">Peak Load</span>
            <span class="kpi-value peak">{{ analytics().peakLoadPct | number: '1.1-1' }}%</span>
          </div>
          <div class="kpi-tile">
            <span class="kpi-label">Zone Area</span>
            <span class="kpi-value">{{ analytics().areaKm2 | number: '1.2-2' }} km²</span>
          </div>
        </div>

        <div class="critical-strip">
          <span class="critical-dot"></span>
          <span>
            <strong>{{ analytics().criticalCount | number }}</strong> critical sensors (&ge;88% load) in active zone
          </span>
        </div>
      </section>

      <!-- 2. Terrain Elevation Inspector -->
      <section class="card" data-testid="elevation-inspector-card">
        <div class="card-header">
          <div>
            <p class="eyebrow">Elevation API</p>
            <h2 class="card-title">Terrain Elevation Profile</h2>
          </div>
          <button
            type="button"
            class="action-btn"
            data-testid="sample-elevation-btn"
            [disabled]="!mapsReady() || elevation().status === 'loading'"
            (click)="sampleElevation.emit()"
          >
            {{ elevation().status === 'loading' ? 'Sampling...' : 'Sample Zone' }}
          </button>
        </div>

        @if (elevation().status === 'ready') {
          <div class="elev-metrics">
            <div class="elev-stat">
              <span class="elev-label">Min</span>
              <span class="elev-val">{{ elevation().minMeters | number: '1.1-1' }} m</span>
            </div>
            <div class="elev-stat">
              <span class="elev-label">Mean</span>
              <span class="elev-val highlight">{{ elevation().meanMeters | number: '1.1-1' }} m</span>
            </div>
            <div class="elev-stat">
              <span class="elev-label">Max</span>
              <span class="elev-val">{{ elevation().maxMeters | number: '1.1-1' }} m</span>
            </div>
            <div class="elev-stat">
              <span class="elev-label">Res</span>
              <span class="elev-val">{{ elevation().resolutionMeters | number: '1.0-0' }} m</span>
            </div>
          </div>

          <div class="elev-bars" aria-label="Sampled terrain elevation profile">
            @for (pt of elevation().samples; track $index) {
              <div class="elev-bar-row">
                <span class="elev-bar-label">{{ pt.label }}</span>
                <div class="elev-bar-track">
                  <div
                    class="elev-bar-fill"
                    [style.width.%]="getBarPercent(pt.elevation)"
                  ></div>
                </div>
                <span class="elev-bar-num">{{ pt.elevation | number: '1.1-1' }}m</span>
              </div>
            }
          </div>
        } @else if (elevation().status === 'error') {
          <p class="muted-note error-note">
            {{ elevation().errorMessage || 'Elevation sampling unavailable.' }}
          </p>
        } @else if (elevation().status === 'loading') {
          <p class="muted-note">Querying Google Maps ElevationService...</p>
        } @else {
          <p class="muted-note">
            Select a district, draw a custom polygon, or click Sample Zone to query terrain elevation.
          </p>
        }
      </section>

      <!-- 3. NYC District Capacity Directory -->
      <section class="card" data-testid="district-selector-list">
        <div class="card-header">
          <div>
            <p class="eyebrow">GeoJSON Boundary Layer</p>
            <h2 class="card-title">NYC Infrastructure Districts</h2>
          </div>
          <span class="count-badge">{{ districts().length }}</span>
        </div>

        <div class="district-list">
          @for (district of districts(); track district.properties.id) {
            <button
              type="button"
              class="district-item"
              [class.selected]="selectedDistrictId() === district.properties.id"
              [attr.data-district-id]="district.properties.id"
              (click)="districtSelected.emit(district)"
            >
              <span
                class="district-swatch"
                [style.background-color]="getDistrictColor(district.properties.capacityUtilization)"
              ></span>
              <div class="district-info">
                <div class="district-top">
                  <span class="district-name">{{ district.properties.name }}</span>
                  <span class="district-util">
                    {{ district.properties.capacityUtilization | number: '1.1-1' }}%
                  </span>
                </div>
                <div class="district-meta">
                  <span>{{ district.properties.code }} &middot; {{ district.properties.borough }}</span>
                  <span>{{ district.properties.nominalCapacityMw }} MW</span>
                </div>
              </div>
            </button>
          }
        </div>
      </section>

      <!-- 4. Live NYC Civic Reference Hubs -->
      <section class="card" data-testid="live-places-panel">
        <div class="card-header">
          <div>
            <p class="eyebrow">Places API (New)</p>
            <h2 class="card-title">NYC Civic Reference Hubs</h2>
          </div>
          <span class="count-badge">{{ civicHubs().length }}</span>
        </div>

        @if (placesLoading()) {
          <p class="muted-note">Fetching live civic transit hubs via Place.searchByText...</p>
        } @else if (placesError()) {
          <p class="muted-note error-note">{{ placesError() }}</p>
        } @else if (civicHubs().length === 0) {
          <p class="muted-note">
            Live civic hubs will populate once the Google Maps API key is active.
          </p>
        } @else {
          <div class="hub-list">
            @for (hub of civicHubs(); track hub.id) {
              <button
                type="button"
                class="hub-item"
                [class.selected]="selectedHubId() === hub.id"
                (click)="hubSelected.emit(hub)"
              >
                <span class="hub-pin" aria-hidden="true"></span>
                <div class="hub-copy">
                  <span class="hub-name">{{ hub.displayName }}</span>
                  <span class="hub-addr">{{ hub.formattedAddress }}</span>
                </div>
              </button>
            }
          </div>
        }
      </section>
    </aside>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      width: 380px;
      min-width: 380px;
      height: 100%;
      min-height: 0;
      background: #f8fafc;
      border-right: 1px solid #e2e8f0;
    }

    .sidebar {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    }

    .card-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
    }

    .eyebrow {
      margin: 0 0 2px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #64748b;
    }

    .card-title {
      margin: 0;
      font-size: 14px;
      font-weight: 700;
      color: #0f172a;
      line-height: 1.25;
    }

    .count-badge {
      font-size: 11px;
      font-weight: 700;
      color: #0369a1;
      background: #e0f2fe;
      padding: 2px 8px;
      border-radius: 9999px;
      font-variant-numeric: tabular-nums;
    }

    .reset-chip,
    .action-btn {
      appearance: none;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      font-size: 11px;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 6px;
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.15s ease;
    }

    .action-btn {
      background: #0f172a;
      border-color: #0f172a;
      color: #ffffff;
    }

    .action-btn:hover:not(:disabled) {
      background: #1e293b;
    }

    .action-btn:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    .reset-chip:hover {
      background: #f1f5f9;
    }

    .scope-pill {
      display: inline-flex;
      align-items: center;
      font-size: 11px;
      font-weight: 600;
      padding: 3px 9px;
      border-radius: 9999px;
      background: #f1f5f9;
      color: #334155;
      margin-bottom: 10px;
    }

    .scope-pill[data-scope='district'] {
      background: #e0f2fe;
      color: #0369a1;
    }

    .scope-pill[data-scope='custom'] {
      background: #fef3c7;
      color: #92400e;
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }

    .kpi-tile {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 8px 10px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .kpi-label {
      font-size: 11px;
      color: #64748b;
      font-weight: 500;
    }

    .kpi-value {
      font-size: 17px;
      font-weight: 700;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
    }

    .kpi-value.peak {
      color: #dc2626;
    }

    .critical-strip {
      margin-top: 10px;
      padding: 7px 10px;
      border-radius: 6px;
      background: #fef2f2;
      border: 1px solid #fecaca;
      font-size: 11px;
      color: #991b1b;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .critical-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #dc2626;
      flex-shrink: 0;
    }

    .elev-metrics {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 6px;
      margin-bottom: 10px;
    }

    .elev-stat {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 6px 8px;
      display: flex;
      flex-direction: column;
    }

    .elev-label {
      font-size: 10px;
      color: #64748b;
      font-weight: 600;
      text-transform: uppercase;
    }

    .elev-val {
      font-size: 13px;
      font-weight: 700;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
    }

    .elev-val.highlight {
      color: #0284c7;
    }

    .elev-bars {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .elev-bar-row {
      display: grid;
      grid-template-columns: 82px 1fr 46px;
      align-items: center;
      gap: 6px;
      font-size: 11px;
    }

    .elev-bar-label {
      color: #475569;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .elev-bar-track {
      height: 7px;
      background: #e2e8f0;
      border-radius: 9999px;
      overflow: hidden;
    }

    .elev-bar-fill {
      height: 100%;
      background: linear-gradient(90deg, #0284c7, #14b8a6);
      border-radius: 9999px;
    }

    .elev-bar-num {
      text-align: right;
      font-weight: 600;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
    }

    .district-list,
    .hub-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .district-item,
    .hub-item {
      appearance: none;
      width: 100%;
      text-align: left;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 8px 10px;
      display: flex;
      align-items: center;
      gap: 10px;
      cursor: pointer;
      transition: border-color 0.15s ease, background-color 0.15s ease;
    }

    .district-item:hover,
    .hub-item:hover {
      border-color: #94a3b8;
      background: #f1f5f9;
    }

    .district-item.selected,
    .hub-item.selected {
      border-color: #0284c7;
      background: #eff6ff;
      box-shadow: 0 0 0 1px rgba(2, 132, 199, 0.2);
    }

    .district-swatch {
      width: 10px;
      height: 28px;
      border-radius: 4px;
      flex-shrink: 0;
    }

    .district-info {
      flex: 1;
      min-width: 0;
    }

    .district-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 6px;
    }

    .district-name {
      font-size: 12px;
      font-weight: 600;
      color: #0f172a;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .district-util {
      font-size: 12px;
      font-weight: 700;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
    }

    .district-meta {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #64748b;
      margin-top: 2px;
    }

    .hub-pin {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #0284c7;
      border: 2px solid #bae6fd;
      flex-shrink: 0;
    }

    .hub-copy {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .hub-name {
      font-size: 12px;
      font-weight: 600;
      color: #0f172a;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .hub-addr {
      font-size: 11px;
      color: #64748b;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .muted-note {
      margin: 0;
      font-size: 12px;
      color: #64748b;
      line-height: 1.4;
    }

    .error-note {
      color: #b91c1c;
    }

    @media (max-width: 960px) {
      :host {
        width: 100%;
        min-width: 0;
        height: auto;
        border-right: none;
        border-bottom: 1px solid #e2e8f0;
      }
      .sidebar {
        overflow-y: visible;
      }
    }
  `,
})
export class AnalyticsSidebarComponent {
  readonly mapsReady = input.required<boolean>();
  readonly analytics = input.required<ZoneAnalyticsSummary>();
  readonly elevation = input.required<ElevationProfileSummary>();
  readonly districts = input.required<DistrictFeature[]>();
  readonly selectedDistrictId = input.required<string | null>();
  readonly civicHubs = input.required<CivicPlaceHub[]>();
  readonly selectedHubId = input.required<string | null>();
  readonly placesLoading = input.required<boolean>();
  readonly placesError = input.required<string | null>();

  readonly districtSelected = output<DistrictFeature>();
  readonly hubSelected = output<CivicPlaceHub>();
  readonly sampleElevation = output<void>();
  readonly resetScope = output<void>();

  protected getDistrictColor(utilPct: number): string {
    return getCapacityColor(utilPct);
  }

  protected getBarPercent(elevationMeters: number): number {
    const max = Math.max(20, this.elevation().maxMeters);
    const min = Math.min(0, this.elevation().minMeters);
    const span = Math.max(1, max - min);
    return Math.max(10, Math.min(100, ((elevationMeters - min) / span) * 100));
  }
}
