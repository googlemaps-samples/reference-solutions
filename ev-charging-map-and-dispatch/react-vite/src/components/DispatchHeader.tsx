import { useCallback, type CSSProperties } from 'react';
import { Crosshair, MapPin, Zap } from 'lucide-react';
import {
  ATTRIBUTION_IDS,
  AUTOCOMPLETE_REGION_CODES,
  SEATTLE_LOCATION_BIAS,
} from '../constants/mapsConfig';
import { formatCoordinates, toLatLngLiteral } from '../utils/mapsHelpers';

const AUTOCOMPLETE_STYLE: CSSProperties = {
  colorScheme: 'light',
  width: '100%',
};

interface DispatchHeaderProps {
  driverPosition: google.maps.LatLngLiteral;
  driverAddress: string;
  isGeocoding: boolean;
  onSelectDriverLocation: (
    pos: google.maps.LatLngLiteral,
    resolvedAddress?: string,
  ) => void;
  onUseMapCenter: () => void;
}

export function DispatchHeader({
  driverPosition,
  driverAddress,
  isGeocoding,
  onSelectDriverLocation,
  onUseMapCenter,
}: DispatchHeaderProps) {
  const handlePlaceSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        const loc = toLatLngLiteral(place.location);
        if (loc) {
          onSelectDriverLocation(
            loc,
            place.formattedAddress || place.displayName || undefined,
          );
        }
      } catch (err) {
        console.error('Failed to resolve selected autocomplete place:', err);
      }
    },
    [onSelectDriverLocation],
  );

  return (
    <header className="dispatch-header">
      <div className="brand-block">
        <div className="brand-icon" aria-hidden="true">
          <Zap size={18} strokeWidth={2.4} />
        </div>
        <div className="brand-text">
          <h1>Seattle EV &amp; Roadside Dispatch</h1>
          <span className="brand-subtitle">
            On-Demand Fast Charging &amp; Auto Repair
          </span>
        </div>
      </div>

      <div className="header-controls">
        <div
          id="autocomplete-container"
          data-testid="autocomplete-container"
          className="autocomplete-container"
        >
          <gmp-place-autocomplete
            placeholder="Search Seattle breakdown address..."
            includedRegionCodes={AUTOCOMPLETE_REGION_CODES}
            locationBias={SEATTLE_LOCATION_BIAS}
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            style={AUTOCOMPLETE_STYLE}
            ongmp-select={handlePlaceSelect}
          />
        </div>

        <div
          id="driver-address-badge"
          data-testid="driver-address-badge"
          className="driver-address-badge"
          title={`${driverAddress} (${formatCoordinates(driverPosition)})`}
        >
          <MapPin size={15} className="pin-accent" aria-hidden="true" />
          <div className="driver-address-text">
            <span className="driver-address-label">
              {isGeocoding ? 'Locating driver pin...' : driverAddress}
            </span>
            <span className="driver-coords">
              {formatCoordinates(driverPosition)}
            </span>
          </div>
        </div>

        <button
          id="use-map-center-btn"
          data-testid="use-map-center-btn"
          type="button"
          className="secondary-btn"
          onClick={onUseMapCenter}
          title="Move driver breakdown pin to the current map center"
        >
          <Crosshair size={15} aria-hidden="true" />
          <span>Use Map Center</span>
        </button>
      </div>
    </header>
  );
}
