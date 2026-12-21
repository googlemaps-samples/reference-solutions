import {
  ATTRIBUTION_IDS,
  ECO_ROUTE_COLOR,
  ROUTE_PALETTE,
} from '../constants/maps';
import type {
  ComputedRouteOption,
  PlaceEndpoint,
  RouteModifiersState,
  TravelModeKey,
} from '../types/routing';
import {
  formatDistance,
  formatDuration,
  formatFuelLiters,
  formatTollInfo,
} from '../utils/formatters';

function buildRouteLabel(
  route: google.maps.routes.Route,
  index: number,
  mode: TravelModeKey,
): { label: string; isEcoFriendly: boolean } {
  const labels = route.routeLabels ?? [];
  const isEco = labels.includes('FUEL_EFFICIENT');
  if (isEco && labels.includes('DEFAULT_ROUTE')) {
    return { label: 'Fastest & Eco', isEcoFriendly: true };
  }
  if (isEco) {
    return { label: 'Eco-Friendly', isEcoFriendly: true };
  }
  if (labels.includes('DEFAULT_ROUTE') || index === 0) {
    if (mode === 'BICYCLING') return { label: 'Recommended Bike', isEcoFriendly: false };
    if (mode === 'WALKING') return { label: 'Recommended Walk', isEcoFriendly: false };
    if (mode === 'TRANSIT') return { label: 'Best Transit', isEcoFriendly: false };
    return { label: 'Fastest', isEcoFriendly: false };
  }
  return { label: `Alternative ${index}`, isEcoFriendly: false };
}

function mapRoutesToOptions(
  routes: google.maps.routes.Route[],
  mode: TravelModeKey,
): ComputedRouteOption[] {
  return routes.map((route, index) => {
    const { label, isEcoFriendly } = buildRouteLabel(route, index, mode);
    const { hasTolls, tollText } = formatTollInfo(route.travelAdvisory?.tollInfo);
    const fuelLitersText = formatFuelLiters(
      route.travelAdvisory?.fuelConsumptionMicroliters,
    );
    const path: google.maps.LatLngLiteral[] = (route.path ?? []).map((pt) => ({
      lat: pt.lat,
      lng: pt.lng,
    }));
    const distanceMeters = route.distanceMeters ?? 0;
    const durationMillis = route.durationMillis ?? 0;
    const color = isEcoFriendly
      ? ECO_ROUTE_COLOR
      : ROUTE_PALETTE[index % ROUTE_PALETTE.length];

    return {
      id: `${mode}-${index}`,
      index,
      route,
      color,
      label,
      isEcoFriendly,
      hasTolls,
      tollText,
      fuelLitersText,
      durationText: formatDuration(durationMillis, route.localizedValues?.duration),
      durationMillis,
      distanceText: formatDistance(distanceMeters, route.localizedValues?.distance),
      distanceMeters,
      description:
        route.description?.trim() ||
        (mode === 'TRANSIT'
          ? 'Public transit connection'
          : `${mode.charAt(0)}${mode.slice(1).toLowerCase()} corridor`),
      warnings: route.warnings ?? [],
      path,
    };
  });
}

function buildComputeRequest(
  origin: PlaceEndpoint,
  destination: PlaceEndpoint,
  mode: TravelModeKey,
  modifiers: RouteModifiersState,
  options: { allowAlternatives: boolean; allowEcoReference: boolean },
): google.maps.routes.ComputeRoutesRequest {
  const baseFields = [
    'path',
    'distanceMeters',
    'durationMillis',
    'localizedValues',
    'routeLabels',
    'description',
    'warnings',
    'viewport',
  ];

  if (mode === 'DRIVING') {
    const extraComputations: google.maps.routes.ComputeRoutesExtraComputationString[] =
      ['TOLLS'];
    if (options.allowEcoReference && modifiers.ecoFriendly) {
      extraComputations.push('FUEL_CONSUMPTION');
    }

    const request: google.maps.routes.ComputeRoutesRequest = {
      origin: origin.location,
      destination: destination.location,
      travelMode: 'DRIVING',
      fields: [...baseFields, 'staticDurationMillis', 'travelAdvisory'],
      routingPreference:
        options.allowEcoReference && modifiers.ecoFriendly
          ? 'TRAFFIC_AWARE_OPTIMAL'
          : 'TRAFFIC_AWARE',
      computeAlternativeRoutes: options.allowAlternatives,
      extraComputations,
      routeModifiers: {
        avoidTolls: modifiers.avoidTolls,
        avoidHighways: modifiers.avoidHighways,
        ...(options.allowEcoReference && modifiers.ecoFriendly
          ? { vehicleInfo: { emissionType: 'GASOLINE' } }
          : {}),
      },
      internalUsageAttributionIds: ATTRIBUTION_IDS,
    };

    if (options.allowEcoReference && modifiers.ecoFriendly) {
      request.requestedReferenceRoutes = ['FUEL_EFFICIENT'];
    }

    return request;
  }

  if (mode === 'TRANSIT') {
    return {
      origin: origin.location,
      destination: destination.location,
      travelMode: 'TRANSIT',
      fields: [...baseFields, 'travelAdvisory'],
      computeAlternativeRoutes: options.allowAlternatives,
      internalUsageAttributionIds: ATTRIBUTION_IDS,
    };
  }

  return {
    origin: origin.location,
    destination: destination.location,
    travelMode: mode,
    fields: baseFields,
    computeAlternativeRoutes: options.allowAlternatives,
    internalUsageAttributionIds: ATTRIBUTION_IDS,
  };
}

export async function computeModeRoutes(
  RouteClass: typeof google.maps.routes.Route,
  origin: PlaceEndpoint,
  destination: PlaceEndpoint,
  mode: TravelModeKey,
  modifiers: RouteModifiersState,
): Promise<ComputedRouteOption[]> {
  try {
    const req = buildComputeRequest(origin, destination, mode, modifiers, {
      allowAlternatives: true,
      allowEcoReference: true,
    });
    const { routes } = await RouteClass.computeRoutes(req);
    return mapRoutesToOptions(routes ?? [], mode);
  } catch (primaryErr) {
    // Graceful fallback if specific combination (e.g., alternatives + eco or transit alternatives) is unsupported
    if (mode === 'DRIVING' && modifiers.ecoFriendly) {
      try {
        const ecoNoAltReq = buildComputeRequest(origin, destination, mode, modifiers, {
          allowAlternatives: false,
          allowEcoReference: true,
        });
        const { routes } = await RouteClass.computeRoutes(ecoNoAltReq);
        return mapRoutesToOptions(routes ?? [], mode);
      } catch {
        const plainDrivingReq = buildComputeRequest(origin, destination, mode, modifiers, {
          allowAlternatives: true,
          allowEcoReference: false,
        });
        const { routes } = await RouteClass.computeRoutes(plainDrivingReq);
        return mapRoutesToOptions(routes ?? [], mode);
      }
    }

    if (mode === 'TRANSIT') {
      const simpleTransitReq = buildComputeRequest(origin, destination, mode, modifiers, {
        allowAlternatives: false,
        allowEcoReference: false,
      });
      const { routes } = await RouteClass.computeRoutes(simpleTransitReq);
      return mapRoutesToOptions(routes ?? [], mode);
    }

    throw primaryErr;
  }
}
