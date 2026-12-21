import type {
  ComputedRouteSummary,
  DiscoveryCategory,
  LatLngLiteral,
  PlaceItem,
  TimeZoneData,
  TravelMode,
} from './types';

interface RawRestPlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  rating?: number;
  userRatingCount?: number;
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  photos?: Array<{ name?: string }>;
  primaryTypeDisplayName?: { text?: string };
  priceLevel?: string;
  googleMapsUri?: string;
  utcOffsetMinutes?: number;
}

function normalizeRestPlace(
  raw: RawRestPlace,
  category: DiscoveryCategory | 'destination',
): PlaceItem | null {
  const id = raw.id;
  const lat = raw.location?.latitude;
  const lng = raw.location?.longitude;
  if (!id || typeof lat !== 'number' || typeof lng !== 'number') {
    return null;
  }

  const photoName = raw.photos?.[0]?.name;
  const photoUrl = photoName
    ? `/api/places/photo?name=${encodeURIComponent(photoName)}&maxWidthPx=560`
    : null;

  return {
    id,
    name: raw.displayName?.text || 'Unnamed Place',
    address: raw.formattedAddress || '',
    location: { lat, lng },
    rating: typeof raw.rating === 'number' ? raw.rating : null,
    userRatingCount: typeof raw.userRatingCount === 'number' ? raw.userRatingCount : null,
    primaryType: raw.primaryTypeDisplayName?.text || categoryLabel(category),
    priceLevel: typeof raw.priceLevel === 'string' ? raw.priceLevel : null,
    weekdayDescriptions: Array.isArray(raw.regularOpeningHours?.weekdayDescriptions)
      ? raw.regularOpeningHours.weekdayDescriptions
      : [],
    photoUrl,
    googleMapsUri: raw.googleMapsUri || null,
    utcOffsetMinutes: typeof raw.utcOffsetMinutes === 'number' ? raw.utcOffsetMinutes : null,
    category,
  };
}

function normalizeSdkPlace(
  place: google.maps.places.Place,
  category: DiscoveryCategory | 'destination',
): PlaceItem | null {
  const loc = place.location;
  if (!place.id || !loc) return null;

  let photoUrl: string | null = null;
  try {
    const firstPhoto = place.photos?.[0];
    if (firstPhoto) {
      photoUrl = firstPhoto.getURI({ maxWidth: 560 });
    }
  } catch {
    photoUrl = null;
  }

  return {
    id: place.id,
    name: place.displayName || 'Unnamed Place',
    address: place.formattedAddress || '',
    location: { lat: loc.lat(), lng: loc.lng() },
    rating: typeof place.rating === 'number' ? place.rating : null,
    userRatingCount: typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
    primaryType: place.primaryTypeDisplayName || categoryLabel(category),
    priceLevel: place.priceLevel ? String(place.priceLevel) : null,
    weekdayDescriptions: place.regularOpeningHours?.weekdayDescriptions ?? [],
    photoUrl,
    googleMapsUri: place.googleMapsURI || null,
    utcOffsetMinutes: typeof place.utcOffsetMinutes === 'number' ? place.utcOffsetMinutes : null,
    category,
  };
}

function categoryLabel(category: DiscoveryCategory | 'destination'): string {
  switch (category) {
    case 'attractions':
      return 'Attraction';
    case 'restaurants':
      return 'Restaurant';
    case 'hotels':
      return 'Hotel';
    default:
      return 'Landmark';
  }
}

function buildSearchQuery(destinationName: string, category: DiscoveryCategory): string {
  switch (category) {
    case 'attractions':
      return `top tourist attractions in ${destinationName}`;
    case 'restaurants':
      return `top rated restaurants in ${destinationName}`;
    case 'hotels':
      return `best hotels in ${destinationName}`;
  }
}

