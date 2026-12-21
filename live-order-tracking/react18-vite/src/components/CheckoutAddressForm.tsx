import { useEffect, useRef } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  CHICAGO_AUTOCOMPLETE_BOUNDS,
  PRESET_ADDRESSES,
  USAGE_ATTRIBUTION_ID,
} from '../constants/chicagoDelivery';
import type {
  ComputedDeliveryRoute,
  ValidationVerdictSummary,
  ZoneEligibilityResult,
} from '../types/delivery';

interface CheckoutAddressFormProps {
  addressInput: string;
  onAddressInputChange: (next: string) => void;
  onValidateAddress: (
    addressLine: string,
    autocompleteElement?: google.maps.places.PlaceAutocompleteElement
  ) => void;
  isValidating: boolean;
  validationError: string | null;
  verdict: ValidationVerdictSummary | null;
  eligibility: ZoneEligibilityResult;
  route: ComputedDeliveryRoute | null;
}

export function CheckoutAddressForm({
  addressInput,
  onAddressInputChange,
  onValidateAddress,
  isValidating,
  validationError,
  verdict,
  eligibility,
  route,
}: CheckoutAddressFormProps) {
  const placesLibrary = useMapsLibrary('places');
  const autocompleteHostRef = useRef<HTMLDivElement | null>(null);
  const onAddressInputChangeRef = useRef(onAddressInputChange);
  const onValidateAddressRef = useRef(onValidateAddress);

  useEffect(() => {
    onAddressInputChangeRef.current = onAddressInputChange;
  }, [onAddressInputChange]);

  useEffect(() => {
    onValidateAddressRef.current = onValidateAddress;
  }, [onValidateAddress]);

  useEffect(() => {
    const host = autocompleteHostRef.current;
    if (!placesLibrary || !host) return;

    const autocompleteEl = new placesLibrary.PlaceAutocompleteElement({
      includedRegionCodes: ['us'],
      locationBias: CHICAGO_AUTOCOMPLETE_BOUNDS,
      placeholder: 'Search Chicago delivery address via Places (New)...',
      internalUsageAttributionIds: [USAGE_ATTRIBUTION_ID],
    });
    autocompleteEl.style.width = '100%';
    host.replaceChildren(autocompleteEl);

    const handleSelect = (event: Event) => {
      const selectEvent = event as google.maps.places.PlacePredictionSelectEvent;
      if (!selectEvent.placePrediction) return;
      const place = selectEvent.placePrediction.toPlace();

      void place
        .fetchFields({
          fields: ['formattedAddress', 'location', 'displayName', 'id'],
        })
        .then(() => {
          const resolvedAddress =
            place.formattedAddress ?? place.displayName ?? '';
          if (resolvedAddress) {
            onAddressInputChangeRef.current(resolvedAddress);
            onValidateAddressRef.current(resolvedAddress, autocompleteEl);
          }
        })
        .catch((err: unknown) => {
          console.error('Failed to fetch selected place details:', err);
        });
    };

    autocompleteEl.addEventListener('gmp-select', handleSelect);

    return () => {
      autocompleteEl.removeEventListener('gmp-select', handleSelect);
      host.replaceChildren();
    };
  }, [placesLibrary]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addressInput.trim()) return;
    onValidateAddress(addressInput.trim());
  };

  const handlePreset = (presetAddress: string) => {
    onAddressInputChange(presetAddress);
    onValidateAddress(presetAddress);
  };

  return (
    <section className="panel-card" aria-labelledby="checkout-heading">
      <div className="card-header">
        <div className="card-title-group">
          <span className="step-badge">1</span>
          <div>
            <h2 id="checkout-heading" className="card-title">
              Checkout Address &amp; Zone Check
            </h2>
            <p className="card-subtitle">
              Places Autocomplete (New) + Address Validation + 8 km Polygon Cap
            </p>
          </div>
        </div>
      </div>

      <div className="field-block">
        <label className="field-label" htmlFor="street-address-input">
          Autocomplete Search (Places API New)
        </label>
        <div
          ref={autocompleteHostRef}
          data-testid="checkout-address-autocomplete"
          className="autocomplete-host"
        />
      </div>

      <form onSubmit={handleSubmit} className="address-form">
        <label className="field-label" htmlFor="street-address-input">
          Selected / Editable Delivery Address
        </label>
        <div className="input-action-row">
          <input
            id="street-address-input"
            type="text"
            className="text-input"
            value={addressInput}
            onChange={(e) => onAddressInputChange(e.target.value)}
            placeholder="e.g., 401 N Michigan Ave, Chicago, IL 60611"
          />
          <button
            type="submit"
            data-testid="validate-address-btn"
            className="btn btn-primary"
            disabled={isValidating || !addressInput.trim()}
          >
            {isValidating ? 'Validating…' : 'Validate'}
          </button>
        </div>
      </form>

      <div className="preset-row" role="group" aria-label="Chicago address presets">
        <button
          type="button"
          data-testid="preset-address-in-zone-btn"
          className="btn btn-chip"
          onClick={() => handlePreset(PRESET_ADDRESSES.inZone.address)}
          disabled={isValidating}
        >
          <Sparkles size={13} />
          {PRESET_ADDRESSES.inZone.label}
        </button>
        <button
          type="button"
          data-testid="preset-address-out-of-zone-btn"
          className="btn btn-chip btn-chip-warn"
          onClick={() => handlePreset(PRESET_ADDRESSES.outOfZone.address)}
          disabled={isValidating}
        >
          <MapPin size={13} />
          {PRESET_ADDRESSES.outOfZone.label}
        </button>
      </div>

      {validationError && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={16} />
          <span>{validationError}</span>
        </div>
      )}

      <div
        data-testid="zone-eligibility-badge"
        className={`eligibility-banner ${
          eligibility.eligible ? 'eligibility-pass' : 'eligibility-fail'
        }`}
      >
        <div className="eligibility-header">
          {eligibility.eligible ? (
            <CheckCircle2 size={18} />
          ) : (
            <XCircle size={18} />
          )}
          <strong>
            {eligibility.eligible
              ? 'Deliverable — Inside Zone & 8.0 km Cap'
              : 'Outside Delivery Eligibility'}
          </strong>
        </div>
        <p className="eligibility-reason">{eligibility.reason}</p>
        <div className="eligibility-checks">
          <span
            className={`mini-pill ${
              eligibility.addressDeliverable ? 'pill-ok' : 'pill-bad'
            }`}
          >
            Address: {eligibility.addressDeliverable ? 'Deliverable' : 'Unverified'}
          </span>
          <span
            className={`mini-pill ${
              eligibility.insidePolygon ? 'pill-ok' : 'pill-bad'
            }`}
          >
            Zone Polygon: {eligibility.insidePolygon ? 'Inside' : 'Outside'}
          </span>
          <span
            className={`mini-pill ${
              eligibility.withinDistanceCap ? 'pill-ok' : 'pill-bad'
            }`}
          >
            Road Cap:{' '}
            {route
              ? `${route.distanceKm.toFixed(2)} / 8.0 km`
              : 'Pending'}
          </span>
        </div>
      </div>

      <div data-testid="validation-status-panel" className="validation-panel">
        <div className="validation-panel-header">
          <ShieldCheck size={15} />
          <span>Address Validation API Verdict</span>
        </div>
        {verdict ? (
          <div className="validation-body">
            <div className="standardized-address">{verdict.formattedAddress}</div>
            <div className="verdict-grid">
              <div className="verdict-metric">
                <span className="metric-label">Validation Granularity</span>
                <span className="metric-value">{verdict.validationGranularity}</span>
              </div>
              <div className="verdict-metric">
                <span className="metric-label">Geocode Granularity</span>
                <span className="metric-value">{verdict.geocodeGranularity}</span>
              </div>
              <div className="verdict-metric">
                <span className="metric-label">Address Complete</span>
                <span className="metric-value">
                  {verdict.addressComplete ? 'Complete' : 'Incomplete'}
                </span>
              </div>
              <div className="verdict-metric">
                <span className="metric-label">Property Type</span>
                <span className="metric-value">
                  {verdict.isPoBox
                    ? 'PO Box (Ineligible)'
                    : verdict.isBusiness
                      ? 'Commercial'
                      : verdict.isResidential
                        ? 'Residential'
                        : 'Mixed / Street'}
                </span>
              </div>
            </div>
            <div className="signal-row">
              <span
                className={`signal-tag ${
                  verdict.hasUnconfirmedComponents ? 'tag-warn' : 'tag-neutral'
                }`}
              >
                Unconfirmed: {verdict.hasUnconfirmedComponents ? 'Yes' : 'No'}
              </span>
              <span
                className={`signal-tag ${
                  verdict.hasInferredComponents ? 'tag-info' : 'tag-neutral'
                }`}
              >
                Inferred: {verdict.hasInferredComponents ? 'Yes' : 'No'}
              </span>
              <span
                className={`signal-tag ${
                  verdict.hasReplacedComponents ? 'tag-info' : 'tag-neutral'
                }`}
              >
                Replaced: {verdict.hasReplacedComponents ? 'Yes' : 'No'}
              </span>
              {verdict.uspsDpvConfirmation && (
                <span className="signal-tag tag-ok">
                  USPS DPV: {verdict.uspsDpvConfirmation}
                  {verdict.uspsCarrierRoute ? ` (${verdict.uspsCarrierRoute})` : ''}
                </span>
              )}
            </div>
            {(verdict.plusCode || verdict.placeId) && (
              <div className="meta-footnote">
                {verdict.plusCode && <span>Plus Code: {verdict.plusCode}</span>}
                {verdict.placeId && (
                  <span className="truncate-id" title={verdict.placeId}>
                    Place ID: {verdict.placeId}
                  </span>
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="muted-copy">
            {isValidating
              ? 'Verifying address granularity and USPS deliverability…'
              : 'Validate an address to inspect granularity and USPS signals.'}
          </p>
        )}
      </div>
    </section>
  );
}
