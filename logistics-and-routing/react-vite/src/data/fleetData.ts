import type { APIOptions } from '@googlemaps/js-api-loader';
import type { LibraryName } from '@googlemaps/react';
import type { FleetVehicle, LatLngPoint, LogisticsHub } from '../types/telematics';

export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

export const LIBRARIES: LibraryName[] = [
  'core',
  'maps',
  'marker',
  'places',
  'routes',
  'geometry',
];

export const INITIAL_CENTER: LatLngPoint = {
  lat: 32.7767,
  lng: -96.797,
};

export const DALLAS_LOCATION_BIAS: google.maps.CircleLiteral = {
  center: INITIAL_CENTER,
  radius: 35000,
};

export const US_REGION_CODES: string[] = ['US'];

export const SEED_PLACES_QUERY = 'distribution center logistics hub Dallas TX';

export function buildMapsOptions(apiKey: string): APIOptions {
  return {
    key: apiKey,
    v: 'weekly',
    language: 'en',
    region: 'US',
    solutionChannel: 'gmp_git_agentsamples_v1.0.0',
  };
}

export const CENTRAL_DEPOT: LogisticsHub = {
  id: 'central-depot',
  name: 'Dallas Central Dispatch Depot',
  address: 'I-35E & Continental Ave Logistics Corridor, Dallas, TX',
  position: { lat: 32.7838, lng: -96.8142 },
  source: 'depot',
  selected: true,
};

export const FALLBACK_CORRIDOR_ANCHORS: LogisticsHub[] = [
  {
    id: 'corridor-north',
    name: 'North Corridor Hub (US-75 / Royal Ln)',
    address: 'US-75 North Central Expy Corridor, Dallas, TX',
    position: { lat: 32.8952, lng: -96.7686 },
    source: 'depot',
    selected: true,
  },
  {
    id: 'corridor-east',
    name: 'East Corridor Hub (I-30 / Buckner Blvd)',
    address: 'I-30 East Logistics Corridor, Dallas, TX',
    position: { lat: 32.7955, lng: -96.6852 },
    source: 'depot',
    selected: true,
  },
  {
    id: 'corridor-south',
    name: 'South Intermodal Zone (I-20 / Bonnie View)',
    address: 'I-20 Southern Dallas Freight Corridor, Dallas, TX',
    position: { lat: 32.6602, lng: -96.7744 },
    source: 'depot',
    selected: true,
  },
];

