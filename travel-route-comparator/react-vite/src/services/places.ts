import {
  ATTRIBUTION_IDS,
  DENVER_BOULDER_BOUNDS,
  SEED_DESTINATION_QUERY,
  SEED_ORIGIN_QUERY,
} from '../constants/maps';
import type { PlaceEndpoint } from '../types/routing';

export async function searchEndpointByText(
  PlaceClass: typeof google.maps.places.Place,
  textQuery: string,
): Promise<PlaceEndpoint> {
  const { places } = await PlaceClass.searchByText({
    textQuery,
    fields: ['id', 'displayName', 'formattedAddress', 'location'],
    locationBias: DENVER_BOULDER_BOUNDS,
    language: 'en',
    region: 'US',
    maxResultCount: 1,
    internalUsageAttributionIds: ATTRIBUTION_IDS,
  });

  const place = places?.[0];
  if (!place || !place.location) {
    throw new Error(`Could not resolve location for "${textQuery}".`);
  }

  return {
    id: place.id,
    name: place.displayName ?? textQuery,
    address: place.formattedAddress ?? textQuery,
    location: {
      lat: place.location.lat(),
      lng: place.location.lng(),
    },
  };
}

export async function resolveSeededEndpoints(
  PlaceClass: typeof google.maps.places.Place,
): Promise<{ origin: PlaceEndpoint; destination: PlaceEndpoint }> {
  const [origin, destination] = await Promise.all([
    searchEndpointByText(PlaceClass, SEED_ORIGIN_QUERY),
    searchEndpointByText(PlaceClass, SEED_DESTINATION_QUERY),
  ]);
  return { origin, destination };
}
