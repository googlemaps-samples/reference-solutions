import { ATTRIBUTION_ID } from '#lib/maps/loader.ts';
import {
	computeHoursStatus,
	formatCompactDistance,
	formatDuration,
	haversineDistanceMeters,
	summarizeEvChargeOptions
} from '#lib/maps/formatters.ts';
import type {
	ActiveRouteInfo,
	DispatchProvider,
	LatLngPoint,
	ProviderCategory,
	RouteStepItem
} from '#lib/types.ts';

const PLACE_FIELDS = [
	'id',
	'displayName',
	'formattedAddress',
	'location',
	'rating',
	'userRatingCount',
	'primaryType',
	'types',
	'regularOpeningHours',
	'evChargeOptions',
	'nationalPhoneNumber',
	'googleMapsURI'
];

function inferCategory(
	place: google.maps.places.Place,
	fallback: ProviderCategory
): ProviderCategory {
	if (
		place.primaryType === 'electric_vehicle_charging_station' ||
		place.types?.includes('electric_vehicle_charging_station') ||
		place.evChargeOptions
	) {
		return 'ev_charging';
	}
	if (place.primaryType === 'car_repair' || place.types?.includes('car_repair')) {
		return 'auto_repair';
	}
	return fallback;
}

function mapPlaceToProvider(
	place: google.maps.places.Place,
	fallbackCategory: ProviderCategory
): DispatchProvider | null {
	if (!place.location) return null;

	const category = inferCategory(place, fallbackCategory);
	return {
		id: place.id,
		name: place.displayName ?? (category === 'ev_charging' ? 'EV Charging Station' : 'Auto Repair'),
		address: place.formattedAddress ?? 'Seattle, WA',
		location: {
			lat: place.location.lat(),
			lng: place.location.lng()
		},
		category,
		rating: place.rating ?? null,
		userRatingCount: place.userRatingCount ?? null,
		phone: place.nationalPhoneNumber ?? null,
		googleMapsUri: place.googleMapsURI ?? null,
		evSummary:
			category === 'ev_charging' ? summarizeEvChargeOptions(place.evChargeOptions) : null,
		hoursStatus: computeHoursStatus(place.regularOpeningHours),
		distanceMeters: null,
		durationMillis: null,
		etaEstimated: false,
		placeRef: place
	};
}

export async function reverseGeocodeLocation(
	geocoder: google.maps.Geocoder,
	location: LatLngPoint
): Promise<string> {
	try {
		const { results } = await geocoder.geocode({ location });
		if (results && results.length > 0 && results[0].formatted_address) {
			return results[0].formatted_address;
		}
	} catch {
		// Fall back cleanly to coordinate display if geocoder fails
	}
	return `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)} (Seattle, WA)`;
}

export async function discoverNearbyProviders(
	placesLib: google.maps.PlacesLibrary,
	center: LatLngPoint,
	radiusMeters: number
): Promise<DispatchProvider[]> {
	const { Place, SearchNearbyRankPreference } = placesLib;

	const [evResult, repairResult] = await Promise.all([
		Place.searchNearby({
			fields: PLACE_FIELDS,
			locationRestriction: { center, radius: radiusMeters },
			includedPrimaryTypes: ['electric_vehicle_charging_station'],
			maxResultCount: 10,
			rankPreference: SearchNearbyRankPreference.DISTANCE,
			internalUsageAttributionIds: [ATTRIBUTION_ID]
		}).catch(() => ({ places: [] as google.maps.places.Place[] })),
		Place.searchNearby({
			fields: PLACE_FIELDS,
			locationRestriction: { center, radius: radiusMeters },
			includedPrimaryTypes: ['car_repair'],
			maxResultCount: 10,
			rankPreference: SearchNearbyRankPreference.DISTANCE,
			internalUsageAttributionIds: [ATTRIBUTION_ID]
		}).catch(() => ({ places: [] as google.maps.places.Place[] }))
	]);

	const byId = new Map<string, DispatchProvider>();

	for (const place of evResult.places ?? []) {
		const mapped = mapPlaceToProvider(place, 'ev_charging');
		if (mapped && !byId.has(mapped.id)) {
			byId.set(mapped.id, mapped);
		}
	}

	for (const place of repairResult.places ?? []) {
		const mapped = mapPlaceToProvider(place, 'auto_repair');
		if (mapped && !byId.has(mapped.id)) {
			byId.set(mapped.id, mapped);
		}
	}

	// Text search fallback if nearby search returns empty
	if (byId.size === 0) {
		try {
			const textRes = await Place.searchByText({
				textQuery: 'EV charging station or auto repair shop near Seattle',
				fields: PLACE_FIELDS,
				locationBias: { center, radius: radiusMeters },
				maxResultCount: 12,
				internalUsageAttributionIds: [ATTRIBUTION_ID]
			});
			for (const place of textRes.places ?? []) {
				const mapped = mapPlaceToProvider(place, 'auto_repair');
				if (mapped && !byId.has(mapped.id)) {
					byId.set(mapped.id, mapped);
				}
			}
		} catch {
			// Leave empty list for UI empty-state handling
		}
	}

	return Array.from(byId.values());
}

