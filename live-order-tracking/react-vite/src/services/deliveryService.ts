import {
  ATTRIBUTION_IDS,
  DELIVERY_ZONE_POLYGON,
  MAX_ROAD_DISTANCE_METERS,
  calculateTieredFee,
} from '../config/delivery';
import type {
  AddressValidationSummary,
  RouteEvaluation,
  RouteStepSummary,
} from '../types/delivery';

const DELIVERABLE_GRANULARITIES = new Set(['PREMISE', 'SUB_PREMISE']);

function toLatLngLiteral(
  loc: google.maps.LatLng | google.maps.LatLngLiteral | google.maps.LatLngAltitude | null | undefined,
): google.maps.LatLngLiteral | null {
  if (!loc) return null;
  if (typeof (loc as google.maps.LatLng).lat === 'function') {
    const ll = loc as google.maps.LatLng;
    return { lat: ll.lat(), lng: ll.lng() };
  }
  const literal = loc as google.maps.LatLngLiteral | google.maps.LatLngAltitude;
  if (typeof literal.lat === 'number' && typeof literal.lng === 'number') {
    return { lat: literal.lat, lng: literal.lng };
  }
  return null;
}

function downsamplePath(
  path: google.maps.LatLngLiteral[],
  maxPoints = 90,
): google.maps.LatLngLiteral[] {
  if (path.length <= maxPoints) return path;
  const sampled: google.maps.LatLngLiteral[] = [];
  const step = (path.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints - 1; i++) {
    sampled.push(path[Math.round(i * step)]);
  }
  sampled.push(path[path.length - 1]);
  return sampled;
}

export async function validateCheckoutAddress(
  AddressValidationClass: typeof google.maps.addressValidation.AddressValidation,
  addressText: string,
  fallbackPlace?: {
    formattedAddress?: string | null;
    placeId?: string | null;
    location?: google.maps.LatLngLiteral | null;
  },
): Promise<AddressValidationSummary> {
  const trimmed = addressText.trim();
  if (!trimmed) {
    throw new Error('Please enter a Chicago street address to validate.');
  }

  try {
    const response = await AddressValidationClass.fetchAddressValidation({
      address: {
        regionCode: 'US',
        languageCode: 'en',
        addressLines: [trimmed],
      },
      uspsCASSEnabled: true,
      internalUsageAttributionIds: ATTRIBUTION_IDS,
    });

    const verdict = response.verdict;
    const address = response.address;
    const geocode = response.geocode;
    const metadata = response.metadata;
    const uspsData = response.uspsData;

    const validationGranularity = verdict?.validationGranularity ?? 'OTHER';
    const geocodeGranularity = verdict?.geocodeGranularity ?? 'OTHER';
    const inputGranularity = verdict?.inputGranularity ?? 'OTHER';
    const addressComplete = Boolean(verdict?.addressComplete);
    const hasUnconfirmedComponents = Boolean(verdict?.hasUnconfirmedComponents);
    const hasInferredComponents = Boolean(verdict?.hasInferredComponents);
    const hasReplacedComponents = Boolean(verdict?.hasReplacedComponents);

    const validatedLocation =
      toLatLngLiteral(geocode?.location) ?? fallbackPlace?.location ?? null;

    let propertyType: AddressValidationSummary['propertyType'] = 'Unclassified';
    if (metadata?.poBox) {
      propertyType = 'PO Box';
    } else if (metadata?.business) {
      propertyType = 'Business';
    } else if (metadata?.residential) {
      propertyType = 'Residential';
    }

    const uspsStd = uspsData?.standardizedAddress;
    const uspsStandardizedLine = uspsStd
      ? [uspsStd.firstAddressLine, uspsStd.cityStateZipAddressLine]
          .filter(Boolean)
          .join(', ')
      : null;

    const isDeliverableGranularity =
      DELIVERABLE_GRANULARITIES.has(validationGranularity) &&
      !metadata?.poBox &&
      validatedLocation !== null;

    let warningMessage: string | null = null;
    if (metadata?.poBox) {
      warningMessage = 'PO Box addresses cannot receive courier food & grocery deliveries.';
    } else if (!DELIVERABLE_GRANULARITIES.has(validationGranularity)) {
      warningMessage = `Address granularity (${validationGranularity}) is too coarse. Include a street number and street name.`;
    } else if (!addressComplete || hasUnconfirmedComponents) {
      warningMessage =
        'Address has unconfirmed or missing components (e.g., apartment/suite). Please verify before dispatch.';
    }

    return {
      inputAddress: trimmed,
      formattedAddress:
        address?.formattedAddress ?? fallbackPlace?.formattedAddress ?? trimmed,
      placeId: geocode?.placeId ?? fallbackPlace?.placeId ?? null,
      location: validatedLocation,
      inputGranularity,
      validationGranularity,
      geocodeGranularity,
      addressComplete,
      hasUnconfirmedComponents,
      hasInferredComponents,
      hasReplacedComponents,
      missingComponentTypes: address?.missingComponentTypes ?? [],
      unconfirmedComponentTypes: address?.unconfirmedComponentTypes ?? [],
      propertyType,
      uspsDpvConfirmation: uspsData?.dpvConfirmation ?? null,
      uspsStandardizedLine,
      uspsCarrierRoute: uspsData?.carrierRoute ?? null,
      uspsCassProcessed: Boolean(uspsData?.cassProcessed),
      isDeliverableGranularity,
      warningMessage,
    };
  } catch (error) {
    // If Address Validation API fails (e.g., not enabled on a restricted demo key)
    // but we already have a verified Place Autocomplete selection, return a clear
    // diagnostic summary so the user sees the exact API status rather than crashing.
    const message =
      error instanceof Error ? error.message : 'Address Validation request failed.';
    if (fallbackPlace?.location) {
      return {
        inputAddress: trimmed,
        formattedAddress: fallbackPlace.formattedAddress ?? trimmed,
        placeId: fallbackPlace.placeId ?? null,
        location: fallbackPlace.location,
        inputGranularity: 'PLACE_SELECTION',
        validationGranularity: 'API_UNAVAILABLE',
        geocodeGranularity: 'PREMISE',
        addressComplete: true,
        hasUnconfirmedComponents: false,
        hasInferredComponents: false,
        hasReplacedComponents: false,
        missingComponentTypes: [],
        unconfirmedComponentTypes: [],
        propertyType: 'Unclassified',
        uspsDpvConfirmation: null,
        uspsStandardizedLine: null,
        uspsCarrierRoute: null,
        uspsCassProcessed: false,
        isDeliverableGranularity: true,
        warningMessage: `Address Validation API notice: ${message}. Using Places location for zone & route check.`,
      };
    }
    throw new Error(`Address Validation error: ${message}`);
  }
}

