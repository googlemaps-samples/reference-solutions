import type {
  ElevationProfileSummary,
  ElevationSamplePoint,
} from '../types/routing';

export function formatDuration(
  durationMillis: number | null | undefined,
  localized?: string | null,
): string {
  if (localized && localized.trim().length > 0) {
    return localized;
  }
  if (
    durationMillis == null ||
    !Number.isFinite(durationMillis) ||
    durationMillis <= 0
  ) {
    return '—';
  }
  const totalMinutes = Math.round(durationMillis / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) {
    return `${Math.max(1, minutes)} min`;
  }
  if (minutes === 0) {
    return `${hours} hr`;
  }
  return `${hours} hr ${minutes} min`;
}

export function formatDistance(
  distanceMeters: number | null | undefined,
  localized?: string | null,
): string {
  if (localized && localized.trim().length > 0) {
    return localized;
  }
  if (
    distanceMeters == null ||
    !Number.isFinite(distanceMeters) ||
    distanceMeters <= 0
  ) {
    return '—';
  }
  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)} m`;
  }
  const km = distanceMeters / 1000;
  return `${km >= 100 ? km.toFixed(0) : km.toFixed(1)} km`;
}

export function formatElevationMeters(meters: number): string {
  if (!Number.isFinite(meters)) {
    return '—';
  }
  return `${Math.round(meters).toLocaleString('en-US')} m`;
}

export function formatFuelLiters(
  microliters: number | undefined,
): string | null {
  if (
    microliters == null ||
    !Number.isFinite(microliters) ||
    microliters <= 0
  ) {
    return null;
  }
  const liters = microliters / 1_000_000;
  return `${liters.toFixed(1)} L fuel`;
}

export function formatTollInfo(
  tollInfo: google.maps.routes.TollInfo | null | undefined,
): { hasTolls: boolean; tollText: string | null } {
  if (!tollInfo) {
    return { hasTolls: false, tollText: null };
  }
  const prices = tollInfo.estimatedPrices ?? [];
  if (prices.length === 0) {
    return { hasTolls: true, tollText: 'Tolls apply' };
  }
  const first = prices[0];
  const units = Number(first.units ?? 0);
  const nanos = Number(first.nanos ?? 0) / 1_000_000_000;
  const amount = units + nanos;
  const currency = first.currencyCode ?? 'USD';
  try {
    const formatted = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
    return { hasTolls: true, tollText: `Toll ~${formatted}` };
  } catch {
    return { hasTolls: true, tollText: `Toll ${amount.toFixed(2)} ${currency}` };
  }
}

export function haversineMeters(
  a: google.maps.LatLngLiteral,
  b: google.maps.LatLngLiteral,
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function downsamplePath(
  path: google.maps.LatLngLiteral[],
  maxPoints = 60,
): google.maps.LatLngLiteral[] {
  if (path.length <= maxPoints) {
    return path;
  }
  const sampled: google.maps.LatLngLiteral[] = [];
  const step = (path.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints - 1; i++) {
    sampled.push(path[Math.round(i * step)]);
  }
  sampled.push(path[path.length - 1]);
  return sampled;
}

export function buildElevationProfile(
  results: google.maps.ElevationResult[],
): ElevationProfileSummary {
  if (results.length === 0) {
    return {
      samples: [],
      totalGainMeters: 0,
      totalLossMeters: 0,
      minElevationMeters: 0,
      maxElevationMeters: 0,
      maxGradePercent: 0,
      avgGradePercent: 0,
    };
  }

  let cumulativeDist = 0;
  let totalGain = 0;
  let totalLoss = 0;
  let minElev = Number.POSITIVE_INFINITY;
  let maxElev = Number.NEGATIVE_INFINITY;
  let maxAbsGrade = 0;
  let sumAbsGrade = 0;

  const samples: ElevationSamplePoint[] = results.map((item, index) => {
    const loc: google.maps.LatLngLiteral = {
      lat: item.location ? item.location.lat() : 0,
      lng: item.location ? item.location.lng() : 0,
    };
    const elevation = item.elevation;
    let gradePercent = 0;

    if (index > 0) {
      const prev = results[index - 1];
      const prevLoc: google.maps.LatLngLiteral = {
        lat: prev.location ? prev.location.lat() : loc.lat,
        lng: prev.location ? prev.location.lng() : loc.lng,
      };
      const segmentDist = haversineMeters(prevLoc, loc);
      cumulativeDist += segmentDist;
      const deltaElev = elevation - prev.elevation;
      if (deltaElev > 0) {
        totalGain += deltaElev;
      } else {
        totalLoss += Math.abs(deltaElev);
      }
      if (segmentDist > 1) {
        gradePercent = (deltaElev / segmentDist) * 100;
      }
      const absGrade = Math.abs(gradePercent);
      if (absGrade > maxAbsGrade) {
        maxAbsGrade = absGrade;
      }
      sumAbsGrade += absGrade;
    }

    if (elevation < minElev) minElev = elevation;
    if (elevation > maxElev) maxElev = elevation;

    return {
      index,
      distanceMeters: cumulativeDist,
      distanceKm: cumulativeDist / 1000,
      elevationMeters: elevation,
      gradePercent,
      location: loc,
      resolution: item.resolution ?? 0,
    };
  });

  const segmentCount = Math.max(1, results.length - 1);

  return {
    samples,
    totalGainMeters: totalGain,
    totalLossMeters: totalLoss,
    minElevationMeters: Number.isFinite(minElev) ? minElev : 0,
    maxElevationMeters: Number.isFinite(maxElev) ? maxElev : 0,
    maxGradePercent: maxAbsGrade,
    avgGradePercent: sumAbsGrade / segmentCount,
  };
}
