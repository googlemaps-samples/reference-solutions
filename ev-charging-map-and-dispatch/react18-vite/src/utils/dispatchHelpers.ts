import type { ConnectorSummary, LatLngLiteral, ProviderCategory } from '../types/dispatch';

export const SEATTLE_CENTER: LatLngLiteral = {
  lat: 47.6062,
  lng: -122.3321,
};

export const DEFAULT_ZOOM = 12;

export function serializeLocationKey(loc: LatLngLiteral): string {
  return `${loc.lat.toFixed(5)},${loc.lng.toFixed(5)}`;
}

export function haversineMeters(a: LatLngLiteral, b: LatLngLiteral): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistanceMeters(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDurationMillis(millis: number): string {
  const totalMinutes = Math.max(1, Math.round(millis / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes > 0 ? `${hours} hr ${minutes} min` : `${hours} hr`;
}

export function estimateUrbanDurationMillis(meters: number): number {
  // Conservative 32 km/h urban Seattle fallback speed when live matrix is unavailable
  const speedMetersPerSecond = 32000 / 3600;
  return Math.max(60000, Math.round((meters / speedMetersPerSecond) * 1000));
}

export function formatConnectorType(type: string | null): string {
  switch (type) {
    case 'CCS_COMBO_1':
      return 'CCS1';
    case 'CCS_COMBO_2':
      return 'CCS2';
    case 'CHADEMO':
      return 'CHAdeMO';
    case 'J1772':
      return 'J1772';
    case 'NACS':
      return 'NACS';
    case 'TESLA':
      return 'Tesla / NACS';
    case 'TYPE_2':
      return 'Type 2';
    case 'WALL_OUTLET':
    case 'UNSPECIFIED_WALL_OUTLET':
      return 'Wall Outlet';
    default:
      return type ? type.replace(/_/g, ' ') : 'Connector';
  }
}

export function summarizeConnectors(
  evChargeOptions?: google.maps.places.EVChargeOptions | null
): {
  connectorCount: number | null;
  maxChargeRateKw: number | null;
  availableConnectors: number | null;
  connectors: ConnectorSummary[];
} {
  if (!evChargeOptions) {
    return {
      connectorCount: null,
      maxChargeRateKw: null,
      availableConnectors: null,
      connectors: [],
    };
  }

  const aggs = evChargeOptions.connectorAggregations ?? [];
  const connectors: ConnectorSummary[] = aggs.map((agg) => ({
    type: agg.type ?? 'OTHER',
    label: formatConnectorType(agg.type),
    maxChargeRateKw: Math.round(agg.maxChargeRateKw),
    count: agg.count,
    availableCount: agg.availableCount ?? null,
    outOfServiceCount: agg.outOfServiceCount ?? null,
  }));

  let maxKw: number | null = null;
  let availableSum = 0;
  let hasAvailability = false;

  for (const item of connectors) {
    if (maxKw === null || item.maxChargeRateKw > maxKw) {
      maxKw = item.maxChargeRateKw;
    }
    if (item.availableCount !== null) {
      hasAvailability = true;
      availableSum += item.availableCount;
    }
  }

  return {
    connectorCount: evChargeOptions.connectorCount ?? null,
    maxChargeRateKw: maxKw,
    availableConnectors: hasAvailability ? availableSum : null,
    connectors,
  };
}

/**
 * Safely evaluates opening hours on the default `weekly` channel using
 * `regularOpeningHours.periods` and `weekdayDescriptions`, avoiding beta-only
 * `place.isOpen()` calls that throw on the weekly channel.
 */
export function evaluateOpeningStatus(
  openingHours?: google.maps.places.OpeningHours | null
): { isOpenNow: boolean | null; statusText: string; weekdayDescriptions: string[] } {
  const weekdayDescriptions = openingHours?.weekdayDescriptions ?? [];
  const periods = openingHours?.periods ?? [];

  if (periods.length === 0) {
    if (weekdayDescriptions.length > 0) {
      return {
        isOpenNow: null,
        statusText: 'Hours listed',
        weekdayDescriptions,
      };
    }
    return {
      isOpenNow: null,
      statusText: 'Hours unverified',
      weekdayDescriptions,
    };
  }

  // Standard Google Places representation for 24/7 locations:
  // single period with day=0, hour=0, minute=0 and no `close`.
  if (
    periods.length === 1 &&
    periods[0].open.day === 0 &&
    periods[0].open.hour === 0 &&
    periods[0].open.minute === 0 &&
    !periods[0].close
  ) {
    return {
      isOpenNow: true,
      statusText: 'Open 24 hours',
      weekdayDescriptions,
    };
  }

  // Evaluate against current America/Los_Angeles (Seattle) local time
  const now = new Date();
  const seattleParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  const weekdayStr =
    seattleParts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hourStr = seattleParts.find((p) => p.type === 'hour')?.value ?? '12';
  const minStr = seattleParts.find((p) => p.type === 'minute')?.value ?? '0';

  const currentDay = weekdayMap[weekdayStr] ?? now.getDay();
  const currentHour = Number.parseInt(hourStr, 10) % 24;
  const currentMinute = Number.parseInt(minStr, 10);
  const currentWeekMinute = currentDay * 1440 + currentHour * 60 + currentMinute;
  const weekTotal = 7 * 1440;

  let isOpen = false;
  for (const period of periods) {
    const start =
      period.open.day * 1440 + period.open.hour * 60 + period.open.minute;
    if (!period.close) {
      isOpen = true;
      break;
    }
    const end =
      period.close.day * 1440 + period.close.hour * 60 + period.close.minute;

    if (end >= start) {
      if (currentWeekMinute >= start && currentWeekMinute < end) {
        isOpen = true;
        break;
      }
    } else {
      // Wraps past Saturday night into Sunday morning
      if (
        (currentWeekMinute >= start && currentWeekMinute < weekTotal) ||
        currentWeekMinute < end
      ) {
        isOpen = true;
        break;
      }
    }
  }

  return {
    isOpenNow: isOpen,
    statusText: isOpen ? 'Open now' : 'Closed now',
    weekdayDescriptions,
  };
}

export function classifyProviderCategory(
  primaryType: string | null | undefined,
  types: string[] | undefined,
  fallbackCategory: ProviderCategory
): ProviderCategory {
  if (
    primaryType === 'electric_vehicle_charging_station' ||
    types?.includes('electric_vehicle_charging_station')
  ) {
    return 'ev_charging';
  }
  if (primaryType === 'car_repair' || types?.includes('car_repair')) {
    return 'auto_repair';
  }
  return fallbackCategory;
}
