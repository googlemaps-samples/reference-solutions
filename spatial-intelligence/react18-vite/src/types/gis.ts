export type BasemapType = 'roadmap' | 'satellite' | 'hybrid' | 'terrain';

export type DeckLayerMode = 'scatterplot' | 'hexagon';

export type TerraDrawModeType = 'static' | 'polygon' | 'select';

export type DistrictStatus = 'Optimal' | 'Elevated' | 'High' | 'Critical';

export type SensorType = 'substation' | 'transformer' | 'smart-meter' | 'ev-feeder';

export interface DistrictProperties {
  id: string;
  name: string;
  borough: string;
  capacityPct: number;
  substationCount: number;
  targetMw: number;
  status: DistrictStatus;
  description: string;
}

export interface DistrictFeature {
  type: 'Feature';
  id: string;
  properties: DistrictProperties;
  geometry: {
    type: 'Polygon';
    coordinates: [number, number][][];
  };
}

export interface SensorPoint {
  id: string;
  lat: number;
  lng: number;
  loadPct: number;
  kwh: number;
  districtId: string;
  sensorType: SensorType;
}

export interface ZoneAnalytics {
  scopeType: 'citywide' | 'district' | 'custom';
  scopeLabel: string;
  sensorCount: number;
  avgLoadPct: number;
  peakLoadPct: number;
  totalMw: number;
  areaKm2: number;
}

export interface ElevationSamplePoint {
  lat: number;
  lng: number;
  elevation: number;
  resolution: number;
  label: string;
}

export interface ElevationProfile {
  status: 'idle' | 'loading' | 'ready' | 'error';
  scopeLabel: string;
  minMeters: number | null;
  meanMeters: number | null;
  maxMeters: number | null;
  resolutionMeters: number | null;
  samples: ElevationSamplePoint[];
  errorMessage?: string;
}

export interface CivicHubPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: {
    lat: number;
    lng: number;
  };
  types: string[];
}
