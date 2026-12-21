import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { LatLngPoint, VenueDetails, VenuePhoto, VenueReview } from '../types/storefront';
import { evaluateOpenNowFromPeriods } from '../utils/openingHours';

export const DEFAULT_CLINIC_CENTER: LatLngPoint = {
  lat: 37.7896,
  lng: -122.4076,
};

export const SEED_SEARCH_QUERY = '450 Sutter Dental San Francisco';

interface UseClinicVenueResult {
  venue: VenueDetails | null;
  isLoading: boolean;
  error: string | null;
  retry: () => void;
}

export function useClinicVenue(
  query: string = SEED_SEARCH_QUERY,
  biasCenter: LatLngPoint = DEFAULT_CLINIC_CENTER
): UseClinicVenueResult {
  const placesLibrary = useMapsLibrary('places');
  const [venue, setVenue] = useState<VenueDetails | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState<number>(0);

  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<VenueDetails | null>;
  } | null>(null);

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    inFlightRef.current = null;
    setRetryToken((prev) => prev + 1);
  }, []);

  const biasLat = biasCenter.lat;
  const biasLng = biasCenter.lng;

  useEffect(() => {
    if (!placesLibrary) {
      return;
    }

    const requestKey = `${query}|${biasLat.toFixed(4)},${biasLng.toFixed(4)}|${retryToken}`;
    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    const runSearch = async (): Promise<VenueDetails | null> => {
      const { places } = await placesLibrary.Place.searchByText({
        textQuery: query,
        fields: [
          'id',
          'displayName',
          'formattedAddress',
          'location',
          'rating',
          'userRatingCount',
          'regularOpeningHours',
          'reviews',
          'photos',
          'nationalPhoneNumber',
          'websiteURI',
          'googleMapsURI',
          'businessStatus',
        ],
        locationBias: {
          center: { lat: biasLat, lng: biasLng },
          radius: 5000,
        },
        maxResultCount: 1,
        language: 'en-US',
        region: 'US',
      });

      const place = places?.[0];
      if (!place) {
        return null;
      }

      const location = place.location
        ? { lat: place.location.lat(), lng: place.location.lng() }
        : { lat: biasLat, lng: biasLng };

      const periods = place.regularOpeningHours?.periods ?? [];
      const weekdayDescriptions = place.regularOpeningHours?.weekdayDescriptions ?? [];
      const openStatus = evaluateOpenNowFromPeriods(periods, 'America/Los_Angeles');

      const photos: VenuePhoto[] = (place.photos ?? []).slice(0, 4).map((photo) => ({
        url: photo.getURI({ maxWidth: 640, maxHeight: 420 }),
        googleMapsURI: photo.googleMapsURI ?? null,
        authorAttributions: (photo.authorAttributions ?? []).map((attr) => ({
          displayName: attr.displayName,
          uri: attr.uri ?? null,
          photoURI: attr.photoURI ?? null,
        })),
      }));

      const reviews: VenueReview[] = (place.reviews ?? []).slice(0, 5).map((rev, idx) => ({
        id: `${place.id}-review-${idx}`,
        authorName: rev.authorAttribution?.displayName ?? 'Google Maps User',
        authorUri: rev.authorAttribution?.uri ?? null,
        authorPhotoUri: rev.authorAttribution?.photoURI ?? null,
        rating: rev.rating ?? null,
        relativePublishTimeDescription: rev.relativePublishTimeDescription ?? null,
        text: rev.text ?? rev.originalText ?? null,
        googleMapsURI: rev.googleMapsURI ?? null,
      }));

      return {
        id: place.id,
        displayName: place.displayName ?? '450 Sutter Dental',
        formattedAddress: place.formattedAddress ?? '450 Sutter St, San Francisco, CA',
        location,
        rating: place.rating ?? null,
        userRatingCount: place.userRatingCount ?? null,
        weekdayDescriptions,
        openNow: openStatus.openNow,
        openNowLabel: openStatus.label,
        photos,
        reviews,
        nationalPhoneNumber: place.nationalPhoneNumber ?? null,
        websiteURI: place.websiteURI ?? null,
        googleMapsURI: place.googleMapsURI ?? null,
        businessStatus: place.businessStatus ?? null,
      };
    };

    if (!inFlightRef.current || inFlightRef.current.key !== requestKey) {
      inFlightRef.current = {
        key: requestKey,
        promise: runSearch(),
      };
    }

    inFlightRef.current.promise
      .then((result) => {
        if (cancelled) {
          return;
        }
        lastFetchedKeyRef.current = requestKey;
        if (!result) {
          setError('No matching clinic listing was returned by Places API (New).');
          setVenue(null);
        } else {
          setVenue(result);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return;
        }
        lastFetchedKeyRef.current = requestKey;
        const message =
          err instanceof Error ? err.message : 'Unable to fetch clinic details from Google Places.';
        setError(message);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [placesLibrary, query, biasLat, biasLng, retryToken]);

  return { venue, isLoading, error, retry };
}
