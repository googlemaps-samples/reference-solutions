export interface LatLngPoint {
	lat: number;
	lng: number;
}

export interface BasketItem {
	id: string;
	name: string;
	category: 'Restaurant' | 'Grocery';
	quantity: number;
	unitPriceUsd: number;
}

export interface AddressValidationSummary {
	inputAddress: string;
	standardizedAddress: string;
	placeId: string | null;
	coordinates: LatLngPoint | null;
	validationGranularity: string;
	geocodeGranularity: string;
	addressComplete: boolean;
	hasUnconfirmedComponents: boolean;
	hasInferredComponents: boolean;
	hasReplacedComponents: boolean;
	isDeliverable: boolean;
	deliverabilityNote: string;
	metadata: {
		residential: boolean;
		business: boolean;
		poBox: boolean;
	};
	uspsData: {
		cassProcessed: boolean;
		dpvConfirmation: string | null;
		carrierRoute: string | null;
		standardizedCityStateZip: string | null;
	};
}

export interface RouteStepSummary {
	instruction: string;
	distanceMeters: number;
	durationSeconds: number;
}

export interface ComputedRouteSummary {
	distanceMeters: number;
	durationMillis: number;
	staticDurationMillis: number;
	formattedDistance: string;
	formattedEta: string;
	path: LatLngPoint[];
	encodedPolyline: string;
	steps: RouteStepSummary[];
}

export interface ZoneEvaluation {
	isInsidePolygon: boolean;
	isWithinDistanceLimit: boolean;
	eligible: boolean;
	tierLabel: string;
	feeUsd: number | null;
	reason: string;
}

export type OrderLifecycle = 'checkout' | 'confirmed' | 'en_route' | 'delivered';

export const USAGE_ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';
export const DEMO_MAP_ID = 'DEMO_MAP_ID';

export const KITCHEN_HUB = {
	name: 'Fulton Market Kitchen & Grocer',
	address: '845 W Fulton Market, Chicago, IL 60607',
	coords: { lat: 41.8868, lng: -87.6486 } satisfies LatLngPoint
};

export const SEED_CUSTOMER_ADDRESS = '401 N Michigan Ave, Chicago, IL 60611';
export const OUT_OF_ZONE_PRESET_ADDRESS = '5801 S Ellis Ave, Chicago, IL 60637';

export const MAX_DELIVERY_DISTANCE_METERS = 8000;

/**
 * Chicago delivery geofence polygon centered around Fulton Market:
 * covers West Loop, River North, Streeterville, Loop, Gold Coast,
 * Lincoln Park, Wicker Park, and Pilsen (~5-6 km envelope).
 */
export const DELIVERY_ZONE_POLYGON: LatLngPoint[] = [
	{ lat: 41.9225, lng: -87.6745 }, // Logan Square / Wicker North-West
	{ lat: 41.9265, lng: -87.6385 }, // Lincoln Park North
	{ lat: 41.9125, lng: -87.6195 }, // Gold Coast / Lakefront North
	{ lat: 41.8925, lng: -87.6125 }, // Streeterville / Navy Pier
	{ lat: 41.8685, lng: -87.6165 }, // South Loop / Museum Campus
	{ lat: 41.8535, lng: -87.6345 }, // Chinatown / South Boundary
	{ lat: 41.8545, lng: -87.6695 }, // Pilsen South-West
	{ lat: 41.8735, lng: -87.6865 }, // Medical District / West Loop West
	{ lat: 41.9015, lng: -87.6845 }, // West Town / Humboldt East
	{ lat: 41.9225, lng: -87.6745 }
];

export const BASKET_ITEMS: BasketItem[] = [
	{
		id: 'pizza-margherita',
		name: 'Wood-Fired Margherita Pizza',
		category: 'Restaurant',
		quantity: 1,
		unitPriceUsd: 18.5
	},
	{
		id: 'organic-avocados',
		name: 'Organic Hass Avocados (2-pack)',
		category: 'Grocery',
		quantity: 1,
		unitPriceUsd: 6.25
	},
	{
		id: 'sourdough-boule',
		name: 'Fulton Hearth Sourdough Boule',
		category: 'Grocery',
		quantity: 1,
		unitPriceUsd: 7.5
	},
	{
		id: 'green-juice',
		name: 'Cold-Pressed Kale & Ginger Juice',
		category: 'Restaurant',
		quantity: 1,
		unitPriceUsd: 5.75
	}
];

export const BASKET_SUBTOTAL_USD = BASKET_ITEMS.reduce(
	(sum, item) => sum + item.unitPriceUsd * item.quantity,
	0
);

export const TAX_RATE = 0.1025; // Chicago combined sales tax

