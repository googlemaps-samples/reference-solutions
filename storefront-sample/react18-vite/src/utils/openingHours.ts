const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const DAY_INDEX_BY_SHORT_NAME: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function formatTime12Hour(hour: number, minute: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const minutePadded = String(minute).padStart(2, '0');
  return `${hour12}:${minutePadded} ${period}`;
}

function getCurrentTimeInTimeZone(timeZone: string): { day: number; minuteOfWeek: number } {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const weekdayPart = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hourPart = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
  const minutePart = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');

  const day = DAY_INDEX_BY_SHORT_NAME[weekdayPart] ?? now.getDay();
  const normalizedHour = hourPart === 24 ? 0 : hourPart;
  const minuteOfWeek = day * 1440 + normalizedHour * 60 + minutePart;

  return { day, minuteOfWeek };
}

/**
 * Computes live open-now status from OpeningHours.periods on the 'weekly' Maps JS channel
 * without calling beta-only Place.prototype.isOpen().
 */
export function evaluateOpenNowFromPeriods(
  periods: google.maps.places.OpeningHoursPeriod[] | undefined | null,
  timeZone = 'America/Los_Angeles'
): { openNow: boolean | null; label: string } {
  if (!periods || periods.length === 0) {
    return { openNow: null, label: 'Hours unavailable' };
  }

  // Always open 24/7 convention: single period opening Sun 00:00 with no close point
  if (
    periods.length === 1 &&
    periods[0].open.day === 0 &&
    periods[0].open.hour === 0 &&
    periods[0].open.minute === 0 &&
    !periods[0].close
  ) {
    return { openNow: true, label: 'Open 24 hours' };
  }

  const { day: currentDay, minuteOfWeek: nowMinute } = getCurrentTimeInTimeZone(timeZone);
  const WEEK_MINUTES = 7 * 1440;

  let nextOpenDelta = Number.POSITIVE_INFINITY;
  let nextOpenPoint: google.maps.places.OpeningHoursPoint | null = null;

  for (const period of periods) {
    const openMin = period.open.day * 1440 + period.open.hour * 60 + period.open.minute;
    const closePoint = period.close;

    if (!closePoint) {
      continue;
    }

    let closeMin = closePoint.day * 1440 + closePoint.hour * 60 + closePoint.minute;
    if (closeMin <= openMin) {
      closeMin += WEEK_MINUTES;
    }

    // Check current week and wrapped-from-previous-week window
    const candidates = [nowMinute, nowMinute + WEEK_MINUTES];
    for (const candidate of candidates) {
      if (candidate >= openMin && candidate < closeMin) {
        const closeText = formatTime12Hour(closePoint.hour, closePoint.minute);
        return { openNow: true, label: `Open now · Closes ${closeText}` };
      }
    }

    let delta = openMin - nowMinute;
    if (delta <= 0) {
      delta += WEEK_MINUTES;
    }
    if (delta < nextOpenDelta) {
      nextOpenDelta = delta;
      nextOpenPoint = period.open;
    }
  }

  if (nextOpenPoint) {
    const openText = formatTime12Hour(nextOpenPoint.hour, nextOpenPoint.minute);
    const dayPrefix = nextOpenPoint.day === currentDay ? 'today' : DAY_NAMES[nextOpenPoint.day];
    return { openNow: false, label: `Closed · Opens ${dayPrefix} ${openText}` };
  }

  return { openNow: false, label: 'Closed now' };
}

export function formatDurationFallback(durationMillis: number | null | undefined): string {
  if (durationMillis == null || !Number.isFinite(durationMillis)) {
    return '—';
  }
  const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins === 0 ? `${hours} hr` : `${hours} hr ${mins} min`;
}

export function formatDistanceFallback(distanceMeters: number | null | undefined): string {
  if (distanceMeters == null || !Number.isFinite(distanceMeters)) {
    return '—';
  }
  const miles = distanceMeters / 1609.344;
  if (miles < 0.2) {
    const feet = Math.round(distanceMeters * 3.28084);
    return `${feet} ft`;
  }
  return `${miles.toFixed(1)} mi`;
}
