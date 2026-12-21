import type { LatLngPoint, TimeZoneInfo } from '../types/itinerary';

interface LocalTimeZoneProxyResponse {
  ok?: boolean;
  status?: string;
  timeZoneId?: string;
  timeZoneName?: string;
  rawOffset?: number;
  dstOffset?: number;
}

export function formatUtcOffset(totalOffsetMinutes: number): string {
  const sign = totalOffsetMinutes >= 0 ? '+' : '-';
  const absMins = Math.abs(Math.round(totalOffsetMinutes));
  const hours = String(Math.floor(absMins / 60)).padStart(2, '0');
  const mins = String(absMins % 60).padStart(2, '0');
  return `UTC${sign}${hours}:${mins}`;
}

export function formatDestinationClock(
  nowMs: number,
  info: TimeZoneInfo,
): { timeText: string; dateText: string } {
  if (info.timeZoneId) {
    try {
      const date = new Date(nowMs);
      const timeText = new Intl.DateTimeFormat('en-US', {
        timeZone: info.timeZoneId,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(date);

      const dateText = new Intl.DateTimeFormat('en-US', {
        timeZone: info.timeZoneId,
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }).format(date);

      return { timeText, dateText };
    } catch {
      // Fallback to offset math if IANA ID is unsupported
    }
  }

  const shifted = new Date(nowMs + info.totalOffsetMinutes * 60_000);
  const timeText = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(shifted);

  const dateText = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(shifted);

  return { timeText, dateText };
}

export async function fetchDestinationTimeZone(params: {
  location: LatLngPoint;
  fallbackUtcOffsetMinutes?: number | null;
  cityLabel?: string;
}): Promise<TimeZoneInfo> {
  const { location, fallbackUtcOffsetMinutes, cityLabel } = params;
  const timestamp = Math.floor(Date.now() / 1000);

  try {
    const query = new URLSearchParams({
      lat: String(location.lat),
      lng: String(location.lng),
      timestamp: String(timestamp),
    });
    const res = await fetch(`/api/timezone?${query.toString()}`);
    const contentType = res.headers.get('content-type') ?? '';
    if (res.ok && contentType.includes('application/json')) {
      const payload = (await res.json()) as LocalTimeZoneProxyResponse;
      if (payload.ok && payload.timeZoneId && payload.timeZoneName) {
        const rawOffset = payload.rawOffset ?? 0;
        const dstOffset = payload.dstOffset ?? 0;
        return {
          timeZoneId: payload.timeZoneId,
          timeZoneName: payload.timeZoneName,
          rawOffset,
          dstOffset,
          totalOffsetMinutes: Math.round((rawOffset + dstOffset) / 60),
          source: 'timezone-api',
        };
      }
    }
  } catch {
    // Graceful fallback below
  }

  if (typeof fallbackUtcOffsetMinutes === 'number' && Number.isFinite(fallbackUtcOffsetMinutes)) {
    return {
      timeZoneId: null,
      timeZoneName: cityLabel ? `${cityLabel} Local Time` : 'Destination Local Time',
      rawOffset: fallbackUtcOffsetMinutes * 60,
      dstOffset: 0,
      totalOffsetMinutes: fallbackUtcOffsetMinutes,
      source: 'place-utc-offset',
    };
  }

  const localOffset = -new Date().getTimezoneOffset();
  return {
    timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone ?? null,
    timeZoneName: 'Local Time',
    rawOffset: localOffset * 60,
    dstOffset: 0,
    totalOffsetMinutes: localOffset,
    source: 'local-fallback',
  };
}
