import type {
  CandidateDriver,
  ComputedRouteInfo,
  EcoSavingsSummary,
  EmissionType,
  FareEstimate,
} from '../types/rideshare';

export const LA_CENTER: google.maps.LatLngLiteral = {
  lat: 34.0328,
  lng: -118.3669,
};

export const LA_INITIAL_ZOOM = 12;

export const SEED_PICKUP_QUERY = 'Union Station, Los Angeles, CA';
export const SEED_DROPOFF_QUERY = 'Santa Monica Pier, Santa Monica, CA';

/**
 * Simulated candidate rideshare vehicles positioned across central Los Angeles.
 * Actual pickup ETAs and distances are evaluated live via Routes API computeRouteMatrix.
 */
export const CANDIDATE_DRIVERS: CandidateDriver[] = [
  {
    id: 'drv-arts-ev',
    name: 'Elena M.',
    vehicleModel: 'Hyundai IONIQ 5',
    licensePlate: '8EVR412',
    rating: 4.96,
    emissionType: 'ELECTRIC',
    neighborhood: 'Arts District',
    startLocation: { lat: 34.0468, lng: -118.2345 },
  },
  {
    id: 'drv-echo-hybrid',
    name: 'Marcus T.',
    vehicleModel: 'Toyota Prius Prime',
    licensePlate: '9HYB204',
    rating: 4.92,
    emissionType: 'HYBRID',
    neighborhood: 'Echo Park',
    startLocation: { lat: 34.0725, lng: -118.2575 },
  },
  {
    id: 'drv-ktown-sedan',
    name: 'Sofia R.',
    vehicleModel: 'Honda Accord',
    licensePlate: '7KLA881',
    rating: 4.89,
    emissionType: 'GASOLINE',
    neighborhood: 'Koreatown',
    startLocation: { lat: 34.0615, lng: -118.3005 },
  },
  {
    id: 'drv-culver-ev',
    name: 'Devon K.',
    vehicleModel: 'Kia EV6',
    licensePlate: '9ZEV530',
    rating: 4.98,
    emissionType: 'ELECTRIC',
    neighborhood: 'Culver City',
    startLocation: { lat: 34.0225, lng: -118.3965 },
  },
];

const METERS_PER_MILE = 1609.344;
const LITERS_PER_GALLON = 3.785411784;
const KWH_PER_GALLON_EQ = 33.7;
const KG_CO2_PER_LITER_GASOLINE = 2.31;

export function parseDurationSeconds(duration?: string | null): number {
  if (!duration) return 0;
  const numeric = Number.parseFloat(duration.replace('s', ''));
  return Number.isFinite(numeric) ? Math.max(0, Math.round(numeric)) : 0;
}

export function formatDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.round(seconds));
  if (safeSeconds === 0) return '0 sec';
  if (safeSeconds < 60) return `${safeSeconds} sec`;
  const totalMinutes = Math.round(safeSeconds / 60);
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function formatDistanceMiles(meters: number): string {
  const safeMeters = Math.max(0, meters);
  const miles = safeMeters / METERS_PER_MILE;
  if (miles < 0.15) {
    const feet = Math.round(safeMeters * 3.28084);
    return `${feet} ft`;
  }
  return `${miles.toFixed(1)} mi`;
}

export function microlitersToDisplay(
  microliters: number | null,
  emissionType: EmissionType,
): string {
  if (microliters == null || microliters <= 0) {
    return '—';
  }
  const liters = microliters / 1_000_000;
  const gallons = liters / LITERS_PER_GALLON;
  if (emissionType === 'ELECTRIC') {
    const kwh = gallons * KWH_PER_GALLON_EQ;
    return `${kwh.toFixed(1)} kWh`;
  }
  return `${gallons.toFixed(2)} gal (${liters.toFixed(2)} L)`;
}

