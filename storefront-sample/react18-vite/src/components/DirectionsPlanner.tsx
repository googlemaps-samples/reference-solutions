import React, { useEffect, useRef } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Car, ExternalLink, Footprints, Navigation, TrainFront } from 'lucide-react';
import type {
  LatLngPoint,
  OriginLocation,
  RouteSummary,
  TravelModeKey,
} from '../types/storefront';

export const DEFAULT_ORIGIN: OriginLocation = {
  label: 'Ferry Building, San Francisco, CA',
  formattedAddress: 'Ferry Building, 1 Ferry Building, San Francisco, CA 94105',
  location: { lat: 37.7955, lng: -122.3937 },
};

interface DirectionsPlannerProps {
  origin: OriginLocation;
  clinicLocation: LatLngPoint;
  clinicName: string;
  travelMode: TravelModeKey;
  routeSummary: RouteSummary | null;
  isComputingRoute: boolean;
  routeError: string | null;
  onRetryRoute: () => void;
  onOriginChange: (nextOrigin: OriginLocation) => void;
  onTravelModeChange: (mode: TravelModeKey) => void;
  hasApiKey: boolean;
}

const TRAVEL_MODE_LABELS: Record<TravelModeKey, string> = {
  DRIVING: 'Driving',
  TRANSIT: 'Public Transit',
  WALKING: 'Walking',
};

