import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import {
	USAGE_ATTRIBUTION_ID,
	type AddressValidationSummary,
	type ComputedRouteSummary,
	type LatLngPoint
} from './delivery';

export interface LoadedMapsLibraries {
	core: google.maps.CoreLibrary;
	maps: google.maps.MapsLibrary;
	marker: google.maps.MarkerLibrary;
	places: google.maps.PlacesLibrary;
	addressValidation: google.maps.AddressValidationLibrary;
	routes: google.maps.RoutesLibrary;
	geometry: google.maps.GeometryLibrary;
}

let configuredKey: string | null = null;
let loadPromise: Promise<LoadedMapsLibraries> | null = null;

/**
 * Loads all required Google Maps JavaScript API libraries using
 * @googlemaps/js-api-loader v2 functional API (setOptions + importLibrary).
 */
export function loadGoogleMapsLibraries(apiKey: string): Promise<LoadedMapsLibraries> {
	if (!apiKey || apiKey === 'your_google_maps_api_key_here') {
		return Promise.reject(
			new Error(
				'Missing PUBLIC_GOOGLE_MAPS_API_KEY. Set it in .env using a Google Maps API key or Maps Demo Key.'
			)
		);
	}

	if (loadPromise && configuredKey === apiKey) {
		return loadPromise;
	}

	configuredKey = apiKey;
	setOptions({
		key: apiKey,
		v: 'weekly',
		language: 'en',
		region: 'US'
	});

	loadPromise = Promise.all([
		importLibrary('core'),
		importLibrary('maps'),
		importLibrary('marker'),
		importLibrary('places'),
		importLibrary('addressValidation'),
		importLibrary('routes'),
		importLibrary('geometry')
	]).then(([core, maps, marker, places, addressValidation, routes, geometry]) => ({
		core,
		maps,
		marker,
		places,
		addressValidation,
		routes,
		geometry
	}));

	return loadPromise;
}

function createSvgElement(
	svgPathD: string,
	strokeColor = '#ffffff',
	fillColor = 'none'
): SVGSVGElement {
	const ns = 'http://www.w3.org/2000/svg';
	const svg = document.createElementNS(ns, 'svg');
	svg.setAttribute('width', '18');
	svg.setAttribute('height', '18');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('fill', fillColor);
	svg.setAttribute('stroke', strokeColor);
	svg.setAttribute('stroke-width', '2');
	svg.setAttribute('stroke-linecap', 'round');
	svg.setAttribute('stroke-linejoin', 'round');
	const path = document.createElementNS(ns, 'path');
	path.setAttribute('d', svgPathD);
	svg.appendChild(path);
	return svg;
}

/**
 * Builds custom DOM elements for AdvancedMarkerElement using safe DOM APIs
 * (no innerHTML / HTML template injection).
 */
export function createKitchenMarkerElement(): HTMLElement {
	const wrapper = document.createElement('div');
	wrapper.style.display = 'flex';
	wrapper.style.alignItems = 'center';
	wrapper.style.gap = '6px';
	wrapper.style.background = '#0f766e';
	wrapper.style.color = '#ffffff';
	wrapper.style.padding = '6px 10px';
	wrapper.style.borderRadius = '999px';
	wrapper.style.border = '2px solid #ffffff';
	wrapper.style.boxShadow = '0 4px 12px rgba(15, 23, 42, 0.25)';
	wrapper.style.fontFamily = 'Inter, system-ui, sans-serif';
	wrapper.style.fontSize = '12px';
	wrapper.style.fontWeight = '700';
	wrapper.style.whiteSpace = 'nowrap';

	const icon = createSvgElement('M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z');
	const label = document.createElement('span');
	label.textContent = 'Kitchen Hub';

	wrapper.appendChild(icon);
	wrapper.appendChild(label);
	return wrapper;
}

export function createCustomerMarkerElement(eligible: boolean): HTMLElement {
	const wrapper = document.createElement('div');
	wrapper.style.display = 'flex';
	wrapper.style.alignItems = 'center';
	wrapper.style.gap = '6px';
	wrapper.style.background = eligible ? '#ea580c' : '#b91c1c';
	wrapper.style.color = '#ffffff';
	wrapper.style.padding = '6px 10px';
	wrapper.style.borderRadius = '999px';
	wrapper.style.border = '2px solid #ffffff';
	wrapper.style.boxShadow = '0 4px 12px rgba(15, 23, 42, 0.25)';
	wrapper.style.fontFamily = 'Inter, system-ui, sans-serif';
	wrapper.style.fontSize = '12px';
	wrapper.style.fontWeight = '700';
	wrapper.style.whiteSpace = 'nowrap';

	const icon = createSvgElement('M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z');
	const label = document.createElement('span');
	label.textContent = eligible ? 'Drop-off' : 'Out of Zone';

	wrapper.appendChild(icon);
	wrapper.appendChild(label);
	return wrapper;
}

