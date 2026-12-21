import { useCallback, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudRain,
  MapPin,
  Mountain,
  Send,
  Wind,
} from 'lucide-react';
import type {
  HazardSeverity,
  HazardType,
  IncidentDraft,
  LatLngPoint,
} from '../types/hazard';

interface IncidentReporterCardProps {
  draft: IncidentDraft | null;
  onSelectAddressFromAutocomplete: (point: LatLngPoint, formattedAddress: string) => void;
  onSubmitIncident: (type: HazardType, severity: HazardSeverity, notes: string) => void;
  incidentCount: number;
  lastSubmittedLabel: string | null;
}

const HAZARD_TYPES: HazardType[] = [
  'Street Flooding',
  'Storm Surge',
  'Downed Power Line',
  'Blocked Evacuation Route',
  'Structural Wind Damage',
];

const SEVERITIES: HazardSeverity[] = ['Moderate', 'High', 'Critical'];

const MIAMI_LOCATION_BIAS: google.maps.places.LocationBias = {
  center: { lat: 25.7743, lng: -80.1937 },
  radius: 25000,
};

const US_REGION_CODES: string[] = ['us'];

export function IncidentReporterCard({
  draft,
  onSelectAddressFromAutocomplete,
  onSubmitIncident,
  incidentCount,
  lastSubmittedLabel,
}: IncidentReporterCardProps) {
  const [hazardType, setHazardType] = useState<HazardType>('Street Flooding');
  const [severity, setSeverity] = useState<HazardSeverity>('High');
  const [notes, setNotes] = useState('');

  const handleAutocompleteSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        if (place.location) {
          onSelectAddressFromAutocomplete(
            { lat: place.location.lat(), lng: place.location.lng() },
            place.formattedAddress || place.displayName || 'Selected Miami location',
          );
        }
      } catch (err) {
        console.warn('Autocomplete place selection failed:', err);
      }
    },
    [onSelectAddressFromAutocomplete],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    onSubmitIncident(hazardType, severity, notes.trim());
    setNotes('');
  };

  return (
    <section
      id="incident-report-panel"
      data-testid="incident-report-panel"
      className="sidebar-card"
      aria-label="Civic Incident Reporter"
    >
      <div className="card-header">
        <div className="card-title-row">
          <MapPin size={16} className="card-icon accent-orange" />
          <h2>Civic Incident Reporter</h2>
        </div>
        <span className="count-chip">{incidentCount} active pts</span>
      </div>

      <p className="card-hint">
        Click anywhere on the Miami map (or search an address below) to auto-enrich elevation, street address, and live storm telemetry.
      </p>

      <div className="autocomplete-wrap">
        <gmp-place-autocomplete
          placeholder="Inspect Miami street or landmark..."
          locationBias={MIAMI_LOCATION_BIAS}
          includedRegionCodes={US_REGION_CODES}
          style={{ colorScheme: 'light', width: '100%' }}
          ongmp-select={handleAutocompleteSelect}
        />
      </div>

      {draft ? (
        <form className="reporter-form" onSubmit={handleSubmit}>
          {draft.insideFloodZone && (
            <div className="zone-warning-banner" role="status">
              <AlertCircle size={14} />
              <span>Inside active hazard polygon: <strong>{draft.insideFloodZone}</strong></span>
            </div>
          )}

          <div className="telemetry-grid">
            <div className="telemetry-item full-span">
              <span className="telemetry-label">Street Address (Geocoding API)</span>
              <span className="telemetry-value">
                {draft.addressLoading ? 'Resolving address...' : draft.address}
              </span>
            </div>

            <div className="telemetry-item">
              <span className="telemetry-label">Coordinates</span>
              <span className="telemetry-value mono">
                {draft.location.lat.toFixed(5)}, {draft.location.lng.toFixed(5)}
              </span>
            </div>

            <div className="telemetry-item">
              <span className="telemetry-label">
                <Mountain size={12} /> Elevation
              </span>
              <span className="telemetry-value mono">
                {draft.elevationLoading
                  ? 'Loading...'
                  : draft.elevationMeters !== null
                    ? `${draft.elevationMeters.toFixed(2)} m`
                    : 'Unavailable'}
              </span>
            </div>

            <div className="telemetry-item">
              <span className="telemetry-label">
                <Wind size={12} /> Wind / Gust
              </span>
              <span className="telemetry-value">
                {draft.weatherLoading
                  ? 'Loading...'
                  : draft.weather?.status === 'live'
                    ? `${draft.weather.windSpeedKmh ?? '—'} / ${draft.weather.windGustKmh ?? '—'} km/h ${draft.weather.windDirectionCardinal ?? ''}`
                    : 'Unavailable'}
              </span>
            </div>

            <div className="telemetry-item">
              <span className="telemetry-label">
                <CloudRain size={12} /> Precip (Weather API)
              </span>
              <span className="telemetry-value">
                {draft.weatherLoading
                  ? 'Loading...'
                  : draft.weather?.status === 'live'
                    ? `${draft.weather.precipProbabilityPct ?? 0}% · ${draft.weather.precipQuantityMm ?? 0} mm/h`
                    : 'Unavailable'}
              </span>
            </div>
          </div>

          <div className="form-row">
            <label htmlFor="incident-type-select" className="field-label">
              Hazard Category
            </label>
            <select
              id="incident-type-select"
              data-testid="incident-type-select"
              className="select-input"
              value={hazardType}
              onChange={(e) => setHazardType(e.target.value as HazardType)}
            >
              {HAZARD_TYPES.map((typeOption) => (
                <option key={typeOption} value={typeOption}>
                  {typeOption}
                </option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <span className="field-label">Severity Level</span>
            <div className="severity-pills" role="group" aria-label="Hazard severity">
              {SEVERITIES.map((sev) => (
                <button
                  key={sev}
                  type="button"
                  className={`severity-pill sev-${sev.toLowerCase()} ${severity === sev ? 'selected' : ''}`}
                  onClick={() => setSeverity(sev)}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>

          <div className="form-row">
            <label htmlFor="incident-notes" className="field-label">
              Field Observation (Optional)
            </label>
            <input
              id="incident-notes"
              type="text"
              className="text-input"
              placeholder="e.g., Curb-deep standing water blocking right lane"
              value={notes}
              maxLength={140}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button
            id="incident-submit-btn"
            data-testid="incident-submit-btn"
            type="submit"
            className="btn-danger full-width"
          >
            <Send size={14} />
            <span>Log Hazard Report to Heatmap</span>
          </button>

          {lastSubmittedLabel && (
            <div className="submit-confirmation" role="status">
              <CheckCircle2 size={14} />
              <span>Logged: {lastSubmittedLabel}</span>
            </div>
          )}
        </form>
      ) : (
        <div className="empty-state-box">
          Click any point on the Miami map to drop an incident pin and automatically fetch address, elevation, and live weather.
        </div>
      )}
    </section>
  );
}
