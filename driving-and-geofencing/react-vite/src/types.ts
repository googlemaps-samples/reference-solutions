export type TerraDrawMode = 'static' | 'polygon' | 'select';

export interface GeofenceZone {
  id: string;
  name: string;
  district: string;
  source: 'seeded' | 'drawn';
  strokeColor: string;
  fillColor: string;
  paths: google.maps.LatLngLiteral[];
}

export interface WorkerPreset {
  id: string;
  label: string;
  expectation: 'inside' | 'outside';
  position: google.maps.LatLngLiteral;
  note: string;
}

export interface AuditSite {
  id: string;
  name: string;
  formattedAddress: string;
  primaryType: string;
  location: google.maps.LatLngLiteral;
  selected: boolean;
}

export interface OptimizedStop {
  order: number;
  site: AuditSite;
  legDistanceText: string;
  legDurationText: string;
}

export interface RouteSummaryMetrics {
  totalDistanceMeters: number;
  totalDurationMillis: number;
  distanceLabel: string;
  durationLabel: string;
  stopCount: number;
  optimizedOrderIndices: number[];
}

export interface CheckInRecord {
  timestamp: string;
  zoneName: string;
  address: string;
  coordinates: google.maps.LatLngLiteral;
}
