import type { FloodZoneDefinition, LatLngPoint } from './types';

export interface FloodPolygonEntry {
	def: FloodZoneDefinition;
	polygon: google.maps.Polygon;
}

export function toLatLngPoint(
	input: google.maps.LatLng | google.maps.LatLngLiteral | google.maps.LatLngAltitude | google.maps.LatLngAltitudeLiteral
): LatLngPoint {
	if (typeof (input as google.maps.LatLng).lat === 'function') {
		const ll = input as google.maps.LatLng;
		return { lat: ll.lat(), lng: ll.lng() };
	}
	const lit = input as google.maps.LatLngLiteral;
	return { lat: lit.lat, lng: lit.lng };
}

export function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
	const R = 6371000;
	const toRad = (deg: number) => (deg * Math.PI) / 180;
	const dLat = toRad(b.lat - a.lat);
	const dLng = toRad(b.lng - a.lng);
	const sinLat = Math.sin(dLat / 2);
	const sinLng = Math.sin(dLng / 2);
	const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
	return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistance(meters: number): string {
	if (!Number.isFinite(meters) || meters <= 0) return '0 m';
	const miles = meters / 1609.344;
	const km = meters / 1000;
	if (miles >= 0.2) {
		return `${miles.toFixed(1)} mi (${km.toFixed(1)} km)`;
	}
	return `${Math.round(meters)} m`;
}

export function formatDuration(ms: number | null | undefined): string {
	if (!ms || !Number.isFinite(ms) || ms <= 0) return '--';
	const totalMinutes = Math.max(1, Math.round(ms / 60000));
	if (totalMinutes < 60) return `${totalMinutes} min`;
	const hours = Math.floor(totalMinutes / 60);
	const mins = totalMinutes % 60;
	return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function hasWebGL2Support(): boolean {
	if (typeof document === 'undefined') return false;
	try {
		const canvas = document.createElement('canvas');
		const gl = canvas.getContext('webgl2');
		return Boolean(gl);
	} catch {
		return false;
	}
}

/**
 * Checks whether a geographic point lies inside or on the immediate boundary of any flood zone polygon
 * using google.maps.geometry.poly.containsLocation / isLocationOnEdge.
 */
export function checkPointInFloodZones(
	point: LatLngPoint,
	zones: FloodPolygonEntry[],
	geometryLib: google.maps.GeometryLibrary,
	CoreLatLng: typeof google.maps.LatLng
): FloodZoneDefinition[] {
	const ll = new CoreLatLng(point.lat, point.lng);
	const hits: FloodZoneDefinition[] = [];
	for (const entry of zones) {
		const inside = geometryLib.poly.containsLocation(ll, entry.polygon);
		const onEdge = geometryLib.poly.isLocationOnEdge(ll, entry.polygon, 0.0004);
		if (inside || onEdge) {
			hits.push(entry.def);
		}
	}
	return hits;
}

/**
 * Samples points along a route path (including interpolated midpoints for long segments)
 * and checks whether any point intersects an active flood-hazard polygon.
 */
export function checkPathFloodIntersections(
	path: (google.maps.LatLngAltitude | google.maps.LatLngLiteral | google.maps.LatLng)[],
	zones: FloodPolygonEntry[],
	geometryLib: google.maps.GeometryLibrary,
	CoreLatLng: typeof google.maps.LatLng
): FloodZoneDefinition[] {
	if (!path || path.length === 0 || zones.length === 0) return [];

	const sampled: LatLngPoint[] = [];
	for (let i = 0; i < path.length; i++) {
		const curr = toLatLngPoint(path[i]);
		sampled.push(curr);
		if (i < path.length - 1) {
			const next = toLatLngPoint(path[i + 1]);
			const dist = haversineMeters(curr, next);
			const steps = Math.min(10, Math.floor(dist / 75));
			for (let s = 1; s <= steps; s++) {
				const t = s / (steps + 1);
				sampled.push({
					lat: curr.lat + (next.lat - curr.lat) * t,
					lng: curr.lng + (next.lng - curr.lng) * t
				});
			}
		}
	}

	const matched = new Map<string, FloodZoneDefinition>();
	for (const pt of sampled) {
		const ll = new CoreLatLng(pt.lat, pt.lng);
		for (const entry of zones) {
			if (matched.has(entry.def.id)) continue;
			if (
				geometryLib.poly.containsLocation(ll, entry.polygon) ||
				geometryLib.poly.isLocationOnEdge(ll, entry.polygon, 0.00035)
			) {
				matched.set(entry.def.id, entry.def);
			}
		}
	}
	return Array.from(matched.values());
}

/**
 * Generates candidate perimeter bypass via-waypoints outside the intersecting flood polygons'
 * bounding box, verified to lie outside all active flood zones and sorted by minimum detour distance.
 */
export function computeSafeBypassCandidates(
	origin: LatLngPoint,
	destination: LatLngPoint,
	intersectingZones: FloodZoneDefinition[],
	allZones: FloodPolygonEntry[],
	geometryLib: google.maps.GeometryLibrary,
	CoreLatLng: typeof google.maps.LatLng
): LatLngPoint[] {
	const targetZones = intersectingZones.length > 0 ? intersectingZones : allZones.map((z) => z.def);
	let minLat = Infinity;
	let maxLat = -Infinity;
	let minLng = Infinity;
	let maxLng = -Infinity;

	for (const z of targetZones) {
		for (const p of z.paths) {
			if (p.lat < minLat) minLat = p.lat;
			if (p.lat > maxLat) maxLat = p.lat;
			if (p.lng < minLng) minLng = p.lng;
			if (p.lng > maxLng) maxLng = p.lng;
		}
	}

	const pad = 0.0055; // ~600m clearance outside flood polygon envelope
	const midLat = (minLat + maxLat) / 2;
	const midLng = (minLng + maxLng) / 2;

	const rawCandidates: LatLngPoint[] = [
		{ lat: midLat, lng: minLng - pad }, // West inland perimeter (usually I-95 / NW 7th Ave corridor)
		{ lat: maxLat + pad, lng: minLng - pad }, // NW corner
		{ lat: minLat - pad, lng: minLng - pad }, // SW corner
		{ lat: maxLat + pad, lng: midLng }, // North perimeter
		{ lat: minLat - pad, lng: midLng }, // South perimeter
		{ lat: midLat, lng: maxLng + pad }, // East perimeter
		{ lat: maxLat + pad, lng: maxLng + pad }, // NE corner
		{ lat: minLat - pad, lng: maxLng + pad } // SE corner
	];

	const safeCandidates = rawCandidates.filter((cand) => {
		const hits = checkPointInFloodZones(cand, allZones, geometryLib, CoreLatLng);
		return hits.length === 0;
	});

	safeCandidates.sort(
		(a, b) =>
			haversineMeters(origin, a) +
			haversineMeters(a, destination) -
			(haversineMeters(origin, b) + haversineMeters(b, destination))
	);

	return safeCandidates.slice(0, 4);
}
