export interface OpenNowResult {
  isOpen: boolean | null;
  label: string;
  todayHours: string | null;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const MINUTES_PER_DAY = 24 * 60;
const MINUTES_PER_WEEK = 7 * MINUTES_PER_DAY;

/**
 * Computes live open/closed status from Google Places `regularOpeningHours`
 * in San Francisco local time (`America/Los_Angeles`) without relying on
 * beta-only `Place.prototype.isOpen()` on the `weekly` channel.
 */
export function computeOpenNowStatus(
  openingHours: google.maps.places.OpeningHours | null | undefined,
  now: Date = new Date(),
): OpenNowResult {
  const weekdayDescriptions = openingHours?.weekdayDescriptions ?? [];
  const sfParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const weekdayPart = sfParts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hourPart = Number(sfParts.find((p) => p.type === 'hour')?.value ?? '0');
  const minutePart = Number(sfParts.find((p) => p.type === 'minute')?.value ?? '0');

  const currentDay = WEEKDAY_MAP[weekdayPart] ?? 1;
  const normalizedHour = hourPart === 24 ? 0 : hourPart;
  const currentWeekMinute = currentDay * MINUTES_PER_DAY + normalizedHour * 60 + minutePart;

  // Map Sunday=0..Saturday=6 to weekdayDescriptions (Google JS SDK uses Monday-first in en-US)
  const mondayFirstIndex = (currentDay + 6) % 7;
  const todayHours = weekdayDescriptions[mondayFirstIndex] ?? null;

  const periods = openingHours?.periods;
  if (!periods || periods.length === 0) {
    return {
      isOpen: null,
      label: 'Hours unavailable',
      todayHours,
    };
  }

  // Open 24 hours a day, 7 days a week
  if (periods.length === 1 && periods[0].open && !periods[0].close) {
    return {
      isOpen: true,
      label: 'Open 24 hours',
      todayHours,
    };
  }

  let isOpen = false;
  for (const period of periods) {
    if (!period.open) continue;
    const openMin =
      period.open.day * MINUTES_PER_DAY + period.open.hour * 60 + period.open.minute;

    if (!period.close) {
      isOpen = true;
      break;
    }

    let closeMin =
      period.close.day * MINUTES_PER_DAY + period.close.hour * 60 + period.close.minute;
    if (closeMin <= openMin) {
      closeMin += MINUTES_PER_WEEK;
    }

    const candidates = [currentWeekMinute, currentWeekMinute + MINUTES_PER_WEEK];
    if (candidates.some((minute) => minute >= openMin && minute < closeMin)) {
      isOpen = true;
      break;
    }
  }

  return {
    isOpen,
    label: isOpen ? 'Open now' : 'Closed now',
    todayHours,
  };
}

export function formatDurationMillis(durationMillis: number | null | undefined): string {
  if (durationMillis === null || durationMillis === undefined || !Number.isFinite(durationMillis)) {
    return '—';
  }
  const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function formatDistanceMeters(distanceMeters: number | null | undefined): string {
  if (distanceMeters === null || distanceMeters === undefined || !Number.isFinite(distanceMeters)) {
    return '—';
  }
  const miles = distanceMeters / 1609.344;
  if (miles >= 0.2) {
    return `${miles.toFixed(1)} mi`;
  }
  const feet = Math.round(distanceMeters * 3.28084);
  return `${feet} ft`;
}

export function formatKilometers(distanceMeters: number | null | undefined): string {
  if (distanceMeters === null || distanceMeters === undefined || !Number.isFinite(distanceMeters)) {
    return '—';
  }
  return `${(distanceMeters / 1000).toFixed(2)} km`;
}