export const FLEET_VEHICLES: FleetVehicle[] = [
  {
    id: 'DAL-104',
    callsign: 'DAL-104',
    driver: 'M. Alvarez',
    vehicleType: 'Class 8 Reefer',
    status: 'en-route',
    speedMph: 58,
    headingDeg: 328,
    position: { lat: 32.8112, lng: -96.8364 },
    nextStop: 'Stemmons Corridor Cross-Dock',
    etaText: '12 min',
    corridorName: 'I-35E Stemmons Fwy',
    // Sequential noisy GPS breadcrumbs (~220m apart, lateral multipath jitter) along I-35E NW
    rawGpsBreadcrumbs: [
      { lat: 32.7892, lng: -96.8188 },
      { lat: 32.7916, lng: -96.8202 },
      { lat: 32.7938, lng: -96.8224 },
      { lat: 32.7964, lng: -96.8241 },
      { lat: 32.7989, lng: -96.8266 },
      { lat: 32.8015, lng: -96.8285 },
      { lat: 32.8041, lng: -96.8309 },
      { lat: 32.8065, lng: -96.8325 },
      { lat: 32.8089, lng: -96.8348 },
      { lat: 32.8112, lng: -96.8364 },
    ],
  },
  {
    id: 'DAL-208',
    callsign: 'DAL-208',
    driver: 'R. Chen',
    vehicleType: '26ft Box Truck',
    status: 'delayed',
    speedMph: 14,
    headingDeg: 78,
    position: { lat: 32.7834, lng: -96.7498 },
    nextStop: 'East Dallas Freight Terminal',
    etaText: '26 min (+11m delay)',
    corridorName: 'I-30 Eastbound (Fair Park)',
    // Sequential noisy GPS breadcrumbs along I-30 Eastbound
    rawGpsBreadcrumbs: [
      { lat: 32.7776, lng: -96.7745 },
      { lat: 32.7784, lng: -96.7712 },
      { lat: 32.7791, lng: -96.7681 },
      { lat: 32.7799, lng: -96.7649 },
      { lat: 32.7806, lng: -96.7618 },
      { lat: 32.7815, lng: -96.7586 },
      { lat: 32.7821, lng: -96.7554 },
      { lat: 32.7828, lng: -96.7524 },
      { lat: 32.7834, lng: -96.7498 },
    ],
  },
  {
    id: 'DAL-315',
    callsign: 'DAL-315',
    driver: 'T. Brooks',
    vehicleType: 'Sprinter Cargo Van',
    status: 'en-route',
    speedMph: 62,
    headingDeg: 12,
    position: { lat: 32.8529, lng: -96.7702 },
    nextStop: 'North Central Distribution Park',
    etaText: '16 min',
    corridorName: 'US-75 Central Expy',
    // Sequential noisy GPS breadcrumbs along US-75 Northbound
    rawGpsBreadcrumbs: [
      { lat: 32.8311, lng: -96.7751 },
      { lat: 32.8336, lng: -96.7742 },
      { lat: 32.8362, lng: -96.7739 },
      { lat: 32.8388, lng: -96.7731 },
      { lat: 32.8414, lng: -96.7728 },
      { lat: 32.8441, lng: -96.7719 },
      { lat: 32.8468, lng: -96.7716 },
      { lat: 32.8495, lng: -96.7707 },
      { lat: 32.8529, lng: -96.7702 },
    ],
  },
  {
    id: 'DAL-412',
    callsign: 'DAL-412',
    driver: 'J. Patel',
    vehicleType: 'Day Cab Tractor',
    status: 'idle',
    speedMph: 0,
    headingDeg: 180,
    position: { lat: 32.6624, lng: -96.8148 },
    nextStop: 'Southern I-20 Intermodal Yard',
    etaText: 'Staged at Bay 4',
    corridorName: 'I-20 / S. Polk St',
    // Sequential noisy GPS breadcrumbs approaching I-20 staging yard
    rawGpsBreadcrumbs: [
      { lat: 32.6815, lng: -96.8152 },
      { lat: 32.6789, lng: -96.8147 },
      { lat: 32.6762, lng: -96.8154 },
      { lat: 32.6736, lng: -96.8148 },
      { lat: 32.6709, lng: -96.8153 },
      { lat: 32.6681, lng: -96.8146 },
      { lat: 32.6653, lng: -96.8151 },
      { lat: 32.6624, lng: -96.8148 },
    ],
  },
  {
    id: 'DAL-520',
    callsign: 'DAL-520',
    driver: 'K. Nguyen',
    vehicleType: 'Class 8 Flatbed',
    status: 'delayed',
    speedMph: 18,
    headingDeg: 266,
    position: { lat: 32.7688, lng: -96.8832 },
    nextStop: 'West Dallas Loop 12 Depot',
    etaText: '22 min (+9m delay)',
    corridorName: 'I-30 Westbound (Cockrell Hill)',
    // Sequential noisy GPS breadcrumbs along I-30 Westbound
    rawGpsBreadcrumbs: [
      { lat: 32.7712, lng: -96.8594 },
      { lat: 32.7706, lng: -96.8628 },
      { lat: 32.7709, lng: -96.8661 },
      { lat: 32.7701, lng: -96.8695 },
      { lat: 32.7703, lng: -96.8729 },
      { lat: 32.7695, lng: -96.8763 },
      { lat: 32.7697, lng: -96.8797 },
      { lat: 32.7688, lng: -96.8832 },
    ],
  },
];
