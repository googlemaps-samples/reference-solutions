import type {
  CandidateDriver,
  ComputedRouteSummary,
  EcoComparisonMetrics,
  EmissionType,
  FareTier,
} from './types';

export const SEED_PICKUP_QUERY = 'Union Station, Los Angeles, CA';
export const SEED_DROPOFF_QUERY = 'Santa Monica Pier, Santa Monica, CA';

export const INITIAL_LA_CENTER = { lat: 34.0328, lng: -118.3669 };
export const INITIAL_LA_ZOOM = 12;

export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

export const CANDIDATE_DRIVERS: CandidateDriver[] = [
  {
    id: 'drv-maya',
    name: 'Maya Lin',
    vehicleModel: 'Hyundai Ioniq 6',
    vehicleYear: 2025,
    emissionType: 'ELECTRIC',
    licensePlate: '8EVL402',
    rating: 4.96,
    location: { lat: 34.0488, lng: -118.2389 },
    neighborhood: 'Arts District',
  },
  {
    id: 'drv-carlos',
    name: 'Carlos Vega',
    vehicleModel: 'Toyota Prius Prime',
    vehicleYear: 2024,
    emissionType: 'HYBRID',
    licensePlate: '8HYB904',
    rating: 4.92,
    location: { lat: 34.0695, lng: -118.2485 },
    neighborhood: 'Chinatown',
  },
  {
    id: 'drv-elena',
    name: 'Elena Rostova',
    vehicleModel: 'Kia EV6 Wind',
    vehicleYear: 2025,
    emissionType: 'ELECTRIC',
    licensePlate: '9EVK215',
    rating: 4.98,
    location: { lat: 34.0618, lng: -118.3005 },
    neighborhood: 'Koreatown',
  },
  {
    id: 'drv-devon',
    name: 'Devon Brooks',
    vehicleModel: 'Honda Accord Hybrid',
    vehicleYear: 2024,
    emissionType: 'HYBRID',
    licensePlate: '8HND731',
    rating: 4.89,
    location: { lat: 34.0285, lng: -118.374 },
    neighborhood: 'Mid-City',
  },
  {
    id: 'drv-jordan',
    name: 'Jordan Patel',
    vehicleModel: 'Tesla Model 3',
    vehicleYear: 2025,
    emissionType: 'ELECTRIC',
    licensePlate: '9TSL662',
    rating: 4.95,
    location: { lat: 34.0258, lng: -118.4812 },
    neighborhood: 'Santa Monica',
  },
];

const METERS_PER_MILE = 1609.344;
const LITERS_PER_GALLON = 3.78541;
const KG_CO2_PER_LITER_GASOLINE = 2.31;
// Routes API converts ELECTRIC energy usage to gasoline-equivalent microliters (~8.9 kWh/L thermal, ~3.1 kWh/L drivetrain).
const KWH_DRIVETRAIN_PER_LITER_EQUIV = 3.1;

export function parseDurationSeconds(duration?: string | number | null): number {
  if (typeof duration === 'number' && Number.isFinite(duration)) {
    return Math.max(0, Math.round(duration));
  }
  if (typeof duration === 'string') {
    const cleaned = duration.trim().replace(/s$/i, '');
    const parsed = Number.parseFloat(cleaned);
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.round(parsed));
    }
  }
  return 0;
}

export function formatDistanceMiles(meters: number): string {
  const miles = meters / METERS_PER_MILE;
  if (miles < 0.1) {
    return `${Math.max(10, Math.round(meters * 3.28084))} ft`;
  }
  return `${miles.toFixed(1)} mi`;
}

export function formatDurationMinutes(seconds: number): string {
  if (seconds <= 0) return '0 min';
  if (seconds < 60) return '< 1 min';
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} hr ${rem} min` : `${hrs} hr`;
}

export function formatEtaClock(seconds: number): string {
  const clamped = Math.max(0, Math.round(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs.toString().padStart(2, '0')}s`;
}

