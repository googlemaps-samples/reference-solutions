import { setOptions, importLibrary } from '@googlemaps/js-api-loader';
import { GMP_ATTRIBUTION_ID, MIAMI_CENTER } from './miamiData';
import {
	checkPathFloodIntersections,
	checkPointInFloodZones,
	computeSafeBypassCandidates,
	formatDistance,
	haversineMeters,
	toLatLngPoint,
	type FloodPolygonEntry
} from './geoUtils';
import type {
	EvacuationRouteSummary,
	LatLngPoint,
	RouteStepSummary,
	ShelterResult,
	WeatherSummary
} from './types';

export interface LoadedMapsLibraries {
	core: google.maps.CoreLibrary;
	maps: google.maps.MapsLibrary;
	marker: google.maps.MarkerLibrary;
	places: google.maps.PlacesLibrary;
	routes: google.maps.RoutesLibrary;
	geocoding: google.maps.GeocodingLibrary;
	elevation: google.maps.ElevationLibrary;
	geometry: google.maps.GeometryLibrary;
}

let optionsConfigured = false;

export async function loadMapsLibraries(apiKey: string): Promise<LoadedMapsLibraries> {
	if (!optionsConfigured) {
		setOptions({
			key: apiKey,
			v: 'weekly',
			language: 'en',
			region: 'US'
		});
		optionsConfigured = true;
	}

	const [core, maps, marker, places, routes, geocoding, elevation, geometry] = await Promise.all([
		importLibrary('core'),
		importLibrary('maps'),
		importLibrary('marker'),
		importLibrary('places'),
		importLibrary('routes'),
		importLibrary('geocoding'),
		importLibrary('elevation'),
		importLibrary('geometry')
	]);

	return { core, maps, marker, places, routes, geocoding, elevation, geometry };
}

export async function reverseGeocodePoint(
	geocoder: google.maps.Geocoder,
	point: LatLngPoint
): Promise<string> {
	try {
		const { results } = await geocoder.geocode({ location: point });
		if (results && results.length > 0 && results[0].formatted_address) {
			return results[0].formatted_address;
		}
		return `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)} (Miami, FL)`;
	} catch {
		return `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)} (Address lookup unavailable)`;
	}
}

export async function fetchPointElevation(
	elevator: google.maps.ElevationService,
	point: LatLngPoint
): Promise<{ elevationMeters: number | null; resolutionMeters: number | null }> {
	try {
		const { results } = await elevator.getElevationForLocations({ locations: [point] });
		if (results && results.length > 0 && typeof results[0].elevation === 'number') {
			return {
				elevationMeters: Number(results[0].elevation.toFixed(2)),
				resolutionMeters:
					typeof results[0].resolution === 'number'
						? Number(results[0].resolution.toFixed(1))
						: null
			};
		}
		return { elevationMeters: null, resolutionMeters: null };
	} catch {
		return { elevationMeters: null, resolutionMeters: null };
	}
}

interface WeatherApiResponse {
	weatherCondition?: {
		description?: { text?: string };
		type?: string;
	};
	temperature?: { degrees?: number; unit?: string };
	wind?: {
		direction?: { cardinal?: string; degrees?: number };
		speed?: { value?: number; unit?: string };
		gust?: { value?: number; unit?: string };
	};
	precipitation?: {
		probability?: { percent?: number; type?: string };
		qpf?: { quantity?: number; unit?: string };
	};
}

function formatCardinalShort(cardinal?: string): string {
	if (!cardinal) return '';
	const map: Record<string, string> = {
		NORTH: 'N',
		NORTH_NORTHEAST: 'NNE',
		NORTHEAST: 'NE',
		EAST_NORTHEAST: 'ENE',
		EAST: 'E',
		EAST_SOUTHEAST: 'ESE',
		SOUTHEAST: 'SE',
		SOUTH_SOUTHEAST: 'SSE',
		SOUTH: 'S',
		SOUTH_SOUTHWEST: 'SSW',
		SOUTHWEST: 'SW',
		WEST_SOUTHWEST: 'WSW',
		WEST: 'W',
		WEST_NORTHWEST: 'WNW',
		NORTHWEST: 'NW',
		NORTH_NORTHWEST: 'NNW'
	};
	return map[cardinal] ?? cardinal;
}

