import type {
  BranchLocation,
  RouteMetrics,
  TravelModeOption,
} from '../types/locator';
import { toMapsTravelMode } from '../types/locator';

export function formatDistanceImperial(distanceMeters: number): string {
  const miles = distanceMeters / 1609.344;
  if (miles < 0.1) {
    const feet = Math.max(50, Math.round(distanceMeters * 3.28084));
    return `${feet} ft`;
  }
  return `${miles.toFixed(miles < 10 ? 1 : 0)} mi`;
}

export function formatDuration(durationMillis: number): string {
  const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins === 0 ? `${hours} hr` : `${hours} hr ${mins} min`;
}

function estimateSpeedMetersPerMin(mode: TravelModeOption): number {
  switch (mode) {
    case 'DRIVE':
      return 340; // ~12.7 mph realistic NYC Midtown traffic speed
    case 'WALK':
      return 80; // ~3.0 mph walking speed
    case 'TRANSIT':
      return 260; // ~9.7 mph subway/bus effective speed including wait
  }
}

export async function computeBranchRouteMatrix(params: {
  RouteMatrixClass: typeof google.maps.routes.RouteMatrix;
  RouteClass: typeof google.maps.routes.Route;
  spherical: typeof google.maps.geometry.spherical;
  UnitSystemEnum: typeof google.maps.UnitSystem;
  origin: google.maps.LatLngLiteral;
  branches: BranchLocation[];
  travelMode: TravelModeOption;
}): Promise<{
  metricsById: Record<string, RouteMetrics>;
  usedFallbackNotice: string | null;
}> {
  const {
    RouteMatrixClass,
    RouteClass,
    spherical,
    UnitSystemEnum,
    origin,
    branches,
    travelMode,
  } = params;

  if (branches.length === 0) {
    return { metricsById: {}, usedFallbackNotice: null };
  }

  const jsTravelMode = toMapsTravelMode(travelMode);
  const metricsById: Record<string, RouteMetrics> = {};

  try {
    // Batch into chunks of 25 destinations to stay well below RouteMatrix limits across all travel modes
    const chunkSize = 25;
    for (let i = 0; i < branches.length; i += chunkSize) {
      const chunk = branches.slice(i, i + chunkSize);
      const { matrix } = await RouteMatrixClass.computeRouteMatrix({
        origins: [origin],
        destinations: chunk.map((b) => b.location),
        travelMode: jsTravelMode,
        units: UnitSystemEnum.IMPERIAL,
        fields: ['distanceMeters', 'durationMillis', 'condition', 'localizedValues'],
      });

      const items = matrix.rows[0]?.items ?? [];
      chunk.forEach((branch, idx) => {
        const item = items[idx];
        if (
          item &&
          item.condition === 'ROUTE_EXISTS' &&
          typeof item.distanceMeters === 'number' &&
          typeof item.durationMillis === 'number'
        ) {
          metricsById[branch.id] = {
            distanceMeters: item.distanceMeters,
            durationMillis: item.durationMillis,
            distanceText:
              item.localizedValues?.distance ??
              formatDistanceImperial(item.distanceMeters),
            durationText:
              item.localizedValues?.duration ??
              formatDuration(item.durationMillis),
            isEstimated: false,
          };
        }
      });
    }

    if (Object.keys(metricsById).length > 0) {
      return { metricsById, usedFallbackNotice: null };
    }
  } catch (matrixErr) {
    // Some prototyping keys (e.g. Maps Demo Key) cover computeRoutes but exclude computeRouteMatrix.
    // Fall back to Route.computeRoutes for the top nearest candidates, then geodesic estimates for the rest.
    console.warn('RouteMatrix unavailable, falling back to Route.computeRoutes:', matrixErr);
  }

  // Sort by straight-line distance to prioritize live computeRoutes on closest candidates
  const rankedByCrow = [...branches]
    .map((branch) => ({
      branch,
      straightMeters: spherical.computeDistanceBetween(origin, branch.location),
    }))
    .sort((a, b) => a.straightMeters - b.straightMeters);

  const liveCandidateCount = Math.min(8, rankedByCrow.length);
  const liveCandidates = rankedByCrow.slice(0, liveCandidateCount);

  const routeResults = await Promise.allSettled(
    liveCandidates.map(async ({ branch }) => {
      const { routes } = await RouteClass.computeRoutes({
        origin,
        destination: branch.location,
        travelMode: jsTravelMode,
        units: UnitSystemEnum.IMPERIAL,
        fields: ['distanceMeters', 'durationMillis', 'localizedValues'],
      });
      return { branchId: branch.id, route: routes?.[0] };
    }),
  );

  let liveCount = 0;
  for (const res of routeResults) {
    if (res.status === 'fulfilled' && res.value.route) {
      const { branchId, route } = res.value;
      if (
        typeof route.distanceMeters === 'number' &&
        typeof route.durationMillis === 'number'
      ) {
        metricsById[branchId] = {
          distanceMeters: route.distanceMeters,
          durationMillis: route.durationMillis,
          distanceText:
            route.localizedValues?.distance ??
            formatDistanceImperial(route.distanceMeters),
          durationText:
            route.localizedValues?.duration ??
            formatDuration(route.durationMillis),
          isEstimated: false,
        };
        liveCount += 1;
      }
    }
  }

  // Fill any remaining branches using Manhattan grid factor (~1.3x crow-flies) so ranking remains coherent
  const speed = estimateSpeedMetersPerMin(travelMode);
  for (const { branch, straightMeters } of rankedByCrow) {
    if (!metricsById[branch.id]) {
      const estMeters = Math.round(straightMeters * 1.3);
      const estMillis = Math.max(60000, Math.round((estMeters / speed) * 60000));
      metricsById[branch.id] = {
        distanceMeters: estMeters,
        durationMillis: estMillis,
        distanceText: `~${formatDistanceImperial(estMeters)}`,
        durationText: `~${formatDuration(estMillis)}`,
        isEstimated: true,
      };
    }
  }

  return {
    metricsById,
    usedFallbackNotice:
      liveCount > 0
        ? 'Route Matrix quota/access unavailable for this key; showing live Compute Routes ETAs for nearest branches.'
        : 'Road matrix unavailable; showing estimated Manhattan grid distances.',
  };
}

