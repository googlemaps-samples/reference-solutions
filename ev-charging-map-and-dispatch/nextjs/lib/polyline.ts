import type {
  ConnectorSummary,
  EvSummary,
  LatLngLiteral,
  ProviderCategory,
  RawPlacesApiPlace,
  ServiceProvider,
} from './types';

/**
 * Decodes a Google Maps encoded polyline string into an array of LatLngLiteral points.
 */
export function decodeEncodedPolyline(encoded: string): LatLngLiteral[] {
  const points: LatLngLiteral[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte = 0;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    const deltaLat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lat += deltaLat;

    shift = 0;
    result = 0;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    const deltaLng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lng += deltaLng;

    points.push({
      lat: lat / 1e5,
      lng: lng / 1e5,
    });
  }

  return points;
}

export function parseDurationSeconds(durationStr?: string | null): number | null {
  if (!durationStr) return null;
  const match = durationStr.match(/^(\d+(?:\.\d+)?)s$/);
  if (!match) return null;
  return Math.round(Number(match[1]));
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '—';
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function formatDistance(meters: number | null): string {
  if (meters === null || !Number.isFinite(meters)) return '—';
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  const km = meters / 1000;
  return `${km.toFixed(km >= 10 ? 1 : 2)} km`;
}

const CONNECTOR_LABELS: Record<string, string> = {
  EV_CONNECTOR_TYPE_J1772: 'J1772',
  EV_CONNECTOR_TYPE_MENNEKES: 'Type 2',
  EV_CONNECTOR_TYPE_CHADEMO: 'CHAdeMO',
  EV_CONNECTOR_TYPE_CCS_COMBO_1: 'CCS1',
  EV_CONNECTOR_TYPE_CCS_COMBO_2: 'CCS2',
  EV_CONNECTOR_TYPE_TESLA: 'NACS / Tesla',
  EV_CONNECTOR_TYPE_NACS: 'NACS',
  EV_CONNECTOR_TYPE_WALL_OUTLET: 'Wall Outlet',
};

export function formatConnectorType(connectorType?: string): string {
  if (!connectorType) return 'Connector';
  if (CONNECTOR_LABELS[connectorType]) {
    return CONNECTOR_LABELS[connectorType];
  }
  return connectorType
    .replace(/^EV_CONNECTOR_TYPE_/, '')
    .replace(/_/g, ' ')
    .trim();
}

/**
 * Evaluates current open status from regularOpeningHours.periods in Seattle time (America/Los_Angeles)
 * without calling beta-only Place.prototype.isOpen() on the weekly JS API channel.
 */
export function evaluateOpeningHoursStatus(
  regularOpeningHours?: RawPlacesApiPlace['regularOpeningHours'] | null,
): { isOpenNow: boolean | null; label: string } {
  if (!regularOpeningHours) {
    return { isOpenNow: null, label: 'Hours unlisted' };
  }

  if (typeof regularOpeningHours.openNow === 'boolean') {
    return {
      isOpenNow: regularOpeningHours.openNow,
      label: regularOpeningHours.openNow ? 'Open now' : 'Closed',
    };
  }

  const periods = regularOpeningHours.periods;
  if (!periods || periods.length === 0) {
    return { isOpenNow: null, label: 'Hours unlisted' };
  }

  // Check for 24/7 operation (single period starting day 0, 00:00 with no close)
  if (
    periods.length === 1 &&
    periods[0]?.open?.day === 0 &&
    periods[0]?.open?.hour === 0 &&
    periods[0]?.open?.minute === 0 &&
    !periods[0]?.close
  ) {
    return { isOpenNow: true, label: 'Open 24 hours' };
  }

  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(new Date());
    const weekdayStr = parts.find((p) => p.type === 'weekday')?.value ?? '';
    const hourVal = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
    const minuteVal = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');

    const dayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const currentDay = dayMap[weekdayStr];
    if (currentDay === undefined) {
      return { isOpenNow: null, label: 'See hours' };
    }

    const nowMinutes = currentDay * 1440 + hourVal * 60 + minuteVal;
    const weekMinutes = 7 * 1440;

    for (const period of periods) {
      const openDay = period.open?.day;
      const openHour = period.open?.hour ?? 0;
      const openMin = period.open?.minute ?? 0;
      if (openDay === undefined) continue;

      const openTotal = openDay * 1440 + openHour * 60 + openMin;
      if (!period.close) {
        if (openDay === currentDay && nowMinutes >= openTotal) {
          return { isOpenNow: true, label: 'Open now' };
        }
        continue;
      }

      const closeDay = period.close.day ?? openDay;
      const closeHour = period.close.hour ?? 0;
      const closeMin = period.close.minute ?? 0;
      let closeTotal = closeDay * 1440 + closeHour * 60 + closeMin;
      if (closeTotal <= openTotal) {
        closeTotal += weekMinutes;
      }

      const shiftedNow = nowMinutes < openTotal ? nowMinutes + weekMinutes : nowMinutes;
      if (shiftedNow >= openTotal && shiftedNow < closeTotal) {
        return { isOpenNow: true, label: 'Open now' };
      }
    }

    return { isOpenNow: false, label: 'Closed' };
  } catch {
    return { isOpenNow: null, label: 'See hours' };
  }
}

