import type { DistrictFeature, DistrictGeoJson, SensorPoint, SensorType } from './types';

export const NYC_CENTER = { lat: 40.73061, lng: -73.98661 } as const;
export const NYC_INITIAL_ZOOM = 12;
export const SEED_SEARCH_QUERY = 'New York City civic transit hub';

/**
 * Color ramp for GeoJSON infrastructure district capacity metrics.
 */
export function getCapacityFillColor(capacityPct: number): string {
  if (capacityPct >= 88) return '#dc2626'; // Critical crimson
  if (capacityPct >= 75) return '#ea580c'; // High load orange
  if (capacityPct >= 60) return '#d97706'; // Elevated amber
  return '#059669'; // Optimal emerald
}

export function getCapacityStrokeColor(capacityPct: number): string {
  if (capacityPct >= 88) return '#991b1b';
  if (capacityPct >= 75) return '#9a3412';
  if (capacityPct >= 60) return '#92400e';
  return '#065f46';
}

export const NYC_DISTRICTS_GEOJSON: DistrictGeoJson = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: 'dist-lower-manhattan',
      properties: {
        id: 'dist-lower-manhattan',
        name: 'Lower Manhattan Grid',
        borough: 'Manhattan',
        capacityPct: 91,
        capacityMw: 640,
        substationCount: 14,
        tier: 'critical',
        description: 'Financial District, Civic Center, and Battery transit substations.',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-74.0185, 40.7005],
            [-73.9980, 40.7035],
            [-73.9775, 40.7115],
            [-73.9830, 40.7225],
            [-74.0095, 40.7235],
            [-74.0175, 40.7130],
            [-74.0185, 40.7005],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'dist-midtown-core',
      properties: {
        id: 'dist-midtown-core',
        name: 'Midtown Core Corridor',
        borough: 'Manhattan',
        capacityPct: 94,
        capacityMw: 920,
        substationCount: 19,
        tier: 'critical',
        description: 'Penn Station, Grand Central, and Herald Square high-density rail/grid zone.',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-74.0080, 40.7250],
            [-73.9715, 40.7255],
            [-73.9635, 40.7580],
            [-73.9985, 40.7685],
            [-74.0055, 40.7460],
            [-74.0080, 40.7250],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'dist-upper-manhattan',
      properties: {
        id: 'dist-upper-manhattan',
        name: 'Upper Manhattan & Harlem',
        borough: 'Manhattan',
        capacityPct: 68,
        capacityMw: 480,
        substationCount: 11,
        tier: 'elevated',
        description: 'Central Park perimeter, Upper West/East feeders, and 125th St interchange.',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-73.9960, 40.7705],
            [-73.9430, 40.7710],
            [-73.9310, 40.8080],
            [-73.9630, 40.8180],
            [-73.9850, 40.7930],
            [-73.9960, 40.7705],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'dist-downtown-brooklyn',
      properties: {
        id: 'dist-downtown-brooklyn',
        name: 'Downtown Brooklyn Hub',
        borough: 'Brooklyn',
        capacityPct: 82,
        capacityMw: 530,
        substationCount: 13,
        tier: 'high',
        description: 'Atlantic Terminal, Brooklyn Navy Yard microgrid, and DUMBO waterfront.',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-74.0050, 40.6740],
            [-73.9660, 40.6745],
            [-73.9615, 40.7035],
            [-73.9965, 40.7045],
            [-74.0110, 40.6910],
            [-74.0050, 40.6740],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'dist-williamsburg-greenpoint',
      properties: {
        id: 'dist-williamsburg-greenpoint',
        name: 'North Brooklyn Waterfront',
        borough: 'Brooklyn',
        capacityPct: 77,
        capacityMw: 410,
        substationCount: 10,
        tier: 'high',
        description: 'Williamsburg, Greenpoint industrial corridor, and Newtown Creek telemetry.',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-73.9680, 40.7045],
            [-73.9310, 40.7040],
            [-73.9380, 40.7355],
            [-73.9630, 40.7365],
            [-73.9680, 40.7045],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'dist-long-island-city',
      properties: {
        id: 'dist-long-island-city',
        name: 'Long Island City & Sunnyside',
        borough: 'Queens',
        capacityPct: 86,
        capacityMw: 615,
        substationCount: 15,
        tier: 'high',
        description: 'Queens Plaza, Sunnyside Yard rail power distribution, and Ravenswood.',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-73.9600, 40.7375],
            [-73.9140, 40.7365],
            [-73.9120, 40.7640],
            [-73.9495, 40.7660],
            [-73.9600, 40.7375],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'dist-astoria-energy',
      properties: {
        id: 'dist-astoria-energy',
        name: 'Astoria Generation Sector',
        borough: 'Queens',
        capacityPct: 58,
        capacityMw: 780,
        substationCount: 12,
        tier: 'optimal',
        description: 'Astoria bulk transmission substations and Rikers/LaGuardia feeder corridor.',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-73.9380, 40.7665],
            [-73.8890, 40.7650],
            [-73.8840, 40.7885],
            [-73.9245, 40.7890],
            [-73.9380, 40.7665],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'dist-south-bronx',
      properties: {
        id: 'dist-south-bronx',
        name: 'South Bronx & Mott Haven',
        borough: 'Bronx',
        capacityPct: 72,
        capacityMw: 445,
        substationCount: 9,
        tier: 'elevated',
        description: 'Mott Haven rail nexus, Hunts Point cold-chain grid, and Harlem River crossings.',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-73.9330, 40.8010],
            [-73.8810, 40.8015],
            [-73.8835, 40.8310],
            [-73.9270, 40.8305],
            [-73.9330, 40.8010],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      id: 'dist-jackson-heights',
      properties: {
        id: 'dist-jackson-heights',
        name: 'Central Queens Transit Belt',
        borough: 'Queens',
        capacityPct: 54,
        capacityMw: 390,
        substationCount: 8,
        tier: 'optimal',
        description: 'Jackson Heights-Roosevelt Ave interchange and Flushing Meadows corridor.',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-73.9080, 40.7330],
            [-73.8480, 40.7335],
            [-73.8470, 40.7625],
            [-73.9065, 40.7620],
            [-73.9080, 40.7330],
          ],
        ],
      },
    },
  ],
};

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function getBoundingBox(feature: DistrictFeature) {
  const ring = feature.geometry.coordinates[0];
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const [lng, lat] of ring) {
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return { minLng, maxLng, minLat, maxLat };
}

function pointInRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

const SENSOR_TYPES: SensorType[] = ['substation', 'transit_node', 'water_main', 'grid_relay'];

/**
 * Generates 2,400 deterministic NYC infrastructure sensor telemetry points
 * distributed across the 9 NYC infrastructure districts proportionally to capacity.
 */
function buildSensorDataset(): SensorPoint[] {
  const rand = createSeededRandom(20261221);
  const features = NYC_DISTRICTS_GEOJSON.features;
  const totalPoints = 2400;
  const totalWeight = features.reduce((sum, f) => sum + f.properties.capacityMw, 0);

  const points: SensorPoint[] = [];
  let assigned = 0;

  features.forEach((feature, idx) => {
    const isLast = idx === features.length - 1;
    const targetCount = isLast
      ? totalPoints - assigned
      : Math.round((feature.properties.capacityMw / totalWeight) * totalPoints);
    assigned += targetCount;

    const bbox = getBoundingBox(feature);
    const ring = feature.geometry.coordinates[0];
    const baseLoad = feature.properties.capacityPct;

    let created = 0;
    let attempts = 0;
    while (created < targetCount && attempts < targetCount * 20) {
      attempts += 1;
      const lng = bbox.minLng + rand() * (bbox.maxLng - bbox.minLng);
      const lat = bbox.minLat + rand() * (bbox.maxLat - bbox.minLat);
      if (!pointInRing(lng, lat, ring)) continue;

      const jitter = (rand() - 0.5) * 34;
      const load = Math.max(12, Math.min(99, Math.round(baseLoad + jitter)));
      const sensorType = SENSOR_TYPES[Math.floor(rand() * SENSOR_TYPES.length)];
      const throughputKw = Math.round(140 + rand() * 820 + load * 4.5);

      points.push({
        id: `sen-${feature.properties.id}-${created}`,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        districtId: feature.properties.id,
        sensorType,
        capacityLoad: load,
        throughputKw,
      });
      created += 1;
    }
  });

  return points;
}

export const NYC_SENSORS: SensorPoint[] = buildSensorDataset();
