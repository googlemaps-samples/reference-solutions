import type { ElevationProfileStats, ElevationSamplePoint } from '../types/route';

const EARTH_RADIUS_METERS = 6371000;
const METERS_PER_MILE = 1609.344;
const FEET_PER_METER = 3.28084;

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 mi';
  const miles = meters / METERS_PER_MILE;
  if (miles < 0.2) {
    const feet = Math.round(meters * FEET_PER_METER);
    return `${feet.toLocaleString()} ft`;
  }
  return `${miles.toFixed(miles >= 10 ? 1 : 2)} mi`;
}

export function formatDistanceMetric(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 km';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 min';
  const totalMinutes = Math.round(seconds / 60);
  if (totalMinutes < 60) {
    return `${Math.max(1, totalMinutes)} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins === 0 ? `${hours} hr` : `${hours} hr ${mins} min`;
}

export function metersToFeet(meters: number): number {
  return meters * FEET_PER_METER;
}

export function haversineMeters(
  a: google.maps.LatLngLiteral,
  b: google.maps.LatLngLiteral
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Downsamples a polyline path so ElevationService.getElevationAlongPath
 * stays well below URL length limits while preserving endpoints and shape.
 */
export function downsamplePath(
  path: google.maps.LatLngLiteral[],
  maxPoints = 96
): google.maps.LatLngLiteral[] {
  if (path.length <= maxPoints) return path;
  if (maxPoints < 2) return path.slice(0, 2);

  const result: google.maps.LatLngLiteral[] = [];
  const step = (path.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints - 1; i++) {
    result.push(path[Math.round(i * step)]);
  }
  result.push(path[path.length - 1]);
  return result;
}

export function computeElevationStats(
  results: google.maps.ElevationResult[],
  routeDistanceMeters: number
): ElevationProfileStats | null {
  if (!results.length) return null;

  const sampleCount = results.length;
  const effectiveTotalDistance =
    routeDistanceMeters > 0
      ? routeDistanceMeters
      : results.reduce((acc, cur, idx) => {
          if (idx === 0 || !cur.location || !results[idx - 1].location) return acc;
          return (
            acc +
            haversineMeters(
              results[idx - 1].location!.toJSON(),
              cur.location.toJSON()
            )
          );
        }, 0);

  let totalGainMeters = 0;
  let totalLossMeters = 0;
  let minElevationMeters = Number.POSITIVE_INFINITY;
  let maxElevationMeters = Number.NEGATIVE_INFINITY;
  let maxAbsGrade = 0;
  let sumAbsGrade = 0;

  const samples: ElevationSamplePoint[] = [];

  for (let i = 0; i < sampleCount; i++) {
    const item = results[i];
    const elevationMeters = item.elevation;
    const elevationFeet = metersToFeet(elevationMeters);
    const location = item.location
      ? { lat: item.location.lat(), lng: item.location.lng() }
      : { lat: 39.884, lng: -105.135 };

    if (elevationMeters < minElevationMeters) minElevationMeters = elevationMeters;
    if (elevationMeters > maxElevationMeters) maxElevationMeters = elevationMeters;

    const distanceMeters =
      sampleCount > 1
        ? (i / (sampleCount - 1)) * effectiveTotalDistance
        : 0;

    let gradePercent = 0;
    if (i > 0) {
      const prevElevation = results[i - 1].elevation;
      const deltaElev = elevationMeters - prevElevation;
      if (deltaElev > 0) {
        totalGainMeters += deltaElev;
      } else {
        totalLossMeters += Math.abs(deltaElev);
      }

      const prevLoc = results[i - 1].location
        ? {
            lat: results[i - 1].location!.lat(),
            lng: results[i - 1].location!.lng(),
          }
        : location;
      const stepDist = Math.max(
        haversineMeters(prevLoc, location),
        sampleCount > 1 ? effectiveTotalDistance / (sampleCount - 1) : 1
      );
      gradePercent = stepDist > 1 ? (deltaElev / stepDist) * 100 : 0;
      const absGrade = Math.abs(gradePercent);
      if (absGrade > maxAbsGrade) maxAbsGrade = absGrade;
      sumAbsGrade += absGrade;
    }

    samples.push({
      index: i,
      elevationMeters,
      elevationFeet,
      distanceMeters,
      distanceMiles: distanceMeters / METERS_PER_MILE,
      gradePercent,
      location,
      resolutionMeters: item.resolution ?? 0,
    });
  }

  return {
    samples,
    totalGainMeters,
    totalGainFeet: metersToFeet(totalGainMeters),
    totalLossMeters,
    totalLossFeet: metersToFeet(totalLossMeters),
    minElevationMeters,
    minElevationFeet: metersToFeet(minElevationMeters),
    maxElevationMeters,
    maxElevationFeet: metersToFeet(maxElevationMeters),
    maxGradePercent: maxAbsGrade,
    avgGradePercent: sampleCount > 1 ? sumAbsGrade / (sampleCount - 1) : 0,
    totalDistanceMeters: effectiveTotalDistance,
  };
}
