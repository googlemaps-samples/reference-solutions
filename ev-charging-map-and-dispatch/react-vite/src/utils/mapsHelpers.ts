import type {
  EvConnectorSummary,
  EvSummary,
  OpenStatusSummary,
  ProviderCategory,
} from '../types/dispatch';

export function toLatLngLiteral(
  pos:
    | google.maps.LatLng
    | google.maps.LatLngLiteral
    | google.maps.LatLngAltitude
    | google.maps.LatLngAltitudeLiteral
    | null
    | undefined,
): google.maps.LatLngLiteral | null {
  if (!pos) return null;
  const lat = typeof pos.lat === 'function' ? pos.lat() : pos.lat;
  const lng = typeof pos.lng === 'function' ? pos.lng() : pos.lng;
  if (typeof lat === 'number' && typeof lng === 'number' && !Number.isNaN(lat) && !Number.isNaN(lng)) {
    return { lat, lng };
  }
  return null;
}

export function haversineDistanceMeters(
  a: google.maps.LatLngLiteral,
  b: google.maps.LatLngLiteral,
): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistanceMeters(meters: number | null | undefined): string {
  if (meters == null || !Number.isFinite(meters)) return '—';
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDurationMillis(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return '—';
  const totalMinutes = Math.max(1, Math.round(ms / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins === 0 ? `${hours} hr` : `${hours} hr ${mins} min`;
}

export function formatCoordinates(pos: google.maps.LatLngLiteral): string {
  return `${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)}`;
}

const CONNECTOR_TYPE_LABELS: Record<string, string> = {
  CCS_COMBO_1: 'CCS1',
  CCS_COMBO_2: 'CCS2',
  J1772: 'J1772',
  TESLA: 'NACS / Tesla',
  NACS: 'NACS',
  CHADEMO: 'CHAdeMO',
  TYPE_2: 'Type 2',
  WALL_OUTLET: 'Wall Outlet',
  OTHER: 'EV Plug',
  EV_CONNECTOR_TYPE_UNSPECIFIED: 'EV Plug',
};

export function summarizeEvChargeOptions(
  evOptions: google.maps.places.EVChargeOptions | null | undefined,
): EvSummary | null {
  if (!evOptions) return null;
  const aggs = evOptions.connectorAggregations ?? [];
  const connectors: EvConnectorSummary[] = aggs.map((agg) => {
    const rawType = agg.type ?? 'OTHER';
    const typeLabel = CONNECTOR_TYPE_LABELS[rawType] ?? rawType.replace(/_/g, ' ');
    return {
      typeLabel,
      count: agg.count ?? 0,
      availableCount: typeof agg.availableCount === 'number' ? agg.availableCount : null,
      outOfServiceCount: typeof agg.outOfServiceCount === 'number' ? agg.outOfServiceCount : null,
      maxChargeRateKw: Math.round(agg.maxChargeRateKw ?? 0),
    };
  });

  const maxKw = connectors.reduce((max, item) => Math.max(max, item.maxChargeRateKw), 0);
  const availableValues = connectors
    .map((c) => c.availableCount)
    .filter((v): v is number => v !== null);
  const totalAvailable =
    availableValues.length > 0 ? availableValues.reduce((sum, v) => sum + v, 0) : null;

  return {
    totalConnectors: evOptions.connectorCount ?? connectors.reduce((s, c) => s + c.count, 0),
    totalAvailable,
    maxKw,
    connectors,
  };
}

/**
 * Safely evaluates open/closed status from `regularOpeningHours` (`periods` and `weekdayDescriptions`)
 * without calling beta-only `place.isOpen()` on the `weekly` Maps JS channel.
 */
export function evaluateOpenStatusFromHours(
  openingHours: google.maps.places.OpeningHours | null | undefined,
  category: ProviderCategory,
): OpenStatusSummary {
  if (!openingHours) {
    return {
      isOpen: null,
      badgeText: category === 'ev_charging' ? '24/7 Access Likely' : 'Hours Unlisted',
      todayHours: null,
    };
  }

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

  const weekdayStr = seattleParts.find((p) => p.type === 'weekday')?.value ?? '';
  const hourStr = seattleParts.find((p) => p.type === 'hour')?.value ?? '12';
  const minStr = seattleParts.find((p) => p.type === 'minute')?.value ?? '00';
  const currentDay = weekdayMap[weekdayStr] ?? now.getDay();
  const currentHour = Number.parseInt(hourStr, 10) % 24;
  const currentMinute = Number.parseInt(minStr, 10);
  const currentWeekMinute = currentDay * 1440 + currentHour * 60 + currentMinute;

  const weekdayDescs = openingHours.weekdayDescriptions ?? [];
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayPrefix = dayNames[currentDay] ?? '';
  const todayDesc =
    weekdayDescs.find((d) => d.toLowerCase().startsWith(todayPrefix.toLowerCase())) ?? null;

  const periods = openingHours.periods ?? [];
  if (periods.length === 1 && periods[0].open && !periods[0].close) {
    return {
      isOpen: true,
      badgeText: 'Open 24 hours',
      todayHours: todayDesc ?? 'Open 24 hours',
    };
  }

  if (periods.length > 0) {
    let openNow = false;
    const weekTotal = 7 * 1440;

    for (const period of periods) {
      if (!period.open) continue;
      const openMin = period.open.day * 1440 + period.open.hour * 60 + period.open.minute;
      if (!period.close) {
        openNow = true;
        break;
      }
      let closeMin = period.close.day * 1440 + period.close.hour * 60 + period.close.minute;
      if (closeMin <= openMin) {
        closeMin += weekTotal;
      }
      const checkMinute =
        currentWeekMinute < openMin ? currentWeekMinute + weekTotal : currentWeekMinute;
      if (checkMinute >= openMin && checkMinute < closeMin) {
        openNow = true;
        break;
      }
    }

    return {
      isOpen: openNow,
      badgeText: openNow ? 'Open now' : 'Closed now',
      todayHours: todayDesc,
    };
  }

  return {
    isOpen: null,
    badgeText: todayDesc ? 'See hours' : 'Hours Unlisted',
    todayHours: todayDesc,
  };
}

export function getManeuverBadge(maneuver: string | null | undefined): string {
  switch (maneuver) {
    case 'TURN_LEFT':
    case 'TURN_SLIGHT_LEFT':
    case 'TURN_SHARP_LEFT':
    case 'FORK_LEFT':
    case 'RAMP_LEFT':
      return '↰';
    case 'TURN_RIGHT':
    case 'TURN_SLIGHT_RIGHT':
    case 'TURN_SHARP_RIGHT':
    case 'FORK_RIGHT':
    case 'RAMP_RIGHT':
      return '↱';
    case 'UTURN_LEFT':
    case 'UTURN_RIGHT':
      return '↺';
    case 'MERGE':
      return '⤨';
    case 'ROUNDABOUT_LEFT':
    case 'ROUNDABOUT_RIGHT':
      return '⟳';
    case 'DESTINATION':
      return '⚑';
    case 'DEPART':
      return '▲';
    default:
      return '↑';
  }
}

export function formatManeuverLabel(maneuver: string | null | undefined): string {
  if (!maneuver || maneuver === 'MANEUVER_UNSPECIFIED') return 'Continue';
  return maneuver
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
