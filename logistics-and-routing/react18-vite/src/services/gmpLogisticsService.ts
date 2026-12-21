import { DALLAS_CENTER, SEED_SEARCH_QUERY } from '../data/dallasFleetData';
import type {
  DispatchLegSummary,
  DispatchRouteSummary,
  LatLngPoint,
  LogisticsHub,
  MatrixEntry,
  SnappedRoadTrace,
} from '../types/logistics';
import { parseGoogleDurationSeconds } from '../utils/formatters';

const SOLUTION_ID = 'gmp_git_agentsamples_v1.0.0';

interface RoadsApiSnappedPoint {
  location: {
    latitude: number;
    longitude: number;
  };
  originalIndex?: number;
  placeId: string;
}

interface RoadsApiResponse {
  snappedPoints?: RoadsApiSnappedPoint[];
  warningMessage?: string;
  error?: { message?: string } | string;
}

function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export async function snapVehicleTraceToRoads(
  vehicleId: string,
  rawBreadcrumbs: LatLngPoint[],
  geometryLib: google.maps.GeometryLibrary | null
): Promise<SnappedRoadTrace> {
  const response = await fetch('/api/roads/snap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      path: rawBreadcrumbs,
      interpolate: true,
    }),
  });

  const payload = (await response.json()) as RoadsApiResponse;
  if (!response.ok) {
    const errorMsg =
      typeof payload.error === 'string'
        ? payload.error
        : payload.error?.message || `Roads API returned HTTP ${response.status}`;
    throw new Error(errorMsg);
  }

  const snappedRaw = payload.snappedPoints ?? [];
  const snappedPoints: LatLngPoint[] = snappedRaw.map((pt) => ({
    lat: pt.location.latitude,
    lng: pt.location.longitude,
  }));

  const uniquePlaceIds = Array.from(
    new Set(snappedRaw.map((pt) => pt.placeId).filter(Boolean))
  );

  const offsets: number[] = [];
  for (const pt of snappedRaw) {
    if (
      typeof pt.originalIndex === 'number' &&
      pt.originalIndex >= 0 &&
      pt.originalIndex < rawBreadcrumbs.length
    ) {
      const orig = rawBreadcrumbs[pt.originalIndex];
      const snapped: LatLngPoint = {
        lat: pt.location.latitude,
        lng: pt.location.longitude,
      };
      const dist = geometryLib?.spherical
        ? geometryLib.spherical.computeDistanceBetween(orig, snapped)
        : haversineMeters(orig, snapped);
      offsets.push(dist);
    }
  }

  const meanSnapOffsetMeters =
    offsets.length > 0
      ? offsets.reduce((sum, val) => sum + val, 0) / offsets.length
      : null;

  return {
    vehicleId,
    rawPoints: rawBreadcrumbs,
    snappedPoints,
    roadSegmentPlaceIds: uniquePlaceIds,
    meanSnapOffsetMeters,
    warningMessage: payload.warningMessage,
  };
}

export async function discoverDallasLogisticsHubs(
  placesLib: google.maps.PlacesLibrary
): Promise<LogisticsHub[]> {
  const request: google.maps.places.SearchByTextRequest = {
    textQuery: SEED_SEARCH_QUERY,
    fields: ['id', 'displayName', 'formattedAddress', 'location'],
    locationBias: {
      center: DALLAS_CENTER,
      radius: 35000,
    },
    maxResultCount: 8,
    language: 'en-US',
    region: 'US',
    internalUsageAttributionIds: [SOLUTION_ID],
  };

  const { places } = await placesLib.Place.searchByText(request);
  const hubs: LogisticsHub[] = [];

  places.forEach((place, index) => {
    if (!place.location || !place.id) return;
    hubs.push({
      id: `hub-${place.id}`,
      placeId: place.id,
      name: place.displayName || `Dallas Logistics Hub #${index + 1}`,
      address: place.formattedAddress || 'Dallas, TX',
      location: {
        lat: place.location.lat(),
        lng: place.location.lng(),
      },
      selectedForDispatch: index < 4,
      source: 'places-search',
    });
  });

  return hubs;
}

