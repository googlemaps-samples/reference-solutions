import { useCallback, useEffect, useRef } from 'react';
import {
  ATTRIBUTION_IDS,
  CHICAGO_LOCATION_BIAS,
  PRESET_IN_ZONE_ADDRESS,
  PRESET_OUT_OF_ZONE_ADDRESS,
  US_REGION_CODES,
} from '../config/delivery';
import type {
  AddressValidationSummary,
  RouteEvaluation,
  ValidationStatus,
} from '../types/delivery';

interface CheckoutAddressCardProps {
  addressQuery: string;
  validationStatus: ValidationStatus;
  validationError: string | null;
  validationSummary: AddressValidationSummary | null;
  routeEvaluation: RouteEvaluation | null;
  onAddressSelect: (
    formattedAddress: string,
    placeId: string | null,
    location: google.maps.LatLngLiteral | null,
  ) => void;
  onValidateAddress: (addressText: string) => void;
}

export function CheckoutAddressCard({
  addressQuery,
  validationStatus,
  validationError,
  validationSummary,
  routeEvaluation,
  onAddressSelect,
  onValidateAddress,
}: CheckoutAddressCardProps) {
  const autocompleteRef = useRef<google.maps.places.PlaceAutocompleteElement>(null);

  useEffect(() => {
    if (autocompleteRef.current && autocompleteRef.current.value !== addressQuery) {
      autocompleteRef.current.value = addressQuery;
    }
  }, [addressQuery]);

  const handleSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      const place = event.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location'],
      });

      const formatted =
        place.formattedAddress ||
        place.displayName ||
        autocompleteRef.current?.value ||
        '';
      const loc = place.location
        ? { lat: place.location.lat(), lng: place.location.lng() }
        : null;

      onAddressSelect(formatted, place.id ?? null, loc);
    },
    [onAddressSelect],
  );

  const handleManualValidate = useCallback(() => {
    const rawValue = autocompleteRef.current?.value?.trim() || addressQuery;
    onValidateAddress(rawValue);
  }, [addressQuery, onValidateAddress]);

  const handlePresetInZone = useCallback(() => {
    if (autocompleteRef.current) {
      autocompleteRef.current.value = PRESET_IN_ZONE_ADDRESS;
    }
    onValidateAddress(PRESET_IN_ZONE_ADDRESS);
  }, [onValidateAddress]);

  const handlePresetOutOfZone = useCallback(() => {
    if (autocompleteRef.current) {
      autocompleteRef.current.value = PRESET_OUT_OF_ZONE_ADDRESS;
    }
    onValidateAddress(PRESET_OUT_OF_ZONE_ADDRESS);
  }, [onValidateAddress]);

  const isLoading = validationStatus === 'loading';

  let eligibilityTone: 'neutral' | 'eligible' | 'ineligible' = 'neutral';
  let eligibilityText = 'Awaiting address validation & zone check';
  if (isLoading) {
    eligibilityText = 'Checking Chicago polygon & 8 km road limit...';
  } else if (routeEvaluation) {
    if (routeEvaluation.isEligible && validationSummary?.isDeliverableGranularity) {
      eligibilityTone = 'eligible';
      eligibilityText = `Deliverable · Inside Zone & ${routeEvaluation.distanceKm.toFixed(2)} km (≤ 8.0 km)`;
    } else if (!routeEvaluation.inPolygon) {
      eligibilityTone = 'ineligible';
      eligibilityText = `Out of Zone · Outside Polygon (${routeEvaluation.distanceKm.toFixed(2)} km)`;
    } else if (!routeEvaluation.withinDistanceLimit) {
      eligibilityTone = 'ineligible';
      eligibilityText = `Out of Range · ${routeEvaluation.distanceKm.toFixed(2)} km > 8.0 km Cap`;
    } else {
      eligibilityTone = 'ineligible';
      eligibilityText = 'Address Incomplete · Needs Street-Level Confirmation';
    }
  }

  return (
    <section className="card" aria-labelledby="checkout-heading">
      <div className="card__header">
        <div>
          <span className="card__eyebrow">Step 1 · Checkout Verification</span>
          <h2 id="checkout-heading" className="card__title">
            Delivery Address &amp; Zone Check
          </h2>
        </div>
        <span
          id="zone-eligibility-badge"
          className={`pill pill--${eligibilityTone}`}
        >
          {eligibilityTone === 'eligible'
            ? 'Eligible'
            : eligibilityTone === 'ineligible'
              ? 'Ineligible'
              : 'Checking'}
        </span>
      </div>

      <div className="autocomplete-row">
        <label className="field-label" htmlFor="checkout-address-autocomplete">
          Chicago Drop-Off Address (Places API New)
        </label>
        <div className="autocomplete-shell">
          <gmp-place-autocomplete
            id="checkout-address-autocomplete"
            ref={autocompleteRef}
            placeholder="Search Chicago street address..."
            includedRegionCodes={US_REGION_CODES}
            locationBias={CHICAGO_LOCATION_BIAS}
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            style={{ colorScheme: 'light' }}
            ongmp-select={handleSelect}
          />
        </div>
      </div>

      <div className="button-row">
        <button
          id="validate-address-btn"
          type="button"
          className="btn btn--primary"
          onClick={handleManualValidate}
          disabled={isLoading}
        >
          {isLoading ? 'Validating...' : 'Validate & Price'}
        </button>
        <button
          id="preset-address-in-zone-btn"
          type="button"
          className="btn btn--secondary"
          onClick={handlePresetInZone}
          disabled={isLoading}
          title={PRESET_IN_ZONE_ADDRESS}
        >
          In-Zone Preset
        </button>
        <button
          id="preset-address-out-of-zone-btn"
          type="button"
          className="btn btn--ghost"
          onClick={handlePresetOutOfZone}
          disabled={isLoading}
          title={PRESET_OUT_OF_ZONE_ADDRESS}
        >
          Out-of-Zone Preset
        </button>
      </div>

      <div id="validation-status-panel" className="status-panel">
        <div className="status-panel__headline">{eligibilityText}</div>

        {validationError ? (
          <p className="status-panel__error" role="alert">
            {validationError}
          </p>
        ) : null}

        {validationSummary ? (
          <div className="verdict-grid">
            <div className="verdict-address">
              <span className="verdict-label">Standardized Address</span>
              <strong className="verdict-value">
                {validationSummary.formattedAddress}
              </strong>
            </div>

            <div className="verdict-metrics">
              <div className="metric-chip">
                <span className="metric-chip__label">Validation Granularity</span>
                <span
                  className={`metric-chip__value ${
                    validationSummary.isDeliverableGranularity
                      ? 'text-good'
                      : 'text-warn'
                  }`}
                >
                  {validationSummary.validationGranularity}
                </span>
              </div>
              <div className="metric-chip">
                <span className="metric-chip__label">Geocode Granularity</span>
                <span className="metric-chip__value">
                  {validationSummary.geocodeGranularity}
                </span>
              </div>
              <div className="metric-chip">
                <span className="metric-chip__label">Address Complete</span>
                <span
                  className={`metric-chip__value ${
                    validationSummary.addressComplete ? 'text-good' : 'text-warn'
                  }`}
                >
                  {validationSummary.addressComplete ? 'Yes' : 'Incomplete'}
                </span>
              </div>
              <div className="metric-chip">
                <span className="metric-chip__label">Property Type</span>
                <span className="metric-chip__value">
                  {validationSummary.propertyType}
                </span>
              </div>
            </div>

            <div className="verdict-flags">
              <span className="flag-tag">
                Unconfirmed:{' '}
                {validationSummary.hasUnconfirmedComponents ? 'Yes' : 'No'}
              </span>
              <span className="flag-tag">
                Inferred: {validationSummary.hasInferredComponents ? 'Yes' : 'No'}
              </span>
              <span className="flag-tag">
                Replaced: {validationSummary.hasReplacedComponents ? 'Yes' : 'No'}
              </span>
              {validationSummary.uspsDpvConfirmation ? (
                <span className="flag-tag flag-tag--usps">
                  USPS DPV: {validationSummary.uspsDpvConfirmation}
                  {validationSummary.uspsCarrierRoute
                    ? ` · ${validationSummary.uspsCarrierRoute}`
                    : ''}
                </span>
              ) : null}
            </div>

            {routeEvaluation ? (
              <div className="zone-checks">
                <span
                  className={`check-item ${
                    routeEvaluation.inPolygon ? 'check-item--pass' : 'check-item--fail'
                  }`}
                >
                  {routeEvaluation.inPolygon ? '✓' : '✕'} Inside Delivery Polygon
                </span>
                <span
                  className={`check-item ${
                    routeEvaluation.withinDistanceLimit
                      ? 'check-item--pass'
                      : 'check-item--fail'
                  }`}
                >
                  {routeEvaluation.withinDistanceLimit ? '✓' : '✕'} Road Distance{' '}
                  {routeEvaluation.distanceKm.toFixed(2)} / 8.00 km
                </span>
              </div>
            ) : null}

            {validationSummary.warningMessage ? (
              <p className="status-panel__warning">
                {validationSummary.warningMessage}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="status-panel__muted">
            Select a suggestion or validate an address to inspect Address Validation
            API verdict and zone eligibility.
          </p>
        )}
      </div>
    </section>
  );
}
