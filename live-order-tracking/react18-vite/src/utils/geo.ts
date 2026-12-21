import {
  DELIVERABLE_GRANULARITIES,
  KITCHEN_PREP_MINUTES,
  MAX_ROAD_DISTANCE_KM,
} from '../constants/chicagoDelivery';
import type {
  DeliveryTierInfo,
  LatLngPoint,
  OrderLifecycleStage,
  ValidationVerdictSummary,
  ZoneEligibilityResult,
} from '../types/delivery';

export function toLatLngLiteral(
  location:
    | google.maps.LatLng
    | google.maps.LatLngLiteral
    | google.maps.LatLngAltitude
    | google.maps.LatLngAltitudeLiteral
): LatLngPoint {
  const candidate = location as {
    lat: number | (() => number);
    lng: number | (() => number);
  };
  return {
    lat: typeof candidate.lat === 'function' ? candidate.lat() : candidate.lat,
    lng: typeof candidate.lng === 'function' ? candidate.lng() : candidate.lng,
  };
}

export function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const earthRadiusMeters = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * earthRadiusMeters * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function computeBearingDegrees(from: LatLngPoint, to: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export interface PolylineMetrics {
  cumulativeMeters: number[];
  totalMeters: number;
}

export function buildPolylineMetrics(path: LatLngPoint[]): PolylineMetrics {
  if (path.length === 0) {
    return { cumulativeMeters: [], totalMeters: 0 };
  }
  const cumulativeMeters: number[] = [0];
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    total += haversineMeters(path[i - 1], path[i]);
    cumulativeMeters.push(total);
  }
  return { cumulativeMeters, totalMeters: total };
}

export function interpolateAlongPolyline(
  path: LatLngPoint[],
  metrics: PolylineMetrics,
  progress: number
): { position: LatLngPoint; headingDeg: number } {
  if (path.length === 0) {
    return { position: { lat: 41.8868, lng: -87.6486 }, headingDeg: 90 };
  }
  if (path.length === 1 || metrics.totalMeters <= 0) {
    return { position: path[0], headingDeg: 90 };
  }

  const clamped = Math.max(0, Math.min(1, progress));
  const targetMeters = clamped * metrics.totalMeters;

  let segIndex = 0;
  for (let i = 1; i < metrics.cumulativeMeters.length; i += 1) {
    if (metrics.cumulativeMeters[i] >= targetMeters) {
      segIndex = i - 1;
      break;
    }
    segIndex = i - 1;
  }

  const start = path[segIndex];
  const end = path[Math.min(segIndex + 1, path.length - 1)];
  const segStartMeters = metrics.cumulativeMeters[segIndex];
  const segEndMeters = metrics.cumulativeMeters[Math.min(segIndex + 1, path.length - 1)];
  const segSpan = Math.max(1e-6, segEndMeters - segStartMeters);
  const localT = Math.max(0, Math.min(1, (targetMeters - segStartMeters) / segSpan));

  return {
    position: {
      lat: start.lat + (end.lat - start.lat) * localT,
      lng: start.lng + (end.lng - start.lng) * localT,
    },
    headingDeg: computeBearingDegrees(start, end),
  };
}

export function calculateTieredDeliveryFee(distanceKm: number): DeliveryTierInfo {
  if (distanceKm <= 3.0) {
    return {
      tierLabel: 'Tier 1: Express Local (≤ 3.0 km)',
      feeUsd: 2.99,
      withinDistanceCap: true,
      maxDistanceKm: MAX_ROAD_DISTANCE_KM,
    };
  }
  if (distanceKm <= 5.5) {
    return {
      tierLabel: 'Tier 2: Central Metro (≤ 5.5 km)',
      feeUsd: 4.99,
      withinDistanceCap: true,
      maxDistanceKm: MAX_ROAD_DISTANCE_KM,
    };
  }
  if (distanceKm <= MAX_ROAD_DISTANCE_KM) {
    return {
      tierLabel: 'Tier 3: Extended Zone (≤ 8.0 km)',
      feeUsd: 6.99,
      withinDistanceCap: true,
      maxDistanceKm: MAX_ROAD_DISTANCE_KM,
    };
  }
  return {
    tierLabel: `Outside ${MAX_ROAD_DISTANCE_KM.toFixed(1)} km Road Cap`,
    feeUsd: null,
    withinDistanceCap: false,
    maxDistanceKm: MAX_ROAD_DISTANCE_KM,
  };
}

