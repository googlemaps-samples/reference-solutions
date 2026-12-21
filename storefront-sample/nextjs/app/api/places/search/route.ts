import { NextRequest, NextResponse } from 'next/server';
import {
  DEFAULT_CLINIC_COORDS,
  SEED_SEARCH_QUERY,
  computeOpenNowStatus,
  type OpeningPeriod,
  type VenueDetails,
} from '@/lib/clinic';

const PLACES_TEXT_SEARCH_URL =
  'https://places.googleapis.com/v1/places:searchText';

const PLACES_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.location',
  'places.rating',
  'places.userRatingCount',
  'places.regularOpeningHours',
  'places.currentOpeningHours',
  'places.reviews',
  'places.photos',
  'places.nationalPhoneNumber',
  'places.websiteUri',
  'places.googleMapsUri',
  'places.businessStatus',
].join(',');

interface PlacesApiRawReview {
  name?: string;
  relativePublishTimeDescription?: string;
  rating?: number;
  text?: { text?: string };
  originalText?: { text?: string };
  authorAttribution?: {
    displayName?: string;
    uri?: string;
    photoUri?: string;
  };
}

interface PlacesApiRawPhoto {
  name?: string;
  widthPx?: number;
  heightPx?: number;
  authorAttributions?: Array<{
    displayName?: string;
    uri?: string;
  }>;
}

interface PlacesApiRawPlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  rating?: number;
  userRatingCount?: number;
  regularOpeningHours?: {
    openNow?: boolean;
    weekdayDescriptions?: string[];
    periods?: OpeningPeriod[];
  };
  currentOpeningHours?: {
    openNow?: boolean;
    weekdayDescriptions?: string[];
    periods?: OpeningPeriod[];
  };
  reviews?: PlacesApiRawReview[];
  photos?: PlacesApiRawPhoto[];
  nationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  businessStatus?: string;
}

export async function POST(request: NextRequest) {
  const apiKey =
    process.env['GOOGLE_MAPS_API_KEY'] ||
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'];

  if (!apiKey) {
    return NextResponse.json(
      { error: 'Google Maps API key is not configured on the server.' },
      { status: 503 },
    );
  }

  let textQuery = SEED_SEARCH_QUERY;
  try {
    const body = (await request.json()) as { textQuery?: unknown };
    if (typeof body?.textQuery === 'string' && body.textQuery.trim().length > 0) {
      textQuery = body.textQuery.trim().slice(0, 200);
    }
  } catch {
    // Allow empty body and fall back to SEED_SEARCH_QUERY
  }

  try {
    const upstreamRes = await fetch(PLACES_TEXT_SEARCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': PLACES_FIELD_MASK,
      },
      body: JSON.stringify({
        textQuery,
        languageCode: 'en',
        regionCode: 'US',
        pageSize: 1,
        locationBias: {
          circle: {
            center: {
              latitude: DEFAULT_CLINIC_COORDS.lat,
              longitude: DEFAULT_CLINIC_COORDS.lng,
            },
            radius: 2000.0,
          },
        },
      }),
      cache: 'no-store',
    });

    if (!upstreamRes.ok) {
      const errorText = await upstreamRes.text();
      return NextResponse.json(
        {
          error: 'Places API (New) Text Search failed.',
          status: upstreamRes.status,
          details: errorText.slice(0, 300),
        },
        { status: upstreamRes.status === 403 ? 403 : 502 },
      );
    }

    const data = (await upstreamRes.json()) as { places?: PlacesApiRawPlace[] };
    const rawPlace = data.places?.[0];
    if (!rawPlace) {
      return NextResponse.json(
        { error: 'No matching venue found in Places API (New).' },
        { status: 404 },
      );
    }

    const periods =
      rawPlace.regularOpeningHours?.periods ??
      rawPlace.currentOpeningHours?.periods;

    const venue: VenueDetails = {
      id: rawPlace.id ?? '',
      displayName: rawPlace.displayName?.text ?? 'San Francisco Dental Clinic',
      formattedAddress: rawPlace.formattedAddress ?? '',
      location: {
        lat: rawPlace.location?.latitude ?? DEFAULT_CLINIC_COORDS.lat,
        lng: rawPlace.location?.longitude ?? DEFAULT_CLINIC_COORDS.lng,
      },
      rating: rawPlace.rating,
      userRatingCount: rawPlace.userRatingCount,
      weekdayDescriptions:
        rawPlace.regularOpeningHours?.weekdayDescriptions ??
        rawPlace.currentOpeningHours?.weekdayDescriptions ??
        [],
      openNow: computeOpenNowStatus(
        rawPlace.currentOpeningHours?.openNow,
        rawPlace.regularOpeningHours?.openNow,
        periods,
      ),
      reviews: (rawPlace.reviews ?? []).slice(0, 5).map((rev) => ({
        name: rev.name,
        relativePublishTimeDescription: rev.relativePublishTimeDescription,
        rating: rev.rating,
        text: rev.text?.text ?? rev.originalText?.text ?? '',
        authorName: rev.authorAttribution?.displayName ?? 'Verified Visitor',
        authorUri: rev.authorAttribution?.uri,
        authorPhotoUri: rev.authorAttribution?.photoUri,
      })),
      photos: (rawPlace.photos ?? [])
        .filter((p): p is PlacesApiRawPhoto & { name: string } =>
          Boolean(p.name),
        )
        .slice(0, 6)
        .map((photo) => ({
          name: photo.name,
          url: `/api/places/photo?name=${encodeURIComponent(photo.name)}&maxWidthPx=640`,
          widthPx: photo.widthPx,
          heightPx: photo.heightPx,
          authorAttributions: photo.authorAttributions,
        })),
      nationalPhoneNumber: rawPlace.nationalPhoneNumber,
      websiteUri: rawPlace.websiteUri,
      googleMapsUri: rawPlace.googleMapsUri,
      businessStatus: rawPlace.businessStatus,
    };

    return NextResponse.json({ venue });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Unexpected error querying Places API (New).',
      },
      { status: 500 },
    );
  }
}
