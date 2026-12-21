export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

export const SEED_SEARCH_QUERY = '450 Sutter Dental San Francisco';

export const DEFAULT_CLINIC_COORDS = {
  lat: 37.7896,
  lng: -122.4076,
} as const;

export const DEFAULT_ORIGIN = {
  label: 'Ferry Building, San Francisco, CA',
  lat: 37.7955,
  lng: -122.3937,
} as const;

export const SERVICE_RADIUS_METERS = 3500;

export type TravelModeKey = 'DRIVE' | 'TRANSIT' | 'WALK';

export type ViewMode = 'map' | 'split' | 'streetview';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface OriginLocation extends LatLngPoint {
  label: string;
}

export interface VenuePhoto {
  name: string;
  url: string;
  widthPx?: number;
  heightPx?: number;
  authorAttributions?: Array<{
    displayName?: string;
    uri?: string;
  }>;
}

export interface VenueReview {
  name?: string;
  relativePublishTimeDescription?: string;
  rating?: number;
  text?: string;
  authorName: string;
  authorUri?: string;
  authorPhotoUri?: string;
}

export interface OpeningPeriodPoint {
  day: number;
  hour: number;
  minute: number;
}

export interface OpeningPeriod {
  open?: OpeningPeriodPoint;
  close?: OpeningPeriodPoint;
}

export interface VenueDetails {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngPoint;
  rating?: number;
  userRatingCount?: number;
  weekdayDescriptions: string[];
  openNow: boolean | null;
  reviews: VenueReview[];
  photos: VenuePhoto[];
  nationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  businessStatus?: string;
}

export interface RouteResult {
  travelMode: TravelModeKey;
  durationSeconds: number;
  durationText: string;
  distanceMeters: number;
  distanceText: string;
  encodedPolyline: string;
  path?: LatLngPoint[];
}

export function formatDurationSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins === 0 ? `${hours} hr` : `${hours} hr ${mins} min`;
}

export function formatDistanceMeters(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '—';
  const miles = meters / 1609.344;
  if (miles < 0.2) {
    const feet = Math.round(meters * 3.28084);
    return `${feet} ft`;
  }
  return `${miles.toFixed(1)} mi`;
}

/**
 * Computes whether a place is currently open using Places API (New) openNow flags
 * or San Francisco local time against regularOpeningHours.periods.
 * Avoids beta-only Place.prototype.isOpen() on the 'weekly' JS SDK channel.
 */
export function computeOpenNowStatus(
  currentOpenNow?: boolean | null,
  regularOpenNow?: boolean | null,
  periods?: OpeningPeriod[],
): boolean | null {
  if (typeof currentOpenNow === 'boolean') return currentOpenNow;
  if (typeof regularOpenNow === 'boolean') return regularOpenNow;
  if (!periods || periods.length === 0) return null;

  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(now);
    const weekdayStr = parts.find((p) => p.type === 'weekday')?.value ?? '';
    const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '0';
    const minuteStr = parts.find((p) => p.type === 'minute')?.value ?? '0';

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
    if (currentDay === undefined) return null;

    const currentHour = Number.parseInt(hourStr, 10) % 24;
    const currentMinute = Number.parseInt(minuteStr, 10);
    const nowMinutes = currentDay * 1440 + currentHour * 60 + currentMinute;

    for (const period of periods) {
      if (!period.open) continue;
      if (!period.close) {
        // Open 24 hours
        if (period.open.day === 0 && period.open.hour === 0 && period.open.minute === 0) {
          return true;
        }
        continue;
      }
      const openMinutes =
        period.open.day * 1440 + period.open.hour * 60 + period.open.minute;
      let closeMinutes =
        period.close.day * 1440 + period.close.hour * 60 + period.close.minute;
      if (closeMinutes <= openMinutes) {
        closeMinutes += 7 * 1440;
      }
      if (
        (nowMinutes >= openMinutes && nowMinutes < closeMinutes) ||
        (nowMinutes + 7 * 1440 >= openMinutes &&
          nowMinutes + 7 * 1440 < closeMinutes)
      ) {
        return true;
      }
    }
    return false;
  } catch {
    return null;
  }
}

export function haversineDistanceMeters(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}