export async function fetchDiscoveryPlaces(params: {
  destinationName: string;
  center: LatLngLiteral;
  category: DiscoveryCategory;
  preferNearby?: boolean;
  placesLib?: google.maps.PlacesLibrary;
}): Promise<{ places: PlaceItem[]; error?: string }> {
  const { destinationName, center, category, preferNearby, placesLib } = params;

  // 1. Try Next.js BFF Route Handler first (Nearby for hotels/nearby mode, Text Search otherwise)
  try {
    if (preferNearby || category === 'hotels') {
      const includedTypes =
        category === 'hotels'
          ? ['hotel', 'lodging']
          : category === 'restaurants'
            ? ['restaurant']
            : ['tourist_attraction'];

      const nearbyRes = await fetch('/api/places/nearby', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat: center.lat,
          lng: center.lng,
          radius: 6500,
          includedTypes,
          maxResultCount: 10,
          rankPreference: 'POPULARITY',
        }),
      });

      if (nearbyRes.ok) {
        const json = (await nearbyRes.json()) as { places?: RawRestPlace[] };
        const parsed = (json.places || [])
          .map((item) => normalizeRestPlace(item, category))
          .filter((item): item is PlaceItem => item !== null);
        if (parsed.length > 0) {
          return { places: parsed };
        }
      }
    }

    const textQuery = buildSearchQuery(destinationName, category);
    const searchRes = await fetch('/api/places/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        textQuery,
        pageSize: 10,
        locationBias: {
          circle: {
            center: { latitude: center.lat, longitude: center.lng },
            radius: 15000,
          },
        },
      }),
    });

    if (searchRes.ok) {
      const json = (await searchRes.json()) as { places?: RawRestPlace[] };
      const parsed = (json.places || [])
        .map((item) => normalizeRestPlace(item, category))
        .filter((item): item is PlaceItem => item !== null);
      return { places: parsed };
    }
  } catch {
    // Fall through to SDK fallback when available
  }

  // 2. Graceful fallback to Maps JS Places Library (supports HTTP-referrer-restricted browser keys)
  if (placesLib?.Place) {
    try {
      const fields = [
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
      ];

      if (preferNearby || category === 'hotels') {
        const includedTypes =
          category === 'hotels'
            ? ['hotel', 'lodging']
            : category === 'restaurants'
              ? ['restaurant']
              : ['tourist_attraction'];
        const nearby = await placesLib.Place.searchNearby({
          fields,
          locationRestriction: { center, radius: 6500 },
          includedTypes,
          maxResultCount: 10,
        });
        const normalized = (nearby.places || [])
          .map((p) => normalizeSdkPlace(p, category))
          .filter((p): p is PlaceItem => p !== null);
        if (normalized.length > 0) {
          return { places: normalized };
        }
      }

      const textRes = await placesLib.Place.searchByText({
        fields,
        textQuery: buildSearchQuery(destinationName, category),
        locationBias: { center, radius: 15000 },
        maxResultCount: 10,
      });
      const normalized = (textRes.places || [])
        .map((p) => normalizeSdkPlace(p, category))
        .filter((p): p is PlaceItem => p !== null);
      return { places: normalized };
    } catch (err) {
      return {
        places: [],
        error: err instanceof Error ? err.message : 'Unable to load places from Places API (New).',
      };
    }
  }

  return {
    places: [],
    error: 'Configure NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env.local to load live Places results.',
  };
}

export async function fetchDestinationTimeZone(params: {
  center: LatLngLiteral;
  placeId?: string;
  placesLib?: google.maps.PlacesLibrary;
}): Promise<TimeZoneData | null> {
  const { center, placeId, placesLib } = params;

  try {
    const res = await fetch(
      `/api/timezone?lat=${encodeURIComponent(center.lat)}&lng=${encodeURIComponent(center.lng)}`,
    );
    if (res.ok) {
      const data = (await res.json()) as {
        timeZoneId?: string;
        timeZoneName?: string;
        rawOffset?: number;
        dstOffset?: number;
        status?: string;
      };
      if (data.timeZoneId && typeof data.rawOffset === 'number') {
        return {
          timeZoneId: data.timeZoneId,
          timeZoneName: data.timeZoneName || data.timeZoneId,
          rawOffset: data.rawOffset,
          dstOffset: typeof data.dstOffset === 'number' ? data.dstOffset : 0,
          source: 'timezone-api',
        };
      }
    }
  } catch {
    // Fallback below
  }

  // Fallback to Place.utcOffsetMinutes via /api/places/details or Maps JS SDK
  if (placeId) {
    try {
      const detailsRes = await fetch(`/api/places/details?placeId=${encodeURIComponent(placeId)}`);
      if (detailsRes.ok) {
        const details = (await detailsRes.json()) as RawRestPlace;
        if (typeof details.utcOffsetMinutes === 'number') {
          return {
            timeZoneId: 'UTC',
            timeZoneName: 'Local Destination Time',
            rawOffset: details.utcOffsetMinutes * 60,
            dstOffset: 0,
            source: 'place-offset',
          };
        }
      }
    } catch {
      // Try SDK fallback
    }

    if (placesLib?.Place) {
      try {
        const p = new placesLib.Place({ id: placeId });
        await p.fetchFields({ fields: ['utcOffsetMinutes'] });
        if (typeof p.utcOffsetMinutes === 'number') {
          return {
            timeZoneId: 'UTC',
            timeZoneName: 'Local Destination Time',
            rawOffset: p.utcOffsetMinutes * 60,
            dstOffset: 0,
            source: 'place-offset',
          };
        }
      } catch {
        // Ignore
      }
    }
  }

  return null;
}

function parseIsoDurationSeconds(duration?: string | null): number {
  if (!duration) return 0;
  const match = /^(\d+(?:\.\d+)?)s$/.exec(duration.trim());
  return match ? Math.round(Number(match[1])) : 0;
}

