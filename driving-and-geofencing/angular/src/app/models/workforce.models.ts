export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface GeofenceZone {
  id: string;
  name: string;
  district: string;
  source: 'seeded' | 'drawn';
  color: string;
  paths: LatLngPoint[];
}

export interface WorkerPreset {
  id: string;
  label: string;
  shortLabel: string;
  zoneHint: string;
  position: LatLngPoint;
}

export interface AuditStop {
  id: string;
  placeId: string;
  name: string;
  address: string;
  category: string;
  location: LatLngPoint;
  originalIndex: number;
  optimizedOrder: number;
  legDistanceText?: string;
  legDurationText?: string;
}

export interface RouteSummaryInfo {
  totalDistanceText: string;
  totalDurationText: string;
  stopCount: number;
  optimized: boolean;
}

export type TerraDrawModeName = 'static' | 'polygon' | 'select';

export type GeofenceTransition = 'entered' | 'exited' | 'steady';

export interface InfoWindowData {
  title: string;
  subtitle: string;
  address: string;
  badgeText: string;
  coordinates: string;
}
