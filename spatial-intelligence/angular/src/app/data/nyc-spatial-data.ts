import type {
  DistrictCollection,
  DistrictFeature,
  LatLngLiteral,
  SensorPoint,
} from '../models/gis.models';

export const NYC_CENTER: LatLngLiteral = {
  lat: 40.73061,
  lng: -73.98661,
};

export const INITIAL_ZOOM = 12;

export const SEED_SEARCH_QUERY = 'New York City civic transit hub';

export const USAGE_ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

export const NYC_DISTRICTS_GEOJSON: DistrictCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: 'mn-downtown',
      properties: {
        id: 'mn-downtown',
        code: 'MN-01',
        name: 'Lower Manhattan & Financial',
        borough: 'Manhattan',
        capacityUtilization: 86.4,
        nominalCapacityMw: 1420,
        peakLoadMw: 1227,
        activeSubstations: 14,
        center: { lat: 40.7115, lng: -74.001 },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-74.0185, 40.7012],
            [-74.0142, 40.7195],
            [-73.9985, 40.7222],
            [-73.9782, 40.7178],
            [-73.9824, 40.7082],
            [-74.0045, 40.7008],
            [-74.0185, 40.7012],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'mn-chelsea-gramercy',
      properties: {
        id: 'mn-chelsea-gramercy',
        code: 'MN-02',
        name: 'Midtown South & Chelsea',
        borough: 'Manhattan',
        capacityUtilization: 78.2,
        nominalCapacityMw: 1180,
        peakLoadMw: 923,
        activeSubstations: 11,
        center: { lat: 40.735, lng: -73.99 },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-74.0095, 40.7222],
            [-74.0075, 40.7478],
            [-73.9722, 40.7462],
            [-73.9752, 40.7215],
            [-73.9985, 40.7222],
            [-74.0095, 40.7222],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'mn-midtown',
      properties: {
        id: 'mn-midtown',
        code: 'MN-03',
        name: 'Manhattan Midtown Core',
        borough: 'Manhattan',
        capacityUtilization: 92.8,
        nominalCapacityMw: 1850,
        peakLoadMw: 1717,
        activeSubstations: 19,
        center: { lat: 40.7575, lng: -73.981 },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-74.0012, 40.748],
            [-73.9965, 40.7685],
            [-73.9625, 40.7662],
            [-73.9675, 40.7465],
            [-74.0012, 40.748],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'mn-upper',
      properties: {
        id: 'mn-upper',
        code: 'MN-04',
        name: 'Upper Manhattan & Harlem',
        borough: 'Manhattan',
        capacityUtilization: 64.5,
        nominalCapacityMw: 960,
        peakLoadMw: 619,
        activeSubstations: 9,
        center: { lat: 40.788, lng: -73.958 },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-73.9875, 40.7685],
            [-73.9695, 40.8068],
            [-73.9362, 40.8025],
            [-73.9435, 40.7745],
            [-73.9625, 40.7665],
            [-73.9875, 40.7685],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'bk-downtown',
      properties: {
        id: 'bk-downtown',
        code: 'BK-01',
        name: 'Brooklyn Downtown & DUMBO',
        borough: 'Brooklyn',
        capacityUtilization: 71.9,
        nominalCapacityMw: 1120,
        peakLoadMw: 805,
        activeSubstations: 10,
        center: { lat: 40.6925, lng: -73.985 },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-74.0035, 40.6815],
            [-73.9995, 40.7035],
            [-73.9725, 40.7048],
            [-73.9675, 40.6845],
            [-73.9865, 40.6795],
            [-74.0035, 40.6815],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'bk-williamsburg',
      properties: {
        id: 'bk-williamsburg',
        code: 'BK-02',
        name: 'Williamsburg & Greenpoint',
        borough: 'Brooklyn',
        capacityUtilization: 59.3,
        nominalCapacityMw: 890,
        peakLoadMw: 528,
        activeSubstations: 8,
        center: { lat: 40.719, lng: -73.952 },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-73.9695, 40.7062],
            [-73.9635, 40.7355],
            [-73.9392, 40.7342],
            [-73.9355, 40.7095],
            [-73.9545, 40.7048],
            [-73.9695, 40.7062],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'qn-lic',
      properties: {
        id: 'qn-lic',
        code: 'QN-01',
        name: 'Queens West & LIC Hub',
        borough: 'Queens',
        capacityUtilization: 81.5,
        nominalCapacityMw: 1290,
        peakLoadMw: 1051,
        activeSubstations: 12,
        center: { lat: 40.751, lng: -73.938 },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-73.9595, 40.7375],
            [-73.9492, 40.7675],
            [-73.9185, 40.7642],
            [-73.9225, 40.7368],
            [-73.9595, 40.7375],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'bx-south',
      properties: {
        id: 'bx-south',
        code: 'BX-01',
        name: 'South Bronx Grid Corridor',
        borough: 'Bronx',
        capacityUtilization: 52.4,
        nominalCapacityMw: 780,
        peakLoadMw: 409,
        activeSubstations: 7,
        center: { lat: 40.8115, lng: -73.915 },
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-73.9345, 40.8022],
            [-73.9285, 40.8235],
            [-73.8955, 40.8205],
            [-73.9025, 40.7995],
            [-73.9345, 40.8022],
          ],
        ],
      },
    },
  ],
};

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function isPointInPolygon(
  lng: number,
  lat: number,
  ring: number[][]
): boolean {
  if (ring.length < 3) {
    return false;
  }
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];

    const intersects =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersects) {
      inside = !inside;
    }
  }
  return inside;
}

