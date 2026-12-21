import { useCallback, useEffect, useRef } from 'react';
import {
  Car,
  CheckCircle2,
  Footprints,
  Navigation,
  RotateCcw,
  TrainFront,
} from 'lucide-react';
import {
  ATTRIBUTION_IDS,
  HOME_VISIT_RADIUS_METERS,
  SEED_ORIGIN,
  SF_LOCATION_BIAS,
  US_REGION_CODES,
} from '../constants';
import type { ComputedRouteState, OriginPoint, TravelModeKey } from '../types';
import { formatKilometers } from '../utils/openingHours';

interface DirectionsPlannerCardProps {
  origin: OriginPoint;
  onSelectOrigin: (nextOrigin: OriginPoint) => void;
  travelMode: TravelModeKey;
  onSelectTravelMode: (mode: TravelModeKey) => void;
  routeState: ComputedRouteState | null;
  routeLoading: boolean;
  routeError: string | null;
  straightLineMeters: number | null;
  clinicName: string;
  mapsReady: boolean;
}

const AUTOCOMPLETE_STYLE: React.CSSProperties = {
  colorScheme: 'light',
  width: '100%',
};

const MODE_LABELS: Record<TravelModeKey, string> = {
  DRIVING: 'Driving',
  TRANSIT: 'Public Transit',
  WALKING: 'Walking',
};

export function DirectionsPlannerCard({
  origin,
  onSelectOrigin,
  travelMode,
  onSelectTravelMode,
  routeState,
  routeLoading,
  routeError,
  straightLineMeters,
  clinicName,
  mapsReady,
}: DirectionsPlannerCardProps) {
  const autocompleteRef = useRef<google.maps.places.PlaceAutocompleteElement | null>(null);
  const seededOnceRef = useRef(false);

  // Pre-seed the PlaceAutocompleteElement input with Ferry Building, San Francisco, CA on load
  useEffect(() => {
    if (!mapsReady || seededOnceRef.current) return;
    const el = autocompleteRef.current;
    if (!el) return;
    el.value = SEED_ORIGIN.label;
    seededOnceRef.current = true;
  }, [mapsReady]);

  const handlePlaceSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        if (!place.location) return;

        const nextLabel =
          place.displayName || place.formattedAddress || 'Selected Origin';
        onSelectOrigin({
          label: nextLabel,
          formattedAddress: place.formattedAddress ?? nextLabel,
          location: {
            lat: place.location.lat(),
            lng: place.location.lng(),
          },
        });
      } catch {
        // Ignore transient selection abort errors without crashing UI
      }
    },
    [onSelectOrigin],
  );

  const handleResetOrigin = useCallback(() => {
    if (autocompleteRef.current) {
      autocompleteRef.current.value = SEED_ORIGIN.label;
    }
    onSelectOrigin({
      label: SEED_ORIGIN.label,
      formattedAddress: SEED_ORIGIN.formattedAddress,
      location: { ...SEED_ORIGIN.location },
    });
  }, [onSelectOrigin]);

  const isWithinHomeVisitZone =
    straightLineMeters !== null && straightLineMeters <= HOME_VISIT_RADIUS_METERS;
  const isCustomOrigin = origin.label !== SEED_ORIGIN.label;

  return (
    <section className="panel-card">
      <div className="panel-card-header">
        <div>
          <span className="eyebrow">Get Directions · Routes API</span>
          <h2 className="panel-title">Plan Your Trip to the Clinic</h2>
        </div>
        {isCustomOrigin && (
          <button
            type="button"
            className="text-reset-btn"
            onClick={handleResetOrigin}
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
        )}
      </div>

      <div className="directions-field">
        <label className="field-label" htmlFor="origin-autocomplete-host">
          Starting location (San Francisco)
        </label>
        <div
          id="origin-autocomplete-host"
          className="autocomplete-container"
          data-testid="origin-autocomplete-container"
        >
          {mapsReady ? (
            <gmp-place-autocomplete
              ref={autocompleteRef}
              placeholder="Search San Francisco starting address..."
              locationBias={SF_LOCATION_BIAS}
              includedRegionCodes={US_REGION_CODES}
              internalUsageAttributionIds={ATTRIBUTION_IDS}
              style={AUTOCOMPLETE_STYLE}
              ongmp-select={handlePlaceSelect}
            />
          ) : (
            <input
              type="text"
              className="fallback-origin-input"
              value={origin.label}
              readOnly
              aria-label="Starting location"
            />
          )}
        </div>
        <p className="origin-caption">
          <Navigation size={12} />
          <span>From: {origin.formattedAddress}</span>
        </p>
      </div>

      <div className="travel-modes" role="group" aria-label="Travel mode">
        <button
          type="button"
          data-testid="travel-mode-driving"
          className={`mode-pill ${travelMode === 'DRIVING' ? 'is-active' : ''}`}
          onClick={() => onSelectTravelMode('DRIVING')}
          aria-pressed={travelMode === 'DRIVING'}
        >
          <Car size={15} />
          <span>Drive</span>
        </button>
        <button
          type="button"
          data-testid="travel-mode-transit"
          className={`mode-pill ${travelMode === 'TRANSIT' ? 'is-active' : ''}`}
          onClick={() => onSelectTravelMode('TRANSIT')}
          aria-pressed={travelMode === 'TRANSIT'}
        >
          <TrainFront size={15} />
          <span>Transit</span>
        </button>
        <button
          type="button"
          data-testid="travel-mode-walking"
          className={`mode-pill ${travelMode === 'WALKING' ? 'is-active' : ''}`}
          onClick={() => onSelectTravelMode('WALKING')}
          aria-pressed={travelMode === 'WALKING'}
        >
          <Footprints size={15} />
          <span>Walk</span>
        </button>
      </div>

      <div className="route-summary-card" data-testid="route-summary-card">
        {!mapsReady ? (
          <p className="route-muted">
            Configure your API key to calculate live {MODE_LABELS[travelMode].toLowerCase()} routes.
          </p>
        ) : routeLoading ? (
          <div className="route-loading" aria-busy="true">
            Calculating {MODE_LABELS[travelMode].toLowerCase()} route to {clinicName}...
          </div>
        ) : routeError ? (
          <div className="error-inline" role="alert">
            {routeError}
          </div>
        ) : routeState ? (
          <>
            <div className="route-metrics">
              <div className="route-metric">
                <span className="metric-label">{MODE_LABELS[routeState.travelMode]} ETA</span>
                <strong className="metric-value">{routeState.durationText}</strong>
              </div>
              <div className="route-divider" aria-hidden="true" />
              <div className="route-metric">
                <span className="metric-label">Distance</span>
                <strong className="metric-value">{routeState.distanceText}</strong>
              </div>
            </div>
            <p className="route-destination-line">
              To <strong>{clinicName}</strong> via Google Routes API
            </p>
            {routeState.warnings.length > 0 && (
              <p className="route-warning">{routeState.warnings[0]}</p>
            )}
          </>
        ) : (
          <p className="route-muted">Select an origin to preview directions.</p>
        )}

        {straightLineMeters !== null && (
          <div
            className={`coverage-badge ${isWithinHomeVisitZone ? 'in-zone' : 'out-zone'}`}
          >
            <CheckCircle2 size={14} />
            <span>
              {isWithinHomeVisitZone
                ? `Eligible for Local Home Visit (${formatKilometers(straightLineMeters)} from clinic · within 3.50 km zone)`
                : `${formatKilometers(straightLineMeters)} from clinic (outside 3.50 km home-visit radius — in-clinic visit available)`}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
