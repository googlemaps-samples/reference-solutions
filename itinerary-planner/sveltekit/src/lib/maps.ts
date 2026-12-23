import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import type {
	DayId,
	DiscoveryCategory,
	LatLngPoint,
	PlaceItem,
	RouteLegSummary,
	RouteSummary,
	TimeZoneInfo,
	TravelModeChoice
} from './types';

export const USAGE_ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

const PLACE_DISCOVERY_FIELDS = [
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
	'utcOffsetMinutes'
];

export interface LoadedMapsLibraries {
	maps: google.maps.MapsLibrary;
	marker: google.maps.MarkerLibrary;
	places: google.maps.PlacesLibrary;
	routes: google.maps.RoutesLibrary;
	streetView: google.maps.StreetViewLibrary;
	geometry: google.maps.GeometryLibrary;
	core: google.maps.CoreLibrary;
}

let optionsConfigured = false;
let librariesPromise: Promise<LoadedMapsLibraries> | null = null;

export function hasValidApiKey(apiKey: string | undefined): boolean {
	const trimmed = apiKey?.trim() ?? '';
	return trimmed.length > 0 && trimmed !== 'your_google_maps_api_key_here';
}

export async function loadGoogleMapsLibraries(apiKey: string): Promise<LoadedMapsLibraries> {
	if (typeof window === 'undefined') {
		throw new Error('Google Maps JS API can only be loaded in the browser.');
	}
	if (!hasValidApiKey(apiKey)) {
		throw new Error('PUBLIC_GOOGLE_MAPS_API_KEY is missing or set to placeholder.');
	}

	if (!optionsConfigured) {
		setOptions({
			key: apiKey.trim(),
			v: 'weekly',
			language: 'en',
			region: 'US'
		});
		optionsConfigured = true;
	}

	if (!librariesPromise) {
		librariesPromise = Promise.all([
			importLibrary('maps'),
			importLibrary('marker'),
			importLibrary('places'),
			importLibrary('routes'),
			importLibrary('streetView'),
			importLibrary('geometry'),
			importLibrary('core')
		]).then(([maps, marker, places, routes, streetView, geometry, core]) => ({
			maps,
			marker,
			places,
			routes,
			streetView,
			geometry,
			core
		}));
	}

	return librariesPromise;
}

function formatPriceLevel(priceLevel: google.maps.places.PriceLevelString | null | undefined): string | null {
	switch (priceLevel) {
		case 'FREE':
			return 'Free';
		case 'INEXPENSIVE':
			return '$';
		case 'MODERATE':
			return '$$';
		case 'EXPENSIVE':
			return '$$$';
		case 'VERY_EXPENSIVE':
			return '$$$$';
		default:
			return null;
	}
}

export function normalizePlace(
	place: google.maps.places.Place,
	category: DiscoveryCategory | 'destination'
): PlaceItem | null {
	if (!place.location) {
		return null;
	}

	const firstPhoto = place.photos?.[0] ?? null;
	let photoUri: string | null = null;
	let photoAttribution: PlaceItem['photoAttribution'] = null;

	if (firstPhoto) {
		try {
			photoUri = firstPhoto.getURI({ maxWidth: 480, maxHeight: 320 });
			const firstAttr = firstPhoto.authorAttributions?.[0];
			if (firstAttr?.displayName) {
				photoAttribution = {
					displayName: firstAttr.displayName,
					uri: firstAttr.uri ?? null
				};
			}
		} catch {
			photoUri = null;
		}
	}

	return {
		id: place.id,
		displayName: place.displayName ?? 'Selected Place',
		formattedAddress: place.formattedAddress ?? '',
		location: {
			lat: place.location.lat(),
			lng: place.location.lng()
		},
		rating: typeof place.rating === 'number' ? place.rating : null,
		userRatingCount: typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
		weekdayDescriptions: place.regularOpeningHours?.weekdayDescriptions ?? [],
		photoUri,
		photoAttribution,
		primaryTypeDisplayName: place.primaryTypeDisplayName ?? null,
		priceLevel: formatPriceLevel(place.priceLevel),
		googleMapsUri: place.googleMapsURI ?? null,
		utcOffsetMinutes: typeof place.utcOffsetMinutes === 'number' ? place.utcOffsetMinutes : null,
		category
	};
}

