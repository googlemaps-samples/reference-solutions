import type {
  ComputedRouteOption,
  ElevationProfileStats,
  RoutePreferences,
  SelectedPlace,
  TravelModeKey,
} from '../types/route';
import {
  computeElevationStats,
  downsamplePath,
  formatDistance,
  formatDuration,
} from '../utils/formatters';

export const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];

export const SEED_ORIGIN_QUERY = 'Denver Union Station, Denver, CO';
export const SEED_DESTINATION_QUERY = 'Chautauqua Park, Boulder, CO';

export const DENVER_BOULDER_CORRIDOR_CENTER: google.maps.LatLngLiteral = {
  lat: 39.884,
  lng: -105.135,
};

export const DENVER_BOULDER_BOUNDS: google.maps.LatLngBoundsLiteral = {
  north: 40.15,
  south: 39.65,
  east: -104.8,
  west: -105.4,
};

const ROUTE_PALETTE_BY_MODE: Record<TravelModeKey, string[]> = {
  BICYCLE: ['#0F766E', '#0284C7', '#D97706', '#7C3AED'],
  WALK: ['#059669', '#0284C7', '#D97706', '#7C3AED'],
  DRIVE: ['#2563EB', '#059669', '#D97706', '#7C3AED'],
  TRANSIT: ['#7C3AED', '#2563EB', '#0F766E', '#D97706'],
};

const SDK_TRAVEL_MODE: Record<TravelModeKey, google.maps.TravelModeString> = {
  DRIVE: 'DRIVING',
  BICYCLE: 'BICYCLING',
  WALK: 'WALKING',
  TRANSIT: 'TRANSIT',
};

const ROUTE_FIELDS = [
  'distanceMeters',
  'durationMillis',
  'staticDurationMillis',
  'path',
  'routeLabels',
  'travelAdvisory',
  'warnings',
  'localizedValues',
  'description',
];

export async function resolvePlaceByText(
  placesLib: google.maps.PlacesLibrary,
  query: string
): Promise<SelectedPlace> {
  const { places } = await placesLib.Place.searchByText({
    textQuery: query,
    fields: ['id', 'displayName', 'formattedAddress', 'location'],
    locationBias: DENVER_BOULDER_BOUNDS,
    maxResultCount: 1,
    language: 'en-US',
    region: 'us',
  });

  const place = places?.[0];
  if (!place || !place.location) {
    throw new Error(`Could not resolve location for "${query}".`);
  }

  return {
    id: place.id,
    displayName: place.displayName || query,
    formattedAddress: place.formattedAddress || query,
    location: {
      lat: place.location.lat(),
      lng: place.location.lng(),
    },
  };
}

function formatTollLabel(
  tollInfo: google.maps.routes.TollInfo | null | undefined
): { hasTolls: boolean; tollLabel: string | null } {
  if (!tollInfo) {
    return { hasTolls: false, tollLabel: null };
  }
  const prices = tollInfo.estimatedPrices;
  if (prices && prices.length > 0) {
    const first = prices[0];
    const amount = (first.units || 0) + (first.nanos || 0) / 1e9;
    if (amount > 0) {
      const formatted = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: first.currencyCode || 'USD',
      }).format(amount);
      return { hasTolls: true, tollLabel: `Est. toll ${formatted}` };
    }
  }
  return { hasTolls: true, tollLabel: 'Contains tolls' };
}

function resolveRouteLabel(
  route: google.maps.routes.Route,
  index: number,
  travelMode: TravelModeKey
): { label: string; isEcoFriendly: boolean; isReferenceRoute: boolean } {
  const labels = route.routeLabels || [];
  const isEco = labels.includes('FUEL_EFFICIENT');
  const isDefault = labels.includes('DEFAULT_ROUTE');

  if (isEco && isDefault) {
    return {
      label: 'Fastest & Eco-Friendly',
      isEcoFriendly: true,
      isReferenceRoute: true,
    };
  }
  if (isEco) {
    return {
      label: 'Eco-Friendly Route',
      isEcoFriendly: true,
      isReferenceRoute: true,
    };
  }
  if (isDefault || index === 0) {
    const defaultByMode: Record<TravelModeKey, string> = {
      DRIVE: 'Fastest Drive',
      BICYCLE: 'Recommended Bike Route',
      WALK: 'Recommended Walking Path',
      TRANSIT: 'Fastest Transit',
    };
    return {
      label: route.description ? `${defaultByMode[travelMode]} (${route.description})` : defaultByMode[travelMode],
      isEcoFriendly: false,
      isReferenceRoute: false,
    };
  }
  return {
    label: route.description ? `Alt: ${route.description}` : `Alternative ${index}`,
    isEcoFriendly: false,
    isReferenceRoute: false,
  };
}