export async function evaluateDeliveryZoneAndRoute(
  RouteClass: typeof google.maps.routes.Route,
  geometryLib: google.maps.GeometryLibrary,
  origin: google.maps.LatLngLiteral,
  destination: google.maps.LatLngLiteral,
): Promise<RouteEvaluation> {
  const polygon = new google.maps.Polygon({ paths: DELIVERY_ZONE_POLYGON });
  const inPolygon = geometryLib.poly.containsLocation(destination, polygon);

  const { routes } = await RouteClass.computeRoutes({
    origin,
    destination,
    travelMode: 'DRIVING',
    routingPreference: 'TRAFFIC_AWARE',
    fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues', 'legs'],
    internalUsageAttributionIds: ATTRIBUTION_IDS,
  });

  const primaryRoute = routes?.[0];
  if (!primaryRoute) {
    throw new Error('No drivable delivery route found to this address.');
  }

  const distanceMeters = primaryRoute.distanceMeters ?? 0;
  const distanceKm = distanceMeters / 1000;
  const durationMillis = primaryRoute.durationMillis ?? 0;
  const etaMinutes = Math.max(1, Math.round(durationMillis / 60000));
  const withinDistanceLimit = distanceMeters > 0 && distanceMeters <= MAX_ROAD_DISTANCE_METERS;
  const isEligible = inPolygon && withinDistanceLimit;

  const { feeUsd, tierLabel } = calculateTieredFee(distanceMeters, inPolygon);

  const rawPath = primaryRoute.path ?? [];
  const path: google.maps.LatLngLiteral[] = rawPath.map((pt) => ({
    lat: pt.lat,
    lng: pt.lng,
  }));

  if (path.length === 0) {
    path.push(origin, destination);
  }

  const staticPathSample = downsamplePath(path, 85);
  const encodedPolyline = geometryLib.encoding.encodePath(
    staticPathSample.map((pt) => new google.maps.LatLng(pt.lat, pt.lng)),
  );

  const legSteps = primaryRoute.legs?.[0]?.steps ?? [];
  const steps: RouteStepSummary[] = legSteps.map((step) => ({
    instruction: step.instructions?.trim() || 'Continue along route',
    maneuver: step.maneuver || 'STRAIGHT',
    distanceMeters: step.distanceMeters ?? 0,
  }));

  const localizedDistance =
    primaryRoute.localizedValues?.distance ?? `${distanceKm.toFixed(2)} km`;
  const localizedDuration =
    primaryRoute.localizedValues?.duration ?? `${etaMinutes} mins`;

  return {
    inPolygon,
    withinDistanceLimit,
    isEligible,
    distanceMeters,
    distanceKm,
    durationMillis,
    etaMinutes,
    localizedDistance,
    localizedDuration,
    deliveryFeeUsd: feeUsd,
    feeTierLabel: tierLabel,
    path,
    encodedPolyline,
    steps,
  };
}

export function buildStaticReceiptMapUrl(
  apiKey: string,
  origin: google.maps.LatLngLiteral,
  destination: google.maps.LatLngLiteral,
  encodedPolyline: string,
): string {
  if (!apiKey) return '';
  const params = new URLSearchParams({
    size: '640x280',
    scale: '2',
    maptype: 'roadmap',
    key: apiKey,
  });

  const kitchenMarker = `color:0xD94E28|label:K|${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}`;
  const dropOffMarker = `color:0x0F766E|label:D|${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`;
  const routePath = encodedPolyline
    ? `weight:5|color:0x2563EBFF|enc:${encodedPolyline}`
    : `weight:5|color:0x2563EBFF|${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}|${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`;

  return (
    `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}` +
    `&markers=${encodeURIComponent(kitchenMarker)}` +
    `&markers=${encodeURIComponent(dropOffMarker)}` +
    `&path=${encodeURIComponent(routePath)}`
  );
}
