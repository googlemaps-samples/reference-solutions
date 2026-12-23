import type { FleetVehicle, LatLngPoint } from './types';

/**
 * Active Dallas fleet vehicles with realistic noisy raw GPS breadcrumb traces
 * spaced ~130–200m apart along major Dallas freight & shuttle corridors
 * (I-35E Stemmons Fwy, I-30 R.L. Thornton, US-75 Central Expy, I-30 West,
 * and Brookhollow / Mockingbird logistics corridor).
 */
export const INITIAL_FLEET_VEHICLES: FleetVehicle[] = [
	{
		id: 'DAL-104',
		unitName: 'DAL-104',
		driver: 'M. Alvarez',
		vehicleClass: 'Freight Sprinter • 12T',
		status: 'En Route',
		speedMph: 54,
		headingDeg: 325,
		corridor: 'I-35E Stemmons Fwy NB',
		position: { lat: 32.8018, lng: -96.8304 },
		assignedHubIndex: 1,
		fallbackNextStopLabel: 'Hub 1 (Discovering via Places API...)',
		etaMinutes: null,
		distanceMeters: null,
		rawGpsTrace: [
			{ lat: 32.7804, lng: -96.8112 },
			{ lat: 32.7819, lng: -96.8124 },
			{ lat: 32.7834, lng: -96.8141 },
			{ lat: 32.7849, lng: -96.8152 },
			{ lat: 32.7866, lng: -96.8172 },
			{ lat: 32.7881, lng: -96.8181 },
			{ lat: 32.7897, lng: -96.8202 },
			{ lat: 32.7913, lng: -96.8211 },
			{ lat: 32.7929, lng: -96.8232 },
			{ lat: 32.7945, lng: -96.8241 },
			{ lat: 32.7962, lng: -96.8261 },
			{ lat: 32.7978, lng: -96.8271 },
			{ lat: 32.7995, lng: -96.8291 },
			{ lat: 32.8018, lng: -96.8304 }
		]
	},
	{
		id: 'DAL-208',
		unitName: 'DAL-208',
		driver: 'R. Chen',
		vehicleClass: 'Box Truck • 26ft',
		status: 'Delayed',
		speedMph: 14,
		headingDeg: 82,
		corridor: 'I-30 R.L. Thornton Fwy EB',
		position: { lat: 32.7779, lng: -96.7621 },
		assignedHubIndex: 2,
		fallbackNextStopLabel: 'Hub 2 (Discovering via Places API...)',
		etaMinutes: null,
		distanceMeters: null,
		rawGpsTrace: [
			{ lat: 32.7747, lng: -96.7875 },
			{ lat: 32.7745, lng: -96.7852 },
			{ lat: 32.7751, lng: -96.7829 },
			{ lat: 32.7749, lng: -96.7806 },
			{ lat: 32.7756, lng: -96.7782 },
			{ lat: 32.7755, lng: -96.7759 },
			{ lat: 32.7762, lng: -96.7736 },
			{ lat: 32.7761, lng: -96.7712 },
			{ lat: 32.7769, lng: -96.7689 },
			{ lat: 32.7768, lng: -96.7666 },
			{ lat: 32.7776, lng: -96.7643 },
			{ lat: 32.7779, lng: -96.7621 }
		]
	},
	{
		id: 'DAL-312',
		unitName: 'DAL-312',
		driver: 'K. Brooks',
		vehicleClass: 'Express Shuttle • Van',
		status: 'En Route',
		speedMph: 48,
		headingDeg: 14,
		corridor: 'US-75 Central Expy NB',
		position: { lat: 32.8152, lng: -96.7867 },
		assignedHubIndex: 3,
		fallbackNextStopLabel: 'Hub 3 (Discovering via Places API...)',
		etaMinutes: null,
		distanceMeters: null,
		rawGpsTrace: [
			{ lat: 32.7924, lng: -96.7927 },
			{ lat: 32.7942, lng: -96.7918 },
			{ lat: 32.7961, lng: -96.7916 },
			{ lat: 32.7980, lng: -96.7907 },
			{ lat: 32.7999, lng: -96.7906 },
			{ lat: 32.8018, lng: -96.7897 },
			{ lat: 32.8037, lng: -96.7896 },
			{ lat: 32.8056, lng: -96.7887 },
			{ lat: 32.8075, lng: -96.7886 },
			{ lat: 32.8094, lng: -96.7878 },
			{ lat: 32.8113, lng: -96.7877 },
			{ lat: 32.8132, lng: -96.7869 },
			{ lat: 32.8152, lng: -96.7867 }
		]
	},
	{
		id: 'DAL-419',
		unitName: 'DAL-419',
		driver: 'T. Patel',
		vehicleClass: 'Reefer Carrier • 53ft',
		status: 'Delayed',
		speedMph: 19,
		headingDeg: 266,
		corridor: 'I-30 Tom Landry Fwy WB',
		position: { lat: 32.7716, lng: -96.8435 },
		assignedHubIndex: 1,
		fallbackNextStopLabel: 'Hub 1 (Discovering via Places API...)',
		etaMinutes: null,
		distanceMeters: null,
		rawGpsTrace: [
			{ lat: 32.7740, lng: -96.8178 },
			{ lat: 32.7742, lng: -96.8202 },
			{ lat: 32.7735, lng: -96.8226 },
			{ lat: 32.7737, lng: -96.8250 },
			{ lat: 32.7729, lng: -96.8273 },
			{ lat: 32.7731, lng: -96.8297 },
			{ lat: 32.7724, lng: -96.8321 },
			{ lat: 32.7726, lng: -96.8345 },
			{ lat: 32.7719, lng: -96.8368 },
			{ lat: 32.7721, lng: -96.8392 },
			{ lat: 32.7714, lng: -96.8414 },
			{ lat: 32.7716, lng: -96.8435 }
		]
	},
	{
		id: 'DAL-502',
		unitName: 'DAL-502',
		driver: 'D. Washington',
		vehicleClass: 'Linehaul Tractor • 48ft',
		status: 'Idle',
		speedMph: 0,
		headingDeg: 45,
		corridor: 'Mockingbird / Brookhollow Staging',
		position: { lat: 32.8266, lng: -96.8632 },
		assignedHubIndex: 0,
		fallbackNextStopLabel: 'Central Depot (Staging)',
		etaMinutes: null,
		distanceMeters: null,
		rawGpsTrace: [
			{ lat: 32.8222, lng: -96.8742 },
			{ lat: 32.8229, lng: -96.8726 },
			{ lat: 32.8234, lng: -96.8711 },
			{ lat: 32.8242, lng: -96.8695 },
			{ lat: 32.8247, lng: -96.8679 },
			{ lat: 32.8255, lng: -96.8663 },
			{ lat: 32.8260, lng: -96.8648 },
			{ lat: 32.8266, lng: -96.8632 }
		]
	}
];

export function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
	const R = 6371000;
	const toRad = (deg: number) => (deg * Math.PI) / 180;
	const dLat = toRad(b.lat - a.lat);
	const dLng = toRad(b.lng - a.lng);
	const lat1 = toRad(a.lat);
	const lat2 = toRad(b.lat);
	const sinDLat = Math.sin(dLat / 2);
	const sinDLng = Math.sin(dLng / 2);
	const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
	return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function parseDurationSeconds(duration?: string | null): number {
	if (!duration) return 0;
	const match = /^(\d+(?:\.\d+)?)s$/.exec(duration.trim());
	return match ? Math.round(Number(match[1])) : 0;
}

export function formatDuration(seconds: number | null | undefined): string {
	if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return '—';
	const mins = Math.round(seconds / 60);
	if (mins < 60) return `${mins} min`;
	const hrs = Math.floor(mins / 60);
	const rem = mins % 60;
	return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export function formatDistanceMiles(meters: number | null | undefined): string {
	if (meters == null || !Number.isFinite(meters) || meters <= 0) return '—';
	const miles = meters / 1609.344;
	return `${miles.toFixed(1)} mi`;
}
