import type {
	ElevationSample,
	LatLngAltitudePoint,
	LatLngPoint,
	TrailChapter,
	TrailMetrics
} from './types';

export const ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

export const INITIAL_CENTER = {
	lat: 38.9542,
	lng: -120.1103,
	altitude: 1920
};

export const SEED_SEARCH_QUERY = 'Emerald Bay State Park, Lake Tahoe';

/**
 * Ordered GPS waypoints tracing the Emerald Bay / Eagle Falls / Rubicon Ridge
 * alpine hiking trail corridor on the southwest shore of Lake Tahoe.
 */
export const TRAIL_WAYPOINTS: LatLngPoint[] = [
	{ lat: 38.9511, lng: -120.1131 }, // Eagle Falls Trailhead
	{ lat: 38.9522, lng: -120.1118 }, // Upper Eagle Falls bridge
	{ lat: 38.9534, lng: -120.1109 }, // Emerald Bay descent switchback
	{ lat: 38.9542, lng: -120.1103 }, // Emerald Bay overlook / Vikingsholm spur
	{ lat: 38.9558, lng: -120.1086 }, // Bayshore north curve
	{ lat: 38.9573, lng: -120.1066 }, // Lower Rubicon bench
	{ lat: 38.9585, lng: -120.1045 }, // Rubicon Ridge traverse
	{ lat: 38.9597, lng: -120.1016 }, // Granite bluff bend
	{ lat: 38.9606, lng: -120.0981 }, // Emerald Point neck
	{ lat: 38.9612, lng: -120.0938 }, // Eagle Point Overlook
	{ lat: 38.9636, lng: -120.0949 }, // Lighthouse Trail climb
	{ lat: 38.9661, lng: -120.0962 }, // Upper pine saddle
	{ lat: 38.9685, lng: -120.0975 } // Tahoe Summit Panorama
];

/**
 * 3D polyline coordinates with subtle relative altitude so the extruded
 * bright-red RGB(255, 0, 0) route stands cleanly above terrain foliage.
 */
export const TRAIL_PATH_3D: LatLngAltitudePoint[] = TRAIL_WAYPOINTS.map((pt) => ({
	lat: pt.lat,
	lng: pt.lng,
	altitude: 12
}));

export const TRAIL_CHAPTERS: TrailChapter[] = [
	{
		id: 'overview',
		testId: 'chapter-btn-overview',
		stepNumber: 1,
		title: '1. Emerald Bay Overview',
		shortLabel: 'Emerald Bay',
		subtitle: 'Glacial fjord & Fannette Island vista',
		description:
			'Wide alpine establishing view above Emerald Bay, framing the turquoise cove, Fannette Island, and the Sierra Nevada granite ridge.',
		markerPosition: { lat: 38.9542, lng: -120.1103, altitude: 36 },
		camera: {
			center: { lat: 38.9555, lng: -120.1055, altitude: 1930 },
			heading: 312,
			tilt: 64,
			range: 3400
		},
		trailProgressRatio: 0.24
	},
	{
		id: 'trailhead',
		testId: 'chapter-btn-trailhead',
		stepNumber: 2,
		title: '2. Eagle Falls Trailhead',
		shortLabel: 'Eagle Falls',
		subtitle: 'Granite cascade & Desolation entry',
		description:
			'Low-altitude canyon approach at Eagle Falls Trailhead where snowmelt cascades down granite chutes toward Emerald Bay.',
		markerPosition: { lat: 38.9511, lng: -120.1131, altitude: 32 },
		camera: {
			center: { lat: 38.9515, lng: -120.1124, altitude: 1995 },
			heading: 42,
			tilt: 68,
			range: 1150
		},
		trailProgressRatio: 0.0
	},
	{
		id: 'ridge',
		testId: 'chapter-btn-ridge',
		stepNumber: 3,
		title: '3. Rubicon Ridge',
		shortLabel: 'Rubicon Ridge',
		subtitle: 'High-traverse shoreline contour',
		description:
			'Sweeping contour along the northern wall of Emerald Bay, tracing exposed granite ledges high above the cobalt shoreline.',
		markerPosition: { lat: 38.9585, lng: -120.1045, altitude: 34 },
		camera: {
			center: { lat: 38.9585, lng: -120.1045, altitude: 1945 },
			heading: 118,
			tilt: 71,
			range: 1350
		},
		trailProgressRatio: 0.5
	},
	{
		id: 'overlook',
		testId: 'chapter-btn-overlook',
		stepNumber: 4,
		title: '4. Eagle Point Overlook',
		shortLabel: 'Eagle Point',
		subtitle: 'Peninsula narrows & open lake horizon',
		description:
			'Dramatic peninsula perch at the mouth of Emerald Bay looking straight across the deep blue expanse of Lake Tahoe.',
		markerPosition: { lat: 38.9612, lng: -120.0938, altitude: 34 },
		camera: {
			center: { lat: 38.9612, lng: -120.0938, altitude: 1915 },
			heading: 248,
			tilt: 69,
			range: 1450
		},
		trailProgressRatio: 0.74
	},
	{
		id: 'summit',
		testId: 'chapter-btn-summit',
		stepNumber: 5,
		title: '5. Tahoe Summit Panorama',
		shortLabel: 'Tahoe Summit',
		subtitle: 'High Sierra crest & full-basin perspective',
		description:
			'Elevated ridge panorama above D.L. Bliss State Park showcasing the full trail ribbon winding around Emerald Bay.',
		markerPosition: { lat: 38.9685, lng: -120.0975, altitude: 38 },
		camera: {
			center: { lat: 38.9675, lng: -120.0982, altitude: 2040 },
			heading: 196,
			tilt: 62,
			range: 2650
		},
		trailProgressRatio: 1.0
	}
];