export function evaluateZoneEligibility(
  verdict: ValidationVerdictSummary | null,
  insidePolygon: boolean,
  distanceKm: number | null
): ZoneEligibilityResult {
  if (!verdict) {
    return {
      insidePolygon: false,
      withinDistanceCap: false,
      addressDeliverable: false,
      eligible: false,
      reason: 'Enter and validate a Chicago delivery address to check eligibility.',
    };
  }

  const withinDistanceCap =
    distanceKm !== null && distanceKm <= MAX_ROAD_DISTANCE_KM;

  if (verdict.isPoBox) {
    return {
      insidePolygon,
      withinDistanceCap,
      addressDeliverable: false,
      eligible: false,
      reason: 'PO Boxes are not eligible for hot kitchen or fresh grocery courier drop-off.',
    };
  }

  if (!verdict.isDeliverableGranularity) {
    return {
      insidePolygon,
      withinDistanceCap,
      addressDeliverable: false,
      eligible: false,
      reason: `Address granularity (${verdict.validationGranularity}) is too coarse. Provide a street number or unit.`,
    };
  }

  if (!insidePolygon && !withinDistanceCap) {
    return {
      insidePolygon: false,
      withinDistanceCap: false,
      addressDeliverable: true,
      eligible: false,
      reason: `Address is outside the Chicago delivery polygon and exceeds the ${MAX_ROAD_DISTANCE_KM.toFixed(1)} km road-distance limit.`,
    };
  }

  if (!insidePolygon) {
    return {
      insidePolygon: false,
      withinDistanceCap,
      addressDeliverable: true,
      eligible: false,
      reason: 'Address falls outside the Fulton Market delivery polygon.',
    };
  }

  if (!withinDistanceCap) {
    return {
      insidePolygon: true,
      withinDistanceCap: false,
      addressDeliverable: true,
      eligible: false,
      reason: `Driving distance (${distanceKm?.toFixed(2) ?? '—'} km) exceeds the ${MAX_ROAD_DISTANCE_KM.toFixed(1)} km road limit.`,
    };
  }

  return {
    insidePolygon: true,
    withinDistanceCap: true,
    addressDeliverable: true,
    eligible: true,
    reason: 'Verified deliverable address inside Chicago coverage zone and 8.0 km road cap.',
  };
}

export function parseValidationResult(
  result: google.maps.addressValidation.AddressValidation
): ValidationVerdictSummary | null {
  const loc = result.geocode?.location;
  if (!loc) return null;

  const verdict = result.verdict;
  const address = result.address;
  const metadata = result.metadata;
  const uspsData = result.uspsData;

  const validationGranularity = verdict?.validationGranularity ?? 'OTHER';
  const geocodeGranularity = verdict?.geocodeGranularity ?? 'OTHER';
  const inputGranularity = verdict?.inputGranularity ?? 'OTHER';

  return {
    formattedAddress:
      address?.formattedAddress ?? 'Standardized address unavailable',
    inputGranularity,
    validationGranularity,
    geocodeGranularity,
    addressComplete: Boolean(verdict?.addressComplete),
    hasUnconfirmedComponents: Boolean(verdict?.hasUnconfirmedComponents),
    hasInferredComponents: Boolean(verdict?.hasInferredComponents),
    hasReplacedComponents: Boolean(verdict?.hasReplacedComponents),
    isDeliverableGranularity: DELIVERABLE_GRANULARITIES.has(validationGranularity),
    isPoBox: Boolean(metadata?.poBox),
    isResidential: Boolean(metadata?.residential),
    isBusiness: Boolean(metadata?.business),
    placeId: result.geocode?.placeId ?? null,
    plusCode:
      result.geocode?.plusCode?.compoundCode ??
      result.geocode?.plusCode?.globalCode ??
      null,
    uspsDpvConfirmation: uspsData?.dpvConfirmation ?? null,
    uspsCarrierRoute: uspsData?.carrierRoute ?? null,
    uspsCassProcessed: Boolean(uspsData?.cassProcessed),
    missingComponentTypes: address?.missingComponentTypes ?? [],
    unresolvedTokens: address?.unresolvedTokens ?? [],
    location: toLatLngLiteral(loc),
  };
}

export function deriveOrderStage(progress: number, isPlaced: boolean): OrderLifecycleStage {
  if (!isPlaced) return 'checkout';
  if (progress >= 1) return 'delivered';
  if (progress >= 0.85) return 'arriving';
  if (progress >= 0.25) return 'en_route';
  if (progress >= 0.08) return 'picked_up';
  return 'preparing';
}

export function formatStageLabel(stage: OrderLifecycleStage): string {
  switch (stage) {
    case 'checkout':
      return 'Ready to Dispatch';
    case 'preparing':
      return 'Preparing at Fulton Market';
    case 'picked_up':
      return 'Courier Picked Up Order';
    case 'en_route':
      return 'En Route Along Delivery Corridor';
    case 'arriving':
      return 'Arriving at Drop-Off';
    case 'delivered':
      return 'Order Delivered';
  }
}

export function formatCurrencyUsd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function buildStaticReceiptMapUrl(params: {
  apiKey: string;
  kitchen: LatLngPoint;
  dropoff: LatLngPoint;
  encodedPolyline: string;
}): string {
  const { apiKey, kitchen, dropoff, encodedPolyline } = params;
  const url = new URL('https://maps.googleapis.com/maps/api/staticmap');
  url.searchParams.set('size', '600x260');
  url.searchParams.set('scale', '2');
  url.searchParams.set('maptype', 'roadmap');
  url.searchParams.append(
    'markers',
    `size:mid|color:0xD97706|label:K|${kitchen.lat.toFixed(6)},${kitchen.lng.toFixed(6)}`
  );
  url.searchParams.append(
    'markers',
    `size:mid|color:0x059669|label:D|${dropoff.lat.toFixed(6)},${dropoff.lng.toFixed(6)}`
  );

  if (encodedPolyline && encodedPolyline.length > 0 && encodedPolyline.length < 12000) {
    url.searchParams.append('path', `weight:5|color:0x2563EBFF|enc:${encodedPolyline}`);
  } else {
    url.searchParams.append(
      'path',
      `weight:5|color:0x2563EBFF|${kitchen.lat.toFixed(6)},${kitchen.lng.toFixed(6)}|${dropoff.lat.toFixed(6)},${dropoff.lng.toFixed(6)}`
    );
  }

  url.searchParams.set('key', apiKey);
  return url.toString();
}

export function computeTotalEtaMinutes(drivingMinutes: number): number {
  return Math.max(1, drivingMinutes + KITCHEN_PREP_MINUTES);
}