export async function rankProvidersByDrivingEta(
	routesLib: google.maps.RoutesLibrary,
	origin: LatLngPoint,
	providers: DispatchProvider[]
): Promise<{ providers: DispatchProvider[]; matrixFallbackUsed: boolean }> {
	if (providers.length === 0) {
		return { providers: [], matrixFallbackUsed: false };
	}

	const { RouteMatrix } = routesLib;
	const destinations = providers.map((p) => p.location);

	let matrixItems: google.maps.routes.RouteMatrixItem[] | null = null;
	let matrixFallbackUsed = false;

	try {
		const res = await RouteMatrix.computeRouteMatrix({
			origins: [origin],
			destinations,
			travelMode: 'DRIVING',
			routingPreference: 'TRAFFIC_AWARE',
			fields: ['condition', 'distanceMeters', 'durationMillis'],
			internalUsageAttributionIds: [ATTRIBUTION_ID]
		});
		matrixItems = res.matrix.rows[0]?.items ?? null;
	} catch {
		try {
			const res = await RouteMatrix.computeRouteMatrix({
				origins: [origin],
				destinations,
				travelMode: 'DRIVING',
				routingPreference: 'TRAFFIC_UNAWARE',
				fields: ['condition', 'distanceMeters', 'durationMillis'],
				internalUsageAttributionIds: [ATTRIBUTION_ID]
			});
			matrixItems = res.matrix.rows[0]?.items ?? null;
		} catch {
			matrixFallbackUsed = true;
		}
	}

	const enriched = providers.map((provider, index) => {
		const item = matrixItems?.[index];
		if (
			item &&
			item.condition === 'ROUTE_EXISTS' &&
			typeof item.durationMillis === 'number' &&
			Number.isFinite(item.durationMillis)
		) {
			return {
				...provider,
				distanceMeters: item.distanceMeters ?? haversineDistanceMeters(origin, provider.location),
				durationMillis: item.durationMillis,
				etaEstimated: false
			};
		}

		const fallbackMeters = haversineDistanceMeters(origin, provider.location);
		const fallbackDurationMs = Math.max(60000, Math.round((fallbackMeters / 1000 / 35) * 3600000));
		return {
			...provider,
			distanceMeters: fallbackMeters,
			durationMillis: fallbackDurationMs,
			etaEstimated: true
		};
	});

	enriched.sort((a, b) => {
		const durDiff = (a.durationMillis ?? Number.MAX_SAFE_INTEGER) - (b.durationMillis ?? Number.MAX_SAFE_INTEGER);
		if (durDiff !== 0) return durDiff;
		return (a.distanceMeters ?? Number.MAX_SAFE_INTEGER) - (b.distanceMeters ?? Number.MAX_SAFE_INTEGER);
	});

	return { providers: enriched, matrixFallbackUsed };
}

export async function computeDispatchRoute(
	routesLib: google.maps.RoutesLibrary,
	origin: LatLngPoint,
	provider: DispatchProvider
): Promise<{ route: google.maps.routes.Route; info: ActiveRouteInfo }> {
	const { Route } = routesLib;

	let routes: google.maps.routes.Route[] | undefined;
	try {
		const res = await Route.computeRoutes({
			origin,
			destination: provider.location,
			travelMode: 'DRIVING',
			routingPreference: 'TRAFFIC_AWARE',
			fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
			internalUsageAttributionIds: [ATTRIBUTION_ID]
		});
		routes = res.routes;
	} catch {
		const res = await Route.computeRoutes({
			origin,
			destination: provider.location,
			travelMode: 'DRIVING',
			routingPreference: 'TRAFFIC_UNAWARE',
			fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
			internalUsageAttributionIds: [ATTRIBUTION_ID]
		});
		routes = res.routes;
	}

	const primaryRoute = routes?.[0];
	if (!primaryRoute) {
		throw new Error('No driving route returned for this destination.');
	}

	const leg = primaryRoute.legs?.[0];
	const steps: RouteStepItem[] = (leg?.steps ?? [])
		.filter((step) => Boolean(step.instructions))
		.map((step) => ({
			instruction: step.instructions ?? 'Continue along route',
			maneuver: step.maneuver ?? 'STRAIGHT',
			distanceText: formatCompactDistance(step.distanceMeters),
			durationText: formatDuration(step.staticDurationMillis)
		}));

	const distanceMeters = primaryRoute.distanceMeters ?? leg?.distanceMeters ?? provider.distanceMeters;
	const durationMillis = primaryRoute.durationMillis ?? leg?.durationMillis ?? provider.durationMillis;

	return {
		route: primaryRoute,
		info: {
			providerId: provider.id,
			providerName: provider.name,
			providerCategory: provider.category,
			providerAddress: provider.address,
			distanceText:
				primaryRoute.localizedValues?.distance ??
				(distanceMeters !== null && distanceMeters !== undefined
					? `${(distanceMeters / 1000).toFixed(1)} km (${(distanceMeters / 1609.344).toFixed(1)} mi)`
					: '—'),
			durationText: primaryRoute.localizedValues?.duration ?? formatDuration(durationMillis),
			steps,
			googleMapsUri: provider.googleMapsUri
		}
	};
}