export async function computeMultiStopDispatchRoute(
  routesLib: google.maps.RoutesLibrary,
  geometryLib: google.maps.GeometryLibrary | null,
  depot: LogisticsHub,
  selectedStops: LogisticsHub[],
  optimizeWaypointOrder: boolean
): Promise<DispatchRouteSummary> {
  if (selectedStops.length === 0) {
    throw new Error('Select at least one drop-off hub to compute a dispatch corridor.');
  }

  const hasIntermediates = selectedStops.length > 1;
  const intermediateStops = hasIntermediates ? selectedStops.slice(0, -1) : [];
  const finalStop = selectedStops[selectedStops.length - 1];

  try {
    const request: google.maps.routes.ComputeRoutesRequest = {
      origin: depot.location,
      destination: finalStop.location,
      intermediates: intermediateStops.map((stop) => ({
        location: stop.location,
      })),
      travelMode: 'DRIVING',
      routingPreference: 'TRAFFIC_AWARE',
      optimizeWaypointOrder: hasIntermediates ? optimizeWaypointOrder : false,
      fields: [
        'path',
        'legs',
        'distanceMeters',
        'durationMillis',
        'optimizedIntermediateWaypointIndices',
      ],
      language: 'en-US',
      region: 'US',
      internalUsageAttributionIds: [SOLUTION_ID],
    };

    const { routes } = await routesLib.Route.computeRoutes(request);
    const primaryRoute = routes?.[0];
    if (!primaryRoute) {
      throw new Error('No dispatch route returned by Routes API.');
    }

    const optimizedIndices =
      primaryRoute.optimizedIntermediateWaypointIndices ?? [];

    const orderedIntermediates =
      hasIntermediates &&
      optimizeWaypointOrder &&
      optimizedIndices.length === intermediateStops.length
        ? optimizedIndices.map((idx) => intermediateStops[idx])
        : intermediateStops;

    const orderedStops = [...orderedIntermediates, finalStop];
    const orderedStopNames = [depot.name, ...orderedStops.map((s) => s.name)];

    const legs: DispatchLegSummary[] = (primaryRoute.legs ?? []).map(
      (leg, idx) => ({
        fromName: orderedStopNames[idx] ?? 'Origin',
        toName: orderedStopNames[idx + 1] ?? 'Destination',
        distanceMeters: leg.distanceMeters ?? 0,
        durationSeconds: Math.round((leg.durationMillis ?? 0) / 1000),
      })
    );

    const path: LatLngPoint[] = (primaryRoute.path ?? []).map((pt) => ({
      lat: pt.lat,
      lng: pt.lng,
    }));

    return {
      path,
      totalDistanceMeters: primaryRoute.distanceMeters ?? 0,
      totalDurationSeconds: Math.round((primaryRoute.durationMillis ?? 0) / 1000),
      orderedStopNames,
      optimizedIndices,
      legs,
    };
  } catch (sdkErr) {
    // Fallback to server-side /api/routes/compute BFF endpoint using encoding.decodePath
    const restPayload = {
      origin: {
        location: {
          latLng: { latitude: depot.location.lat, longitude: depot.location.lng },
        },
      },
      destination: {
        location: {
          latLng: {
            latitude: finalStop.location.lat,
            longitude: finalStop.location.lng,
          },
        },
      },
      intermediates: intermediateStops.map((stop) => ({
        location: {
          latLng: { latitude: stop.location.lat, longitude: stop.location.lng },
        },
      })),
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_AWARE',
      optimizeWaypointOrder: hasIntermediates ? optimizeWaypointOrder : false,
    };

    const res = await fetch('/api/routes/compute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(restPayload),
    });

    if (!res.ok) {
      throw sdkErr instanceof Error
        ? sdkErr
        : new Error(`Routes API returned HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      routes?: Array<{
        distanceMeters?: number;
        duration?: string;
        polyline?: { encodedPolyline?: string };
        optimizedIntermediateWaypointIndex?: number[];
        legs?: Array<{ distanceMeters?: number; duration?: string }>;
      }>;
    };

    const route = data.routes?.[0];
    if (!route) {
      throw sdkErr instanceof Error ? sdkErr : new Error('No routes found');
    }

    const optimizedIndices = route.optimizedIntermediateWaypointIndex ?? [];
    const orderedIntermediates =
      hasIntermediates &&
      optimizeWaypointOrder &&
      optimizedIndices.length === intermediateStops.length
        ? optimizedIndices.map((idx) => intermediateStops[idx])
        : intermediateStops;

    const orderedStops = [...orderedIntermediates, finalStop];
    const orderedStopNames = [depot.name, ...orderedStops.map((s) => s.name)];

    const encoded = route.polyline?.encodedPolyline ?? '';
    const decodedPath: LatLngPoint[] =
      encoded && geometryLib?.encoding
        ? geometryLib.encoding.decodePath(encoded).map((pt) => ({
            lat: pt.lat(),
            lng: pt.lng(),
          }))
        : [depot.location, ...orderedStops.map((s) => s.location)];

    const legs: DispatchLegSummary[] = (route.legs ?? []).map((leg, idx) => ({
      fromName: orderedStopNames[idx] ?? 'Origin',
      toName: orderedStopNames[idx + 1] ?? 'Destination',
      distanceMeters: leg.distanceMeters ?? 0,
      durationSeconds: parseGoogleDurationSeconds(leg.duration) ?? 0,
    }));

    return {
      path: decodedPath,
      totalDistanceMeters: route.distanceMeters ?? 0,
      totalDurationSeconds: parseGoogleDurationSeconds(route.duration) ?? 0,
      orderedStopNames,
      optimizedIndices,
      legs,
    };
  }
}

export async function computeHubTravelMatrix(
  routesLib: google.maps.RoutesLibrary,
  depot: LogisticsHub,
  destinations: LogisticsHub[]
): Promise<MatrixEntry[]> {
  if (destinations.length === 0) return [];

  try {
    const request: google.maps.routes.ComputeRouteMatrixRequest = {
      origins: [depot.location],
      destinations: destinations.map((d) => d.location),
      travelMode: 'DRIVING',
      routingPreference: 'TRAFFIC_AWARE',
      fields: ['condition', 'distanceMeters', 'durationMillis', 'error'],
      language: 'en-US',
      region: 'US',
      internalUsageAttributionIds: [SOLUTION_ID],
    };

    const { matrix } = await routesLib.RouteMatrix.computeRouteMatrix(request);
    const items = matrix.rows[0]?.items ?? [];

    return destinations.map((dest, idx) => {
      const item = items[idx];
      if (!item) {
        return {
          destinationId: dest.id,
          destinationName: dest.name,
          distanceMeters: null,
          durationSeconds: null,
          condition: 'UNAVAILABLE',
        };
      }
      return {
        destinationId: dest.id,
        destinationName: dest.name,
        distanceMeters:
          typeof item.distanceMeters === 'number' ? item.distanceMeters : null,
        durationSeconds:
          typeof item.durationMillis === 'number'
            ? Math.round(item.durationMillis / 1000)
            : null,
        condition: item.condition ?? 'ROUTE_EXISTS',
      };
    });
  } catch {
    // Fallback: compute individual direct hub-to-stop routes via Route.computeRoutes
    // (also works on Maps Demo Keys where computeRouteMatrix is excluded).
    const fallbackEntries = await Promise.all(
      destinations.map(async (dest): Promise<MatrixEntry> => {
        try {
          const { routes } = await routesLib.Route.computeRoutes({
            origin: depot.location,
            destination: dest.location,
            travelMode: 'DRIVING',
            routingPreference: 'TRAFFIC_AWARE',
            fields: ['distanceMeters', 'durationMillis'],
            internalUsageAttributionIds: [SOLUTION_ID],
          });
          const first = routes?.[0];
          return {
            destinationId: dest.id,
            destinationName: dest.name,
            distanceMeters: first?.distanceMeters ?? null,
            durationSeconds:
              typeof first?.durationMillis === 'number'
                ? Math.round(first.durationMillis / 1000)
                : null,
            condition: first ? 'ROUTE_EXISTS' : 'ROUTE_NOT_FOUND',
          };
        } catch {
          return {
            destinationId: dest.id,
            destinationName: dest.name,
            distanceMeters: null,
            durationSeconds: null,
            condition: 'UNAVAILABLE',
          };
        }
      })
    );
    return fallbackEntries;
  }
}