export function createCourierMarkerElement(): HTMLElement {
	const wrapper = document.createElement('div');
	wrapper.style.display = 'flex';
	wrapper.style.alignItems = 'center';
	wrapper.style.justifyContent = 'center';
	wrapper.style.width = '38px';
	wrapper.style.height = '38px';
	wrapper.style.borderRadius = '999px';
	wrapper.style.background = '#0f172a';
	wrapper.style.color = '#ffffff';
	wrapper.style.border = '3px solid #2dd4bf';
	wrapper.style.boxShadow = '0 6px 16px rgba(15, 23, 42, 0.35)';

	const icon = createSvgElement(
		'M1 3h15v13H1zM16 8h4l3 3v5h-7V8zM5.5 18.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18.5 18.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'
	);
	wrapper.appendChild(icon);
	return wrapper;
}

const DELIVERABLE_GRANULARITIES = new Set(['PREMISE', 'SUB_PREMISE', 'PREMISE_PROXIMITY']);

export function buildDeliverabilityEvaluation(
	inputAddress: string,
	standardizedAddress: string,
	placeId: string | null,
	coordinates: LatLngPoint | null,
	verdict: {
		validationGranularity?: string | null;
		geocodeGranularity?: string | null;
		addressComplete?: boolean;
		hasUnconfirmedComponents?: boolean;
		hasInferredComponents?: boolean;
		hasReplacedComponents?: boolean | null;
	},
	metadata: {
		residential?: boolean;
		business?: boolean;
		poBox?: boolean;
	},
	uspsData: {
		cassProcessed?: boolean;
		dpvConfirmation?: string | null;
		carrierRoute?: string | null;
		standardizedCityStateZip?: string | null;
	}
): AddressValidationSummary {
	const validationGranularity = verdict.validationGranularity ?? 'OTHER';
	const geocodeGranularity = verdict.geocodeGranularity ?? 'OTHER';
	const addressComplete = Boolean(verdict.addressComplete);
	const hasUnconfirmedComponents = Boolean(verdict.hasUnconfirmedComponents);
	const hasInferredComponents = Boolean(verdict.hasInferredComponents);
	const hasReplacedComponents = Boolean(verdict.hasReplacedComponents);

	const poBox = Boolean(metadata.poBox);
	const isGranularEnough = DELIVERABLE_GRANULARITIES.has(validationGranularity);
	const isDeliverable =
		Boolean(coordinates) && isGranularEnough && !hasUnconfirmedComponents && !poBox;

	let deliverabilityNote = 'Verified street-level deliverable address.';
	if (poBox) {
		deliverabilityNote = 'PO Box addresses cannot receive courier food & grocery deliveries.';
	} else if (!coordinates) {
		deliverabilityNote = 'Could not geocode coordinates for this address.';
	} else if (!isGranularEnough) {
		deliverabilityNote = `Address granularity (${validationGranularity}) is too coarse — enter a full street number.`;
	} else if (hasUnconfirmedComponents) {
		deliverabilityNote = 'One or more address components could not be confirmed.';
	} else if (!addressComplete || uspsData.dpvConfirmation === 'D') {
		deliverabilityNote =
			'Building verified; unit/suite number may be helpful for multi-tenant drop-off.';
	} else if (hasReplacedComponents) {
		deliverabilityNote = 'Address verified with minor component standardization applied.';
	}

	return {
		inputAddress,
		standardizedAddress: standardizedAddress || inputAddress,
		placeId,
		coordinates,
		validationGranularity,
		geocodeGranularity,
		addressComplete,
		hasUnconfirmedComponents,
		hasInferredComponents,
		hasReplacedComponents,
		isDeliverable,
		deliverabilityNote,
		metadata: {
			residential: Boolean(metadata.residential),
			business: Boolean(metadata.business),
			poBox
		},
		uspsData: {
			cassProcessed: Boolean(uspsData.cassProcessed),
			dpvConfirmation: uspsData.dpvConfirmation ?? null,
			carrierRoute: uspsData.carrierRoute ?? null,
			standardizedCityStateZip: uspsData.standardizedCityStateZip ?? null
		}
	};
}

/**
 * Validates an address via Maps JS SDK AddressValidation.fetchAddressValidation
 * (with server BFF fallback if client SDK fails due to API configuration).
 */
