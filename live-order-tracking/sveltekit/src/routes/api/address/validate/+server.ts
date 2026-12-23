import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { buildDeliverabilityEvaluation } from '#lib/maps';
import { getServerGoogleMapsApiKey } from '#lib/server/apiKey';

interface RestAddressValidationResponse {
	result?: {
		verdict?: {
			validationGranularity?: string;
			geocodeGranularity?: string;
			addressComplete?: boolean;
			hasUnconfirmedComponents?: boolean;
			hasInferredComponents?: boolean;
			hasReplacedComponents?: boolean;
		};
		address?: {
			formattedAddress?: string;
		};
		geocode?: {
			location?: { latitude?: number; longitude?: number };
			placeId?: string;
		};
		metadata?: {
			business?: boolean;
			poBox?: boolean;
			residential?: boolean;
		};
		uspsData?: {
			cassProcessed?: boolean;
			dpvConfirmation?: string;
			carrierRoute?: string;
			standardizedAddress?: {
				cityStateZipAddressLine?: string;
			};
		};
	};
	error?: { message?: string };
}

export const POST: RequestHandler = async ({ request }) => {
	const apiKey = getServerGoogleMapsApiKey();
	if (!apiKey) {
		return json({ error: 'Google Maps API key is not configured on the server.' }, { status: 503 });
	}

	let body: { address?: string };
	try {
		body = (await request.json()) as { address?: string };
	} catch {
		return json({ error: 'Invalid JSON request body.' }, { status: 400 });
	}

	const addressText = body.address?.trim();
	if (!addressText) {
		return json({ error: 'Address is required.' }, { status: 400 });
	}

	const upstream = await fetch('https://addressvalidation.googleapis.com/v1:validateAddress', {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			'X-Goog-Api-Key': apiKey,
			'X-Goog-FieldMask':
				'result.verdict,result.address,result.geocode,result.metadata,result.uspsData'
		},
		body: JSON.stringify({
			address: {
				regionCode: 'US',
				languageCode: 'en',
				addressLines: [addressText]
			},
			enableUspsCass: true
		})
	});

	const payload = (await upstream.json()) as RestAddressValidationResponse;
	if (!upstream.ok || !payload.result) {
		return json(
			{ error: payload.error?.message ?? 'Address Validation API request failed.' },
			{ status: upstream.status || 502 }
		);
	}

	const result = payload.result;
	const lat = result.geocode?.location?.latitude;
	const lng = result.geocode?.location?.longitude;
	const coordinates =
		typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : null;

	const summary = buildDeliverabilityEvaluation(
		addressText,
		result.address?.formattedAddress ?? addressText,
		result.geocode?.placeId ?? null,
		coordinates,
		result.verdict ?? {},
		result.metadata ?? {},
		{
			cassProcessed: result.uspsData?.cassProcessed,
			dpvConfirmation: result.uspsData?.dpvConfirmation,
			carrierRoute: result.uspsData?.carrierRoute,
			standardizedCityStateZip:
				result.uspsData?.standardizedAddress?.cityStateZipAddressLine
		}
	);

	return json(summary);
};
