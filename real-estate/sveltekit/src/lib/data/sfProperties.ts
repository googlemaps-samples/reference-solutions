import type { LatLngPoint, PropertyListing } from '#lib/types/realEstate';

function createParcelBox(
	lat: number,
	lng: number,
	halfLatDeg: number,
	halfLngDeg: number,
	skewDeg = 0.000015
): LatLngPoint[] {
	return [
		{ lat: Number((lat + halfLatDeg).toFixed(6)), lng: Number((lng - halfLngDeg + skewDeg).toFixed(6)) },
		{ lat: Number((lat + halfLatDeg).toFixed(6)), lng: Number((lng + halfLngDeg + skewDeg).toFixed(6)) },
		{ lat: Number((lat - halfLatDeg).toFixed(6)), lng: Number((lng + halfLngDeg - skewDeg).toFixed(6)) },
		{ lat: Number((lat - halfLatDeg).toFixed(6)), lng: Number((lng - halfLngDeg - skewDeg).toFixed(6)) }
	];
}

export const SF_DEFAULT_CENTER: LatLngPoint = {
	lat: 37.7749,
	lng: -122.4194
};

export const SF_DEFAULT_ZOOM = 13;

export const SF_WORKPLACE_PRESETS = [
	{ label: 'Salesforce Tower', query: 'Salesforce Tower, 415 Mission St, San Francisco, CA' },
	{ label: 'Ferry Building', query: 'Ferry Building, 1 Ferry Building, San Francisco, CA' },
	{ label: 'UCSF Mission Bay', query: 'UCSF Medical Center at Mission Bay, San Francisco, CA' }
] as const;