export const DirectionsPlanner: React.FC<DirectionsPlannerProps> = ({
  origin,
  clinicLocation,
  clinicName,
  travelMode,
  routeSummary,
  isComputingRoute,
  routeError,
  onRetryRoute,
  onOriginChange,
  onTravelModeChange,
  hasApiKey,
}) => {
  const placesLibrary = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const autocompleteRef = useRef<google.maps.places.PlaceAutocompleteElement | null>(null);
  const onOriginChangeRef = useRef(onOriginChange);

  useEffect(() => {
    onOriginChangeRef.current = onOriginChange;
  }, [onOriginChange]);

  const clinicLat = clinicLocation.lat;
  const clinicLng = clinicLocation.lng;

  useEffect(() => {
    if (!placesLibrary || !containerRef.current) {
      return;
    }

    const host = containerRef.current;
    const autocomplete = new placesLibrary.PlaceAutocompleteElement();
    autocomplete.placeholder = 'Search San Francisco origin address...';
    autocomplete.includedRegionCodes = ['us'];
    autocomplete.locationBias = {
      center: { lat: clinicLat, lng: clinicLng },
      radius: 15000,
    };
    autocomplete.internalUsageAttributionIds = ['gmp_git_agentsamples_v1.0.0'];
    autocomplete.value = DEFAULT_ORIGIN.label;

    host.replaceChildren(autocomplete);
    autocompleteRef.current = autocomplete;

    const handleSelect = (event: Event) => {
      const selectEvent = event as google.maps.places.PlacePredictionSelectEvent;
      const prediction = selectEvent.placePrediction;
      if (!prediction) {
        return;
      }

      const place = prediction.toPlace();
      void place
        .fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
        })
        .then(() => {
          if (!place.location) {
            return;
          }
          onOriginChangeRef.current({
            label: place.displayName ?? place.formattedAddress ?? 'Selected Origin',
            formattedAddress: place.formattedAddress ?? place.displayName ?? 'Selected Origin',
            location: {
              lat: place.location.lat(),
              lng: place.location.lng(),
            },
            placeId: place.id,
          });
        })
        .catch((err: unknown) => {
          console.error('Failed to fetch origin place fields:', err);
        });
    };

    autocomplete.addEventListener('gmp-select', handleSelect);

    return () => {
      autocomplete.removeEventListener('gmp-select', handleSelect);
      autocompleteRef.current = null;
      host.replaceChildren();
    };
  }, [placesLibrary, clinicLat, clinicLng]);

  const handleResetDefaultOrigin = () => {
    if (autocompleteRef.current) {
      autocompleteRef.current.value = DEFAULT_ORIGIN.label;
    }
    onOriginChange(DEFAULT_ORIGIN);
  };

  const googleMapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    `${origin.location.lat},${origin.location.lng}`
  )}&destination=${encodeURIComponent(
    `${clinicLocation.lat},${clinicLocation.lng}`
  )}&travelmode=${travelMode.toLowerCase()}`;

  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">
          <Navigation size={16} color="#0f766e" />
          <span>Get Directions to Clinic</span>
        </h2>
        <a
          href={googleMapsDirectionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="venue-link"
        >
          <span>Open in Maps</span>
          <ExternalLink size={12} />
        </a>
      </div>

      <div className="autocomplete-wrapper">
        <label className="field-label" htmlFor="origin-autocomplete-host">
          Starting Address (Places Autocomplete)
        </label>
        <div
          id="origin-autocomplete-host"
          ref={containerRef}
          className="autocomplete-host"
          data-testid="origin-autocomplete-container"
        >
          {!hasApiKey ? (
            <input
              type="text"
              className="form-input"
              style={{ border: 'none' }}
              value={origin.label}
              readOnly
              aria-label="Origin address"
            />
          ) : null}
        </div>
      </div>

      <div className="origin-chip-row">
        <span className="origin-chip-label" title={origin.formattedAddress}>
          Origin: <strong>{origin.label}</strong>
        </span>
        {origin.label !== DEFAULT_ORIGIN.label ? (
          <button
            type="button"
            className="link-btn"
            onClick={handleResetDefaultOrigin}
          >
            Reset to Ferry Building
          </button>
        ) : null}
      </div>

      <div className="travel-modes" role="group" aria-label="Travel mode">
        <button
          type="button"
          data-testid="travel-mode-driving"
          aria-pressed={travelMode === 'DRIVING'}
          className={`mode-btn ${travelMode === 'DRIVING' ? 'mode-btn--active' : ''}`}
          onClick={() => onTravelModeChange('DRIVING')}
        >
          <Car size={15} />
          <span>Drive</span>
        </button>
        <button
          type="button"
          data-testid="travel-mode-transit"
          aria-pressed={travelMode === 'TRANSIT'}
          className={`mode-btn ${travelMode === 'TRANSIT' ? 'mode-btn--active' : ''}`}
          onClick={() => onTravelModeChange('TRANSIT')}
        >
          <TrainFront size={15} />
          <span>Transit</span>
        </button>
        <button
          type="button"
          data-testid="travel-mode-walking"
          aria-pressed={travelMode === 'WALKING'}
          className={`mode-btn ${travelMode === 'WALKING' ? 'mode-btn--active' : ''}`}
          onClick={() => onTravelModeChange('WALKING')}
        >
          <Footprints size={15} />
          <span>Walk</span>
        </button>
      </div>

      <div className="route-summary-card" data-testid="route-summary-card">
        {!hasApiKey ? (
          <p className="route-caption">
            Live travel times and route polylines require <code>VITE_GOOGLE_MAPS_API_KEY</code>.
          </p>
        ) : isComputingRoute ? (
          <p className="route-caption">
            Computing {TRAVEL_MODE_LABELS[travelMode].toLowerCase()} route to {clinicName}...
          </p>
        ) : routeError ? (
          <div>
            <p className="route-caption">{routeError}</p>
            <button
              type="button"
              className="link-btn"
              style={{ marginTop: 4 }}
              onClick={onRetryRoute}
            >
              Retry route calculation
            </button>
          </div>
        ) : routeSummary ? (
          <>
            <div className="route-metrics">
              <span className="route-eta">{routeSummary.durationText}</span>
              <span className="route-distance">{routeSummary.distanceText}</span>
            </div>
            <p className="route-caption">
              {TRAVEL_MODE_LABELS[routeSummary.travelMode]} from{' '}
              <strong>{origin.label}</strong> to <strong>{clinicName}</strong>
            </p>
          </>
        ) : (
          <p className="route-caption">Select an origin to calculate travel time and distance.</p>
        )}
      </div>
    </section>
  );
};