export function inferCategory(
  primaryType?: string | null,
  types?: string[] | null,
  evChargeOptions?: unknown,
): ProviderCategory {
  if (
    primaryType === 'electric_vehicle_charging_station' ||
    types?.includes('electric_vehicle_charging_station') ||
    Boolean(evChargeOptions)
  ) {
    return 'ev';
  }
  return 'repair';
}

export function normalizeEvChargeOptions(
  evChargeOptions?: RawPlacesApiPlace['evChargeOptions'] | null,
): EvSummary | null {
  if (!evChargeOptions) return null;

  const rawAgg = evChargeOptions.connectorAggregation ?? [];
  const connectors: ConnectorSummary[] = rawAgg.map((agg) => ({
    type: agg.type ?? 'UNKNOWN',
    label: formatConnectorType(agg.type),
    maxChargeRateKw:
      typeof agg.maxChargeRateKw === 'number' ? Math.round(agg.maxChargeRateKw) : null,
    count: typeof agg.count === 'number' ? agg.count : 0,
    availableCount: typeof agg.availableCount === 'number' ? agg.availableCount : null,
    outOfServiceCount:
      typeof agg.outOfServiceCount === 'number' ? agg.outOfServiceCount : null,
    availabilityLastUpdateTime: agg.availabilityLastUpdateTime ?? null,
  }));

  const totalConnectors =
    typeof evChargeOptions.connectorCount === 'number'
      ? evChargeOptions.connectorCount
      : connectors.reduce((sum, c) => sum + c.count, 0);

  const hasAvailableData = connectors.some((c) => c.availableCount !== null);
  const availableConnectors = hasAvailableData
    ? connectors.reduce((sum, c) => sum + (c.availableCount ?? 0), 0)
    : null;

  const kwValues = connectors
    .map((c) => c.maxChargeRateKw)
    .filter((v): v is number => typeof v === 'number' && v > 0);
  const maxKw = kwValues.length > 0 ? Math.max(...kwValues) : null;

  return {
    totalConnectors,
    availableConnectors,
    maxKw,
    connectors,
  };
}

export function normalizeRestPlace(
  place: RawPlacesApiPlace,
  forcedCategory?: ProviderCategory,
): ServiceProvider | null {
  const id = place.id;
  const lat = place.location?.latitude;
  const lng = place.location?.longitude;
  if (!id || typeof lat !== 'number' || typeof lng !== 'number') {
    return null;
  }

  const category =
    forcedCategory ??
    inferCategory(place.primaryType, place.types, place.evChargeOptions);
  const openStatus = evaluateOpeningHoursStatus(place.regularOpeningHours);
  const evSummary =
    category === 'ev' ? normalizeEvChargeOptions(place.evChargeOptions) : null;

  return {
    id,
    name: place.displayName?.text ?? 'Local Service Provider',
    address: place.formattedAddress ?? 'Seattle, WA',
    location: { lat, lng },
    category,
    primaryType: place.primaryType ?? null,
    rating: typeof place.rating === 'number' ? place.rating : null,
    userRatingCount:
      typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
    phoneNumber: place.nationalPhoneNumber ?? null,
    googleMapsUri: place.googleMapsUri ?? null,
    isOpenNow: openStatus.isOpenNow,
    openStatusLabel:
      category === 'ev' && evSummary && evSummary.availableConnectors !== null
        ? `${evSummary.availableConnectors}/${evSummary.totalConnectors} ports free`
        : openStatus.label,
    weekdayDescriptions: place.regularOpeningHours?.weekdayDescriptions ?? [],
    evSummary,
    distanceMeters: null,
    durationSeconds: null,
    distanceText: null,
    etaText: null,
  };
}