export const SF_PROPERTIES: PropertyListing[] = [
	{
		id: 'sf-pac-heights-2450',
		address: '2450 Broadway',
		neighborhood: 'Pacific Heights',
		city: 'San Francisco',
		state: 'CA',
		zip: '94115',
		price: 3850000,
		beds: 4,
		baths: 4,
		sqft: 3420,
		propertyType: 'Single Family',
		lat: 37.7936,
		lng: -122.4375,
		apn: '0563-014',
		lotSqFt: 4125,
		zoning: 'RH-1',
		yearBuilt: 1924,
		daysOnMarket: 11,
		propertyTaxAnnual: 45430,
		hoaMonthly: null,
		description:
			'Classic Pacific Heights residence with Golden Gate outlooks, south-facing terraced garden, chef kitchen, and private two-car garage.',
		highlights: ['Bay Outlooks', 'Terraced Garden', '2-Car Garage', 'RH-1 Corner Lot'],
		parcelBoundary: createParcelBox(37.7936, -122.4375, 0.00018, 0.00013, 0.00001)
	},
	{
		id: 'sf-noe-valley-4128',
		address: '4128 24th St',
		neighborhood: 'Noe Valley',
		city: 'San Francisco',
		state: 'CA',
		zip: '94114',
		price: 2495000,
		beds: 4,
		baths: 3,
		sqft: 2580,
		propertyType: 'Single Family',
		lat: 37.7513,
		lng: -122.4347,
		apn: '6508-021',
		lotSqFt: 2850,
		zoning: 'RH-2',
		yearBuilt: 1912,
		daysOnMarket: 7,
		propertyTaxAnnual: 29440,
		hoaMonthly: null,
		description:
			'Renovated Edwardian home steps from 24th Street cafes with open-plan living, radiant oak floors, and sunny deep rear yard.',
		highlights: ['Deep Rear Yard', 'Edwardian Facade', 'ADU Potential', 'Radiant Floors'],
		parcelBoundary: createParcelBox(37.7513, -122.4347, 0.00016, 0.00009, 0.0)
	},
	{
		id: 'sf-mission-842',
		address: '842 Alabama St',
		neighborhood: 'Mission District',
		city: 'San Francisco',
		state: 'CA',
		zip: '94110',
		price: 1680000,
		beds: 3,
		baths: 2.5,
		sqft: 1960,
		propertyType: 'Townhouse',
		lat: 37.7589,
		lng: -122.4117,
		apn: '4087-011',
		lotSqFt: 2150,
		zoning: 'RH-2',
		yearBuilt: 2016,
		daysOnMarket: 14,
		propertyTaxAnnual: 19820,
		hoaMonthly: 240,
		description:
			'Modern architectural townhouse in the sunny Inner Mission featuring double-height glass, roof deck, and private courtyard entry.',
		highlights: ['Roof Deck', 'Double-Height Glass', 'Private Courtyard', 'EV Charger'],
		parcelBoundary: createParcelBox(37.7589, -122.4117, 0.00009, 0.00014, 0.0)
	},
	{
		id: 'sf-marina-3340',
		address: '3340 Scott St',
		neighborhood: 'Marina District',
		city: 'San Francisco',
		state: 'CA',
		zip: '94123',
		price: 1525000,
		beds: 2,
		baths: 2,
		sqft: 1490,
		propertyType: 'Condo',
		lat: 37.7997,
		lng: -122.4414,
		apn: '0487-032',
		lotSqFt: 3400,
		zoning: 'RH-3',
		yearBuilt: 1929,
		daysOnMarket: 19,
		propertyTaxAnnual: 17990,
		hoaMonthly: 425,
		description:
			'Full-floor Marina flat two blocks from Crissy Field and Chestnut Street with period molding, wood-burning fireplace, and deeded parking.',
		highlights: ['Full-Floor Flat', 'Near Crissy Field', 'Deeded Parking', 'Shared Patio'],
		parcelBoundary: createParcelBox(37.7997, -122.4414, 0.0001, 0.00016, 0.00001)
	},
	{
		id: 'sf-hayes-valley-518',
		address: '518 Linden St',
		neighborhood: 'Hayes Valley',
		city: 'San Francisco',
		state: 'CA',
		zip: '94102',
		price: 1195000,
		beds: 2,
		baths: 2,
		sqft: 1240,
		propertyType: 'Condo',
		lat: 37.7764,
		lng: -122.4263,
		apn: '0808-019',
		lotSqFt: 2750,
		zoning: 'NCT-3',
		yearBuilt: 2019,
		daysOnMarket: 9,
		propertyTaxAnnual: 14100,
		hoaMonthly: 580,
		description:
			'Boutique elevator residence on calm, tree-lined Linden Alley moments from Patricia Green, Symphony Hall, and Muni Metro.',
		highlights: ['Linden Alley Frontage', 'Private Balcony', 'Bike Storage', 'Transit Hub'],
		parcelBoundary: createParcelBox(37.7764, -122.4263, 0.00011, 0.00012, 0.0)
	},
	{
		id: 'sf-russian-hill-1145',
		address: '1145 Vallejo St',
		neighborhood: 'Russian Hill',
		city: 'San Francisco',
		state: 'CA',
		zip: '94109',
		price: 3250000,
		beds: 3,
		baths: 3,
		sqft: 2740,
		propertyType: 'Single Family',
		lat: 37.7976,
		lng: -122.4163,
		apn: '0128-009',
		lotSqFt: 2600,
		zoning: 'RH-2',
		yearBuilt: 1908,
		daysOnMarket: 22,
		propertyTaxAnnual: 38350,
		hoaMonthly: null,
		description:
			'Sun-drenched Russian Hill single-family home with panoramic North Bay views, custom library, wine cellar, and level south garden.',
		highlights: ['North Bay Views', 'Wine Cellar', 'Level Garden', '1908 Heritage'],
		parcelBoundary: createParcelBox(37.7976, -122.4163, 0.00015, 0.00009, -0.00001)
	},
	{
		id: 'sf-inner-sunset-1432',
		address: '1432 9th Ave',
		neighborhood: 'Inner Sunset',
		city: 'San Francisco',
		state: 'CA',
		zip: '94122',
		price: 1890000,
		beds: 3,
		baths: 2.5,
		sqft: 2120,
		propertyType: 'Single Family',
		lat: 37.7618,
		lng: -122.4659,
		apn: '1845-027',
		lotSqFt: 3000,
		zoning: 'RH-1',
		yearBuilt: 1936,
		daysOnMarket: 6,
		propertyTaxAnnual: 22300,
		hoaMonthly: null,
		description:
			'Updated Inner Sunset home near Golden Gate Park and N-Judah transit with sunlit family room, deck, and landscaped backyard.',
		highlights: ['Near Golden Gate Park', 'N-Judah Access', '2-Car Tandem', 'Solar Ready'],
		parcelBoundary: createParcelBox(37.7618, -122.4659, 0.00009, 0.00017, 0.0)
	},
	{
		id: 'sf-soma-380',
		address: '380 Tehama St #4B',
		neighborhood: 'SoMa',
		city: 'San Francisco',
		state: 'CA',
		zip: '94103',
		price: 845000,
		beds: 1,
		baths: 1,
		sqft: 910,
		propertyType: 'Condo',
		lat: 37.7815,
		lng: -122.4046,
		apn: '3732-044',
		lotSqFt: 4800,
		zoning: 'MUR',
		yearBuilt: 2007,
		daysOnMarket: 28,
		propertyTaxAnnual: 9970,
		hoaMonthly: 640,
		description:
			'Timber-and-concrete loft in central SoMa close to Yerba Buena Gardens, BART, and Caltrain with 12-foot ceilings and walk-in closet.',
		highlights: ['12-ft Ceilings', 'Timber Loft', 'Near BART & Caltrain', 'In-Unit Laundry'],
		parcelBoundary: createParcelBox(37.7815, -122.4046, 0.00013, 0.00016, 0.00002)
	},
	{
		id: 'sf-castro-445',
		address: '445 Collingwood St',
		neighborhood: 'The Castro',
		city: 'San Francisco',
		state: 'CA',
		zip: '94114',
		price: 2690000,
		beds: 4,
		baths: 3.5,
		sqft: 2680,
		propertyType: 'Single Family',
		lat: 37.7582,
		lng: -122.4357,
		apn: '2751-016',
		lotSqFt: 2920,
		zoning: 'RH-2',
		yearBuilt: 1906,
		daysOnMarket: 12,
		propertyTaxAnnual: 31740,
		hoaMonthly: null,
		description:
			'Restored Victorian on a tranquil Castro hillside block featuring downtown skyline views, media level, and tiered cedar deck.',
		highlights: ['Skyline Views', 'Restored Victorian', 'Cedar Deck', 'Media Suite'],
		parcelBoundary: createParcelBox(37.7582, -122.4357, 0.0001, 0.00016, 0.0)
	},
	{
		id: 'sf-potrero-714',
		address: '714 Wisconsin St',
		neighborhood: 'Potrero Hill',
		city: 'San Francisco',
		state: 'CA',
		zip: '94107',
		price: 2150000,
		beds: 4,
		baths: 3,
		sqft: 2840,
		propertyType: 'Multi-Family',
		lat: 37.7574,
		lng: -122.3987,
		apn: '4100-028',
		lotSqFt: 2500,
		zoning: 'RH-2',
		yearBuilt: 1922,
		daysOnMarket: 16,
		propertyTaxAnnual: 25370,
		hoaMonthly: null,
		description:
			'Sun-belt two-unit Potrero Hill building with vacant upper owner residence, east bay views, and garden-level 1BR income unit.',
		highlights: ['2-Unit Parcel', 'Potrero Sun Belt', 'East Bay Views', 'Separate Meters'],
		parcelBoundary: createParcelBox(37.7574, -122.3987, 0.00009, 0.00015, 0.0)
	},
	{
		id: 'sf-inner-richmond-418',
		address: '418 7th Ave',
		neighborhood: 'Inner Richmond',
		city: 'San Francisco',
		state: 'CA',
		zip: '94118',
		price: 2290000,
		beds: 5,
		baths: 3.5,
		sqft: 3180,
		propertyType: 'Multi-Family',
		lat: 37.7804,
		lng: -122.4651,
		apn: '1438-013',
		lotSqFt: 3125,
		zoning: 'RH-2',
		yearBuilt: 1918,
		daysOnMarket: 18,
		propertyTaxAnnual: 27020,
		hoaMonthly: null,
		description:
			'Spacious Inner Richmond duplex between Clement Street dining and Mountain Lake Park with formal dining rooms and 2-car garage.',
		highlights: ['Clement St Corridor', 'Full-Floor Flats', '2-Car Garage', 'RH-2 Lot'],
		parcelBoundary: createParcelBox(37.7804, -122.4651, 0.00009, 0.00018, 0.0)
	},
	{
		id: 'sf-dogpatch-2290',
		address: '2290 3rd St #305',
		neighborhood: 'Dogpatch',
		city: 'San Francisco',
		state: 'CA',
		zip: '94107',
		price: 975000,
		beds: 2,
		baths: 1.5,
		sqft: 1140,
		propertyType: 'Condo',
		lat: 37.7606,
		lng: -122.3885,
		apn: '4060-051',
		lotSqFt: 5200,
		zoning: 'UMU',
		yearBuilt: 2018,
		daysOnMarket: 10,
		propertyTaxAnnual: 11505,
		hoaMonthly: 520,
		description:
			'Bright corner residence along the T-Third light rail corridor near Crane Cove Park, UCSF Mission Bay, and 22nd Street Caltrain.',
		highlights: ['Corner Layout', 'T-Third & Caltrain', 'Roof Lounge', 'Garage Parking'],
		parcelBoundary: createParcelBox(37.7606, -122.3885, 0.00015, 0.00016, 0.0)
	}
];

