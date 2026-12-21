import type { Feature, FeatureCollection, Polygon } from 'geojson';

export type BasemapType = 'roadmap' | 'satellite' | 'hybrid' | 'terrain';
export type DeckGlMode = 'scatterplot' | 'hexagon';
export type DrawMode = 'static' | 'polygon' | 'select';

export type CapacityTier = 'optimal' | 'elevated' | 'high' | 'critical';

export interface DistrictProperties {
  id: string;
  name: string;
  borough: string;
  capacityPct: number;
  capacityMw: number;
  substationCount: number;
  tier: CapacityTier;
  description: string;
}

export type DistrictFeature = Feature<Polygon, DistrictProperties>;
export type DistrictGeoJson = FeatureCollection<Polygon, DistrictProperties>;

export type SensorType = 'substation' | 'transit_node' | 'water_main' | 'grid_relay';

export interface SensorPoint {
  id: string;
  lat: number;
  lng: number;
  districtId: string;
  sensorType: SensorType;
  capacityLoad: number;
  throughputKw: number;
}

export interface ZoneMetrics {
  scopeType: 'citywide' | 'district' | 'custom';
  scopeLabel: string;
  sensorCount: number;
  avgCapacityLoad: number;
  peakCapacityLoad: number;
  highLoadCount: number;
  areaKm2: number;
  totalThroughputMw: number;
}

export interface ElevationSample {
  elevation: number;
  location: {
    lat: number;
    lng: number;
  };
  resolution: number;
}

export interface ElevationSummary {
  status: 'idle' | 'loading' | 'ok' | 'unavailable' | 'error';
  minMeters: number | null;
  meanMeters: number | null;
  maxMeters: number | null;
  resolutionMeters: number | null;
  samples: ElevationSample[];
  sourceLabel: string;
  message?: string;
}

export interface CivicPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: {
    lat: number;
    lng: number;
  };
  types: string[];
}
