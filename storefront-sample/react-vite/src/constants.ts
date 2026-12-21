import type { LibraryName } from '@googlemaps/react';

export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

export const REQUIRED_LIBRARIES: LibraryName[] = [
  'core',
  'maps',
  'marker',
  'places',
  'routes',
  'streetView',
  'geometry',
];

export const CLINIC_DEFAULT_CENTER: google.maps.LatLngLiteral = {
  lat: 37.7896,
  lng: -122.4076,
};

export const CLINIC_INITIAL_ZOOM = 13;

export const CLINIC_SEED_QUERY = '450 Sutter Dental San Francisco';

export const HOME_VISIT_RADIUS_METERS = 3500;

export const SF_LOCATION_BIAS: google.maps.places.LocationBias = {
  center: CLINIC_DEFAULT_CENTER,
  radius: 25000,
};

export const US_REGION_CODES: string[] = ['us'];

export const SEED_ORIGIN = {
  label: 'Ferry Building, San Francisco, CA',
  formattedAddress: '1 Ferry Building, San Francisco, CA 94111',
  location: {
    lat: 37.7955,
    lng: -122.3937,
  },
} as const;

export const DENTAL_SPECIALTIES = [
  'General & Preventive Dentistry',
  'Cosmetic Dentistry & Veneers',
  'Dental Implants & Oral Surgery',
  'Orthodontics & Clear Aligners',
  'Endodontics & Root Canal Care',
  'Mobile Home-Visit Consultation',
] as const;

export const APPOINTMENT_TIME_SLOTS = [
  '09:00 AM',
  '10:30 AM',
  '12:00 PM',
  '02:00 PM',
  '03:30 PM',
  '04:45 PM',
] as const;