export function formatPriceShort(price: number): string {
	if (price >= 1_000_000) {
		const millions = price / 1_000_000;
		const formatted = millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(2).replace(/0$/, '');
		return `$${formatted}M`;
	}
	return `$${Math.round(price / 1_000)}K`;
}

export function formatPriceFull(price: number): string {
	return new Intl.NumberFormat('en-US', {
		style: 'currency',
		currency: 'USD',
		maximumFractionDigits: 0
	}).format(price);
}

export function formatNumber(value: number): string {
	return new Intl.NumberFormat('en-US').format(value);
}

export function formatDistance(meters: number | null | undefined): string {
	if (meters == null || !Number.isFinite(meters)) return '—';
	if (meters < 1000) {
		return `${Math.round(meters)} m`;
	}
	const km = meters / 1000;
	const miles = meters / 1609.344;
	return `${km.toFixed(1)} km (${miles.toFixed(1)} mi)`;
}

export function formatDistanceShort(meters: number | null | undefined): string {
	if (meters == null || !Number.isFinite(meters)) return '—';
	if (meters < 1000) return `${Math.round(meters)} m`;
	return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDurationMillis(durationMillis: number | null | undefined): string {
	if (durationMillis == null || !Number.isFinite(durationMillis)) return '—';
	const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
	if (totalMinutes < 60) {
		return `${totalMinutes} min`;
	}
	const hours = Math.floor(totalMinutes / 60);
	const mins = totalMinutes % 60;
	return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}
