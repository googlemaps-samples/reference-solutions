import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import {
  CLINIC_DEFAULT_CENTER,
  CLINIC_SEED_QUERY,
  HOME_VISIT_RADIUS_METERS,
  SEED_ORIGIN,
} from '../constants';
import type {
  ClinicDetails,
  ComputedRouteState,
  OriginPoint,
  TravelModeKey,
  ViewportMode,
} from '../types';
import {
  computeOpenNowStatus,
  formatDistanceMeters,
  formatDurationMillis,
} from '../utils/openingHours';
import { BookingFormCard } from './BookingFormCard';
import { DirectionsPlannerCard } from './DirectionsPlannerCard';
import { HeaderBar } from './HeaderBar';
import { StorefrontMapStage } from './StorefrontMapStage';
import { VenueDetailsCard } from './VenueDetailsCard';

export function StorefrontWorkspace() {
  const { Place } = useMapsLibrary('places');
  const { Route } = useMapsLibrary('routes');
  const { LatLng } = useMapsLibrary('core');
  const { spherical } = useMapsLibrary('geometry');

  const [clinic, setClinic] = useState<ClinicDetails | null>(null);
  const [clinicLoading, setClinicLoading] = useState<boolean>(true);
  const [clinicError, setClinicError] = useState<string | null>(null);

  const [origin, setOrigin] = useState<OriginPoint>({
    label: SEED_ORIGIN.label,
    formattedAddress: SEED_ORIGIN.formattedAddress,
    location: { ...SEED_ORIGIN.location },
  });
  const [travelMode, setTravelMode] = useState<TravelModeKey>('DRIVING');
  const [routeState, setRouteState] = useState<ComputedRouteState | null>(null);
  const [routeLoading, setRouteLoading] = useState<boolean>(true);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [showCoverageOverlay, setShowCoverageOverlay] = useState<boolean>(true);
  const [viewportMode, setViewportMode] = useState<ViewportMode>('map');

  // StrictMode-safe refs to prevent duplicate fetches or error retry loops
  const clinicPromiseRef = useRef<Promise<ClinicDetails> | null>(null);
  const clinicErrorLatchedRef = useRef<boolean>(false);

  const routeCacheRef = useRef<Map<string, ComputedRouteState>>(new Map());
  const routeInFlightRef = useRef<Map<string, Promise<ComputedRouteState>>>(new Map());
  const routeErrorLatchedRef = useRef<Map<string, string>>(new Map());

  // Fetch live Google Places details for the San Francisco dental clinic once
  useEffect(() => {
    if (clinicErrorLatchedRef.current) return;
    let active = true;

    if (!clinicPromiseRef.current) {
      clinicPromiseRef.current = (async (): Promise<ClinicDetails> => {
        const { places } = await Place.searchByText({
          textQuery: CLINIC_SEED_QUERY,
          locationBias: CLINIC_DEFAULT_CENTER,
          maxResultCount: 1,
          language: 'en-US',
          region: 'us',
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'rating',
            'userRatingCount',
            'regularOpeningHours',
            'nationalPhoneNumber',
            'websiteURI',
            'googleMapsURI',
            'businessStatus',
            'photos',
            'reviews',
          ],
        });

        const place = places[0];
        if (!place) {
          throw new Error('Clinic listing was not returned by Places API (New).');
        }

        const openStatus = computeOpenNowStatus(place.regularOpeningHours);
        const locationLiteral: google.maps.LatLngLiteral = place.location
          ? { lat: place.location.lat(), lng: place.location.lng() }
          : CLINIC_DEFAULT_CENTER;

        const photos = (place.photos ?? []).slice(0, 4).map((photo) => {
          const firstAuthor = photo.authorAttributions?.[0];
          return {
            url: photo.getURI({ maxWidth: 640, maxHeight: 420 }),
            authorName: firstAuthor?.displayName ?? null,
            authorUri: firstAuthor?.uri ?? null,
            googleMapsUri: photo.googleMapsURI ?? null,
          };
        });

        const reviews = (place.reviews ?? []).map((review) => ({
          authorName: review.authorAttribution?.displayName ?? 'Google Reviewer',
          authorUri: review.authorAttribution?.uri ?? null,
          authorPhotoUri: review.authorAttribution?.photoURI ?? null,
          rating: review.rating ?? null,
          relativeTime: review.relativePublishTimeDescription ?? null,
          text: review.text ?? review.originalText ?? '',
          googleMapsUri: review.googleMapsURI ?? null,
        }));

        return {
          id: place.id,
          name: place.displayName ?? '450 Sutter Dental',
          address: place.formattedAddress ?? '450 Sutter St, San Francisco, CA 94108',
          location: locationLiteral,
          rating: place.rating ?? null,
          userRatingCount: place.userRatingCount ?? null,
          weekdayDescriptions: place.regularOpeningHours?.weekdayDescriptions ?? [],
          isOpenNow: openStatus.isOpen,
          openStatusLabel: openStatus.label,
          todayHours: openStatus.todayHours,
          nationalPhoneNumber: place.nationalPhoneNumber ?? null,
          websiteURI: place.websiteURI ?? null,
          googleMapsURI: place.googleMapsURI ?? null,
          businessStatus: place.businessStatus ?? null,
          photos,
          reviews,
        };
      })();
    }

    setClinicLoading(true);
    clinicPromiseRef.current
      .then((details) => {
        if (!active) return;
        setClinic(details);
        setClinicError(null);
        setClinicLoading(false);
      })
      .catch((err: unknown) => {
        clinicErrorLatchedRef.current = true;
        clinicPromiseRef.current = null;
        if (!active) return;
        const msg = err instanceof Error ? err.message : 'Failed to fetch clinic details';
        setClinicError(msg);
        setClinicLoading(false);
      });

    return () => {
      active = false;
    };
  }, [Place]);

  const clinicLocation = useMemo(
    () => clinic?.location ?? CLINIC_DEFAULT_CENTER,
    [clinic?.location],
  );

  // Primitive keys for Route.computeRoutes effect
  const originLat = origin.location.lat;
  const originLng = origin.location.lng;
  const destLat = clinicLocation.lat;
  const destLng = clinicLocation.lng;
  const routeKey = `${originLat.toFixed(6)},${originLng.toFixed(6)}->${destLat.toFixed(6)},${destLng.toFixed(6)}:${travelMode}`;

  useEffect(() => {
    const cached = routeCacheRef.current.get(routeKey);
    if (cached) {
      setRouteState(cached);
      setRouteError(null);
      setRouteLoading(false);
      return;
    }

    const latchedError = routeErrorLatchedRef.current.get(routeKey);
    if (latchedError) {
      setRouteState(null);
      setRouteError(latchedError);
      setRouteLoading(false);
      return;
    }

    let active = true;
    setRouteLoading(true);
    setRouteError(null);

    let promise = routeInFlightRef.current.get(routeKey);
    if (!promise) {
      const originPoint: google.maps.LatLngLiteral = { lat: originLat, lng: originLng };
      const destinationPoint: google.maps.LatLngLiteral = { lat: destLat, lng: destLng };

      const fields =
        travelMode === 'TRANSIT'
          ? ['path', 'legs', 'distanceMeters', 'durationMillis', 'localizedValues', 'viewport']
          : ['path', 'distanceMeters', 'durationMillis', 'localizedValues', 'viewport'];

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originPoint,
        destination: destinationPoint,
        travelMode,
        fields,
        ...(travelMode === 'DRIVING' ? { routingPreference: 'TRAFFIC_AWARE' } : {}),
      };

      promise = Route.computeRoutes(request).then(({ routes }) => {
        const primary = routes?.[0];
        if (!primary) {
          throw new Error(`No ${travelMode.toLowerCase()} route returned between these points.`);
        }

        const durationText =
          primary.localizedValues?.duration || formatDurationMillis(primary.durationMillis);
        const distanceText =
          primary.localizedValues?.distance || formatDistanceMeters(primary.distanceMeters);

        const computed: ComputedRouteState = {
          travelMode,
          durationText,
          distanceText,
          durationMillis: primary.durationMillis ?? null,
          distanceMeters: primary.distanceMeters ?? null,
          warnings: primary.warnings ?? [],
          route: primary,
        };
        routeCacheRef.current.set(routeKey, computed);
        return computed;
      });

      routeInFlightRef.current.set(routeKey, promise);
    }

    promise
      .then((computed) => {
        routeInFlightRef.current.delete(routeKey);
        if (!active) return;
        setRouteState(computed);
        setRouteError(null);
        setRouteLoading(false);
      })
      .catch((err: unknown) => {
        routeInFlightRef.current.delete(routeKey);
        const msg = err instanceof Error ? err.message : 'Unable to calculate route.';
        routeErrorLatchedRef.current.set(routeKey, msg);
        if (!active) return;
        setRouteState(null);
        setRouteError(msg);
        setRouteLoading(false);
      });

    return () => {
      active = false;
    };
  }, [Route, destLat, destLng, originLat, originLng, routeKey, travelMode]);

  const straightLineMeters = useMemo(() => {
    return spherical.computeDistanceBetween(
      new LatLng({ lat: originLat, lng: originLng }),
      new LatLng({ lat: destLat, lng: destLng }),
    );
  }, [LatLng, destLat, destLng, originLat, originLng, spherical]);

  const withinHomeVisitZone = straightLineMeters <= HOME_VISIT_RADIUS_METERS;
  const clinicName = clinic?.name ?? '450 Sutter Dental';
  const clinicAddress = clinic?.address ?? '450 Sutter St, San Francisco, CA';

  const handleToggleCoverage = useCallback(() => {
    setShowCoverageOverlay((prev) => !prev);
  }, []);

  const handleToggleStreetView = useCallback(() => {
    setViewportMode((prev) => (prev === 'map' ? 'split' : 'map'));
  }, []);

  const handleCloseStreetView = useCallback(() => {
    setViewportMode('map');
  }, []);

  return (
    <div className="app-shell">
      <HeaderBar
        clinic={clinic}
        showCoverageOverlay={showCoverageOverlay}
        onToggleCoverageOverlay={handleToggleCoverage}
        viewportMode={viewportMode}
        onChangeViewportMode={setViewportMode}
        onToggleStreetView={handleToggleStreetView}
        mapsReady
      />

      <main className="workspace-split">
        <aside className="sidebar-scroll" aria-label="Clinic details, directions, and booking">
          <VenueDetailsCard
            clinic={clinic}
            loading={clinicLoading}
            error={clinicError}
            hasApiKey
          />

          <DirectionsPlannerCard
            origin={origin}
            onSelectOrigin={setOrigin}
            travelMode={travelMode}
            onSelectTravelMode={setTravelMode}
            routeState={routeState}
            routeLoading={routeLoading}
            routeError={routeError}
            straightLineMeters={straightLineMeters}
            clinicName={clinicName}
            mapsReady
          />

          <BookingFormCard
            clinicName={clinicName}
            clinicAddress={clinicAddress}
            withinHomeVisitZone={withinHomeVisitZone}
          />
        </aside>

        <section className="stage-pane" aria-label="Interactive map and Street View">
          <StorefrontMapStage
            clinicLocation={clinicLocation}
            clinicName={clinicName}
            clinicAddress={clinicAddress}
            clinicPhone={clinic?.nationalPhoneNumber ?? null}
            origin={origin}
            routeState={routeState}
            showCoverageOverlay={showCoverageOverlay}
            viewportMode={viewportMode}
            onCloseStreetView={handleCloseStreetView}
          />
        </section>
      </main>
    </div>
  );
}
