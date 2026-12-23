import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getGoogleMapsApiKey, isValidLatLng } from '#lib/server/gmp';
import { parseDurationSeconds } from '#lib/rideshare';
import type { ComputedRoute, EmissionType } from '#lib/types';

const ROUTES_COMPUTE_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';
const FIELD_MASK =
	'routes.distanceMeters,routes.duration,routes.staticDuration,routes.polyline.encodedPolyline,routes.routeLabels,routes.travelAdvisory.fuelConsumptionMicroliters,routes.localizedValues';

const VALID_EMISSION_TYPES = new Set<EmissionType>(['GASOLINE', 'HYBRID', 'ELECTRIC']);

interface UpstreamRoute {
	distanceMeters?: number;
	duration?: string;
	staticDuration?: string;
	polyline?: { encodedPolyline?: string };
	routeLabels?: string[];
	travelAdvisory?: { fuelConsumptionMicroliters?: string };
	localizedValues?: {
		distance?: { text?: string };
		duration?: { text?: string };
	};
}

export const POST: RequestHandler = async ({ request }) => {
	const apiKey = getGoogleMapsApiKey();
	if (!apiKey) {
		return json(
			{ error: 'PUBLIC_GOOGLE_MAPS_API_KEY is not configured on the server.' },
			{ status: 500 }
		);
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid JSON request body.' }, { status: 400 });
	}

	const payload = body as Record<string, unknown>;
	const origin = payload?.origin;
	const destination = payload?.destination;
	if (!isValidLatLng(origin) || !isValidLatLng(destination)) {
		return json(
			{ error: 'Valid origin and destination { lat, lng } coordinates are required.' },
			{ status: 400 }
		);
	}

	const rawEmission = payload?.emissionType;
	const emissionType: EmissionType =
		typeof rawEmission === 'string' && VALID_EMISSION_TYPES.has(rawEmission as EmissionType)
			? (rawEmission as EmissionType)
			: 'GASOLINE';

	const includeEcoReference = payload?.includeEcoReference !== false;

	const upstreamBody: Record<string, unknown> = {
		origin: {
			location: {
				latLng: {
					latitude: origin.lat,
					longitude: origin.lng
				}
			}
		},
		destination: {
			location: {
				latLng: {
					latitude: destination.lat,
					longitude: destination.lng
				}
			}
		},
		travelMode: 'DRIVE',
		routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
		extraComputations: ['FUEL_CONSUMPTION'],
		routeModifiers: {
			vehicleInfo: {
				emissionType
			}
		},
		units: 'IMPERIAL',
		languageCode: 'en-US'
	};

	if (includeEcoReference) {
		upstreamBody.requestedReferenceRoutes = ['FUEL_EFFICIENT'];
	}

	try {
		const upstreamRes = await fetch(ROUTES_COMPUTE_URL, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-Goog-Api-Key': apiKey,
				'X-Goog-FieldMask': FIELD_MASK
			},
			body: JSON.stringify(upstreamBody)
		});

		const data = (await upstreamRes.json()) as {
			routes?: UpstreamRoute[];
			error?: { message?: string; status?: string };
		};

		if (!upstreamRes.ok) {
			return json(
				{
					error: data.error?.message || 'Routes API computeRoutes request failed.',
					status: data.error?.status || 'UPSTREAM_ERROR'
				},
				{ status: upstreamRes.status }
			);
		}

		const rawRoutes = data.routes ?? [];
		const normalize = (r: UpstreamRoute, key: 'fastest' | 'eco', label: string): ComputedRoute => ({
			key,
			label,
			routeLabels: r.routeLabels ?? [],
			distanceMeters: r.distanceMeters ?? 0,
			durationSeconds: parseDurationSeconds(r.duration),
			staticDurationSeconds: parseDurationSeconds(r.staticDuration || r.duration),
			encodedPolyline: r.polyline?.encodedPolyline ?? '',
			fuelConsumptionMicroliters: Number(r.travelAdvisory?.fuelConsumptionMicroliters ?? 0),
			localizedDistance: r.localizedValues?.distance?.text,
			localizedDuration: r.localizedValues?.duration?.text
		});

		const fastestRaw =
			rawRoutes.find((r) => r.routeLabels?.includes('DEFAULT_ROUTE')) ?? rawRoutes[0] ?? null;
		const ecoRaw =
			rawRoutes.find((r) => r.routeLabels?.includes('FUEL_EFFICIENT')) ?? fastestRaw;

		const fastest = fastestRaw ? normalize(fastestRaw, 'fastest', 'Fastest (Traffic-Aware)') : null;
		const eco =
			includeEcoReference && ecoRaw
				? normalize(ecoRaw, 'eco', 'Eco-Friendly (Fuel-Efficient)')
				: null;

		return json({ fastest, eco });
	} catch {
		return json({ error: 'Network error reaching Google Routes API.' }, { status: 502 });
	}
};
