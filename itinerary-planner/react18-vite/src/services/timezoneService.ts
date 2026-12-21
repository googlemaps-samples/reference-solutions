import type { LatLngLiteral, TimeZoneInfo } from '../types/itinerary';

interface ProxyTimezonePayload {
  ok?: boolean;
  status?: string;
  timeZoneId?: string;
  timeZoneName?: string;
  rawOffset?: number;
  dstOffset?: number;
  errorMessage?: string;
}

export function formatUtcOffset(totalOffsetMinutes: number): string {
  const sign = totalOffsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(Math.round(totalOffsetMinutes));
  const hours = String(Math.floor(abs / 60)).padStart(2, '0');
  const mins = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${hours}:${mins}`;
}

export function formatDestinationClock(
  nowMs: number,
  tz: TimeZoneInfo
): { timeText: string; dateText: string } {
  if (tz.timeZoneId && tz.source === 'timezone-api') {
    try {
      const timeText = new Intl.DateTimeFormat('en-US', {
        timeZone: tz.timeZoneId,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      }).format(nowMs);
      const dateText = new Intl.DateTimeFormat('en-US', {
        timeZone: tz.timeZoneId,
        weekday: 'short',
        month: 'short',
        day: 'numeric'
      }).format(nowMs);
      return { timeText, dateText };
    } catch {
      // Fallback to offset math below if IANA zone is unrecognized
    }
  }

  const shifted = new Date(nowMs + tz.totalOffsetMinutes * 60_000);
  const hours24 = shifted.getUTCHours();
  const minutes = String(shifted.getUTCMinutes()).padStart(2, '0');
  const seconds = String(shifted.getUTCSeconds()).padStart(2, '0');
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = String(hours24 % 12 || 12).padStart(2, '0');
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec'
  ];
  const dateText = `${weekdays[shifted.getUTCDay()]}, ${months[shifted.getUTCMonth()]} ${shifted.getUTCDate()}`;

  return {
    timeText: `${hours12}:${minutes}:${seconds} ${ampm}`,
    dateText
  };
}

export async function fetchDestinationTimezone(
  center: LatLngLiteral,
  options?: {
    placeUtcOffsetMinutes?: number | null;
    fallbackTimeZoneId?: string;
    fallbackTimeZoneName?: string;
  }
): Promise<TimeZoneInfo> {
  const timestamp = Math.floor(Date.now() / 1000);

  try {
    const res = await fetch(
      `/api/timezone?lat=${encodeURIComponent(center.lat)}&lng=${encodeURIComponent(center.lng)}&timestamp=${timestamp}`
    );
    if (res.ok) {
      const payload = (await res.json()) as ProxyTimezonePayload;
      if (payload.ok && payload.timeZoneId) {
        const rawOffsetSeconds = payload.rawOffset ?? 0;
        const dstOffsetSeconds = payload.dstOffset ?? 0;
        return {
          timeZoneId: payload.timeZoneId,
          timeZoneName: payload.timeZoneName ?? payload.timeZoneId,
          rawOffsetSeconds,
          dstOffsetSeconds,
          totalOffsetMinutes: Math.round((rawOffsetSeconds + dstOffsetSeconds) / 60),
          source: 'timezone-api'
        };
      }
    }
  } catch {
    // Graceful fallback handled below
  }

  if (typeof options?.placeUtcOffsetMinutes === 'number') {
    const offsetSeconds = options.placeUtcOffsetMinutes * 60;
    return {
      timeZoneId: options.fallbackTimeZoneId ?? '',
      timeZoneName:
        options.fallbackTimeZoneName ??
        `Local Time (${formatUtcOffset(options.placeUtcOffsetMinutes)})`,
      rawOffsetSeconds: offsetSeconds,
      dstOffsetSeconds: 0,
      totalOffsetMinutes: options.placeUtcOffsetMinutes,
      source: 'place-utc-offset'
    };
  }

  const fallbackMinutes = 540; // Tokyo default if no offset available
  return {
    timeZoneId: options?.fallbackTimeZoneId ?? 'Asia/Tokyo',
    timeZoneName: options?.fallbackTimeZoneName ?? 'Japan Standard Time',
    rawOffsetSeconds: fallbackMinutes * 60,
    dstOffsetSeconds: 0,
    totalOffsetMinutes: fallbackMinutes,
    source: 'preset-fallback'
  };
}
