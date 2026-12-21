export type ValidationStatus = 'idle' | 'loading' | 'success' | 'error';

export interface AddressValidationSummary {
  inputAddress: string;
  formattedAddress: string;
  placeId: string | null;
  location: google.maps.LatLngLiteral | null;
  inputGranularity: string;
  validationGranularity: string;
  geocodeGranularity: string;
  addressComplete: boolean;
  hasUnconfirmedComponents: boolean;
  hasInferredComponents: boolean;
  hasReplacedComponents: boolean;
  missingComponentTypes: string[];
  unconfirmedComponentTypes: string[];
  propertyType: 'Residential' | 'Business' | 'PO Box' | 'Unclassified';
  uspsDpvConfirmation: string | null;
  uspsStandardizedLine: string | null;
  uspsCarrierRoute: string | null;
  uspsCassProcessed: boolean;
  isDeliverableGranularity: boolean;
  warningMessage: string | null;
}

export interface RouteStepSummary {
  instruction: string;
  maneuver: string;
  distanceMeters: number;
}

export interface DeliveryFeeTier {
  label: string;
  maxKm: number;
  feeUsd: number;
}

export interface RouteEvaluation {
  inPolygon: boolean;
  withinDistanceLimit: boolean;
  isEligible: boolean;
  distanceMeters: number;
  distanceKm: number;
  durationMillis: number;
  etaMinutes: number;
  localizedDistance: string;
  localizedDuration: string;
  deliveryFeeUsd: number | null;
  feeTierLabel: string;
  path: google.maps.LatLngLiteral[];
  encodedPolyline: string;
  steps: RouteStepSummary[];
}

export interface CartItem {
  id: string;
  name: string;
  category: 'Kitchen' | 'Grocery';
  quantity: number;
  unitPriceUsd: number;
}

export interface CourierProgress {
  status: 'standby' | 'en_route' | 'paused' | 'delivered';
  fraction: number;
  remainingMeters: number;
  remainingMinutes: number;
  currentStepIndex: number;
  currentInstruction: string;
  headingDegrees: number;
}
