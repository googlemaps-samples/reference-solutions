import { CATEGORY_META } from '../constants/london';
import type {
  NormalizedPlace,
  PlaceCategory,
  PlaceReviewData,
} from '../types/neighborhood';

export function formatPriceLevel(
  priceLevel: google.maps.places.PriceLevelString | null | undefined,
): { symbol: string; label: string } | null {
  switch (priceLevel) {
    case 'FREE':
      return { symbol: 'Free', label: 'Free entry' };
    case 'INEXPENSIVE':
      return { symbol: '£', label: 'Inexpensive' };
    case 'MODERATE':
      return { symbol: '££', label: 'Moderate' };
    case 'EXPENSIVE':
      return { symbol: '£££', label: 'Expensive' };
    case 'VERY_EXPENSIVE':
      return { symbol: '££££', label: 'Very Expensive' };
    default:
      return null;
  }
}

/**
 * Extracts today's hours safely from regularOpeningHours.weekdayDescriptions
 * so we remain 100% compatible with the weekly Maps JS API channel
 * (avoiding beta-only Place.prototype.isOpen()).
 */
export function getTodayOpeningHours(
  weekdayDescriptions: string[] | undefined | null,
): string | null {
  if (!weekdayDescriptions || weekdayDescriptions.length === 0) {
    return null;
  }
  const mondayFirstIndex = (new Date().getDay() + 6) % 7;
  const line = weekdayDescriptions[mondayFirstIndex];
  if (!line) {
    return weekdayDescriptions[0] ?? null;
  }
  const colonIdx = line.indexOf(':');
  return colonIdx >= 0 ? line.slice(colonIdx + 1).trim() : line;
}

export function getTodayWeekdayIndex(): number {
  return (new Date().getDay() + 6) % 7;
}

export function classifyPlaceCategory(
  primaryType: string | null | undefined,
  types: string[] | undefined,
  fallback?: PlaceCategory,
): PlaceCategory {
  if (fallback) {
    return fallback;
  }
  const all = [primaryType ?? '', ...(types ?? [])].map((t) =>
    t.toLowerCase(),
  );
  if (all.some((t) => t === 'museum' || t.includes('art_gallery'))) {
    return 'museum';
  }
  if (all.some((t) => t === 'park' || t === 'garden' || t === 'botanical_garden')) {
    return 'park';
  }
  if (all.some((t) => t === 'cafe' || t === 'coffee_shop' || t === 'bakery')) {
    return 'cafe';
  }
  if (
    all.some(
      (t) =>
        t === 'restaurant' ||
        t.endsWith('_restaurant') ||
        t === 'bistro' ||
        t === 'pub',
    )
  ) {
    return 'restaurant';
  }
  return 'restaurant';
}

export function extractReviews(
  reviews: google.maps.places.Review[] | undefined,
): PlaceReviewData[] {
  if (!reviews || reviews.length === 0) {
    return [];
  }
  return reviews.slice(0, 5).map((rev, idx) => ({
    id: `${rev.authorAttribution?.displayName ?? 'visitor'}-${idx}`,
    authorName: rev.authorAttribution?.displayName ?? 'Local Visitor',
    authorUri: rev.authorAttribution?.uri ?? null,
    rating: rev.rating ?? null,
    relativeTime: rev.relativePublishTimeDescription ?? null,
    text: rev.text ?? rev.originalText ?? null,
  }));
}

export function normalizePlace(
  place: google.maps.places.Place,
  forcedCategory?: PlaceCategory,
  detailsLoaded = false,
): NormalizedPlace | null {
  const loc = place.location;
  if (!loc || !place.id) {
    return null;
  }
  const position: google.maps.LatLngLiteral = {
    lat: typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat),
    lng: typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng),
  };
  const category = classifyPlaceCategory(
    place.primaryType,
    place.types,
    forcedCategory,
  );
  const weekdayDescriptions =
    place.regularOpeningHours?.weekdayDescriptions ?? [];
  const firstPhoto = place.photos?.[0];
  let photoUrl: string | null = null;
  let photoAttribution: string | null = null;
  if (firstPhoto) {
    try {
      photoUrl = firstPhoto.getURI({ maxWidth: 640 });
      photoAttribution =
        firstPhoto.authorAttributions?.[0]?.displayName ?? null;
    } catch {
      photoUrl = null;
    }
  }

  return {
    id: place.id,
    displayName: place.displayName ?? 'Unnamed Place',
    formattedAddress: place.formattedAddress ?? 'Central London, UK',
    position,
    category,
    primaryType: place.primaryType ?? null,
    primaryTypeLabel:
      place.primaryTypeDisplayName ?? CATEGORY_META[category].singularLabel,
    rating: place.rating ?? null,
    userRatingCount: place.userRatingCount ?? null,
    priceLevel: place.priceLevel ?? null,
    weekdayDescriptions,
    todayHours: getTodayOpeningHours(weekdayDescriptions),
    photoUrl,
    photoAttribution,
    googleMapsURI: place.googleMapsURI ?? null,
    websiteURI: place.websiteURI ?? null,
    internationalPhoneNumber: place.internationalPhoneNumber ?? null,
    editorialSummary: place.editorialSummary ?? null,
    reviews: extractReviews(place.reviews),
    detailsLoaded,
    placeInstance: place,
  };
}

export function formatDistanceFromCenter(
  from: google.maps.LatLngLiteral,
  to: google.maps.LatLngLiteral,
): string {
  const R = 6371000;
  const dLat = ((to.lat - from.lat) * Math.PI) / 180;
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((from.lat * Math.PI) / 180) *
      Math.cos((to.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const meters = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}
