export type BasemapType = 'roadmap' | 'satellite' | 'hybrid' | 'terrain';

export type DeckGlMode = 'scatterplot' | 'hexagon';

export type TerraDrawMode = 'static' | 'polygon' | 'select';

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export interface SensorPoint {
  id: string;
  lat: number;
  lng: number;
  capacityLoad: number; // percentage 0-100
  voltageKv: number;
  status: 'nominal' | 'elevated' | 'critical';
  districtId: string;
}

export interface DistrictProperties {
  id: string;
  code: string;
  name: string;
  borough: string;
  capacityUtilization: number;
  nominalCapacityMw: number;
  peakLoadMw: number;
  activeSubstations: number;
  center: LatLngLiteral;
}

export interface DistrictFeature extends GeoJSON.Feature<GeoJSON.Polygon, DistrictProperties> {}

export interface DistrictCollection extends GeoJSON.FeatureCollection<GeoJSON.Polygon, DistrictProperties> {
  features: DistrictFeature[];
}

export interface ZoneAnalyticsSummary {
  scopeType: 'citywide' | 'district' | 'custom';
  scopeLabel: string;
  sensorCount: number;
  avgLoadPct: number;
  peakLoadPct: number;
  criticalCount: number;
  areaKm2: number;
}

export interface ElevationSamplePoint {
  lat: number;
  lng: number;
  elevation: number;
  resolution: number;
  label: string;
}

export interface ElevationProfileSummary {
  status: 'idle' | 'loading' | 'ready' | 'error';
  minMeters: number;
  meanMeters: number;
  maxMeters: number;
  resolutionMeters: number;
  sampleCount: number;
  samples: ElevationSamplePoint[];
  errorMessage?: string;
}

export interface CivicPlaceHub {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngLiteral;
  types: string[];
}

export interface SelectedSearchPlace {
  displayName: string;
  formattedAddress: string;
  location: LatLngLiteral;
}
