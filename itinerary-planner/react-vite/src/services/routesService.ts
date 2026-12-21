import { ATTRIBUTION_IDS } from '../constants/maps';
import type {
  ComputedDayRoute,
  ItineraryDayId,
  LatLngPoint,
  PlaceCardItem,
  RouteLegSummary,
  TravelModeChoice,
} from '../types/itinerary';

export function toSdkTravelMode(choice: TravelModeChoice): google.maps.TravelModeString {
  switch (choice) {
    case 'WALK':
      return 'WALKING';
    case 'TRANSIT':
      return 'TRANSIT';
    case 'DRIVE':
    default:
      return 'DRIVING';
  }
}

export function formatDistanceMeters(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDurationMillis(millis: number): string {
  if (!Number.isFinite(millis) || millis <= 0) return '0 min';
  const totalMinutes = Math.max(1, Math.round(millis / 60000));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins === 0 ? `${hours} hr` : `${hours} hr ${mins} min`;
}

export async function computeDayRoute(
  RouteClass: typeof google.maps.routes.Route,
  params: {
    dayId: ItineraryDayId;
    stops: PlaceCardItem[];
    travelMode: TravelModeChoice;
    optimize: boolean;
  },
): Promise<{
  routeResult: ComputedDayRoute;
  reorderedStops?: PlaceCardItem[];
}> {
  const { dayId, stops, travelMode, optimize } = params;

  if (stops.length < 2) {
    return {
      routeResult: {
        dayId,
        travelMode,
        distanceMeters: 0,
        durationMillis: 0,
        legs: [],
        path: stops.map((s) => s.location),
        routes: [],
        isOptimized: false,
        error: null,
      },
    };
  }

  const sdkTravelMode = toSdkTravelMode(travelMode);

  // Routes API TRANSIT does not support intermediate waypoints, so compute sequential legs cleanly.
  if (sdkTravelMode === 'TRANSIT' && stops.length > 2) {
    const legRoutes: google.maps.routes.Route[] = [];
    const legs: RouteLegSummary[] = [];
    const stitchedPath: LatLngPoint[] = [];
    let totalDistance = 0;
    let totalDuration = 0;

    for (let i = 0; i < stops.length - 1; i++) {
      const fromStop = stops[i];
      const toStop = stops[i + 1];
      const { routes } = await RouteClass.computeRoutes({
        origin: fromStop.location,
        destination: toStop.location,
        travelMode: 'TRANSIT',
        fields: ['path', 'distanceMeters', 'durationMillis', 'legs'],
        internalUsageAttributionIds: ATTRIBUTION_IDS,
      });

      const seg = routes?.[0];
      if (!seg) {
        throw new Error(`No transit route found between ${fromStop.displayName} and ${toStop.displayName}.`);
      }

      legRoutes.push(seg);
      const segDistance = seg.distanceMeters ?? 0;
      const segDuration = seg.durationMillis ?? 0;
      totalDistance += segDistance;
      totalDuration += segDuration;

      legs.push({
        fromName: fromStop.displayName,
        toName: toStop.displayName,
        distanceMeters: segDistance,
        durationMillis: segDuration,
      });

      if (seg.path) {
        for (const pt of seg.path) {
          stitchedPath.push({ lat: pt.lat, lng: pt.lng });
        }
      }
    }

    return {
      routeResult: {
        dayId,
        travelMode,
        distanceMeters: totalDistance,
        durationMillis: totalDuration,
        legs,
        path: stitchedPath,
        routes: legRoutes,
        isOptimized: false,
        error: null,
      },
    };
  }

  const originStop = stops[0];
  const destinationStop = stops[stops.length - 1];
  const middleStops = stops.slice(1, -1);

  const canOptimize = optimize && sdkTravelMode !== 'TRANSIT' && middleStops.length > 1;

  const request: google.maps.routes.ComputeRoutesRequest = {
    origin: originStop.location,
    destination: destinationStop.location,
    intermediates: middleStops.map((s) => ({
      location: s.location,
    })),
    travelMode: sdkTravelMode,
    optimizeWaypointOrder: canOptimize,
    fields: canOptimize
      ? ['path', 'distanceMeters', 'durationMillis', 'legs', 'optimizedIntermediateWaypointIndices']
      : ['path', 'distanceMeters', 'durationMillis', 'legs'],
    internalUsageAttributionIds: ATTRIBUTION_IDS,
  };

  const { routes } = await RouteClass.computeRoutes(request);
  const primaryRoute = routes?.[0];
  if (!primaryRoute) {
    throw new Error('No route could be computed for the current stops and travel mode.');
  }

  let effectiveStops = stops;
  let didOptimize = false;

  if (
    canOptimize &&
    primaryRoute.optimizedIntermediateWaypointIndices &&
    primaryRoute.optimizedIntermediateWaypointIndices.length === middleStops.length
  ) {
    const reorderedMiddle = primaryRoute.optimizedIntermediateWaypointIndices.map(
      (idx) => middleStops[idx],
    );
    effectiveStops = [originStop, ...reorderedMiddle, destinationStop];
    didOptimize = true;
  }

  const legs: RouteLegSummary[] = (primaryRoute.legs ?? []).map((leg, index) => ({
    fromName: effectiveStops[index]?.displayName ?? `Stop ${index + 1}`,
    toName: effectiveStops[index + 1]?.displayName ?? `Stop ${index + 2}`,
    distanceMeters: leg.distanceMeters ?? 0,
    durationMillis: leg.durationMillis ?? 0,
  }));

  const path: LatLngPoint[] = (primaryRoute.path ?? []).map((pt) => ({
    lat: pt.lat,
    lng: pt.lng,
  }));

  return {
    routeResult: {
      dayId,
      travelMode,
      distanceMeters: primaryRoute.distanceMeters ?? 0,
      durationMillis: primaryRoute.durationMillis ?? 0,
      legs,
      path,
      routes: [primaryRoute],
      isOptimized: didOptimize,
      error: null,
    },
    reorderedStops: didOptimize ? effectiveStops : undefined,
  };
}
