import { CORE_CATEGORIES, getTodayHoursFromWeekdayDescriptions } from '../constants/neighborhoods';
import type {
  CorePlaceCategory,
  DiscoveredPlace,
  PlacePhotoItem,
  PlaceReviewItem,
} from '../types/places';

export const SEARCH_PLACE_FIELDS: string[] = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'primaryType',
  'primaryTypeDisplayName',
  'types',
  'rating',
  'userRatingCount',
  'priceLevel',
  'regularOpeningHours',
  'photos',
  'googleMapsURI',
];

export const DETAIL_PLACE_FIELDS: string[] = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'primaryType',
  'primaryTypeDisplayName',
  'types',
  'rating',
  'userRatingCount',
  'priceLevel',
  'regularOpeningHours',
  'reviews',
  'photos',
  'websiteURI',
  'internationalPhoneNumber',
  'googleMapsURI',
];

export function resolveCategory(
  primaryType?: string | null,
  types?: string[] | null,
  fallback?: CorePlaceCategory,
): CorePlaceCategory {
  if (primaryType && CORE_CATEGORIES.includes(primaryType as CorePlaceCategory)) {
    return primaryType as CorePlaceCategory;
  }
  const typeList = types ?? [];
  if (typeList.includes('museum') || primaryType?.includes('museum') || primaryType === 'art_gallery') {
    return 'museum';
  }
  if (typeList.includes('park') || primaryType?.includes('park') || primaryType === 'garden') {
    return 'park';
  }
  if (
    typeList.includes('cafe') ||
    typeList.includes('coffee_shop') ||
    primaryType === 'cafe' ||
    primaryType === 'coffee_shop' ||
    primaryType === 'bakery'
  ) {
    return 'cafe';
  }
  if (typeList.includes('restaurant') || primaryType?.includes('restaurant')) {
    return 'restaurant';
  }
  return fallback ?? 'restaurant';
}

export function mapSdkPlaceToDiscoveredPlace(
  sdkPlace: google.maps.places.Place,
  options: {
    fallbackCategory?: CorePlaceCategory;
    detailsLoaded?: boolean;
  } = {},
): DiscoveredPlace | null {
  if (!sdkPlace.location) {
    return null;
  }

  const lat = sdkPlace.location.lat();
  const lng = sdkPlace.location.lng();
  const primaryType = sdkPlace.primaryType ?? '';
  const types = sdkPlace.types ?? [];
  const category = resolveCategory(primaryType, types, options.fallbackCategory);

  const weekdayDescriptions = sdkPlace.regularOpeningHours?.weekdayDescriptions ?? undefined;
  const todayHours = getTodayHoursFromWeekdayDescriptions(weekdayDescriptions);

  const photos: PlacePhotoItem[] | undefined = sdkPlace.photos?.slice(0, 4).map((photo) => {
    const firstAttribution = photo.authorAttributions?.[0];
    return {
      uri: photo.getURI({ maxWidth: 640, maxHeight: 420 }),
      authorName: firstAttribution?.displayName ?? undefined,
      authorUri: firstAttribution?.uri ?? undefined,
    };
  });

  const reviews: PlaceReviewItem[] | undefined = sdkPlace.reviews?.slice(0, 5).map((rev) => ({
    authorName: rev.authorAttribution?.displayName ?? 'Google Maps Reviewer',
    authorUri: rev.authorAttribution?.uri ?? undefined,
    authorPhotoUri: rev.authorAttribution?.photoURI ?? undefined,
    rating: rev.rating ?? 0,
    text: rev.text ?? '',
    relativePublishTimeDescription: rev.relativePublishTimeDescription ?? '',
  }));

  return {
    id: sdkPlace.id,
    displayName: sdkPlace.displayName ?? 'Unnamed Place',
    formattedAddress: sdkPlace.formattedAddress ?? 'Central London, UK',
    location: { lat, lng },
    category,
    primaryType,
    primaryTypeDisplayName: sdkPlace.primaryTypeDisplayName ?? category,
    types,
    rating: sdkPlace.rating ?? undefined,
    userRatingCount: sdkPlace.userRatingCount ?? undefined,
    priceLevel: sdkPlace.priceLevel ?? undefined,
    weekdayDescriptions,
    todayHours,
    reviews,
    photos,
    websiteURI: sdkPlace.websiteURI ?? undefined,
    internationalPhoneNumber: sdkPlace.internationalPhoneNumber ?? undefined,
    googleMapsURI: sdkPlace.googleMapsURI ?? undefined,
    detailsLoaded: Boolean(options.detailsLoaded),
  };
}
