export interface PathSegment {
  start: google.maps.LatLngLiteral;
  end: google.maps.LatLngLiteral;
  startDist: number;
  endDist: number;
  lengthMeters: number;
  headingDegrees: number;
}

export interface InterpolatedPath {
  segments: PathSegment[];
  totalDistanceMeters: number;
}

const EARTH_RADIUS_METERS = 6371000;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDegrees(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function haversineMeters(
  a: google.maps.LatLngLiteral,
  b: google.maps.LatLngLiteral,
): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computeHeading(
  a: google.maps.LatLngLiteral,
  b: google.maps.LatLngLiteral,
): number {
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const dLng = toRadians(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDegrees(Math.atan2(y, x)) + 360) % 360;
}

export function buildInterpolatedPath(
  path: google.maps.LatLngLiteral[],
): InterpolatedPath {
  if (path.length < 2) {
    return { segments: [], totalDistanceMeters: 0 };
  }

  const segments: PathSegment[] = [];
  let cumulative = 0;

  for (let i = 0; i < path.length - 1; i++) {
    const start = path[i];
    const end = path[i + 1];
    const lengthMeters = haversineMeters(start, end);
    if (lengthMeters <= 0.01) continue;
    segments.push({
      start,
      end,
      startDist: cumulative,
      endDist: cumulative + lengthMeters,
      lengthMeters,
      headingDegrees: computeHeading(start, end),
    });
    cumulative += lengthMeters;
  }

  return { segments, totalDistanceMeters: cumulative };
}

export function samplePointAlongPath(
  interpolated: InterpolatedPath,
  fraction: number,
  fallback: google.maps.LatLngLiteral,
): { position: google.maps.LatLngLiteral; headingDegrees: number } {
  const clamped = Math.max(0, Math.min(1, fraction));
  const { segments, totalDistanceMeters } = interpolated;
  if (segments.length === 0 || totalDistanceMeters <= 0) {
    return { position: fallback, headingDegrees: 0 };
  }

  if (clamped <= 0) {
    return {
      position: segments[0].start,
      headingDegrees: segments[0].headingDegrees,
    };
  }
  if (clamped >= 1) {
    const last = segments[segments.length - 1];
    return {
      position: last.end,
      headingDegrees: last.headingDegrees,
    };
  }

  const targetDist = clamped * totalDistanceMeters;
  // Binary search for segment containing targetDist
  let lo = 0;
  let hi = segments.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (segments[mid].endDist < targetDist) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }

  const seg = segments[lo];
  const localT = (targetDist - seg.startDist) / seg.lengthMeters;
  return {
    position: {
      lat: seg.start.lat + (seg.end.lat - seg.start.lat) * localT,
      lng: seg.start.lng + (seg.end.lng - seg.start.lng) * localT,
    },
    headingDegrees: seg.headingDegrees,
  };
}