export async function searchDestinationPlaces(
	placesLib: google.maps.PlacesLibrary,
	destinationName: string,
	center: LatLngPoint,
	category: DiscoveryCategory
): Promise<PlaceItem[]> {
	const { Place, SearchNearbyRankPreference } = placesLib;

	if (category === 'hotels') {
		try {
			const nearbyRes = await Place.searchNearby({
				fields: PLACE_DISCOVERY_FIELDS,
				locationRestriction: {
					center,
					radius: 8000
				},
				includedPrimaryTypes: ['hotel', 'lodging'],
				maxResultCount: 8,
				rankPreference: SearchNearbyRankPreference.POPULARITY,
				language: 'en'
			});

			const normalizedNearby = nearbyRes.places
				.map((p) => normalizePlace(p, 'hotels'))
				.filter((p): p is PlaceItem => p !== null);

			if (normalizedNearby.length > 0) {
				return normalizedNearby;
			}
		} catch {
			// Fall back to text search below if nearby search is constrained for a rural coordinate
		}
	}

	const queryMap: Record<DiscoveryCategory, string> = {
		attractions: `top tourist attractions in ${destinationName}`,
		restaurants: `top rated restaurants in ${destinationName}`,
		hotels: `best hotels in ${destinationName}`
	};

	const textRes = await Place.searchByText({
		textQuery: queryMap[category],
		fields: PLACE_DISCOVERY_FIELDS,
		locationBias: {
			center,
			radius: 15000
		},
		maxResultCount: 8,
		language: 'en'
	});

	return textRes.places
		.map((p) => normalizePlace(p, category))
		.filter((p): p is PlaceItem => p !== null);
}

export async function fetchDestinationTimeZone(
	location: LatLngPoint,
	fallbackUtcOffsetMinutes: number | null
): Promise<TimeZoneInfo> {
	try {
		const res = await fetch(
			`/api/timezone?lat=${encodeURIComponent(String(location.lat))}&lng=${encodeURIComponent(String(location.lng))}`
		);
		if (res.ok) {
			const data = (await res.json()) as {
				status?: string;
				timeZoneId?: string;
				timeZoneName?: string;
				rawOffset?: number;
				dstOffset?: number;
			};
			if (data.status === 'OK' && data.timeZoneId) {
				const raw = data.rawOffset ?? 0;
				const dst = data.dstOffset ?? 0;
				return {
					timeZoneId: data.timeZoneId,
					timeZoneName: data.timeZoneName || data.timeZoneId,
					rawOffsetSeconds: raw,
					dstOffsetSeconds: dst,
					totalOffsetMinutes: Math.round((raw + dst) / 60),
					source: 'timezone-api'
				};
			}
		}
	} catch {
		// Fall through to Place.utcOffsetMinutes fallback
	}

	if (typeof fallbackUtcOffsetMinutes === 'number') {
		return {
			timeZoneId: '',
			timeZoneName: 'Destination Local Time',
			rawOffsetSeconds: fallbackUtcOffsetMinutes * 60,
			dstOffsetSeconds: 0,
			totalOffsetMinutes: fallbackUtcOffsetMinutes,
			source: 'places-offset'
		};
	}

	const localOffsetMinutes = -new Date().getTimezoneOffset();
	return {
		timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
		timeZoneName: 'Local Reference Time',
		rawOffsetSeconds: localOffsetMinutes * 60,
		dstOffsetSeconds: 0,
		totalOffsetMinutes: localOffsetMinutes,
		source: 'local-fallback'
	};
}

