import { GMP_ATTRIBUTION_ID } from '../data/presets';
import type {
  DayRouteResult,
  LatLngLiteral,
  PlaceItem,
  RouteLegSummary,
  TravelModeOption
} from '../types/itinerary';

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) {
    return '0 m';
  }
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(durationMillis: number): string {
  if (!Number.isFinite(durationMillis) || durationMillis <= 0) {
    return '0 min';
  }
  const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) {
    return `${mins} min`;
  }
  if (mins === 0) {
    return `${hours} hr`;
  }
  return `${hours} hr ${mins} min`;
}

function toSdkTravelMode(mode: TravelModeOption): google.maps.TravelModeString {
  switch (mode) {
    case 'DRIVE':
      return 'DRIVING';
    case 'WALK':
      return 'WALKING';
    case 'TRANSIT':
      return 'TRANSIT';
  }
}

function extractPathLiterals(
  path: google.maps.LatLngAltitude[] | undefined
): LatLngLiteral[] {
  if (!path?.length) {
    return [];
  }
  return path.map((pt) => ({
    lat: pt.lat,
    lng: pt.lng
  }));
}

export async function computeDayRoute(
  stops: PlaceItem[],
  travelMode: TravelModeOption,
  optimizeWaypointOrder = false
): Promise<DayRouteResult> {
  if (stops.length < 2) {
    return {
      path: [],
      totalDistanceMeters: 0,
      totalDurationMillis: 0,
      distanceText: '0 km',
      durationText: '0 min',
      legs: []
    };
  }

  const routesLib = (await google.maps.importLibrary(
    'routes'
  )) as google.maps.RoutesLibrary;
  const { Route } = routesLib;

  const canUseIntermediates = travelMode !== 'TRANSIT';
  const hasIntermediates = stops.length > 2;

  if (canUseIntermediates) {
    const fields = ['path', 'distanceMeters', 'durationMillis', 'legs'];
    const shouldOptimize = optimizeWaypointOrder && hasIntermediates;
    if (shouldOptimize) {
      fields.push('optimizedIntermediateWaypointIndices');
    }

    const request: google.maps.routes.ComputeRoutesRequest = {
      origin: stops[0].location,
      destination: stops[stops.length - 1].location,
      intermediates: hasIntermediates
        ? stops.slice(1, -1).map((stop) => ({ location: stop.location }))
        : undefined,
      travelMode: toSdkTravelMode(travelMode),
      optimizeWaypointOrder: shouldOptimize,
      fields,
      internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
    };

    const { routes } = await Route.computeRoutes(request);
    const primary = routes?.[0];
    if (!primary) {
      throw new Error('No route returned for the selected stops and travel mode.');
    }

    const totalDistanceMeters = primary.distanceMeters ?? 0;
    const totalDurationMillis = primary.durationMillis ?? 0;
    const rawLegs = primary.legs ?? [];

    const orderedStops =
      shouldOptimize && primary.optimizedIntermediateWaypointIndices?.length
        ? [
            stops[0],
            ...primary.optimizedIntermediateWaypointIndices.map(
              (idx) => stops[idx + 1]
            ),
            stops[stops.length - 1]
          ]
        : stops;

    const legs: RouteLegSummary[] = rawLegs.map((leg, idx) => {
      const dist = leg.distanceMeters ?? 0;
      const dur = leg.durationMillis ?? 0;
      return {
        fromName: orderedStops[idx]?.displayName ?? `Stop ${idx + 1}`,
        toName: orderedStops[idx + 1]?.displayName ?? `Stop ${idx + 2}`,
        distanceMeters: dist,
        durationMillis: dur,
        distanceText: formatDistance(dist),
        durationText: formatDuration(dur)
      };
    });

    return {
      path: extractPathLiterals(primary.path),
      totalDistanceMeters,
      totalDurationMillis,
      distanceText: formatDistance(totalDistanceMeters),
      durationText: formatDuration(totalDurationMillis),
      legs,
      optimizedIntermediateIndices: shouldOptimize
        ? primary.optimizedIntermediateWaypointIndices
        : undefined,
      notice:
        travelMode === 'WALK'
          ? 'Walking routes may lack clear sidewalks or pedestrian paths on some segments.'
          : null
    };
  }

  // TRANSIT does not support intermediate waypoints in computeRoutes; compute leg-by-leg.
  const combinedPath: LatLngLiteral[] = [];
  const legs: RouteLegSummary[] = [];
  let totalDistanceMeters = 0;
  let totalDurationMillis = 0;
  let usedWalkingFallback = false;

  for (let i = 0; i < stops.length - 1; i += 1) {
    const fromStop = stops[i];
    const toStop = stops[i + 1];

    let legRoute: google.maps.routes.Route | undefined;

    try {
      const res = await Route.computeRoutes({
        origin: fromStop.location,
        destination: toStop.location,
        travelMode: 'TRANSIT',
        fields: ['path', 'distanceMeters', 'durationMillis', 'legs'],
        internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
      });
      legRoute = res.routes?.[0];
    } catch {
      legRoute = undefined;
    }

    if (!legRoute) {
      usedWalkingFallback = true;
      const walkRes = await Route.computeRoutes({
        origin: fromStop.location,
        destination: toStop.location,
        travelMode: 'WALKING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'legs'],
        internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
      });
      legRoute = walkRes.routes?.[0];
    }

    if (legRoute) {
      const legPath = extractPathLiterals(legRoute.path);
      combinedPath.push(...legPath);
      const dist = legRoute.distanceMeters ?? 0;
      const dur = legRoute.durationMillis ?? 0;
      totalDistanceMeters += dist;
      totalDurationMillis += dur;
      legs.push({
        fromName: fromStop.displayName,
        toName: toStop.displayName,
        distanceMeters: dist,
        durationMillis: dur,
        distanceText: formatDistance(dist),
        durationText: formatDuration(dur)
      });
    }
  }

  return {
    path: combinedPath,
    totalDistanceMeters,
    totalDurationMillis,
    distanceText: formatDistance(totalDistanceMeters),
    durationText: formatDuration(totalDurationMillis),
    legs,
    notice: usedWalkingFallback
      ? 'Short legs without transit schedules are routed via walking.'
      : null
  };
}