export async function fetchCurrentWeather(
	apiKey: string,
	point: LatLngPoint
): Promise<WeatherSummary> {
	const fallback: WeatherSummary = {
		conditionText: 'Weather lookup unavailable',
		temperatureLabel: '--',
		windSpeedLabel: '--',
		windGustLabel: '--',
		windDirection: '--',
		precipitationChance: '--',
		precipitationAmount: '--',
		isAvailable: false
	};

	if (!apiKey) return fallback;

	const url = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
	url.searchParams.set('key', apiKey);
	url.searchParams.set('location.latitude', String(point.lat));
	url.searchParams.set('location.longitude', String(point.lng));
	url.searchParams.set('unitsSystem', 'IMPERIAL');
	url.searchParams.set('languageCode', 'en');

	try {
		const res = await fetch(url.toString(), { method: 'GET' });
		if (!res.ok) {
			return {
				...fallback,
				errorMessage: `Weather API HTTP ${res.status}`
			};
		}

		const data = (await res.json()) as WeatherApiResponse;
		const cond = data.weatherCondition?.description?.text ?? data.weatherCondition?.type ?? 'Observed';
		const tempDeg = data.temperature?.degrees;
		const tempUnit = data.temperature?.unit === 'CELSIUS' ? '°C' : '°F';
		const windSpd = data.wind?.speed?.value;
		const windUnit = data.wind?.speed?.unit === 'KILOMETERS_PER_HOUR' ? 'km/h' : 'mph';
		const gustSpd = data.wind?.gust?.value;
		const windDir = formatCardinalShort(data.wind?.direction?.cardinal);
		const pop = data.precipitation?.probability?.percent;
		const qpf = data.precipitation?.qpf?.quantity;
		const qpfUnit = data.precipitation?.qpf?.unit === 'MILLIMETERS' ? 'mm' : 'in';

		return {
			conditionText: cond,
			temperatureLabel: typeof tempDeg === 'number' ? `${Math.round(tempDeg)}${tempUnit}` : '--',
			windSpeedLabel: typeof windSpd === 'number' ? `${Math.round(windSpd)} ${windUnit}` : '--',
			windGustLabel: typeof gustSpd === 'number' ? `${Math.round(gustSpd)} ${windUnit}` : 'None',
			windDirection: windDir || (typeof data.wind?.direction?.degrees === 'number' ? `${data.wind.direction.degrees}°` : '--'),
			precipitationChance: typeof pop === 'number' ? `${pop}%` : '--',
			precipitationAmount: typeof qpf === 'number' ? `${qpf.toFixed(2)} ${qpfUnit}` : '0.00 in',
			isAvailable: true
		};
	} catch {
		return {
			...fallback,
			errorMessage: 'Weather service unreachable'
		};
	}
}

export async function searchNearbyShelters(
	placesLib: google.maps.PlacesLibrary,
	geometryLib: google.maps.GeometryLibrary,
	CoreLatLng: typeof google.maps.LatLng,
	query: string,
	origin: LatLngPoint,
	floodZones: FloodPolygonEntry[]
): Promise<ShelterResult[]> {
	const cleanQuery = query.trim() || 'hospital and community center in Miami, FL';

	const request: google.maps.places.SearchByTextRequest = {
		textQuery: cleanQuery,
		fields: [
			'id',
			'displayName',
			'formattedAddress',
			'location',
			'types',
			'rating',
			'userRatingCount',
			'businessStatus',
			'regularOpeningHours'
		],
		locationBias: {
			center: MIAMI_CENTER,
			radius: 12000
		},
		maxResultCount: 10,
		language: 'en-US',
		region: 'us',
		internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
	};

	const { places } = await placesLib.Place.searchByText(request);
	const results: ShelterResult[] = [];

	for (const place of places) {
		if (!place.location) continue;
		const loc = toLatLngPoint(place.location);
		const types = place.types ?? [];
		const isHospital =
			types.includes('hospital') ||
			types.includes('emergency_room') ||
			types.includes('medical_center') ||
			(place.displayName ?? '').toLowerCase().includes('hospital');

		const hits = checkPointInFloodZones(loc, floodZones, geometryLib, CoreLatLng);

		results.push({
			id: place.id,
			name: place.displayName ?? 'Miami Emergency Facility',
			address: place.formattedAddress ?? 'Miami, FL',
			location: loc,
			types,
			category: isHospital ? 'hospital' : 'community_center',
			rating: typeof place.rating === 'number' ? place.rating : null,
			userRatingCount: typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
			businessStatus: place.businessStatus ?? null,
			weekdayDescriptions: place.regularOpeningHours?.weekdayDescriptions ?? [],
			distanceFromOriginMeters: Math.round(haversineMeters(origin, loc)),
			insideFloodZone: hits.length > 0,
			intersectingZoneNames: hits.map((h) => h.name)
		});
	}

	// Prioritize safe shelters outside flood zones, then closest distance to origin
	results.sort((a, b) => {
		if (a.insideFloodZone !== b.insideFloodZone) {
			return a.insideFloodZone ? 1 : -1;
		}
		return a.distanceFromOriginMeters - b.distanceFromOriginMeters;
	});

	return results;
}

