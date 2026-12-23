import type {
	CandidateDriver,
	ComputedRoute,
	EcoMetrics,
	EmissionType,
	FareEstimate
} from './types';

export const SEED_PICKUP_QUERY = 'Union Station, Los Angeles, CA';
export const SEED_DROPOFF_QUERY = 'Santa Monica Pier, Santa Monica, CA';

export const LA_CENTER = { lat: 34.0328, lng: -118.3669 };
export const LA_INITIAL_ZOOM = 12;

export const CANDIDATE_DRIVERS: CandidateDriver[] = [
	{
		id: 'drv-dtla-1',
		name: 'Elena Morales',
		vehicle: 'Toyota Prius Prime (Hybrid)',
		plate: '8KLP942',
		rating: 4.96,
		tier: 'green',
		emissionType: 'HYBRID',
		location: { lat: 34.0575, lng: -118.2468 }
	},
	{
		id: 'drv-arts-2',
		name: 'Marcus Chen',
		vehicle: 'Hyundai Ioniq 5 (EV)',
		plate: '9EVG318',
		rating: 4.93,
		tier: 'comfort',
		emissionType: 'ELECTRIC',
		location: { lat: 34.0412, lng: -118.2345 }
	},
	{
		id: 'drv-ktown-3',
		name: 'David Park',
		vehicle: 'Honda Civic Touring',
		plate: '7TRQ509',
		rating: 4.89,
		tier: 'economy',
		emissionType: 'GASOLINE',
		location: { lat: 34.0618, lng: -118.3087 }
	},
	{
		id: 'drv-mid-4',
		name: 'Sophia Alverez',
		vehicle: 'Tesla Model 3 Long Range',
		plate: '9EVW104',
		rating: 4.98,
		tier: 'green',
		emissionType: 'ELECTRIC',
		location: { lat: 34.0385, lng: -118.3492 }
	}
];

const MICROLITERS_PER_LITER = 1_000_000;
const LITERS_PER_GALLON = 3.785411784;
const CO2_KG_PER_LITER_GASOLINE = 2.31;
const KWH_PER_GALLON_EQUIVALENT = 33.7;
const METERS_PER_MILE = 1609.344;

export function parseDurationSeconds(durationStr?: string | null): number {
	if (!durationStr) return 0;
	const match = /^(\d+(?:\.\d+)?)s$/.exec(durationStr.trim());
	if (!match) return 0;
	return Math.round(Number(match[1]));
}