export function formatUtcOffset(totalOffsetMinutes: number): string {
	const sign = totalOffsetMinutes >= 0 ? '+' : '-';
	const abs = Math.abs(totalOffsetMinutes);
	const hours = Math.floor(abs / 60);
	const mins = abs % 60;
	if (mins === 0) {
		return `UTC${sign}${hours}`;
	}
	return `UTC${sign}${hours}:${String(mins).padStart(2, '0')}`;
}

export function formatDestinationClock(nowMs: number, tz: TimeZoneInfo): {
	timeText: string;
	dateText: string;
	offsetText: string;
} {
	const offsetText = formatUtcOffset(tz.totalOffsetMinutes);

	if (tz.timeZoneId) {
		try {
			const now = new Date(nowMs);
			const timeText = new Intl.DateTimeFormat('en-US', {
				timeZone: tz.timeZoneId,
				hour: '2-digit',
				minute: '2-digit',
				second: '2-digit',
				hour12: true
			}).format(now);
			const dateText = new Intl.DateTimeFormat('en-US', {
				timeZone: tz.timeZoneId,
				weekday: 'short',
				month: 'short',
				day: 'numeric'
			}).format(now);
			return { timeText, dateText, offsetText };
		} catch {
			// Fall back to offset arithmetic below
		}
	}

	const shifted = new Date(nowMs + tz.totalOffsetMinutes * 60_000);
	const timeText = new Intl.DateTimeFormat('en-US', {
		timeZone: 'UTC',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
		hour12: true
	}).format(shifted);
	const dateText = new Intl.DateTimeFormat('en-US', {
		timeZone: 'UTC',
		weekday: 'short',
		month: 'short',
		day: 'numeric'
	}).format(shifted);

	return { timeText, dateText, offsetText };
}

export function formatDistance(distanceMeters: number): string {
	if (distanceMeters >= 1000) {
		return `${(distanceMeters / 1000).toFixed(1)} km`;
	}
	return `${Math.round(distanceMeters)} m`;
}

export function formatDuration(durationMillis: number): string {
	const totalMinutes = Math.max(1, Math.round(durationMillis / 60_000));
	const hours = Math.floor(totalMinutes / 60);
	const mins = totalMinutes % 60;
	if (hours > 0 && mins > 0) {
		return `${hours} hr ${mins} min`;
	}
	if (hours > 0) {
		return `${hours} hr`;
	}
	return `${mins} min`;
}

function toSdkTravelMode(mode: TravelModeChoice): google.maps.TravelModeString {
	switch (mode) {
		case 'WALK':
			return 'WALKING';
		case 'TRANSIT':
			return 'TRANSIT';
		default:
			return 'DRIVING';
	}
}

