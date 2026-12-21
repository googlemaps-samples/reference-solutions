import type { DayId, DestinationPreset } from '../types/itinerary';

export const GMP_ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

export const DAY_CONFIG: Record<
  DayId,
  {
    label: string;
    color: string;
    borderColor: string;
    softBg: string;
    subtitle: string;
  }
> = {
  1: {
    label: 'Day 1',
    color: '#0F766E',
    borderColor: '#115E59',
    softBg: '#CCFBF1',
    subtitle: 'Signature Landmarks & Culture'
  },
  2: {
    label: 'Day 2',
    color: '#D97706',
    borderColor: '#B45309',
    softBg: '#FEF3C7',
    subtitle: 'Neighborhoods, Dining & Stay'
  }
};

export const DESTINATION_PRESETS: DestinationPreset[] = [
  {
    id: 'tokyo',
    name: 'Tokyo',
    country: 'Japan',
    center: { lat: 35.6812, lng: 139.7671 },
    zoom: 12,
    seedQuery: 'top tourist attractions in Tokyo',
    fallbackTimeZoneId: 'Asia/Tokyo',
    fallbackTimeZoneName: 'Japan Standard Time',
    fallbackUtcOffsetMinutes: 540
  },
  {
    id: 'kyoto',
    name: 'Kyoto',
    country: 'Japan',
    center: { lat: 35.0116, lng: 135.7681 },
    zoom: 13,
    seedQuery: 'top tourist attractions in Kyoto',
    fallbackTimeZoneId: 'Asia/Tokyo',
    fallbackTimeZoneName: 'Japan Standard Time',
    fallbackUtcOffsetMinutes: 540
  },
  {
    id: 'paris',
    name: 'Paris',
    country: 'France',
    center: { lat: 48.8566, lng: 2.3522 },
    zoom: 13,
    seedQuery: 'top tourist attractions in Paris',
    fallbackTimeZoneId: 'Europe/Paris',
    fallbackTimeZoneName: 'Central European Time',
    fallbackUtcOffsetMinutes: 60
  },
  {
    id: 'new-york',
    name: 'New York',
    country: 'United States',
    center: { lat: 40.758, lng: -73.9855 },
    zoom: 12,
    seedQuery: 'top tourist attractions in New York',
    fallbackTimeZoneId: 'America/New_York',
    fallbackTimeZoneName: 'Eastern Standard Time',
    fallbackUtcOffsetMinutes: -300
  },
  {
    id: 'london',
    name: 'London',
    country: 'United Kingdom',
    center: { lat: 51.5074, lng: -0.1278 },
    zoom: 12,
    seedQuery: 'top tourist attractions in London',
    fallbackTimeZoneId: 'Europe/London',
    fallbackTimeZoneName: 'Greenwich Mean Time',
    fallbackUtcOffsetMinutes: 0
  },
  {
    id: 'sydney',
    name: 'Sydney',
    country: 'Australia',
    center: { lat: -33.8688, lng: 151.2093 },
    zoom: 13,
    seedQuery: 'top tourist attractions in Sydney',
    fallbackTimeZoneId: 'Australia/Sydney',
    fallbackTimeZoneName: 'Australian Eastern Time',
    fallbackUtcOffsetMinutes: 600
  }
];
