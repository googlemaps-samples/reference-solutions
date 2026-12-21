import type {
  ElevationProfileStats,
  ElevationSamplePoint,
  LatLngPoint,
} from '@/types/route';

/**
 * Decodes a Google Encoded Polyline string into an array of LatLngPoint coordinates.
 */
export function decodePolyline(encoded: string): LatLngPoint[] {
  if (!encoded) return [];

  const points: LatLngPoint[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);

    const deltaLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += deltaLat;

    shift = 0;
    result = 0;

    do {
      if (index >= encoded.length) break;
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);

    const deltaLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += deltaLng;

    points.push({
      lat: lat / 1e5,
      lng: lng / 1e5,
    });
  }

  return points;
}

function encodeSignedNumber(num: number): string {
  let sgnNum = num < 0 ? ~(num << 1) : num << 1;
  let encoded = '';
  while (sgnNum >= 0x20) {
    encoded += String.fromCharCode((0x20 | (sgnNum & 0x1f)) + 63);
    sgnNum >>= 5;
  }
  encoded += String.fromCharCode(sgnNum + 63);
  return encoded;
}

/**
 * Encodes a list of coordinates into a Google Encoded Polyline string,
 * optionally downsampling evenly to stay safely below the Elevation API 512-point cap.
 */
export function encodePolyline(
  points: LatLngPoint[],
  maxPoints = 350,
): string {
  if (points.length === 0) return '';

  let sampled = points;
  if (points.length > maxPoints && maxPoints >= 2) {
    sampled = [];
    const step = (points.length - 1) / (maxPoints - 1);
    for (let i = 0; i < maxPoints; i++) {
      const idx = i === maxPoints - 1 ? points.length - 1 : Math.round(i * step);
      sampled.push(points[idx]);
    }
  }

  let prevLat = 0;
  let prevLng = 0;
  let result = '';

  for (const point of sampled) {
    const latE5 = Math.round(point.lat * 1e5);
    const lngE5 = Math.round(point.lng * 1e5);
    result += encodeSignedNumber(latE5 - prevLat);
    result += encodeSignedNumber(lngE5 - prevLng);
    prevLat = latE5;
    prevLng = lngE5;
  }

  return result;
}

/**
 * Computes great-circle distance between two coordinates in meters.
 */
export function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;

  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/**
 * Parses a Routes API duration string like "1842s" into integer seconds.
 */
export function parseDurationSeconds(duration?: string | null): number {
  if (!duration) return 0;
  const match = /^([0-9]+(?:\.[0-9]+)?)s$/.exec(duration.trim());
  return match ? Math.round(Number(match[1])) : 0;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${Math.max(1, mins)} min`;
  if (mins === 0) return `${hours} hr`;
  return `${hours} hr ${mins} min`;
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '—';
  const miles = meters / 1609.344;
  const km = meters / 1000;
  if (miles < 0.2) {
    return `${Math.round(meters)} m`;
  }
  return `${miles.toFixed(1)} mi (${km.toFixed(1)} km)`;
}

export function buildElevationProfileStats(
  rawResults: Array<{
    elevation: number;
    location: LatLngPoint;
    resolution?: number;
  }>,
  routeDistanceMeters?: number,
): ElevationProfileStats {
  if (rawResults.length === 0) {
    return {
      samples: [],
      totalGainMeters: 0,
      totalLossMeters: 0,
      minElevationMeters: 0,
      maxElevationMeters: 0,
      maxGradePercent: 0,
      totalDistanceMeters: 0,
    };
  }

  let cumulativeSegmentMeters = 0;
  const segmentDistances: number[] = [0];

  for (let i = 1; i < rawResults.length; i++) {
    cumulativeSegmentMeters += haversineMeters(
      rawResults[i - 1].location,
      rawResults[i].location,
    );
    segmentDistances.push(cumulativeSegmentMeters);
  }

  const totalDistance =
    routeDistanceMeters && routeDistanceMeters > 0
      ? routeDistanceMeters
      : cumulativeSegmentMeters;
  const scaleFactor =
    cumulativeSegmentMeters > 0 ? totalDistance / cumulativeSegmentMeters : 1;

  let totalGainMeters = 0;
  let totalLossMeters = 0;
  let minElevationMeters = rawResults[0].elevation;
  let maxElevationMeters = rawResults[0].elevation;
  let maxGradePercent = 0;

  const samples: ElevationSamplePoint[] = rawResults.map((item, idx) => {
    const elev = item.elevation;
    if (elev < minElevationMeters) minElevationMeters = elev;
    if (elev > maxElevationMeters) maxElevationMeters = elev;

    const distFromStart = segmentDistances[idx] * scaleFactor;
    let gradePercent = 0;

    if (idx > 0) {
      const prevElev = rawResults[idx - 1].elevation;
      const deltaElev = elev - prevElev;
      if (deltaElev > 0) totalGainMeters += deltaElev;
      else totalLossMeters += Math.abs(deltaElev);

      const deltaDist =
        (segmentDistances[idx] - segmentDistances[idx - 1]) * scaleFactor;
      if (deltaDist > 5) {
        gradePercent = (deltaElev / deltaDist) * 100;
      }
      if (Math.abs(gradePercent) > Math.abs(maxGradePercent)) {
        maxGradePercent = gradePercent;
      }
    }

    return {
      index: idx,
      elevationMeters: elev,
      location: item.location,
      resolutionMeters: item.resolution ?? 0,
      distanceFromStartMeters: distFromStart,
      gradePercent,
    };
  });

  return {
    samples,
    totalGainMeters,
    totalLossMeters,
    minElevationMeters,
    maxElevationMeters,
    maxGradePercent,
    totalDistanceMeters: totalDistance,
  };
}
