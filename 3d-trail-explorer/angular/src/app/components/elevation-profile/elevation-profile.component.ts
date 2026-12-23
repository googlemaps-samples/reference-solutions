import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  Output,
  computed,
  signal,
} from '@angular/core';
import {
  ElevationSample,
  TrailElevationSummary,
} from '../../services/maps-loader.service';

@Component({
  selector: 'app-elevation-profile',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="elevation-panel" data-testid="elevation-profile-panel">
      <div class="panel-header">
        <div>
          <span class="eyebrow">Elevation API Profile</span>
          <h2>Trail Metrics &amp; Ascent</h2>
        </div>
        @if (summary(); as data) {
          <span class="sample-pill">{{ data.samples.length }} samples</span>
        }
      </div>

      <div class="metrics-grid" data-testid="trail-metrics-summary">
        @if (summary(); as data) {
          <div class="metric-card">
            <span class="metric-label">Distance</span>
            <strong class="metric-value">{{ data.totalDistanceKm.toFixed(2) }} km</strong>
            <span class="metric-sub">{{ (data.totalDistanceKm * 0.621371).toFixed(2) }} mi</span>
          </div>
          <div class="metric-card">
            <span class="metric-label">Peak / Base</span>
            <strong class="metric-value">{{ Math.round(data.maxElevationM) }} m</strong>
            <span class="metric-sub">Min {{ Math.round(data.minElevationM) }} m</span>
          </div>
          <div class="metric-card">
            <span class="metric-label">Total Climb</span>
            <strong class="metric-value ascent">+{{ Math.round(data.totalAscentM) }} m</strong>
            <span class="metric-sub">
              -{{ Math.round(data.totalDescentM) }} m descent
            </span>
          </div>
        } @else {
          <div class="metric-card">
            <span class="metric-label">Distance</span>
            <strong class="metric-value">-- km</strong>
            <span class="metric-sub">Awaiting Elevation API</span>
          </div>
          <div class="metric-card">
            <span class="metric-label">Peak / Base</span>
            <strong class="metric-value">-- m</strong>
            <span class="metric-sub">Min -- m</span>
          </div>
          <div class="metric-card">
            <span class="metric-label">Total Climb</span>
            <strong class="metric-value">-- m</strong>
            <span class="metric-sub">Descent -- m</span>
          </div>
        }
      </div>

      <div class="chart-wrapper">
        @if (activeSample(); as active) {
          <div class="active-readout">
            <span>KM {{ active.distanceKm.toFixed(2) }}</span>
            <span>{{ Math.round(active.elevationM) }} m ({{ Math.round(active.elevationM * 3.28084) }} ft)</span>
          </div>
        }

        <svg
          data-testid="elevation-profile-chart"
          class="elevation-svg"
          [attr.viewBox]="'0 0 ' + svgWidth + ' ' + svgHeight"
          role="img"
          aria-label="Interactive trail elevation profile chart"
          (mouseleave)="clearHover()"
        >
          <defs>
            <linearGradient id="tahoeElevFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ef4444" stop-opacity="0.52" />
              <stop offset="65%" stop-color="#f97316" stop-opacity="0.18" />
              <stop offset="100%" stop-color="#0f172a" stop-opacity="0.02" />
            </linearGradient>
          </defs>

          <!-- Subtle horizontal grid lines -->
          <line x1="34" y1="18" [attr.x2]="svgWidth - 8" y2="18" class="grid-line" />
          <line x1="34" y1="54" [attr.x2]="svgWidth - 8" y2="54" class="grid-line" />
          <line x1="34" y1="90" [attr.x2]="svgWidth - 8" y2="90" class="grid-line" />

          @if (chartGeometry(); as geom) {
            <text x="2" y="21" class="axis-label">{{ Math.round(geom.maxElev) }}m</text>
            <text x="2" y="57" class="axis-label">
              {{ Math.round((geom.maxElev + geom.minElev) / 2) }}m
            </text>
            <text x="2" y="93" class="axis-label">{{ Math.round(geom.minElev) }}m</text>

            <path [attr.d]="geom.areaPath" fill="url(#tahoeElevFill)" />
            <path
              [attr.d]="geom.linePath"
              fill="none"
              stroke="#ef4444"
              stroke-width="2.4"
              stroke-linecap="round"
              stroke-linejoin="round"
            />

            @if (selectedPointCoords(); as pt) {
              <line
                [attr.x1]="pt.x"
                y1="14"
                [attr.x2]="pt.x"
                y2="94"
                stroke="rgba(248, 250, 252, 0.45)"
                stroke-dasharray="3 3"
                stroke-width="1"
              />
              <circle
                [attr.cx]="pt.x"
                [attr.cy]="pt.y"
                r="4.5"
                fill="#f8fafc"
                stroke="#ef4444"
                stroke-width="2"
              />
            }

            @for (pt of geom.points; track pt.sample.index) {
              <rect
                [attr.x]="pt.hitX"
                y="10"
                [attr.width]="pt.hitWidth"
                height="88"
                fill="transparent"
                class="sample-hitbox"
                (mouseenter)="onHoverSample(pt.sample)"
                (click)="onSelectSample(pt.sample)"
              />
            }
          } @else {
            <text x="165" y="56" text-anchor="middle" class="empty-label">
              {{ statusText() }}
            </text>
          }
        </svg>
      </div>
    </section>
  `,
  styles: [
    `
      .elevation-panel {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        padding: 0.9rem;
        border-radius: 0.85rem;
        background: rgba(15, 23, 42, 0.75);
        border: 1px solid rgba(148, 163, 184, 0.18);
      }

      .panel-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
      }

      .eyebrow {
        display: block;
        font-size: 0.68rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: #f87171;
      }

      h2 {
        margin: 0.1rem 0 0;
        font-size: 0.96rem;
        font-weight: 600;
        color: #f8fafc;
      }

      .sample-pill {
        font-size: 0.7rem;
        font-weight: 600;
        padding: 0.2rem 0.5rem;
        border-radius: 9999px;
        background: rgba(239, 68, 68, 0.16);
        color: #fca5a5;
        border: 1px solid rgba(239, 68, 68, 0.32);
      }

      .metrics-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.5rem;
      }

      .metric-card {
        display: flex;
        flex-direction: column;
        padding: 0.5rem 0.55rem;
        border-radius: 0.6rem;
        background: rgba(30, 41, 59, 0.65);
        border: 1px solid rgba(148, 163, 184, 0.12);
      }

      .metric-label {
        font-size: 0.65rem;
        color: #94a3b8;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }

      .metric-value {
        font-size: 0.92rem;
        font-weight: 700;
        color: #f8fafc;
        margin-top: 0.12rem;
      }

      .metric-value.ascent {
        color: #4ade80;
      }

      .metric-sub {
        font-size: 0.66rem;
        color: #94a3b8;
        margin-top: 0.1rem;
      }

      .chart-wrapper {
        position: relative;
        background: rgba(2, 6, 23, 0.55);
        border-radius: 0.65rem;
        padding: 0.45rem 0.45rem 0.3rem;
        border: 1px solid rgba(148, 163, 184, 0.12);
      }

      .active-readout {
        display: flex;
        justify-content: space-between;
        font-size: 0.7rem;
        font-weight: 600;
        color: #e2e8f0;
        padding: 0 0.25rem 0.25rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      }

      .elevation-svg {
        width: 100%;
        height: 112px;
        display: block;
      }

      .grid-line {
        stroke: rgba(148, 163, 184, 0.15);
        stroke-width: 1;
      }

      .axis-label {
        fill: #94a3b8;
        font-size: 8.5px;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      }

      .empty-label {
        fill: #94a3b8;
        font-size: 10px;
      }

      .sample-hitbox {
        cursor: crosshair;
      }
    `,
  ],
})
export class ElevationProfileComponent {
  readonly Math = Math;
  readonly svgWidth = 310;
  readonly svgHeight = 104;

  private readonly summarySignal = signal<TrailElevationSummary | null>(null);
  private readonly loadingSignal = signal<boolean>(false);
  private readonly errorSignal = signal<string | null>(null);
  private readonly hoveredSampleSignal = signal<ElevationSample | null>(null);
  private readonly selectedSampleSignal = signal<ElevationSample | null>(null);

  @Input()
  set elevationSummary(value: TrailElevationSummary | null) {
    this.summarySignal.set(value);
  }

  @Input()
  set loading(value: boolean) {
    this.loadingSignal.set(value);
  }

  @Input()
  set errorMessage(value: string | null) {
    this.errorSignal.set(value);
  }

  @Output() readonly sampleSelected = new EventEmitter<ElevationSample>();

  readonly summary = this.summarySignal.asReadonly();

  readonly statusText = computed(() => {
    if (this.loadingSignal()) {
      return 'Sampling Elevation API along trail...';
    }
    const err = this.errorSignal();
    if (err) {
      return err;
    }
    return 'Waiting for Elevation API data';
  });

  readonly activeSample = computed(
    () => this.hoveredSampleSignal() ?? this.selectedSampleSignal()
  );

  readonly chartGeometry = computed(() => {
    const data = this.summarySignal();
    if (!data || data.samples.length < 2) {
      return null;
    }

    const leftPad = 36;
    const rightPad = 8;
    const topPad = 16;
    const bottomPad = 12;
    const plotW = this.svgWidth - leftPad - rightPad;
    const plotH = this.svgHeight - topPad - bottomPad;
    const minElev = data.minElevationM;
    const maxElev = data.maxElevationM;
    const span = Math.max(10, maxElev - minElev);
    const total = data.samples.length;
    const hitWidth = plotW / total;

    const points = data.samples.map((sample, idx) => {
      const ratioX = total > 1 ? idx / (total - 1) : 0;
      const ratioY = (sample.elevationM - minElev) / span;
      const x = leftPad + ratioX * plotW;
      const y = topPad + (1 - ratioY) * plotH;
      return {
        sample,
        x,
        y,
        hitX: x - hitWidth / 2,
        hitWidth: Math.max(4, hitWidth),
      };
    });

    const linePath = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    const baseLineY = (topPad + plotH).toFixed(1);
    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baseLineY} L ${points[0].x.toFixed(1)} ${baseLineY} Z`;

    return { points, linePath, areaPath, minElev, maxElev };
  });

  readonly selectedPointCoords = computed(() => {
    const geom = this.chartGeometry();
    const active = this.activeSample();
    if (!geom || !active) {
      return null;
    }
    const match = geom.points.find((p) => p.sample.index === active.index);
    return match ? { x: match.x, y: match.y } : null;
  });

  onHoverSample(sample: ElevationSample): void {
    this.hoveredSampleSignal.set(sample);
  }

  clearHover(): void {
    this.hoveredSampleSignal.set(null);
  }

  onSelectSample(sample: ElevationSample): void {
    this.selectedSampleSignal.set(sample);
    this.sampleSelected.emit(sample);
  }
}
