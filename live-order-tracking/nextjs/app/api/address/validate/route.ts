import { NextRequest, NextResponse } from 'next/server';

const ADDRESS_VALIDATION_URL =
  'https://addressvalidation.googleapis.com/v1:validateAddress';

const FIELD_MASK =
  'result.verdict,result.address,result.geocode,result.metadata,result.uspsData,responseId';

interface ValidateAddressRequestBody {
  addressLines?: unknown;
  regionCode?: unknown;
  locality?: unknown;
  administrativeArea?: unknown;
  postalCode?: unknown;
  enableUspsCass?: unknown;
}

export async function POST(request: NextRequest) {
  const apiKey =
    process.env['GOOGLE_MAPS_API_KEY'] ||
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'];

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'Server API key is not configured. Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY (or GOOGLE_MAPS_API_KEY) in .env.local.',
      },
      { status: 500 }
    );
  }

  let body: ValidateAddressRequestBody;
  try {
    body = (await request.json()) as ValidateAddressRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const rawLines = Array.isArray(body.addressLines)
    ? body.addressLines
        .filter((line): line is string => typeof line === 'string')
        .map((line) => line.trim())
        .filter(Boolean)
    : [];

  if (rawLines.length === 0) {
    return NextResponse.json(
      { error: 'addressLines must contain at least one non-empty address line.' },
      { status: 400 }
    );
  }

  const regionCode =
    typeof body.regionCode === 'string' && body.regionCode.trim()
      ? body.regionCode.trim().toUpperCase()
      : 'US';

  const postalAddress: Record<string, unknown> = {
    regionCode,
    addressLines: rawLines,
  };

  if (typeof body.locality === 'string' && body.locality.trim()) {
    postalAddress.locality = body.locality.trim();
  }
  if (
    typeof body.administrativeArea === 'string' &&
    body.administrativeArea.trim()
  ) {
    postalAddress.administrativeArea = body.administrativeArea.trim();
  }
  if (typeof body.postalCode === 'string' && body.postalCode.trim()) {
    postalAddress.postalCode = body.postalCode.trim();
  }

  const enableUspsCass =
    typeof body.enableUspsCass === 'boolean'
      ? body.enableUspsCass
      : regionCode === 'US' || regionCode === 'PR';

  try {
    const upstreamResponse = await fetch(ADDRESS_VALIDATION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': FIELD_MASK,
      },
      body: JSON.stringify({
        address: postalAddress,
        enableUspsCass,
      }),
      cache: 'no-store',
    });

    const payload = (await upstreamResponse.json()) as {
      result?: unknown;
      responseId?: string;
      error?: { message?: string; status?: string; code?: number };
    };

    if (!upstreamResponse.ok) {
      return NextResponse.json(
        {
          error:
            payload.error?.message ||
            `Address Validation API returned HTTP ${upstreamResponse.status}`,
          status: payload.error?.status || 'UPSTREAM_ERROR',
        },
        { status: upstreamResponse.status }
      );
    }

    if (!payload.result || typeof payload.result !== 'object') {
      return NextResponse.json(
        { error: 'Address Validation API returned an empty result.' },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ...(payload.result as Record<string, unknown>),
      responseId: payload.responseId,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to reach Address Validation API';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