export function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function calculateFares(
  distanceMeters: number,
  durationSeconds: number,
): FareTier[] {
  const distanceMiles = Math.max(0, distanceMeters / METERS_PER_MILE);
  const durationMinutes = Math.max(0, durationSeconds / 60);

  const economyRaw = 2.5 + distanceMiles * 1.35 + durationMinutes * 0.32 + 2.75;
  const comfortRaw = 4.2 + distanceMiles * 1.85 + durationMinutes * 0.45 + 3.25;
  const greenRaw = 2.75 + distanceMiles * 1.45 + durationMinutes * 0.35 + 2.5;

  // Tailpipe CO2 avoided vs an average 26 mpg US gasoline rideshare sedan (~0.34 kg/mi)
  const tailpipeCo2AvoidedKg = Math.max(0.2, distanceMiles * 0.34);

  return [
    {
      id: 'economy',
      name: 'Economy',
      subtitle: 'Everyday affordable sedans · up to 4 seats',
      badge: 'Best Value',
      baseFare: 2.5,
      distanceCharge: distanceMiles * 1.35,
      timeCharge: durationMinutes * 0.32,
      bookingFee: 2.75,
      totalFare: Math.max(8.5, Math.round(economyRaw * 100) / 100),
      distanceMiles,
      durationMinutes,
      ecoCallout: null,
    },
    {
      id: 'comfort',
      name: 'Comfort',
      subtitle: 'Extra legroom · newer quiet cabins',
      badge: 'Top Rated',
      baseFare: 4.2,
      distanceCharge: distanceMiles * 1.85,
      timeCharge: durationMinutes * 0.45,
      bookingFee: 3.25,
      totalFare: Math.max(12.5, Math.round(comfortRaw * 100) / 100),
      distanceMiles,
      durationMinutes,
      ecoCallout: null,
    },
    {
      id: 'green',
      name: 'Green EV / Hybrid',
      subtitle: 'Zero or low tailpipe emissions · priority EV dispatch',
      badge: 'Eco Choice',
      baseFare: 2.75,
      distanceCharge: distanceMiles * 1.45,
      timeCharge: durationMinutes * 0.35,
      bookingFee: 2.5,
      totalFare: Math.max(9.0, Math.round(greenRaw * 100) / 100),
      distanceMiles,
      durationMinutes,
      ecoCallout: `Avoids ~${tailpipeCo2AvoidedKg.toFixed(1)} kg tailpipe CO₂ vs standard gas sedan`,
    },
  ];
}

export function calculateEcoComparison(
  fastest: ComputedRouteSummary,
  eco: ComputedRouteSummary,
  emissionType: EmissionType,
): EcoComparisonMetrics {
  const isSamePhysicalRoute =
    fastest.encodedPolyline === eco.encodedPolyline ||
    (eco.routeLabels.includes('DEFAULT_ROUTE') &&
      eco.routeLabels.includes('FUEL_EFFICIENT'));

  const fastestFuelLiters =
    fastest.fuelConsumptionMicroliters !== null
      ? fastest.fuelConsumptionMicroliters / 1_000_000
      : null;
  const ecoFuelLiters =
    eco.fuelConsumptionMicroliters !== null
      ? eco.fuelConsumptionMicroliters / 1_000_000
      : null;

  const rawSavedLiters =
    fastestFuelLiters !== null && ecoFuelLiters !== null
      ? Math.max(0, fastestFuelLiters - ecoFuelLiters)
      : 0;

  const fuelSavingsPercent =
    fastestFuelLiters !== null && fastestFuelLiters > 0
      ? Math.max(0, (rawSavedLiters / fastestFuelLiters) * 100)
      : 0;

  return {
    isSamePhysicalRoute,
    fastestFuelLiters,
    ecoFuelLiters,
    fuelSavedLiters: rawSavedLiters,
    fuelSavedGallons: rawSavedLiters / LITERS_PER_GALLON,
    fuelSavingsPercent,
    co2SavedKg: rawSavedLiters * KG_CO2_PER_LITER_GASOLINE,
    energySavedKwh: rawSavedLiters * KWH_DRIVETRAIN_PER_LITER_EQUIV,
    timeDeltaSeconds: eco.durationSeconds - fastest.durationSeconds,
    emissionType,
  };
}
