import { ATTRIBUTION_IDS } from '../constants/maps';
import type { DiscoveryCategory, LatLngPoint, PlaceCardItem } from '../types/itinerary';

export const PLACE_DISCOVERY_FIELDS: string[] = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'rating',
  'userRatingCount',
  'regularOpeningHours',
  'photos',
  'primaryTypeDisplayName',
  'priceLevel',
  'googleMapsURI',
  'utcOffsetMinutes',
];

export function formatPriceLevel(priceLevel: string | null | undefined): string | null {
  switch (priceLevel) {
    case 'Free':
    case 'FREE':
      return 'Free';
    case 'Inexpensive':
    case 'INEXPENSIVE':
      return '$';
    case 'Moderate':
    case 'MODERATE':
      return '$$';
    case 'Expensive':
    case 'EXPENSIVE':
      return '$$$';
    case 'Very Expensive':
    case 'VERY_EXPENSIVE':
      return '$$$$';
    default:
      return null;
  }
}

export function placeToCardItem(
  place: google.maps.places.Place,
  categoryHint: DiscoveryCategory,
): PlaceCardItem | null {
  const loc = place.location;
  if (!loc) return null;

  const firstPhoto = place.photos?.[0];
  let photoUri: string | null = null;
  if (firstPhoto) {
    try {
      photoUri = firstPhoto.getURI({ maxWidth: 480, maxHeight: 320 });
    } catch {
      photoUri = null;
    }
  }

  const photoAttributions =
    firstPhoto?.authorAttributions?.slice(0, 2).map((attr) => ({
      displayName: attr.displayName,
      uri: attr.uri ?? null,
    })) ?? [];

  return {
    id: place.id,
    displayName: place.displayName ?? 'Unnamed Place',
    formattedAddress: place.formattedAddress ?? '',
    location: {
      lat: loc.lat(),
      lng: loc.lng(),
    },
    rating: place.rating ?? null,
    userRatingCount: place.userRatingCount ?? null,
    weekdayDescriptions: place.regularOpeningHours?.weekdayDescriptions ?? [],
    photoUri,
    photoAttributions,
    primaryTypeDisplayName: place.primaryTypeDisplayName ?? null,
    priceLevel: formatPriceLevel(place.priceLevel ?? null),
    googleMapsURI: place.googleMapsURI ?? null,
    utcOffsetMinutes: place.utcOffsetMinutes ?? null,
    categoryHint,
  };
}

export async function discoverPlacesByCategory(
  PlaceClass: typeof google.maps.places.Place,
  params: {
    cityName: string;
    center: LatLngPoint;
    category: DiscoveryCategory;
    maxResultCount?: number;
  },
): Promise<PlaceCardItem[]> {
  const { cityName, center, category, maxResultCount = 10 } = params;

  if (category === 'hotels') {
    const nearbyReq: google.maps.places.SearchNearbyRequest = {
      fields: PLACE_DISCOVERY_FIELDS,
      locationRestriction: {
        center,
        radius: 9000,
      },
      includedPrimaryTypes: ['hotel', 'lodging'],
      maxResultCount,
      rankPreference: 'POPULARITY',
      language: 'en',
      internalUsageAttributionIds: ATTRIBUTION_IDS,
    };

    try {
      const { places } = await PlaceClass.searchNearby(nearbyReq);
      const mapped = places
        .map((p) => placeToCardItem(p, 'hotels'))
        .filter((item): item is PlaceCardItem => item !== null);
      if (mapped.length > 0) {
        return mapped;
      }
    } catch {
      // Fallback to text search if nearby search returns an empty or restricted response
    }

    const fallbackTextReq: google.maps.places.SearchByTextRequest = {
      textQuery: `top rated hotels in ${cityName}`,
      fields: PLACE_DISCOVERY_FIELDS,
      locationBias: {
        center,
        radius: 15000,
      },
      maxResultCount,
      language: 'en',
      internalUsageAttributionIds: ATTRIBUTION_IDS,
    };
    const { places } = await PlaceClass.searchByText(fallbackTextReq);
    return places
      .map((p) => placeToCardItem(p, 'hotels'))
      .filter((item): item is PlaceCardItem => item !== null);
  }

  const query =
    category === 'restaurants'
      ? `top rated restaurants in ${cityName}`
      : `top tourist attractions in ${cityName}`;

  const textReq: google.maps.places.SearchByTextRequest = {
    textQuery: query,
    fields: PLACE_DISCOVERY_FIELDS,
    locationBias: {
      center,
      radius: 16000,
    },
    maxResultCount,
    language: 'en',
    internalUsageAttributionIds: ATTRIBUTION_IDS,
  };

  const { places } = await PlaceClass.searchByText(textReq);
  return places
    .map((p) => placeToCardItem(p, category))
    .filter((item): item is PlaceCardItem => item !== null);
}