export function formatDuration(seconds: number): string {
	const safe = Math.max(0, Math.round(seconds));
	if (safe < 60) {
		return safe <= 5 ? 'Arriving' : `${safe} sec`;
	}
	const totalMinutes = Math.round(safe / 60);
	if (totalMinutes < 60) {
		return `${totalMinutes} min`;
	}
	const hours = Math.floor(totalMinutes / 60);
	const mins = totalMinutes % 60;
	return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function formatDistanceMiles(meters: number): string {
	if (!Number.isFinite(meters) || meters <= 0) return '0.0 mi';
	const miles = meters / METERS_PER_MILE;
	return `${miles.toFixed(1)} mi`;
}

export function calculateEcoMetrics(
	fastest: ComputedRoute | null,
	eco: ComputedRoute | null,
	emissionType: EmissionType
): EcoMetrics {
	if (!fastest) {
		return {
			fastestLiters: 0,
			ecoLiters: 0,
			savedLiters: 0,
			savedGallons: 0,
			savedPercent: 0,
			co2SavedKg: 0,
			fastestKwhEq: 0,
			ecoKwhEq: 0,
			savedKwhEq: 0,
			isSameRoute: false,
			hasFuelData: false
		};
	}

	const effectiveEco = eco ?? fastest;
	const fastestMicro = fastest.fuelConsumptionMicroliters || 0;
	const ecoMicro = effectiveEco.fuelConsumptionMicroliters || 0;
	const hasFuelData = fastestMicro > 0 && ecoMicro > 0;

	const fastestLiters = fastestMicro / MICROLITERS_PER_LITER;
	const ecoLiters = ecoMicro / MICROLITERS_PER_LITER;
	const savedLiters = Math.max(0, fastestLiters - ecoLiters);
	const savedGallons = savedLiters / LITERS_PER_GALLON;
	const savedPercent = fastestLiters > 0 ? (savedLiters / fastestLiters) * 100 : 0;

	const co2Factor =
		emissionType === 'ELECTRIC' ? 0.85 : emissionType === 'HYBRID' ? 2.1 : CO2_KG_PER_LITER_GASOLINE;
	const co2SavedKg = savedLiters * co2Factor;

	const fastestKwhEq = (fastestLiters / LITERS_PER_GALLON) * KWH_PER_GALLON_EQUIVALENT;
	const ecoKwhEq = (ecoLiters / LITERS_PER_GALLON) * KWH_PER_GALLON_EQUIVALENT;
	const savedKwhEq = Math.max(0, fastestKwhEq - ecoKwhEq);

	const isSameRoute =
		Boolean(eco) &&
		fastest.encodedPolyline === effectiveEco.encodedPolyline &&
		fastest.distanceMeters === effectiveEco.distanceMeters;

	return {
		fastestLiters,
		ecoLiters,
		savedLiters,
		savedGallons,
		savedPercent,
		co2SavedKg,
		fastestKwhEq,
		ecoKwhEq,
		savedKwhEq,
		isSameRoute,
		hasFuelData
	};
}

export function calculateFareEstimates(
	route: ComputedRoute | null,
	ecoMetrics: EcoMetrics
): FareEstimate[] {
	const miles = route ? route.distanceMeters / METERS_PER_MILE : 0;
	const minutes = route ? route.durationSeconds / 60 : 0;

	const roundCurrency = (n: number) => Math.round(n * 100) / 100;

	const economyBase = 2.5;
	const economyDist = roundCurrency(miles * 1.35);
	const economyTime = roundCurrency(minutes * 0.28);
	const economyTotal = Math.max(7, roundCurrency(economyBase + economyDist + economyTime));

	const comfortBase = 4.2;
	const comfortDist = roundCurrency(miles * 1.85);
	const comfortTime = roundCurrency(minutes * 0.4);
	const comfortTotal = Math.max(11, roundCurrency(comfortBase + comfortDist + comfortTime));

	const greenBase = 3.0;
	const greenDist = roundCurrency(miles * 1.45);
	const greenTime = roundCurrency(minutes * 0.3);
	const greenTotal = Math.max(8.5, roundCurrency(greenBase + greenDist + greenTime));

	const greenSubtitle =
		ecoMetrics.savedPercent >= 0.5
			? `Hybrid / EV • Saves ${ecoMetrics.savedPercent.toFixed(1)}% energy on eco route`
			: 'Hybrid / EV • Low-emission Los Angeles fleet';

	return [
		{
			key: 'economy',
			name: 'Economy',
			subtitle: 'Everyday sedan • Up to 4 riders',
			badge: 'Best Value',
			totalFare: economyTotal,
			baseFare: economyBase,
			distanceFare: economyDist,
			timeFare: economyTime,
			etaOffsetMin: 0
		},
		{
			key: 'comfort',
			name: 'Comfort',
			subtitle: 'Extra legroom • Newer spacious cabin',
			badge: 'Spacious',
			totalFare: comfortTotal,
			baseFare: comfortBase,
			distanceFare: comfortDist,
			timeFare: comfortTime,
			etaOffsetMin: 2
		},
		{
			key: 'green',
			name: 'Green',
			subtitle: greenSubtitle,
			badge: 'Eco EV / Hybrid',
			totalFare: greenTotal,
			baseFare: greenBase,
			distanceFare: greenDist,
			timeFare: greenTime,
			etaOffsetMin: 1
		}
	];
}