export async function computeItineraryRoute(params: {
  stops: PlaceItem[];
  travelMode: TravelMode;
  optimizeWaypointOrder?: boolean;
  geometryLib?: google.maps.GeometryLibrary;
  routesLib?: google.maps.RoutesLibrary;
}): Promise<{ route: ComputedRouteSummary | null; error?: string }> {
  const { stops, travelMode, optimizeWaypointOrder = false, geometryLib, routesLib } = params;

  if (stops.length < 2) {
    return { route: null };
  }

  const origin = stops[0].location;
  const destination = stops[stops.length - 1].location;
  const intermediates = stops.slice(1, -1).map((s) => s.location);

  // 1. Primary BFF call to POST /api/routes/compute
  try {
    const res = await fetch('/api/routes/compute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin,
        destination,
        intermediates,
        travelMode,
        optimizeWaypointOrder: optimizeWaypointOrder && travelMode !== 'TRANSIT',
      }),
    });

    if (res.ok) {
      const json = (await res.json()) as {
        routes?: Array<{
          distanceMeters?: number;
          duration?: string;
          polyline?: { encodedPolyline?: string };
          optimizedIntermediateWaypointIndex?: number[];
          legs?: Array<{ distanceMeters?: number; duration?: string }>;
          viewport?: {
            low?: { latitude?: number; longitude?: number };
            high?: { latitude?: number; longitude?: number };
          };
        }>;
      };

      const first = json.routes?.[0];
      if (first) {
        const encoded = first.polyline?.encodedPolyline || null;
        let path: LatLngLiteral[] = [];
        if (encoded && geometryLib?.encoding) {
          path = geometryLib.encoding
            .decodePath(encoded)
            .map((pt) => ({ lat: pt.lat(), lng: pt.lng() }));
        } else {
          path = stops.map((s) => s.location);
        }

        const legs = (first.legs || []).map((leg) => ({
          distanceMeters: leg.distanceMeters ?? 0,
          durationSeconds: parseIsoDurationSeconds(leg.duration),
        }));

        const bounds =
          first.viewport?.low?.latitude !== undefined &&
          first.viewport?.low?.longitude !== undefined &&
          first.viewport?.high?.latitude !== undefined &&
          first.viewport?.high?.longitude !== undefined
            ? {
                south: first.viewport.low.latitude,
                west: first.viewport.low.longitude,
                north: first.viewport.high.latitude,
                east: first.viewport.high.longitude,
              }
            : undefined;

        return {
          route: {
            distanceMeters: first.distanceMeters ?? 0,
            durationSeconds: parseIsoDurationSeconds(first.duration),
            encodedPolyline: encoded,
            path,
            legs,
            optimizedIntermediateWaypointIndex: first.optimizedIntermediateWaypointIndex,
            bounds,
          },
        };
      }
    }
  } catch {
    // Fall back to Route.computeRoutes in browser SDK
  }

  // 2. Client SDK fallback via google.maps.routes.Route.computeRoutes
  if (routesLib?.Route) {
    try {
      const sdkMode =
        travelMode === 'WALK'
          ? 'WALKING'
          : travelMode === 'TRANSIT'
            ? 'TRANSIT'
            : 'DRIVING';

      const fields = ['path', 'distanceMeters', 'durationMillis', 'legs'];
      if (intermediates.length > 0 && travelMode !== 'TRANSIT' && optimizeWaypointOrder) {
        fields.push('optimizedIntermediateWaypointIndices');
      }

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin,
        destination,
        travelMode: sdkMode as google.maps.TravelMode,
        fields,
      };

      if (intermediates.length > 0 && travelMode !== 'TRANSIT') {
        request.intermediates = intermediates.map((loc) => ({ location: loc }));
        if (optimizeWaypointOrder) {
          request.optimizeWaypointOrder = true;
        }
      }

      const { routes } = await routesLib.Route.computeRoutes(request);
      const first = routes?.[0];
      if (first) {
        const path = (first.path || []).map((pt) => ({
          lat: typeof pt.lat === 'function' ? (pt as unknown as google.maps.LatLng).lat() : pt.lat,
          lng: typeof pt.lng === 'function' ? (pt as unknown as google.maps.LatLng).lng() : pt.lng,
        }));
        const legs = (first.legs || []).map((leg) => ({
          distanceMeters: leg.distanceMeters ?? 0,
          durationSeconds: Math.round((leg.durationMillis ?? 0) / 1000),
        }));

        return {
          route: {
            distanceMeters: first.distanceMeters ?? 0,
            durationSeconds: Math.round((first.durationMillis ?? 0) / 1000),
            encodedPolyline: null,
            path: path.length > 0 ? path : stops.map((s) => s.location),
            legs,
            optimizedIntermediateWaypointIndex:
              first.optimizedIntermediateWaypointIndices ?? undefined,
          },
        };
      }
    } catch (err) {
      return {
        route: null,
        error: err instanceof Error ? err.message : 'Unable to compute route.',
      };
    }
  }

  return { route: null, error: 'Route calculation unavailable without an API key.' };
}
