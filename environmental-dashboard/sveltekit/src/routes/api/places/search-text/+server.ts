import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getApiKey, missingApiKeyResponse, proxyGmpJson } from '#lib/server/gmp';

const FIELD_MASK = 'places.id,places.displayName,places.formattedAddress,places.location';

export const POST: RequestHandler = async ({ request }) => {
  const apiKey = getApiKey();
  if (!apiKey) {
    return missingApiKeyResponse();
  }

  let body: { textQuery?: unknown };
  try {
    body = (await request.json()) as { textQuery?: unknown };
  } catch {
    return json({ error: 'INVALID_JSON', message: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const textQuery = typeof body.textQuery === 'string' ? body.textQuery.trim() : '';
  if (!textQuery) {
    return json({ error: 'INVALID_QUERY', message: 'textQuery is required.' }, { status: 400 });
  }

  return proxyGmpJson({
    url: 'https://places.googleapis.com/v1/places:searchText',
    method: 'POST',
    apiKey,
    fieldMask: FIELD_MASK,
    body: {
      textQuery,
      pageSize: 1,
      languageCode: 'en'
    }
  });
};
