export type TerraDrawMode = 'static' | 'polygon' | 'select';

export interface GeofenceZone {
  id: string;
  name: string;
  siteCode: string;
  source: 'pre-seeded' | 'drawn';
  color: string;
  paths: google.maps.LatLngLiteral[];
}

export interface WorkerPreset {
  id: string;
  label: string;
  expectedInside: boolean;
  zoneHint: string;
  position: google.maps.LatLngLiteral;
}

export interface AuditSite {
  id: string;
  displayName: string;
  formattedAddress: string;
  primaryTypeDisplayName?: string;
  location: google.maps.LatLngLiteral;
}

export interface OrderedAuditStop extends AuditSite {
  order: number;
  legDistanceMeters?: number;
  legDurationMillis?: number | null;
}

export interface OptimizedRouteSummary {
  totalDistanceMeters: number;
  totalDurationMillis: number;
  stopCount: number;
  path: google.maps.LatLngLiteral[];
  optimizedOrderIndices: number[];
}

export interface ClockInRecord {
  timestamp: string;
  zoneName: string;
  address: string;
  position: google.maps.LatLngLiteral;
}
