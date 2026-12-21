import { Compass, Droplets, MapPin, Mountain, Send, Wind } from 'lucide-react';
import { INCIDENT_TYPE_META } from '../data/miamiHazards';
import type { DraftIncidentEnrichment, HazardIncidentType } from '../types/hazard';

interface IncidentReportCardProps {
  draft: DraftIncidentEnrichment | null;
  selectedType: HazardIncidentType;
  onSelectType: (type: HazardIncidentType) => void;
  onSubmitReport: () => void;
  userReportCount: number;
  lastSubmittedLabel: string | null;
}

export function IncidentReportCard({
  draft,
  selectedType,
  onSelectType,
  onSubmitReport,
  userReportCount,
  lastSubmittedLabel,
}: IncidentReportCardProps) {
  return (
    <section
      id="incident-report-panel"
      data-testid="incident-report-panel"
      className="sidebar-card"
      aria-labelledby="incident-card-heading"
    >
      <div className="card-header-row">
        <div>
          <span className="card-eyebrow">A · Civic Incident Reporter</span>
          <h2 id="incident-card-heading" className="card-title">
            Geotagged Hazard Telemetry
          </h2>
        </div>
        <span className="count-chip">{userReportCount} logged</span>
      </div>

      {!draft ? (
        <div className="empty-prompt-box">
          <MapPin size={16} />
          <p>
            Click anywhere on the Miami map to drop a pin and auto-enrich with street address,
            elevation, and live wind/precipitation conditions.
          </p>
        </div>
      ) : (
        <div className="enrichment-grid">
          <div className="enrichment-row">
            <span className="enrichment-label">
              <Compass size={13} /> Coordinates
            </span>
            <span className="enrichment-value mono">
              {draft.lat.toFixed(5)}, {draft.lng.toFixed(5)}
            </span>
          </div>

          {draft.inFloodZone && (
            <div className="flood-warning-banner">
              Inside active hazard zone: <strong>{draft.inFloodZone}</strong>
            </div>
          )}

          <div className="enrichment-row">
            <span className="enrichment-label">
              <MapPin size={13} /> Address
            </span>
            <span className="enrichment-value">
              {draft.loading ? 'Reverse geocoding...' : draft.address}
            </span>
          </div>

          <div className="enrichment-split">
            <div className="metric-tile">
              <span className="metric-label">
                <Mountain size={12} /> Elevation
              </span>
              <span className="metric-value">
                {draft.loading
                  ? '...'
                  : draft.elevationMeters !== null
                    ? `${draft.elevationMeters.toFixed(2)} m`
                    : 'Unavailable'}
              </span>
            </div>

            <div className="metric-tile">
              <span className="metric-label">
                <Wind size={12} /> Wind / Gust
              </span>
              <span className="metric-value">
                {draft.loading
                  ? '...'
                  : draft.weather.available && draft.weather.windSpeedKmh !== null
                    ? `${Math.round(draft.weather.windSpeedKmh)} / ${draft.weather.windGustKmh !== null ? Math.round(draft.weather.windGustKmh) : '--'} km/h ${draft.weather.windDirection}`
                    : draft.weather.conditionText}
              </span>
            </div>

            <div className="metric-tile">
              <span className="metric-label">
                <Droplets size={12} /> Precip / QPF
              </span>
              <span className="metric-value">
                {draft.loading
                  ? '...'
                  : draft.weather.available
                    ? `${draft.weather.precipProbabilityPct ?? 0}% · ${draft.weather.precipQpfMm ?? 0} mm`
                    : 'Unavailable'}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="incident-form-controls">
        <label htmlFor="incident-type-select" className="field-label">
          Hazard Classification
        </label>
        <select
          id="incident-type-select"
          data-testid="incident-type-select"
          className="civic-select"
          value={selectedType}
          onChange={(e) => onSelectType(e.target.value as HazardIncidentType)}
        >
          {(Object.keys(INCIDENT_TYPE_META) as HazardIncidentType[]).map((typeKey) => (
            <option key={typeKey} value={typeKey}>
              {INCIDENT_TYPE_META[typeKey].label}
            </option>
          ))}
        </select>

        <button
          id="incident-submit-btn"
          data-testid="incident-submit-btn"
          type="button"
          className="submit-incident-btn"
          onClick={onSubmitReport}
          disabled={!draft || draft.loading}
        >
          <Send size={14} />
          <span>Log Hazard Report to Heatmap</span>
        </button>

        {lastSubmittedLabel && (
          <p className="submission-toast" role="status">
            Logged to heatmap: {lastSubmittedLabel}
          </p>
        )}
      </div>
    </section>
  );
}