export async function computeDayRoute(
	routesLib: google.maps.RoutesLibrary,
	day: DayId,
	stops: PlaceItem[],
	travelMode: TravelModeChoice,
	optimize: boolean
): Promise<RouteSummary | null> {
	if (stops.length < 2) {
		return null;
	}

	const { Route } = routesLib;
	const sdkMode = toSdkTravelMode(travelMode);

	// Routes API TRANSIT does not support intermediate waypoints or waypoint optimization.
	// Compute each consecutive leg independently and stitch the summary and path cleanly.
	if (sdkMode === 'TRANSIT' && stops.length > 2) {
		const allPath: google.maps.LatLngLiteral[] = [];
		const legs: RouteLegSummary[] = [];
		let totalDistance = 0;
		let totalDuration = 0;

		for (let i = 0; i < stops.length - 1; i++) {
			const fromStop = stops[i];
			const toStop = stops[i + 1];
			try {
				const res = await Route.computeRoutes({
					origin: fromStop.location,
					destination: toStop.location,
					travelMode: 'TRANSIT',
					fields: ['path', 'distanceMeters', 'durationMillis'],
					internalUsageAttributionIds: [USAGE_ATTRIBUTION_ID]
				});
				const legRoute = res.routes?.[0];
				if (legRoute) {
					const legDist = legRoute.distanceMeters ?? 0;
					const legDur = legRoute.durationMillis ?? 0;
					totalDistance += legDist;
					totalDuration += legDur;
					legs.push({
						fromName: fromStop.displayName,
						toName: toStop.displayName,
						distanceMeters: legDist,
						durationMillis: legDur
					});
					for (const pt of legRoute.path ?? []) {
						allPath.push({ lat: pt.lat, lng: pt.lng });
					}
					continue;
				}
			} catch {
				// Fall back to walking leg if transit has no coverage between two stops
			}

			const walkFallback = await Route.computeRoutes({
				origin: fromStop.location,
				destination: toStop.location,
				travelMode: 'WALKING',
				fields: ['path', 'distanceMeters', 'durationMillis'],
				internalUsageAttributionIds: [USAGE_ATTRIBUTION_ID]
			});
			const walkRoute = walkFallback.routes?.[0];
			if (walkRoute) {
				const legDist = walkRoute.distanceMeters ?? 0;
				const legDur = walkRoute.durationMillis ?? 0;
				totalDistance += legDist;
				totalDuration += legDur;
				legs.push({
					fromName: fromStop.displayName,
					toName: toStop.displayName,
					distanceMeters: legDist,
					durationMillis: legDur
				});
				for (const pt of walkRoute.path ?? []) {
					allPath.push({ lat: pt.lat, lng: pt.lng });
				}
			}
		}

		return {
			day,
			travelMode,
			distanceMeters: totalDistance,
			durationMillis: totalDuration,
			path: allPath,
			legs,
			optimizedOrderApplied: false,
			optimizedIntermediateIndices: [],
			notice: optimize
				? 'Transit routes do not support waypoint reordering; switch to Drive or Walk to optimize order.'
				: null
		};
	}

	const canOptimize = optimize && stops.length >= 3 && sdkMode !== 'TRANSIT';
	const fields = [
		'path',
		'distanceMeters',
		'durationMillis',
		'legs',
		...(canOptimize ? ['optimizedIntermediateWaypointIndices'] : [])
	];

	const request: google.maps.routes.ComputeRoutesRequest = {
		origin: stops[0].location,
		destination: stops[stops.length - 1].location,
		intermediates:
			stops.length > 2
				? stops.slice(1, -1).map((stop) => ({
						location: stop.location,
						vehicleStopover: sdkMode === 'DRIVING' ? true : undefined
					}))
				: undefined,
		travelMode: sdkMode,
		optimizeWaypointOrder: canOptimize ? true : undefined,
		fields,
		internalUsageAttributionIds: [USAGE_ATTRIBUTION_ID]
	};

	const { routes } = await Route.computeRoutes(request);
	const primary = routes?.[0];
	if (!primary) {
		return null;
	}

	const optimizedIndices = primary.optimizedIntermediateWaypointIndices ?? [];
	const reorderedIntermediates =
		canOptimize && optimizedIndices.length === stops.length - 2
			? optimizedIndices.map((idx) => stops[1 + idx])
			: stops.slice(1, -1);
	const orderedStops =
		stops.length > 2 ? [stops[0], ...reorderedIntermediates, stops[stops.length - 1]] : stops;

	const legs: RouteLegSummary[] = (primary.legs ?? []).map((leg, idx) => ({
		fromName: orderedStops[idx]?.displayName ?? `Stop ${idx + 1}`,
		toName: orderedStops[idx + 1]?.displayName ?? `Stop ${idx + 2}`,
		distanceMeters: leg.distanceMeters ?? 0,
		durationMillis: leg.durationMillis ?? 0
	}));

	const path = (primary.path ?? []).map((pt) => ({
		lat: pt.lat,
		lng: pt.lng
	}));

	return {
		day,
		travelMode,
		distanceMeters: primary.distanceMeters ?? 0,
		durationMillis: primary.durationMillis ?? 0,
		path,
		legs,
		optimizedOrderApplied: canOptimize && optimizedIndices.length === stops.length - 2,
		optimizedIntermediateIndices: optimizedIndices,
		notice: null
	};
}
