import type {
	CommuteLegResult,
	CommuteSummary,
	LatLngPoint,
	NearbyAmenity
} from '#lib/types/realEstate';
import { formatDistance, formatDurationMillis } from '#lib/data/sfProperties';
import { GMP_ATTRIBUTION_ID, type LoadedGmpLibraries } from '#lib/maps/gmpLoader';

const NEARBY_RADIUS_METERS = 5000;

interface CategorySearchConfig {
	category: NearbyAmenity['category'];
	includedPrimaryTypes: string[];
}

const AMENITY_CATEGORIES: CategorySearchConfig[] = [
	{
		category: 'schools',
		includedPrimaryTypes: ['school', 'primary_school', 'secondary_school']
	},
	{
		category: 'groceries',
		includedPrimaryTypes: ['supermarket', 'grocery_store']
	},
	{
		category: 'transit',
		includedPrimaryTypes: [
			'subway_station',
			'train_station',
			'light_rail_station',
			'transit_station',
			'bus_station'
		]
	}
];

function extractLatLng(location: google.maps.LatLng | google.maps.LatLngLiteral | null | undefined): LatLngPoint | null {
	if (!location) return null;
	if (typeof (location as google.maps.LatLng).lat === 'function') {
		const ll = location as google.maps.LatLng;
		return { lat: ll.lat(), lng: ll.lng() };
	}
	const lit = location as google.maps.LatLngLiteral;
	return { lat: lit.lat, lng: lit.lng };
}

export async function fetchNearbyAmenities(
	center: LatLngPoint,
	libs: Pick<LoadedGmpLibraries, 'places' | 'geometry' | 'core'>
): Promise<NearbyAmenity[]> {
	const { Place, SearchNearbyRankPreference } = libs.places;
	const { spherical } = libs.geometry;
	const originLatLng = new libs.core.LatLng(center.lat, center.lng);

	const results = await Promise.allSettled(
		AMENITY_CATEGORIES.map(async ({ category, includedPrimaryTypes }) => {
			const { places } = await Place.searchNearby({
				fields: [
					'id',
					'displayName',
					'formattedAddress',
					'location',
					'primaryType',
					'primaryTypeDisplayName',
					'rating',
					'userRatingCount',
					'googleMapsURI'
				],
				locationRestriction: {
					center,
					radius: NEARBY_RADIUS_METERS
				},
				includedPrimaryTypes,
				maxResultCount: 6,
				rankPreference: SearchNearbyRankPreference.DISTANCE
			});

			return places
				.map((place: google.maps.places.Place): NearbyAmenity | null => {
					const pt = extractLatLng(place.location);
					if (!pt) return null;
					const distanceMeters = spherical.computeDistanceBetween(
						originLatLng,
						new libs.core.LatLng(pt.lat, pt.lng)
					);
					return {
						id: place.id ?? `${category}-${pt.lat}-${pt.lng}`,
						name: place.displayName ?? 'Unnamed Place',
						address: place.formattedAddress ?? '',
						category,
						primaryType: place.primaryTypeDisplayName ?? place.primaryType ?? category,
						distanceMeters,
						lat: pt.lat,
						lng: pt.lng,
						rating: typeof place.rating === 'number' ? place.rating : null,
						userRatingCount:
							typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
						googleMapsUri: place.googleMapsURI ?? null
					};
				})
				.filter((item: NearbyAmenity | null): item is NearbyAmenity => item !== null);
		})
	);

	const seenIds = new Set<string>();
	const combined: NearbyAmenity[] = [];

	for (const res of results) {
		if (res.status === 'fulfilled') {
			for (const item of res.value) {
				if (!seenIds.has(item.id)) {
					seenIds.add(item.id);
					combined.push(item);
				}
			}
		}
	}

	combined.sort((a, b) => a.distanceMeters - b.distanceMeters);
	return combined;
}

export async function resolveWorkplaceLocation(
	query: string,
	libs: Pick<LoadedGmpLibraries, 'places' | 'geocoding'>
): Promise<{ label: string; point: LatLngPoint } | null> {
	const trimmed = query.trim();
	if (!trimmed) return null;

	try {
		const { places } = await libs.places.Place.searchByText({
			textQuery: trimmed,
			fields: ['id', 'displayName', 'formattedAddress', 'location'],
			locationBias: {
				center: { lat: 37.7749, lng: -122.4194 },
				radius: 30000
			},
			maxResultCount: 1
		});

		const first = places[0];
		const pt = extractLatLng(first?.location);
		if (first && pt) {
			return {
				label: first.displayName || first.formattedAddress || trimmed,
				point: pt
			};
		}
	} catch {
		// Fall back to Geocoder below
	}

	try {
		const geocoder = new libs.geocoding.Geocoder();
		const response = await geocoder.geocode({
			address: trimmed,
			region: 'US'
		});
		const first = response.results[0];
		const pt = extractLatLng(first?.geometry?.location);
		if (first && pt) {
			return {
				label: first.formatted_address || trimmed,
				point: pt
			};
		}
	} catch {
		return null;
	}

	return null;
}

