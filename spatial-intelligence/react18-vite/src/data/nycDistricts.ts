import type { DistrictFeature } from '../types/gis';

export const NYC_DISTRICTS: DistrictFeature[] = [
  {
    type: 'Feature',
    id: 'mn-lower',
    properties: {
      id: 'mn-lower',
      name: 'Lower Manhattan Financial Grid',
      borough: 'Manhattan',
      capacityPct: 84,
      substationCount: 6,
      targetMw: 420,
      status: 'High',
      description: 'Financial District, Civic Center, and Battery Park underground trunk.',
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-74.0185, 40.7005],
          [-74.0012, 40.7018],
          [-73.9785, 40.7115],
          [-73.9765, 40.7285],
          [-74.0115, 40.7310],
          [-74.0185, 40.7005],
        ],
      ],
    },
  },
  {
    type: 'Feature',
    id: 'mn-midtown',
    properties: {
      id: 'mn-midtown',
      name: 'Midtown Core Corridor',
      borough: 'Manhattan',
      capacityPct: 91,
      substationCount: 9,
      targetMw: 685,
      status: 'Critical',
      description: 'High-density commercial feeders between 14th St and 59th St.',
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-74.0095, 40.7340],
          [-73.9725, 40.7315],
          [-73.9595, 40.7615],
          [-73.9955, 40.7710],
          [-74.0095, 40.7340],
        ],
      ],
    },
  },
  {
    type: 'Feature',
    id: 'mn-upper',
    properties: {
      id: 'mn-upper',
      name: 'Upper Manhattan & Harlem',
      borough: 'Manhattan',
      capacityPct: 62,
      substationCount: 5,
      targetMw: 310,
      status: 'Elevated',
      description: 'Upper East/West perimeter feeders and Harlem civic microgrid.',
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-73.9920, 40.7735],
          [-73.9445, 40.7655],
          [-73.9315, 40.8080],
          [-73.9685, 40.8165],
          [-73.9920, 40.7735],
        ],
      ],
    },
  },
  {
    type: 'Feature',
    id: 'bk-downtown',
    properties: {
      id: 'bk-downtown',
      name: 'Downtown Brooklyn & DUMBO',
      borough: 'Brooklyn',
      capacityPct: 78,
      substationCount: 5,
      targetMw: 340,
      status: 'High',
      description: 'Transit hub feeders, Brooklyn Navy Yard, and Boerum Hill.',
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-74.0040, 40.6805],
          [-73.9690, 40.6780],
          [-73.9630, 40.7015],
          [-73.9965, 40.7035],
          [-74.0040, 40.6805],
        ],
      ],
    },
  },
  {
    type: 'Feature',
    id: 'bk-williamsburg',
    properties: {
      id: 'bk-williamsburg',
      name: 'Williamsburg & Greenpoint',
      borough: 'Brooklyn',
      capacityPct: 68,
      substationCount: 4,
      targetMw: 265,
      status: 'Elevated',
      description: 'East River waterfront mixed-use and industrial battery zone.',
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-73.9685, 40.7030],
          [-73.9380, 40.7030],
          [-73.9345, 40.7345],
          [-73.9635, 40.7355],
          [-73.9685, 40.7030],
        ],
      ],
    },
  },
  {
    type: 'Feature',
    id: 'qn-lic',
    properties: {
      id: 'qn-lic',
      name: 'Long Island City Network',
      borough: 'Queens',
      capacityPct: 73,
      substationCount: 5,
      targetMw: 355,
      status: 'Elevated',
      description: 'Sunnyside rail yard feeders and LIC high-rise distribution.',
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-73.9610, 40.7380],
          [-73.9225, 40.7375],
          [-73.9185, 40.7615],
          [-73.9565, 40.7610],
          [-73.9610, 40.7380],
        ],
      ],
    },
  },
  {
    type: 'Feature',
    id: 'qn-astoria',
    properties: {
      id: 'qn-astoria',
      name: 'Astoria Generation Hub',
      borough: 'Queens',
      capacityPct: 51,
      substationCount: 6,
      targetMw: 490,
      status: 'Optimal',
      description: 'Primary Queens generation tie-in and Hell Gate transmission corridor.',
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-73.9410, 40.7640],
          [-73.8965, 40.7630],
          [-73.8895, 40.7885],
          [-73.9335, 40.7900],
          [-73.9410, 40.7640],
        ],
      ],
    },
  },
  {
    type: 'Feature',
    id: 'bx-south',
    properties: {
      id: 'bx-south',
      name: 'South Bronx Mott Haven Hub',
      borough: 'Bronx',
      capacityPct: 56,
      substationCount: 4,
      targetMw: 245,
      status: 'Optimal',
      description: 'Port Morris logistics feeders and Mott Haven clean-grid substation.',
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-73.9330, 40.7995],
          [-73.8920, 40.7985],
          [-73.8895, 40.8225],
          [-73.9305, 40.8240],
          [-73.9330, 40.7995],
        ],
      ],
    },
  },
];

export const NYC_DISTRICTS_GEOJSON = {
  type: 'FeatureCollection' as const,
  features: NYC_DISTRICTS,
};