export async function validateDeliveryAddress(
	libs: LoadedMapsLibraries,
	addressText: string
): Promise<AddressValidationSummary> {
	try {
		const response = await libs.addressValidation.AddressValidation.fetchAddressValidation({
			address: {
				regionCode: 'US',
				languageCode: 'en',
				addressLines: [addressText]
			},
			uspsCASSEnabled: true,
			internalUsageAttributionIds: [USAGE_ATTRIBUTION_ID]
		});

		const loc = response.geocode?.location;
		const coordinates =
			loc != null ? { lat: Number(loc.lat), lng: Number(loc.lng) } : null;

		return buildDeliverabilityEvaluation(
			addressText,
			response.address?.formattedAddress ?? addressText,
			response.geocode?.placeId ?? null,
			coordinates,
			{
				validationGranularity: response.verdict?.validationGranularity,
				geocodeGranularity: response.verdict?.geocodeGranularity,
				addressComplete: response.verdict?.addressComplete,
				hasUnconfirmedComponents: response.verdict?.hasUnconfirmedComponents,
				hasInferredComponents: response.verdict?.hasInferredComponents,
				hasReplacedComponents: response.verdict?.hasReplacedComponents
			},
			{
				residential: response.metadata?.residential,
				business: response.metadata?.business,
				poBox: response.metadata?.poBox
			},
			{
				cassProcessed: response.uspsData?.cassProcessed,
				dpvConfirmation: response.uspsData?.dpvConfirmation,
				carrierRoute: response.uspsData?.carrierRoute,
				standardizedCityStateZip:
					response.uspsData?.standardizedAddress?.cityStateZipAddressLine
			}
		);
	} catch (clientErr) {
		// Fallback to SvelteKit BFF proxy if client-side AddressValidation fails
		const res = await fetch('/api/address/validate', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ address: addressText })
		});
		if (!res.ok) {
			throw clientErr;
		}
		return (await res.json()) as AddressValidationSummary;
	}
}

/**
 * Computes a traffic-aware driving route via Maps JS SDK Route.computeRoutes
 * (with SvelteKit /api/routes/compute BFF fallback).
 */
export async function computeDeliveryRoute(
	libs: LoadedMapsLibraries,
	origin: LatLngPoint,
	destination: LatLngPoint
): Promise<{
	summary: ComputedRouteSummary;
	sdkRoute: google.maps.routes.Route | null;
}> {
	try {
		const { routes } = await libs.routes.Route.computeRoutes({
			origin,
			destination,
			travelMode: 'DRIVING',
			routingPreference: 'TRAFFIC_AWARE',
			polylineQuality: 'HIGH_QUALITY',
			fields: [
				'path',
				'distanceMeters',
				'durationMillis',
				'staticDurationMillis',
				'localizedValues',
				'legs',
				'viewport'
			],
			internalUsageAttributionIds: [USAGE_ATTRIBUTION_ID]
		});

		const route = routes?.[0];
		if (!route || !route.path || route.path.length === 0) {
			throw new Error('No driving route returned for this destination.');
		}

		const path: LatLngPoint[] = route.path.map((pt) => ({
			lat: Number(pt.lat),
			lng: Number(pt.lng)
		}));

		const latLngs = path.map((pt) => new libs.core.LatLng(pt.lat, pt.lng));
		const encodedPolyline = libs.geometry.encoding.encodePath(latLngs);

		const distanceMeters = route.distanceMeters ?? 0;
		const durationMillis = route.durationMillis ?? route.staticDurationMillis ?? 0;
		const staticDurationMillis = route.staticDurationMillis ?? durationMillis;

		const steps =
			route.legs?.[0]?.steps?.map((s) => ({
				instruction: s.instructions ?? 'Continue along route',
				distanceMeters: s.distanceMeters ?? 0,
				durationSeconds: Math.round((s.staticDurationMillis ?? 0) / 1000)
			})) ?? [];

		return {
			summary: {
				distanceMeters,
				durationMillis,
				staticDurationMillis,
				formattedDistance:
					route.localizedValues?.distance ?? `${(distanceMeters / 1000).toFixed(2)} km`,
				formattedEta:
					route.localizedValues?.duration ??
					`${Math.max(1, Math.round(durationMillis / 60000))} mins`,
				path,
				encodedPolyline,
				steps
			},
			sdkRoute: route
		};
	} catch (clientErr) {
		const res = await fetch('/api/routes/compute', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ origin, destination })
		});
		if (!res.ok) {
			throw clientErr;
		}
		const data = (await res.json()) as Omit<ComputedRouteSummary, 'path'> & {
			encodedPolyline: string;
		};
		const decoded = libs.geometry.encoding.decodePath(data.encodedPolyline);
		const path = decoded.map((pt) => ({ lat: pt.lat(), lng: pt.lng() }));
		return {
			summary: {
				...data,
				path
			},
			sdkRoute: null
		};
	}
}