export function evaluateDeliveryEligibility(
	distanceMeters: number,
	isInsidePolygon: boolean
): ZoneEvaluation {
	const isWithinDistanceLimit = distanceMeters <= MAX_DELIVERY_DISTANCE_METERS;

	if (!isInsidePolygon && !isWithinDistanceLimit) {
		return {
			isInsidePolygon,
			isWithinDistanceLimit,
			eligible: false,
			tierLabel: 'Out of Service Area',
			feeUsd: null,
			reason: `Drop-off is outside the Chicago delivery polygon and exceeds the 8.0 km road limit (${(distanceMeters / 1000).toFixed(2)} km).`
		};
	}

	if (!isInsidePolygon) {
		return {
			isInsidePolygon,
			isWithinDistanceLimit,
			eligible: false,
			tierLabel: 'Outside Polygon Zone',
			feeUsd: null,
			reason: 'Drop-off falls outside the Fulton Market polygon delivery boundary.'
		};
	}

	if (!isWithinDistanceLimit) {
		return {
			isInsidePolygon,
			isWithinDistanceLimit,
			eligible: false,
			tierLabel: 'Exceeds 8 km Limit',
			feeUsd: null,
			reason: `Driving distance (${(distanceMeters / 1000).toFixed(2)} km) exceeds the 8.0 km road-distance cap.`
		};
	}

	if (distanceMeters <= 3000) {
		return {
			isInsidePolygon,
			isWithinDistanceLimit,
			eligible: true,
			tierLabel: 'Tier 1 • Express (≤ 3 km)',
			feeUsd: 2.99,
			reason: 'Inside Chicago delivery polygon and within 3.0 km express radius.'
		};
	}

	if (distanceMeters <= 5500) {
		return {
			isInsidePolygon,
			isWithinDistanceLimit,
			eligible: true,
			tierLabel: 'Tier 2 • Standard (≤ 5.5 km)',
			feeUsd: 4.99,
			reason: 'Inside Chicago delivery polygon and within 5.5 km standard radius.'
		};
	}

	return {
		isInsidePolygon,
		isWithinDistanceLimit,
		eligible: true,
		tierLabel: 'Tier 3 • Extended (≤ 8 km)',
		feeUsd: 6.99,
		reason: 'Inside Chicago delivery polygon and within 8.0 km road-distance cap.'
	};
}

export function formatDistanceKm(meters: number): string {
	return `${(meters / 1000).toFixed(2)} km`;
}

export function formatDurationEta(durationMillis: number): string {
	const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
	return `${totalMinutes} min`;
}

export function formatCurrency(amount: number): string {
	return `$${amount.toFixed(2)}`;
}

/**
 * Haversine distance in meters between two WGS84 coordinates.
 */
export function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
	const R = 6371000;
	const toRad = (deg: number) => (deg * Math.PI) / 180;
	const dLat = toRad(b.lat - a.lat);
	const dLng = toRad(b.lng - a.lng);
	const sinLat = Math.sin(dLat / 2);
	const sinLng = Math.sin(dLng / 2);
	const h =
		sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
	return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function buildCumulativeDistances(path: LatLngPoint[]): number[] {
	if (path.length === 0) return [];
	const distances = [0];
	for (let i = 1; i < path.length; i += 1) {
		distances.push(distances[i - 1] + haversineMeters(path[i - 1], path[i]));
	}
	return distances;
}

/**
 * Interpolates a coordinate at normalized progress t in [0, 1] along a polyline.
 */
export function interpolateAlongPath(
	path: LatLngPoint[],
	cumulativeDistances: number[],
	progress: number
): LatLngPoint {
	if (path.length === 0) return KITCHEN_HUB.coords;
	if (path.length === 1 || cumulativeDistances.length !== path.length) return path[0];

	const clamped = Math.max(0, Math.min(1, progress));
	const totalLength = cumulativeDistances[cumulativeDistances.length - 1];
	if (totalLength === 0 || clamped === 0) return path[0];
	if (clamped === 1) return path[path.length - 1];

	const targetDist = clamped * totalLength;
	for (let i = 1; i < cumulativeDistances.length; i += 1) {
		if (cumulativeDistances[i] >= targetDist) {
			const segStart = cumulativeDistances[i - 1];
			const segEnd = cumulativeDistances[i];
			const segLen = segEnd - segStart;
			const ratio = segLen > 0 ? (targetDist - segStart) / segLen : 0;
			return {
				lat: path[i - 1].lat + (path[i].lat - path[i - 1].lat) * ratio,
				lng: path[i - 1].lng + (path[i].lng - path[i - 1].lng) * ratio
			};
		}
	}

	return path[path.length - 1];
}

export function getCourierMilestone(progress: number, isSimulating: boolean): string {
	if (progress >= 1) return 'Delivered at drop-off';
	if (!isSimulating && progress === 0) return 'Ready for dispatch at kitchen';
	if (progress < 0.15) return 'Picked up from Fulton Market Kitchen';
	if (progress < 0.75) return 'Courier en route through Chicago';
	return 'Arriving at drop-off soon';
}
