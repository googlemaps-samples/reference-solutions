export function getServerMapsApiKey(): string {
  const serverKey = process.env['GOOGLE_MAPS_API_KEY']?.trim();
  if (serverKey) return serverKey;
  const publicKey = process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']?.trim();
  if (publicKey) return publicKey;
  return '';
}

export const PLACES_SEARCH_FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.regularOpeningHours,places.photos,places.primaryTypeDisplayName,places.priceLevel,places.googleMapsUri';

export const PLACE_DETAILS_FIELD_MASK =
  'id,displayName,formattedAddress,location,viewport,rating,userRatingCount,regularOpeningHours,photos,primaryTypeDisplayName,googleMapsUri,utcOffsetMinutes';

export const ROUTES_COMPUTE_FIELD_MASK =
  'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.optimizedIntermediateWaypointIndex,routes.legs.distanceMeters,routes.legs.duration,routes.legs.startLocation,routes.legs.endLocation,routes.viewport';