/**
 * Haversine distance in kilometers between two geographic coordinates.
 */
export function haversineDistanceKm(a: LatLngPoint, b: LatLngPoint): number {
	const R = 6371;
	const dLat = ((b.lat - a.lat) * Math.PI) / 180;
	const dLng = ((b.lng - a.lng) * Math.PI) / 180;
	const lat1 = (a.lat * Math.PI) / 180;
	const lat2 = (b.lat * Math.PI) / 180;

	const sinDLat = Math.sin(dLat / 2);
	const sinDLng = Math.sin(dLng / 2);
	const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
	return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function buildElevationSamples(
	rawResults: Array<{ elevation: number; location: LatLngPoint; resolution?: number }>
): ElevationSample[] {
	let cumulativeKm = 0;
	return rawResults.map((item, idx) => {
		if (idx > 0) {
			cumulativeKm += haversineDistanceKm(rawResults[idx - 1].location, item.location);
		}
		return {
			index: idx,
			lat: item.location.lat,
			lng: item.location.lng,
			elevationMeters: item.elevation,
			resolutionMeters: item.resolution ?? 10,
			distanceKm: cumulativeKm
		};
	});
}

export function computeTrailMetrics(samples: ElevationSample[]): TrailMetrics {
	if (samples.length === 0) {
		return {
			totalDistanceKm: 0,
			minElevationMeters: 0,
			maxElevationMeters: 0,
			totalAscentMeters: 0,
			totalDescentMeters: 0
		};
	}

	let minElev = samples[0].elevationMeters;
	let maxElev = samples[0].elevationMeters;
	let ascent = 0;
	let descent = 0;

	for (let i = 0; i < samples.length; i++) {
		const elev = samples[i].elevationMeters;
		if (elev < minElev) minElev = elev;
		if (elev > maxElev) maxElev = elev;
		if (i > 0) {
			const delta = elev - samples[i - 1].elevationMeters;
			if (delta > 0) ascent += delta;
			else descent += Math.abs(delta);
		}
	}

	return {
		totalDistanceKm: samples[samples.length - 1].distanceKm,
		minElevationMeters: minElev,
		maxElevationMeters: maxElev,
		totalAscentMeters: ascent,
		totalDescentMeters: descent
	};
}
