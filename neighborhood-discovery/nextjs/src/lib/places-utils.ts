import type { CoreCategory, NormalizedPlace, PlacePhotoInfo, PlaceReviewInfo } from '@/types/neighborhood';
import { CORE_CATEGORIES } from '@/lib/constants';

export interface RawPlaceResponse {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  primaryType?: string;
  primaryTypeDisplayName?: { text?: string };
  types?: string[];
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  regularOpeningHours?: {
    openNow?: boolean;
    weekdayDescriptions?: string[];
  };
  photos?: Array<{
    name?: string;
    widthPx?: number;
    heightPx?: number;
    authorAttributions?: Array<{
      displayName?: string;
      uri?: string;
    }>;
  }>;
  reviews?: Array<{
    name?: string;
    relativePublishTimeDescription?: string;
    rating?: number;
    text?: { text?: string };
    originalText?: { text?: string };
    authorAttribution?: {
      displayName?: string;
      uri?: string;
      photoUri?: string;
    };
  }>;
  websiteUri?: string;
  internationalPhoneNumber?: string;
  googleMapsUri?: string;
}

export function resolveCoreCategory(
  primaryType?: string,
  types: string[] = [],
  requestedCategory?: CoreCategory
): CoreCategory {
  if (requestedCategory && CORE_CATEGORIES.includes(requestedCategory)) {
    return requestedCategory;
  }

  const allTypes = [primaryType ?? '', ...types].map((t) => t.toLowerCase());

  if (allTypes.some((t) => t === 'museum' || t === 'art_gallery')) {
    return 'museum';
  }
  if (allTypes.some((t) => t === 'park' || t === 'garden' || t === 'botanical_garden' || t === 'national_park')) {
    return 'park';
  }
  if (allTypes.some((t) => t === 'cafe' || t === 'coffee_shop' || t === 'bakery' || t === 'tea_house')) {
    return 'cafe';
  }
  if (allTypes.some((t) => t.includes('restaurant') || t === 'bistro' || t === 'pub' || t === 'bar')) {
    return 'restaurant';
  }

  return 'restaurant';
}

export function normalizePlace(
  raw: RawPlaceResponse,
  requestedCategory?: CoreCategory,
  detailsLoaded = false
): NormalizedPlace | null {
  const id = raw.id?.trim();
  const lat = raw.location?.latitude;
  const lng = raw.location?.longitude;

  if (!id || typeof lat !== 'number' || typeof lng !== 'number') {
    return null;
  }

  const types = Array.isArray(raw.types) ? raw.types : [];
  const primaryType = raw.primaryType ?? types[0] ?? 'point_of_interest';
  const category = resolveCoreCategory(primaryType, types, requestedCategory);

  const photos: PlacePhotoInfo[] = Array.isArray(raw.photos)
    ? raw.photos
        .filter((p): p is { name: string; widthPx?: number; heightPx?: number; authorAttributions?: Array<{ displayName?: string; uri?: string }> } => Boolean(p?.name))
        .slice(0, 5)
        .map((p) => ({
          name: p.name,
          widthPx: p.widthPx,
          heightPx: p.heightPx,
          authorName: p.authorAttributions?.[0]?.displayName,
          authorUri: p.authorAttributions?.[0]?.uri,
        }))
    : [];

  const reviews: PlaceReviewInfo[] = Array.isArray(raw.reviews)
    ? raw.reviews.slice(0, 5).map((r, index) => ({
        id: r.name ?? `${id}-review-${index}`,
        authorName: r.authorAttribution?.displayName ?? 'Google Maps Reviewer',
        authorUri: r.authorAttribution?.uri,
        authorPhotoUri: r.authorAttribution?.photoUri,
        rating: typeof r.rating === 'number' ? r.rating : 0,
        relativeTime: r.relativePublishTimeDescription ?? '',
        text: r.text?.text ?? r.originalText?.text ?? '',
      }))
    : [];

  return {
    id,
    displayName: raw.displayName?.text ?? 'Unnamed Place',
    formattedAddress: raw.formattedAddress ?? 'Address unavailable',
    location: { lat, lng },
    primaryType,
    primaryTypeLabel:
      raw.primaryTypeDisplayName?.text ??
      primaryType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    types,
    category,
    rating: typeof raw.rating === 'number' ? raw.rating : null,
    userRatingCount: typeof raw.userRatingCount === 'number' ? raw.userRatingCount : null,
    priceLevel: raw.priceLevel ?? null,
    weekdayDescriptions: Array.isArray(raw.regularOpeningHours?.weekdayDescriptions)
      ? raw.regularOpeningHours.weekdayDescriptions
      : [],
    openNow:
      typeof raw.regularOpeningHours?.openNow === 'boolean'
        ? raw.regularOpeningHours.openNow
        : null,
    photos,
    reviews,
    websiteUri: raw.websiteUri,
    internationalPhoneNumber: raw.internationalPhoneNumber,
    googleMapsUri: raw.googleMapsUri,
    detailsLoaded,
  };
}

export function formatPriceLevel(priceLevel: string | null | undefined): string {
  switch (priceLevel) {
    case 'PRICE_LEVEL_FREE':
      return 'Free';
    case 'PRICE_LEVEL_INEXPENSIVE':
      return '£';
    case 'PRICE_LEVEL_MODERATE':
      return '££';
    case 'PRICE_LEVEL_EXPENSIVE':
      return '£££';
    case 'PRICE_LEVEL_VERY_EXPENSIVE':
      return '££££';
    default:
      return '—';
  }
}

export function formatPriceLevelLabel(priceLevel: string | null | undefined): string {
  switch (priceLevel) {
    case 'PRICE_LEVEL_FREE':
      return 'Free';
    case 'PRICE_LEVEL_INEXPENSIVE':
      return '£ · Inexpensive';
    case 'PRICE_LEVEL_MODERATE':
      return '££ · Moderate';
    case 'PRICE_LEVEL_EXPENSIVE':
      return '£££ · Expensive';
    case 'PRICE_LEVEL_VERY_EXPENSIVE':
      return '££££ · Very Expensive';
    default:
      return 'Not listed';
  }
}

/**
 * Safely reads today's hours from regularOpeningHours.weekdayDescriptions
 * (Monday-first array: [0] = Monday ... [6] = Sunday) without calling beta-only Place.isOpen().
 */
export function getTodayHours(weekdayDescriptions: string[]): string {
  if (!weekdayDescriptions || weekdayDescriptions.length === 0) {
    return 'Hours not listed';
  }
  const jsDay = new Date().getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const mondayFirstIndex = (jsDay + 6) % 7;
  return weekdayDescriptions[mondayFirstIndex] ?? weekdayDescriptions[0] ?? 'Hours not listed';
}

export function formatCoords(lat: number, lng: number): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      sinLng *
      sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
