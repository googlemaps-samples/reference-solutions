export type LatLngPoint = google.maps.LatLngLiteral;

export interface ValidationVerdictSummary {
  formattedAddress: string;
  inputGranularity: string;
  validationGranularity: string;
  geocodeGranularity: string;
  addressComplete: boolean;
  hasUnconfirmedComponents: boolean;
  hasInferredComponents: boolean;
  hasReplacedComponents: boolean;
  isDeliverableGranularity: boolean;
  isPoBox: boolean;
  isResidential: boolean;
  isBusiness: boolean;
  placeId: string | null;
  plusCode: string | null;
  uspsDpvConfirmation: string | null;
  uspsCarrierRoute: string | null;
  uspsCassProcessed: boolean;
  missingComponentTypes: string[];
  unresolvedTokens: string[];
  location: LatLngPoint;
}

export interface DeliveryTierInfo {
  tierLabel: string;
  feeUsd: number | null;
  withinDistanceCap: boolean;
  maxDistanceKm: number;
}

export interface RouteStepPreview {
  instructions: string;
  distanceText: string;
  durationText: string;
}

export interface ComputedDeliveryRoute {
  distanceMeters: number;
  distanceKm: number;
  durationSeconds: number;
  staticDurationSeconds: number;
  durationMinutes: number;
  totalEtaMinutes: number;
  localizedDistance: string | null;
  localizedDuration: string | null;
  path: LatLngPoint[];
  encodedPolyline: string;
  steps: RouteStepPreview[];
}

export interface ZoneEligibilityResult {
  insidePolygon: boolean;
  withinDistanceCap: boolean;
  addressDeliverable: boolean;
  eligible: boolean;
  reason: string;
}

export type OrderLifecycleStage =
  | 'checkout'
  | 'preparing'
  | 'picked_up'
  | 'en_route'
  | 'arriving'
  | 'delivered';

export interface CourierState {
  stage: OrderLifecycleStage;
  isRunning: boolean;
  progress: number; // 0 to 1
  position: LatLngPoint;
  headingDeg: number;
  remainingKm: number;
  remainingMinutes: number;
  orderNumber: string | null;
  placedAtIso: string | null;
}

export interface OrderBasketItem {
  id: string;
  name: string;
  category: 'Kitchen' | 'Grocery';
  quantity: number;
  unitPriceUsd: number;
}