export async function computeModeRoutes(
  routesLib: google.maps.RoutesLibrary,
  origin: SelectedPlace,
  destination: SelectedPlace,
  travelMode: TravelModeKey,
  preferences: RoutePreferences
): Promise<ComputedRouteOption[]> {
  const sdkMode = SDK_TRAVEL_MODE[travelMode];
  const isDriving = travelMode === 'DRIVE';

  const request: google.maps.routes.ComputeRoutesRequest = {
    origin: origin.location,
    destination: destination.location,
    travelMode: sdkMode,
    computeAlternativeRoutes: true,
    fields: ROUTE_FIELDS,
    polylineQuality: 'HIGH_QUALITY',
    internalUsageAttributionIds: ATTRIBUTION_IDS,
    language: 'en-US',
    region: 'us',
  };

  if (isDriving) {
    request.routingPreference = preferences.ecoFriendly
      ? 'TRAFFIC_AWARE_OPTIMAL'
      : 'TRAFFIC_AWARE';
    request.extraComputations = preferences.ecoFriendly
      ? ['FUEL_CONSUMPTION', 'TOLLS']
      : ['TOLLS'];
    if (preferences.ecoFriendly) {
      request.requestedReferenceRoutes = ['FUEL_EFFICIENT'];
    }
    request.routeModifiers = {
      avoidTolls: preferences.avoidTolls,
      avoidHighways: preferences.avoidHighways,
      ...(preferences.ecoFriendly
        ? { vehicleInfo: { emissionType: 'GASOLINE' } }
        : {}),
    };
  }

  const response = await routesLib.Route.computeRoutes(request);
  const routes = response.routes || [];
  if (!routes.length) {
    return [];
  }

  const palette = ROUTE_PALETTE_BY_MODE[travelMode];

  // Baseline fuel consumption from default route (if returned) for % savings badge
  const defaultRoute =
    routes.find((r) => r.routeLabels?.includes('DEFAULT_ROUTE')) ?? routes[0];
  const baselineFuelMicro =
    defaultRoute?.travelAdvisory?.fuelConsumptionMicroliters;

  return routes.map((route, idx) => {
    const distanceMeters = route.distanceMeters ?? 0;
    const durationSeconds = Math.round((route.durationMillis ?? 0) / 1000);
    const staticDurationSeconds = Math.round(
      (route.staticDurationMillis ?? route.durationMillis ?? 0) / 1000
    );
    const path: google.maps.LatLngLiteral[] = (route.path || []).map((pt) => ({
      lat: pt.lat,
      lng: pt.lng,
    }));

    const { label, isEcoFriendly, isReferenceRoute } = resolveRouteLabel(
      route,
      idx,
      travelMode
    );
    const { hasTolls, tollLabel } = formatTollLabel(
      route.travelAdvisory?.tollInfo
    );

    const fuelMicro = route.travelAdvisory?.fuelConsumptionMicroliters;
    const fuelConsumptionLiters =
      typeof fuelMicro === 'number' && fuelMicro > 0 ? fuelMicro / 1e6 : null;

    let fuelSavingLabel: string | null = null;
    if (
      isEcoFriendly &&
      typeof fuelMicro === 'number' &&
      typeof baselineFuelMicro === 'number' &&
      baselineFuelMicro > 0 &&
      fuelMicro < baselineFuelMicro
    ) {
      const pct = Math.round(
        ((baselineFuelMicro - fuelMicro) / baselineFuelMicro) * 100
      );
      if (pct >= 1) {
        fuelSavingLabel = `${pct}% less fuel`;
      }
    } else if (isEcoFriendly) {
      fuelSavingLabel = 'Eco-optimized';
    }

    const color = isEcoFriendly
      ? '#059669'
      : palette[idx % palette.length];

    return {
      id: `${travelMode}-${idx}-${distanceMeters}-${durationSeconds}`,
      index: idx,
      travelMode,
      label,
      isEcoFriendly,
      isReferenceRoute,
      distanceMeters,
      distanceLabel:
        route.localizedValues?.distance || formatDistance(distanceMeters),
      durationSeconds,
      durationLabel:
        route.localizedValues?.duration || formatDuration(durationSeconds),
      staticDurationSeconds,
      hasTolls,
      tollLabel,
      fuelConsumptionLiters,
      fuelSavingLabel,
      warnings: route.warnings || [],
      path,
      encodedPolyline: '',
      color,
    };
  });
}

export async function fetchRouteElevationProfile(
  elevationLib: google.maps.ElevationLibrary,
  path: google.maps.LatLngLiteral[],
  routeDistanceMeters: number,
  sampleCount = 64
): Promise<ElevationProfileStats | null> {
  if (path.length < 2) return null;

  const downsampled = downsamplePath(path, 96);
  const elevator = new elevationLib.ElevationService();
  const { results } = await elevator.getElevationAlongPath({
    path: downsampled,
    samples: sampleCount,
  });

  if (!results || !results.length) return null;
  return computeElevationStats(results, routeDistanceMeters);
}
