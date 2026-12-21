import { GMP_ATTRIBUTION_ID } from '../data/presets';
import type { DiscoveryCategory, LatLngLiteral, PlaceItem } from '../types/itinerary';

const PLACE_DISCOVERY_FIELDS = [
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
  'utcOffsetMinutes'
];

export function serializePlace(
  place: google.maps.places.Place,
  category?: DiscoveryCategory
): PlaceItem | null {
  if (!place.location) {
    return null;
  }

  const firstPhoto = place.photos?.[0] ?? null;
  let photoUrl: string | null = null;
  let photoAttribution = null;

  if (firstPhoto) {
    try {
      photoUrl = firstPhoto.getURI({ maxWidth: 480, maxHeight: 320 });
      const attr = firstPhoto.authorAttributions?.[0];
      if (attr?.displayName) {
        photoAttribution = {
          displayName: attr.displayName,
          uri: attr.uri ?? null
        };
      }
    } catch {
      photoUrl = null;
    }
  }

  return {
    id: place.id,
    displayName: place.displayName ?? 'Unnamed Place',
    formattedAddress: place.formattedAddress ?? '',
    location: {
      lat: place.location.lat(),
      lng: place.location.lng()
    },
    rating: typeof place.rating === 'number' ? place.rating : null,
    userRatingCount:
      typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
    weekdayDescriptions: place.regularOpeningHours?.weekdayDescriptions ?? [],
    primaryTypeDisplayName: place.primaryTypeDisplayName ?? null,
    priceLevel: place.priceLevel ? String(place.priceLevel) : null,
    photoUrl,
    photoAttribution,
    googleMapsUri: place.googleMapsURI ?? null,
    utcOffsetMinutes:
      typeof place.utcOffsetMinutes === 'number' ? place.utcOffsetMinutes : null,
    category
  };
}

export async function searchPlacesForCategory(
  category: DiscoveryCategory,
  destinationName: string,
  center: LatLngLiteral
): Promise<PlaceItem[]> {
  const placesLib = (await google.maps.importLibrary(
    'places'
  )) as google.maps.PlacesLibrary;
  const { Place, SearchNearbyRankPreference } = placesLib;

  let rawPlaces: google.maps.places.Place[] = [];

  if (category === 'attractions') {
    const query =
      destinationName.toLowerCase() === 'tokyo'
        ? 'top tourist attractions in Tokyo'
        : `top tourist attractions in ${destinationName}`;

    const response = await Place.searchByText({
      textQuery: query,
      fields: PLACE_DISCOVERY_FIELDS,
      locationBias: { center, radius: 18000 },
      maxResultCount: 10,
      language: 'en',
      internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
    });
    rawPlaces = response.places ?? [];
  } else if (category === 'restaurants') {
    try {
      const nearby = await Place.searchNearby({
        fields: PLACE_DISCOVERY_FIELDS,
        locationRestriction: { center, radius: 8000 },
        includedPrimaryTypes: ['restaurant'],
        maxResultCount: 10,
        rankPreference: SearchNearbyRankPreference.POPULARITY,
        language: 'en',
        internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
      });
      rawPlaces = nearby.places ?? [];
    } catch {
      rawPlaces = [];
    }

    if (rawPlaces.length < 3) {
      const fallback = await Place.searchByText({
        textQuery: `top rated restaurants in ${destinationName}`,
        fields: PLACE_DISCOVERY_FIELDS,
        locationBias: { center, radius: 15000 },
        maxResultCount: 10,
        language: 'en',
        internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
      });
      rawPlaces = fallback.places ?? [];
    }
  } else {
    try {
      const nearby = await Place.searchNearby({
        fields: PLACE_DISCOVERY_FIELDS,
        locationRestriction: { center, radius: 10000 },
        includedPrimaryTypes: ['hotel', 'lodging'],
        maxResultCount: 10,
        rankPreference: SearchNearbyRankPreference.POPULARITY,
        language: 'en',
        internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
      });
      rawPlaces = nearby.places ?? [];
    } catch {
      rawPlaces = [];
    }

    if (rawPlaces.length < 3) {
      const fallback = await Place.searchByText({
        textQuery: `top hotels in ${destinationName}`,
        fields: PLACE_DISCOVERY_FIELDS,
        locationBias: { center, radius: 15000 },
        maxResultCount: 10,
        language: 'en',
        internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
      });
      rawPlaces = fallback.places ?? [];
    }
  }

  return rawPlaces
    .map((p) => serializePlace(p, category))
    .filter((item): item is PlaceItem => item !== null);
}

export function getTodayHoursLine(weekdayDescriptions: string[]): string | null {
  if (!weekdayDescriptions.length) {
    return null;
  }
  const dayNames = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday'
  ];
  const todayName = dayNames[new Date().getDay()];
  const match = weekdayDescriptions.find((line) => line.startsWith(todayName));
  return match ?? weekdayDescriptions[0];
}

export function formatPriceLevel(priceLevel: string | null): string | null {
  switch (priceLevel) {
    case 'FREE':
      return 'Free';
    case 'INEXPENSIVE':
      return '$';
    case 'MODERATE':
      return '$$';
    case 'EXPENSIVE':
      return '$$$';
    case 'VERY_EXPENSIVE':
      return '$$$$';
    default:
      return null;
  }
}