export function computePolygonBounds(
  ring: number[][]
): google.maps.LatLngBoundsLiteral {
  let north = -90;
  let south = 90;
  let east = -180;
  let west = 180;

  for (const [lng, lat] of ring) {
    if (lat > north) north = lat;
    if (lat < south) south = lat;
    if (lng > east) east = lng;
    if (lng < west) west = lng;
  }
  return { north, south, east, west };
}

export function getPolygonCentroid(ring: number[][]): LatLngLiteral {
  if (ring.length === 0) {
    return NYC_CENTER;
  }
  let sumLat = 0;
  let sumLng = 0;
  const count =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1]
      ? ring.length - 1
      : ring.length;

  for (let i = 0; i < count; i += 1) {
    sumLng += ring[i][0];
    sumLat += ring[i][1];
  }
  return {
    lat: sumLat / Math.max(1, count),
    lng: sumLng / Math.max(1, count),
  };
}

/**
 * Computes approximate geodesic polygon area in square kilometers
 * using spherical excess / equirectangular projection scaled at polygon latitude.
 */
export function computePolygonAreaKm2(ring: number[][]): number {
  if (ring.length < 3) {
    return 0;
  }
  const earthRadiusKm = 6371.0088;
  const degToRad = Math.PI / 180;
  const centroid = getPolygonCentroid(ring);
  const cosLat = Math.cos(centroid.lat * degToRad);

  let area = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const [lng1, lat1] = ring[i];
    const [lng2, lat2] = ring[(i + 1) % ring.length];
    const x1 = lng1 * degToRad * earthRadiusKm * cosLat;
    const y1 = lat1 * degToRad * earthRadiusKm;
    const x2 = lng2 * degToRad * earthRadiusKm * cosLat;
    const y2 = lat2 * degToRad * earthRadiusKm;
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area) / 2;
}

export function getSampleCoordinatesForPolygon(
  ring: number[][],
  maxVertices = 5
): Array<{ lat: number; lng: number; label: string }> {
  const centroid = getPolygonCentroid(ring);
  const samples: Array<{ lat: number; lng: number; label: string }> = [
    { lat: centroid.lat, lng: centroid.lng, label: 'Zone Centroid' },
  ];

  const uniqueVertices =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1]
      ? ring.slice(0, -1)
      : ring;

  const step = Math.max(1, Math.floor(uniqueVertices.length / maxVertices));
  for (let i = 0; i < uniqueVertices.length && samples.length < maxVertices + 1; i += step) {
    const [lng, lat] = uniqueVertices[i];
    samples.push({
      lat,
      lng,
      label: `Vertex ${samples.length}`,
    });
  }
  return samples;
}

export function getCapacityColor(loadPct: number): string {
  if (loadPct >= 88) return '#dc2626'; // Critical
  if (loadPct >= 75) return '#f59e0b'; // High
  if (loadPct >= 60) return '#0284c7'; // Moderate
  return '#10b981'; // Nominal
}

export function getCapacityRgb(loadPct: number): [number, number, number] {
  if (loadPct >= 88) return [220, 38, 38];
  if (loadPct >= 75) return [245, 158, 11];
  if (loadPct >= 60) return [14, 165, 233];
  return [16, 185, 129];
}

export function generateDistrictSensors(
  districts: DistrictFeature[] = NYC_DISTRICTS_GEOJSON.features,
  sensorsPerDistrict = 300
): SensorPoint[] {
  const rng = mulberry32(20260401);
  const sensors: SensorPoint[] = [];

  for (const district of districts) {
    const ring = district.geometry.coordinates[0];
    const bounds = computePolygonBounds(ring);
    const baseLoad = district.properties.capacityUtilization;

    let generated = 0;
    let guard = 0;
    while (generated < sensorsPerDistrict && guard < sensorsPerDistrict * 20) {
      guard += 1;
      const lat = bounds.south + rng() * (bounds.north - bounds.south);
      const lng = bounds.west + rng() * (bounds.east - bounds.west);

      if (!isPointInPolygon(lng, lat, ring)) {
        continue;
      }

      const jitter = (rng() - 0.5) * 28;
      const capacityLoad = Math.max(
        18,
        Math.min(99.5, Number((baseLoad + jitter).toFixed(1)))
      );
      const status: SensorPoint['status'] =
        capacityLoad >= 88
          ? 'critical'
          : capacityLoad >= 75
            ? 'elevated'
            : 'nominal';

      sensors.push({
        id: `${district.properties.code}-S${String(generated + 1).padStart(3, '0')}`,
        lat,
        lng,
        capacityLoad,
        voltageKv: capacityLoad > 82 ? 138 : capacityLoad > 65 ? 69 : 27,
        status,
        districtId: district.properties.id,
      });
      generated += 1;
    }
  }

  return sensors;
}
