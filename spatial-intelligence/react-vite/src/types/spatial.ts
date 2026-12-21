export type BasemapType = 'roadmap' | 'satellite' | 'hybrid' | 'terrain';

export type DeckLayerMode = 'scatterplot' | 'hexagon';

export type TerraDrawMode = 'static' | 'polygon' | 'select';

export type ScopeType = 'citywide' | 'district' | 'custom-zone';

export interface DistrictProperties {
  id: string;
  code: string;
  name: string;
  borough: string;
  capacityPct: number;
  gridLoadMw: number;
  substationCount: number;
  status: 'Optimal' | 'Elevated' | 'Critical';
}

export interface DistrictFeature {
  type: 'Feature';
  id: string;
  properties: DistrictProperties;
  geometry: {
    type: 'Polygon';
    coordinates: number[][][];
  };
}

export interface DistrictFeatureCollection {
  type: 'FeatureCollection';
  features: DistrictFeature[];
}

export interface SensorPoint {
  id: string;
  districtId: string;
  lat: number;
  lng: number;
  loadPct: number;
  powerKw: number;
  category: 'Substation' | 'Transit Telemetry' | 'Feeder Node' | 'Grid Relay';
}

export interface ZoneAnalyticsSummary {
  scopeType: ScopeType;
  scopeLabel: string;
  scopeSubtitle: string;
  sensorCount: number;
  avgLoadPct: number;
  peakLoadPct: number;
  criticalCount: number;
  areaSqMeters: number;
  totalPowerMw: number;
}

export interface ElevationSamplePoint {
  lat: number;
  lng: number;
  elevationMeters: number;
  resolutionMeters: number;
}

export interface ElevationProfileResult {
  status: 'idle' | 'loading' | 'ready' | 'unavailable' | 'error';
  scopeLabel: string;
  minMeters: number | null;
  meanMeters: number | null;
  maxMeters: number | null;
  resolutionMeters: number | null;
  samples: ElevationSamplePoint[];
  errorMessage?: string;
}

export interface CivicPlaceHub {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
  types: string[];
}