export async function computeSelectedBranchRoute(params: {
  RouteClass: typeof google.maps.routes.Route;
  UnitSystemEnum: typeof google.maps.UnitSystem;
  origin: google.maps.LatLngLiteral;
  branch: BranchLocation;
  travelMode: TravelModeOption;
}): Promise<{
  route: google.maps.routes.Route;
  distanceMeters: number;
  durationMillis: number;
  distanceText: string;
  durationText: string;
  path: Array<google.maps.LatLng | google.maps.LatLngAltitude>;
}> {
  const { RouteClass, UnitSystemEnum, origin, branch, travelMode } = params;
  const jsTravelMode = toMapsTravelMode(travelMode);

  const fields =
    jsTravelMode === 'TRANSIT'
      ? ['path', 'legs', 'distanceMeters', 'durationMillis', 'localizedValues']
      : ['path', 'distanceMeters', 'durationMillis', 'localizedValues'];

  const { routes } = await RouteClass.computeRoutes({
    origin,
    destination: branch.location,
    travelMode: jsTravelMode,
    units: UnitSystemEnum.IMPERIAL,
    fields,
  });

  const route = routes?.[0];
  if (!route) {
    throw new Error(`No ${travelMode.toLowerCase()} route found to ${branch.name}.`);
  }

  const distanceMeters = route.distanceMeters ?? 0;
  const durationMillis = route.durationMillis ?? 0;

  return {
    route,
    distanceMeters,
    durationMillis,
    distanceText:
      route.localizedValues?.distance ?? formatDistanceImperial(distanceMeters),
    durationText:
      route.localizedValues?.duration ?? formatDuration(durationMillis),
    path: route.path ?? [],
  };
}