function extractRouteSteps(route: google.maps.routes.Route): RouteStepSummary[] {
	const steps: RouteStepSummary[] = [];
	const legs = route.legs ?? [];
	for (const leg of legs) {
		for (const step of leg.steps ?? []) {
			const instruction = step.instructions?.trim();
			if (instruction) {
				steps.push({
					instruction,
					distanceText: formatDistance(step.distanceMeters ?? 0)
				});
			}
		}
	}
	return steps.slice(0, 6);
}

export async function computeSafeEvacuationRoute(
	routesLib: google.maps.RoutesLibrary,
	geometryLib: google.maps.GeometryLibrary,
	CoreLatLng: typeof google.maps.LatLng,
	origin: LatLngPoint,
	shelter: ShelterResult,
	avoidFloodZones: boolean,
	floodZones: FloodPolygonEntry[]
): Promise<{ route: google.maps.routes.Route; summary: EvacuationRouteSummary } | null> {
	const baseRequest: google.maps.routes.ComputeRoutesRequest = {
		origin,
		destination: shelter.location,
		travelMode: 'DRIVING',
		computeAlternativeRoutes: true,
		fields: ['path', 'distanceMeters', 'durationMillis', 'routeLabels', 'legs'],
		internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
	};

	const { routes } = await routesLib.Route.computeRoutes(baseRequest);
	if (!routes || routes.length === 0) {
		return null;
	}

	// Evaluate all initial routes (primary + alternatives) against active flood-hazard polygons
	const evaluated = routes.map((r) => {
		const hits = checkPathFloodIntersections(r.path ?? [], floodZones, geometryLib, CoreLatLng);
		return { route: r, hits };
	});

	let chosen = evaluated[0];
	let bypassApplied = false;
	let viaWaypointUsed: LatLngPoint | null = null;

	if (avoidFloodZones) {
		const clearInitial = evaluated.find((item) => item.hits.length === 0);
		if (clearInitial) {
			chosen = clearInitial;
			if (clearInitial !== evaluated[0]) {
				bypassApplied = true;
			}
		} else {
			// All direct routes intersect at least one flood polygon; compute safe perimeter via-waypoints
			const candidates = computeSafeBypassCandidates(
				origin,
				shelter.location,
				chosen.hits,
				floodZones,
				geometryLib,
				CoreLatLng
			);

			for (const candidate of candidates) {
				try {
					const detourReq: google.maps.routes.ComputeRoutesRequest = {
						origin,
						destination: shelter.location,
						travelMode: 'DRIVING',
						intermediates: [{ location: candidate, via: true }],
						fields: ['path', 'distanceMeters', 'durationMillis', 'routeLabels', 'legs'],
						internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
					};
					const detourRes = await routesLib.Route.computeRoutes(detourReq);
					const detourRoute = detourRes.routes?.[0];
					if (!detourRoute) continue;

					const detourHits = checkPathFloodIntersections(
						detourRoute.path ?? [],
						floodZones,
						geometryLib,
						CoreLatLng
					);

					if (detourHits.length < chosen.hits.length || detourHits.length === 0) {
						chosen = { route: detourRoute, hits: detourHits };
						bypassApplied = true;
						viaWaypointUsed = candidate;
						if (detourHits.length === 0) break;
					}
				} catch {
					// Continue trying next safe perimeter candidate
				}
			}
		}
	}

	return {
		route: chosen.route,
		summary: {
			shelterId: shelter.id,
			shelterName: shelter.name,
			shelterAddress: shelter.address,
			distanceMeters: chosen.route.distanceMeters ?? shelter.distanceFromOriginMeters,
			durationMillis: chosen.route.durationMillis ?? 0,
			avoidFloodActive: avoidFloodZones,
			bypassApplied,
			intersectsFloodZone: chosen.hits.length > 0,
			intersectingZones: chosen.hits.map((h) => h.name),
			viaWaypointUsed,
			steps: extractRouteSteps(chosen.route)
		}
	};
}
