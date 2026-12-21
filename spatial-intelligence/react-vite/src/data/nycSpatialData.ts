import type {
  DistrictFeature,
  DistrictFeatureCollection,
  SensorPoint,
} from '../types/spatial';
import {
  computeBoundsLiteral,
  computePolygonAreaSqMeters,
  getDistrictStatus,
  isPointInPolygon,
} from '../utils/spatial';

function buildDistrict(
  id: string,
  code: string,
  name: string,
  borough: string,
  capacityPct: number,
  gridLoadMw: number,
  substationCount: number,
  ring: number[][],
): DistrictFeature {
  return {
    type: 'Feature',
    id,
    properties: {
      id,
      code,
      name,
      borough,
      capacityPct,
      gridLoadMw,
      substationCount,
      status: getDistrictStatus(capacityPct),
    },
    geometry: {
      type: 'Polygon',
      coordinates: [ring],
    },
  };
}

export const NYC_DISTRICTS_GEOJSON: DistrictFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    buildDistrict(
      'mn-lower',
      'MN-01',
      'Lower Manhattan & FiDi Core',
      'Manhattan',
      86.4,
      642,
      14,
      [
        [-74.0185, 40.7012],
        [-73.9985, 40.7068],
        [-73.9765, 40.7138],
        [-73.9802, 40.7242],
        [-74.0068, 40.7235],
        [-74.0165, 40.7145],
        [-74.0185, 40.7012],
      ],
    ),
    buildDistrict(
      'mn-midtown',
      'MN-05',
      'Midtown Transit & Grid Spine',
      'Manhattan',
      89.2,
      895,
      19,
      [
        [-74.0055, 40.7395],
        [-73.9725, 40.7355],
        [-73.9635, 40.7575],
        [-73.9685, 40.7662],
        [-73.9965, 40.7685],
        [-74.0025, 40.7535],
        [-74.0055, 40.7395],
      ],
    ),
    buildDistrict(
      'mn-village',
      'MN-03',
      'SoHo / Chelsea / Union Sq Corridor',
      'Manhattan',
      74.8,
      478,
      11,
      [
        [-74.0112, 40.7235],
        [-73.9785, 40.7238],
        [-73.9735, 40.7355],
        [-74.0055, 40.7395],
        [-74.0112, 40.7235],
      ],
    ),
    buildDistrict(
      'mn-upper',
      'MN-08',
      'Upper East & Central Park Basin',
      'Manhattan',
      61.5,
      412,
      10,
      [
        [-73.9855, 40.7685],
        [-73.9445, 40.7652],
        [-73.9385, 40.7935],
        [-73.9725, 40.7995],
        [-73.9855, 40.7685],
      ],
    ),
    buildDistrict(
      'bk-downtown',
      'BK-02',
      'Downtown Brooklyn & DUMBO Hub',
      'Brooklyn',
      78.6,
      534,
      12,
      [
        [-74.0045, 40.6815],
        [-73.9685, 40.6805],
        [-73.9645, 40.7035],
        [-73.9965, 40.7042],
        [-74.0045, 40.6815],
      ],
    ),
    buildDistrict(
      'bk-williamsburg',
      'BK-01',
      'Williamsburg & Greenpoint Waterfront',
      'Brooklyn',
      68.3,
      389,
      9,
      [
        [-73.9685, 40.7035],
        [-73.9355, 40.7015],
        [-73.9335, 40.7285],
        [-73.9595, 40.7362],
        [-73.9685, 40.7165],
        [-73.9685, 40.7035],
      ],
    ),
    buildDistrict(
      'qn-lic',
      'QN-02',
      'Long Island City & Sunnyside Yard',
      'Queens',
      83.1,
      560,
      13,
      [
        [-73.9605, 40.7365],
        [-73.9145, 40.7335],
        [-73.9115, 40.7585],
        [-73.9525, 40.7615],
        [-73.9605, 40.7365],
      ],
    ),
    buildDistrict(
      'qn-astoria',
      'QN-01',
      'Astoria Energy & Harbor Zone',
      'Queens',
      58.9,
      344,
      8,
      [
        [-73.9435, 40.7615],
        [-73.8995, 40.7595],
        [-73.8965, 40.7855],
        [-73.9315, 40.7885],
        [-73.9435, 40.7615],
      ],
    ),
  ],
};

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const SENSOR_CATEGORIES: readonly SensorPoint['category'][] = [
  'Substation',
  'Transit Telemetry',
  'Feeder Node',
  'Grid Relay',
];

function generateNycSensorDataset(
  districts: DistrictFeatureCollection,
  targetCount = 2400,
): SensorPoint[] {
  const rng = createSeededRng(20261221);
  const points: SensorPoint[] = [];

  const totalArea = districts.features.reduce(
    (acc, feat) => acc + computePolygonAreaSqMeters(feat.geometry.coordinates),
    0,
  );

  districts.features.forEach((feature, districtIdx) => {
    const area = computePolygonAreaSqMeters(feature.geometry.coordinates);
    const isLast = districtIdx === districts.features.length - 1;
    const quota = isLast
      ? Math.max(120, targetCount - points.length)
      : Math.max(180, Math.round((area / totalArea) * targetCount));

    const bounds = computeBoundsLiteral(feature.geometry.coordinates);
    const baseCap = feature.properties.capacityPct;

    let created = 0;
    let attempts = 0;
    while (created < quota && attempts < quota * 25) {
      attempts += 1;
      const lat = bounds.south + rng() * (bounds.north - bounds.south);
      const lng = bounds.west + rng() * (bounds.east - bounds.west);
      if (!isPointInPolygon(lng, lat, feature.geometry.coordinates)) {
        continue;
      }

      const spread = (rng() - 0.5) * 28 + (rng() - 0.5) * 10;
      const loadPct = Math.min(99.4, Math.max(22.0, baseCap + spread));
      const powerKw = Math.round(140 + loadPct * 8.4 + rng() * 210);
      const category =
        SENSOR_CATEGORIES[Math.floor(rng() * SENSOR_CATEGORIES.length)];

      points.push({
        id: `SNS-${feature.properties.code}-${String(created + 1).padStart(4, '0')}`,
        districtId: feature.properties.id,
        lat,
        lng,
        loadPct: Number(loadPct.toFixed(1)),
        powerKw,
        category,
      });
      created += 1;
    }
  });

  return points;
}

export const NYC_SENSOR_POINTS: SensorPoint[] = generateNycSensorDataset(
  NYC_DISTRICTS_GEOJSON,
  2400,
);

export const CITYWIDE_AREA_SQ_METERS: number =
  NYC_DISTRICTS_GEOJSON.features.reduce(
    (sum, f) => sum + computePolygonAreaSqMeters(f.geometry.coordinates),
    0,
  );

export const NYC_ELEVATION_CORRIDOR_POINTS: google.maps.LatLngLiteral[] = [
  { lat: 40.7033, lng: -74.017 }, // Battery Park
  { lat: 40.7128, lng: -74.006 }, // City Hall
  { lat: 40.7306, lng: -73.9866 }, // East Village / Astor
  { lat: 40.7484, lng: -73.9857 }, // Midtown Herald Sq
  { lat: 40.7681, lng: -73.9819 }, // Columbus Circle
  { lat: 40.7829, lng: -73.9654 }, // Central Park Reservoir
  { lat: 40.7061, lng: -73.9969 }, // Brooklyn Bridge Park
  { lat: 40.7447, lng: -73.9485 }, // Long Island City
];
