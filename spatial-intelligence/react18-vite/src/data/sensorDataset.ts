import { NYC_DISTRICTS } from './nycDistricts';
import type { SensorPoint, SensorType } from '../types/gis';
import { getPolygonBoundsLiteral, pointInPolygon } from '../utils/geometry';

const TOTAL_SENSORS = 2400;
const SENSOR_TYPES: SensorType[] = [
  'substation',
  'transformer',
  'smart-meter',
  'ev-feeder',
];

/**
 * Deterministic PRNG (Mulberry32) for repeatable spatial telemetry points.
 */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildSensorDataset(): SensorPoint[] {
  const rand = createSeededRandom(20261221);
  const points: SensorPoint[] = [];

  const totalTargetMw = NYC_DISTRICTS.reduce(
    (acc, d) => acc + d.properties.targetMw,
    0
  );

  // Allocate sensors proportionally to district target MW, then top up exact total
  const counts = NYC_DISTRICTS.map((d) =>
    Math.max(120, Math.round((d.properties.targetMw / totalTargetMw) * TOTAL_SENSORS))
  );
  const currentSum = counts.reduce((a, b) => a + b, 0);
  counts[1] += TOTAL_SENSORS - currentSum;

  NYC_DISTRICTS.forEach((district, districtIdx) => {
    const targetCount = counts[districtIdx];
    const bounds = getPolygonBoundsLiteral(district.geometry.coordinates[0]);
    const baseLoad = district.properties.capacityPct;

    let generated = 0;
    let attempts = 0;
    const maxAttempts = targetCount * 30;

    while (generated < targetCount && attempts < maxAttempts) {
      attempts++;
      const lat = bounds.south + rand() * (bounds.north - bounds.south);
      const lng = bounds.west + rand() * (bounds.east - bounds.west);

      if (!pointInPolygon(lng, lat, district.geometry.coordinates)) {
        continue;
      }

      const jitter = (rand() - 0.5) * 26;
      const loadPct = Math.min(99, Math.max(18, Number((baseLoad + jitter).toFixed(1))));
      const sensorType = SENSOR_TYPES[Math.floor(rand() * SENSOR_TYPES.length)];
      const kwhBase =
        sensorType === 'substation'
          ? 950
          : sensorType === 'ev-feeder'
          ? 420
          : sensorType === 'transformer'
          ? 240
          : 65;
      const kwh = Number((kwhBase * (0.55 + rand() * 0.9)).toFixed(1));

      points.push({
        id: `${district.properties.id}-s-${generated + 1}`,
        lat,
        lng,
        loadPct,
        kwh,
        districtId: district.properties.id,
        sensorType,
      });
      generated++;
    }
  });

  return points;
}

export const NYC_SENSOR_POINTS: SensorPoint[] = buildSensorDataset();