export function computeEcoComparison(
  fastest: ComputedRouteInfo,
  eco: ComputedRouteInfo,
  emissionType: EmissionType,
  sameRoute: boolean,
): EcoSavingsSummary {
  const fastMicro = fastest.fuelConsumptionMicroliters ?? 0;
  const ecoMicro = eco.fuelConsumptionMicroliters ?? 0;
  const timeDeltaSeconds = eco.durationSeconds - fastest.durationSeconds;

  if (sameRoute || fastMicro <= 0 || ecoMicro <= 0 || fastMicro <= ecoMicro) {
    const baseLiters = (ecoMicro || fastMicro) / 1_000_000;
    const baseGallons = baseLiters / LITERS_PER_GALLON;
    const baseKwh = baseGallons * KWH_PER_GALLON_EQ;
    const greenTailpipeSavedKg = baseLiters * KG_CO2_PER_LITER_GASOLINE;

    return {
      sameRoute: true,
      fuelDeltaLiters: 0,
      fuelDeltaGallons: 0,
      energyDeltaKwh: 0,
      co2SavedKg: emissionType === 'ELECTRIC' ? greenTailpipeSavedKg : greenTailpipeSavedKg * 0.35,
      percentSaved: 0,
      timeDeltaSeconds: 0,
      headline: 'Fastest route is already the most eco-efficient path',
      detail:
        baseLiters > 0
          ? emissionType === 'ELECTRIC'
            ? `Estimated ${baseKwh.toFixed(1)} kWh energy use · 0 g tailpipe CO₂ (${greenTailpipeSavedKg.toFixed(1)} kg CO₂ avoided vs. gasoline)`
            : `Estimated ${baseGallons.toFixed(2)} gal (${baseLiters.toFixed(2)} L) fuel use · ${greenTailpipeSavedKg.toFixed(1)} kg tailpipe CO₂`
          : 'Live traffic-aware optimal path aligns with minimum energy consumption.',
    };
  }

  const deltaLiters = (fastMicro - ecoMicro) / 1_000_000;
  const deltaGallons = deltaLiters / LITERS_PER_GALLON;
  const deltaKwh = deltaGallons * KWH_PER_GALLON_EQ;
  const percentSaved = ((fastMicro - ecoMicro) / fastMicro) * 100;
  const co2SavedKg =
    emissionType === 'ELECTRIC'
      ? deltaKwh * 0.21
      : deltaLiters * KG_CO2_PER_LITER_GASOLINE;

  const timeNote =
    timeDeltaSeconds > 45
      ? `+${formatDuration(timeDeltaSeconds)} travel time`
      : 'nearly identical arrival time';

  const energyLabel =
    emissionType === 'ELECTRIC'
      ? `${deltaKwh.toFixed(2)} kWh saved`
      : `${deltaGallons.toFixed(2)} gal (${deltaLiters.toFixed(2)} L) fuel saved`;

  return {
    sameRoute: false,
    fuelDeltaLiters: deltaLiters,
    fuelDeltaGallons: deltaGallons,
    energyDeltaKwh: deltaKwh,
    co2SavedKg,
    percentSaved,
    timeDeltaSeconds,
    headline: `Eco-Friendly route saves ${percentSaved.toFixed(1)}% energy (${energyLabel})`,
    detail: `Avoids ~${co2SavedKg.toFixed(2)} kg CO₂ with ${timeNote}.`,
  };
}

export function calculateFareEstimates(
  distanceMeters: number,
  durationSeconds: number,
  ecoSummary: EcoSavingsSummary,
): FareEstimate[] {
  const miles = Math.max(0.1, distanceMeters / METERS_PER_MILE);
  const minutes = Math.max(1, durationSeconds / 60);
  const bookingFee = 2.4;

  const buildTier = (
    tierId: FareEstimate['tierId'],
    title: string,
    subtitle: string,
    baseFare: number,
    perMile: number,
    perMin: number,
    minFare: number,
    ecoCallout?: string,
  ): FareEstimate => {
    const distanceCharge = Number((miles * perMile).toFixed(2));
    const timeCharge = Number((minutes * perMin).toFixed(2));
    const rawTotal = baseFare + distanceCharge + timeCharge + bookingFee;
    const totalFare = Number(Math.max(minFare, rawTotal).toFixed(2));
    return {
      tierId,
      title,
      subtitle,
      baseFare,
      distanceCharge,
      timeCharge,
      bookingFee,
      totalFare,
      ecoCallout,
    };
  };

  const greenCallout = ecoSummary.sameRoute
    ? `EV / Hybrid fleet · avoids ~${Math.max(0.8, ecoSummary.co2SavedKg).toFixed(1)} kg CO₂`
    : `Saves ${ecoSummary.percentSaved.toFixed(1)}% energy & ~${ecoSummary.co2SavedKg.toFixed(2)} kg CO₂`;

  return [
    buildTier(
      'economy',
      'Economy',
      'Affordable everyday sedans for 1–4 riders',
      3.25,
      1.45,
      0.32,
      8.0,
    ),
    buildTier(
      'comfort',
      'Comfort',
      'Spacious mid-size vehicles with extra legroom',
      5.5,
      2.05,
      0.46,
      12.5,
    ),
    buildTier(
      'green',
      'Green',
      'Zero-tailpipe EV & low-emission hybrid rides',
      3.75,
      1.55,
      0.34,
      9.0,
      greenCallout,
    ),
  ];
}

export function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}
