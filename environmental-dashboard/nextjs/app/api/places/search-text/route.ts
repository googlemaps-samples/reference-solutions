import { type NextRequest } from 'next/server';
import {
  forwardGoogleApiJson,
  getServerGoogleMapsApiKey,
  jsonResponse,
  missingApiKeyResponse,
} from '@/lib/server/google-maps';

export const dynamic = 'force-dynamic';

const FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location';

export async function POST(request: NextRequest) {
  const apiKey = getServerGoogleMapsApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  let body: { textQuery?: unknown };
  try {
    body = (await request.json()) as { textQuery?: unknown };
  } catch {
    return jsonResponse(
      { error: 'INVALID_JSON', message: 'Request body must be valid JSON.' },
      400,
    );
  }

  const textQuery =
    typeof body.textQuery === 'string' ? body.textQuery.trim() : '';
  if (!textQuery || textQuery.length > 256) {
    return jsonResponse(
      {
        error: 'INVALID_TEXT_QUERY',
        message: 'A non-empty textQuery string (max 256 chars) is required.',
      },
      400,
    );
  }

  try {
    const { status, data } = await forwardGoogleApiJson(
      'https://places.googleapis.com/v1/places:searchText',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-FieldMask': FIELD_MASK,
        },
        body: JSON.stringify({
          textQuery,
          pageSize: 1,
        }),
      },
      apiKey,
    );
    return jsonResponse(data, status);
  } catch (error) {
    return jsonResponse(
      {
        error: 'PLACES_UPSTREAM_ERROR',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to query Places API (New) Text Search.',
      },
      502,
    );
  }
}