async function computeRouteLegViaFallback(
	mode: 'DRIVING' | 'TRANSIT',
	origin: LatLngPoint,
	destination: LatLngPoint,
	libs: Pick<LoadedGmpLibraries, 'routes'>
): Promise<{ leg: CommuteLegResult; path: LatLngPoint[] }> {
	const { Route } = libs.routes;
	const request: google.maps.routes.ComputeRoutesRequest = {
		origin,
		destination,
		travelMode: mode,
		fields: ['durationMillis', 'distanceMeters', 'localizedValues', 'path'],
		internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
	};
	if (mode === 'DRIVING') {
		request.routingPreference = 'TRAFFIC_AWARE';
	}

	const { routes } = await Route.computeRoutes(request);
	const first = routes?.[0];
	if (!first) {
		return {
			leg: {
				mode,
				durationText: 'Unavailable',
				distanceText: '—',
				durationMillis: null,
				distanceMeters: null,
				available: false,
				note: 'No route found'
			},
			path: []
		};
	}

	const durationMillis = first.durationMillis ?? null;
	const distanceMeters = first.distanceMeters ?? null;
	const path = (first.path ?? []).map((pt: google.maps.LatLngAltitude) => ({
		lat: pt.lat,
		lng: pt.lng
	}));

	return {
		leg: {
			mode,
			durationText: first.localizedValues?.duration ?? formatDurationMillis(durationMillis),
			distanceText: first.localizedValues?.distance ?? formatDistance(distanceMeters),
			durationMillis,
			distanceMeters,
			available: true
		},
		path
	};
}

export async function computeWorkplaceCommute(
	origin: LatLngPoint,
	originLabel: string,
	destination: LatLngPoint,
	destinationLabel: string,
	libs: Pick<LoadedGmpLibraries, 'routes'>
): Promise<CommuteSummary> {
	const { RouteMatrix } = libs.routes;
	let computedVia: CommuteSummary['computedVia'] = 'RouteMatrix';

	const runMatrixMode = async (mode: 'DRIVING' | 'TRANSIT'): Promise<CommuteLegResult> => {
		const request: google.maps.routes.ComputeRouteMatrixRequest = {
			origins: [origin],
			destinations: [destination],
			travelMode: mode,
			fields: ['condition', 'distanceMeters', 'durationMillis', 'localizedValues'],
			internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
		};
		if (mode === 'DRIVING') {
			request.routingPreference = 'TRAFFIC_AWARE';
		}

		const { matrix } = await RouteMatrix.computeRouteMatrix(request);
		const item = matrix.rows[0]?.items[0];
		if (!item || item.condition !== 'ROUTE_EXISTS') {
			return {
				mode,
				durationText: 'No route',
				distanceText: '—',
				durationMillis: null,
				distanceMeters: null,
				available: false,
				note: item?.error?.message ?? 'No route available for this mode'
			};
		}

		const durationMillis = item.durationMillis ?? null;
		const distanceMeters = item.distanceMeters ?? null;
		return {
			mode,
			durationText: item.localizedValues?.duration ?? formatDurationMillis(durationMillis),
			distanceText: item.localizedValues?.distance ?? formatDistance(distanceMeters),
			durationMillis,
			distanceMeters,
			available: true
		};
	};

	let driving: CommuteLegResult;
	let transit: CommuteLegResult;
	let routePath: LatLngPoint[] = [];

	try {
		const [driveRes, transitRes] = await Promise.all([
			runMatrixMode('DRIVING'),
			runMatrixMode('TRANSIT')
		]);
		driving = driveRes;
		transit = transitRes;
	} catch {
		computedVia = 'RouteFallback';
		const [driveFallback, transitFallback] = await Promise.allSettled([
			computeRouteLegViaFallback('DRIVING', origin, destination, libs),
			computeRouteLegViaFallback('TRANSIT', origin, destination, libs)
		]);

		if (driveFallback.status === 'fulfilled') {
			driving = driveFallback.value.leg;
			routePath = driveFallback.value.path;
		} else {
			driving = {
				mode: 'DRIVING',
				durationText: 'Unavailable',
				distanceText: '—',
				durationMillis: null,
				distanceMeters: null,
				available: false,
				note: driveFallback.reason instanceof Error ? driveFallback.reason.message : 'Error'
			};
		}

		if (transitFallback.status === 'fulfilled') {
			transit = transitFallback.value.leg;
		} else {
			transit = {
				mode: 'TRANSIT',
				durationText: 'Unavailable',
				distanceText: '—',
				durationMillis: null,
				distanceMeters: null,
				available: false,
				note: transitFallback.reason instanceof Error ? transitFallback.reason.message : 'Error'
			};
		}
	}

	if (routePath.length === 0 && driving.available) {
		try {
			const polyRes = await computeRouteLegViaFallback('DRIVING', origin, destination, libs);
			routePath = polyRes.path;
		} catch {
			// Polyline preview is optional
		}
	}

	return {
		originLabel,
		destinationLabel,
		destinationPoint: destination,
		driving,
		transit,
		routePath,
		computedVia
	};
}
