import type { BranchLocation, BranchType, ServiceTag } from '../types/locator';
import { INITIAL_MAP_CENTER, NYC_LOCATION_BIAS } from '../types/locator';

const PLACE_SEARCH_FIELDS: string[] = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'types',
  'primaryType',
  'rating',
  'userRatingCount',
  'regularOpeningHours',
  'businessStatus',
];

function hashPlaceId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function classifyBranchType(
  place: google.maps.places.Place,
  queryHint: BranchType,
): BranchType {
  const primary = (place.primaryType ?? '').toLowerCase();
  const types = (place.types ?? []).map((t) => t.toLowerCase());
  const name = (place.displayName ?? '').toLowerCase();

  if (
    primary === 'atm' ||
    types.includes('atm') ||
    name.includes('atm') ||
    (primary === 'bank' && queryHint === 'atm')
  ) {
    return 'atm';
  }

  if (
    primary === 'coffee_shop' ||
    primary === 'cafe' ||
    types.includes('coffee_shop') ||
    types.includes('cafe') ||
    name.includes('espresso') ||
    name.includes('coffee') ||
    name.includes('kiosk') ||
    queryHint === 'kiosk'
  ) {
    return 'kiosk';
  }

  return queryHint === 'atm' ? 'atm' : 'flagship';
}

function deriveServiceTags(
  placeId: string,
  branchType: BranchType,
  weekdayDescriptions: string[],
): ServiceTag[] {
  const tags = new Set<ServiceTag>();
  const hash = hashPlaceId(placeId);
  const has24hLiveHours = weekdayDescriptions.some((line) =>
    line.toLowerCase().includes('open 24 hours'),
  );

  if (branchType === 'flagship') {
    tags.add('pickup');
    if (hash % 2 === 0) {
      tags.add('coffee');
    }
    if (hash % 5 === 0) {
      tags.add('cash');
    }
    if (has24hLiveHours) {
      tags.add('open24');
    }
  } else if (branchType === 'kiosk') {
    tags.add('coffee');
    if (hash % 3 !== 0) {
      tags.add('pickup');
    }
    if (has24hLiveHours) {
      tags.add('open24');
    }
  } else {
    tags.add('cash');
    tags.add('open24');
  }

  return Array.from(tags);
}

function toLatLngLiteral(
  location: google.maps.LatLng,
): google.maps.LatLngLiteral {
  return {
    lat: location.lat(),
    lng: location.lng(),
  };
}

export async function fetchLiveNycBranches(
  PlaceClass: typeof google.maps.places.Place,
): Promise<BranchLocation[]> {
  const queries: Array<{ textQuery: string; hint: BranchType; maxResultCount: number }> = [
    {
      textQuery: 'flagship retail store in Manhattan, New York',
      hint: 'flagship',
      maxResultCount: 14,
    },
    {
      textQuery: 'espresso coffee kiosk in Manhattan, New York',
      hint: 'kiosk',
      maxResultCount: 14,
    },
    {
      textQuery: '24 hour ATM in Manhattan, New York',
      hint: 'atm',
      maxResultCount: 14,
    },
  ];

  const settled = await Promise.allSettled(
    queries.map(async (q) => {
      const response = await PlaceClass.searchByText({
        textQuery: q.textQuery,
        fields: PLACE_SEARCH_FIELDS,
        locationBias: NYC_LOCATION_BIAS,
        language: 'en-US',
        region: 'us',
        maxResultCount: q.maxResultCount,
      });
      return { hint: q.hint, places: response.places ?? [] };
    }),
  );

  const byId = new Map<string, BranchLocation>();
  const errors: unknown[] = [];

  for (const result of settled) {
    if (result.status === 'rejected') {
      errors.push(result.reason);
      continue;
    }

    const { hint, places } = result.value;
    for (const place of places) {
      if (!place.id || !place.location || !place.displayName) {
        continue;
      }
      if (place.businessStatus === 'CLOSED_PERMANENTLY') {
        continue;
      }
      if (byId.has(place.id)) {
        continue;
      }

      const branchType = classifyBranchType(place, hint);
      const weekdayDescriptions =
        place.regularOpeningHours?.weekdayDescriptions ?? [];

      byId.set(place.id, {
        id: place.id,
        name: place.displayName,
        address: place.formattedAddress ?? 'New York, NY',
        location: toLatLngLiteral(place.location),
        branchType,
        services: deriveServiceTags(place.id, branchType, weekdayDescriptions),
        rating: typeof place.rating === 'number' ? place.rating : null,
        userRatingCount:
          typeof place.userRatingCount === 'number'
            ? place.userRatingCount
            : null,
        weekdayDescriptions,
        primaryType: place.primaryType ?? null,
        businessStatus: place.businessStatus ?? null,
      });
    }
  }

  if (byId.size === 0 && errors.length > 0) {
    const firstError = errors[0];
    throw firstError instanceof Error
      ? firstError
      : new Error('Unable to load live NYC branch locations from Places API (New).');
  }

  // Sort deterministically by proximity to Midtown NYC center for stable initial display
  return Array.from(byId.values()).sort((a, b) => {
    const distA =
      (a.location.lat - INITIAL_MAP_CENTER.lat) ** 2 +
      (a.location.lng - INITIAL_MAP_CENTER.lng) ** 2;
    const distB =
      (b.location.lat - INITIAL_MAP_CENTER.lat) ** 2 +
      (b.location.lng - INITIAL_MAP_CENTER.lng) ** 2;
    return distA - distB;
  });
}
