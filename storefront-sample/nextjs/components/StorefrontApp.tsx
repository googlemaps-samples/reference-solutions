'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { MapsLibraryLoader, type LibraryName } from '@googlemaps/react';
import {
  Bus,
  CalendarCheck,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  ExternalLink,
  Footprints,
  Globe,
  Home,
  Layers,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
} from 'lucide-react';
import {
  DEFAULT_CLINIC_COORDS,
  DEFAULT_ORIGIN,
  SEED_SEARCH_QUERY,
  SERVICE_RADIUS_METERS,
  computeOpenNowStatus,
  formatDistanceMeters,
  formatDurationSeconds,
  haversineDistanceMeters,
  type OriginLocation,
  type RouteResult,
  type TravelModeKey,
  type VenueDetails,
  type ViewMode,
} from '@/lib/clinic';
import { MapsErrorBoundary } from '@/components/MapsErrorBoundary';
import { MapWorkspace } from '@/components/MapWorkspace';
import { OriginAutocomplete } from '@/components/OriginAutocomplete';

const LIBRARIES: LibraryName[] = [
  'core',
  'maps',
  'marker',
  'places',
  'routes',
  'streetView',
  'geometry',
];

const SPECIALTIES = [
  'General & Preventive Dentistry',
  'Cosmetic & Veneers',
  'Orthodontics & Invisalign',
  'Periodontics & Implants',
  'Emergency Dental Care',
] as const;

const TIME_SLOTS = [
  '09:00 AM',
  '10:30 AM',
  '01:00 PM',
  '02:30 PM',
  '04:00 PM',
] as const;

interface BookingConfirmationData {
  referenceId: string;
  patientName: string;
  contact: string;
  specialty: string;
  visitType: 'in-clinic' | 'home-visit';
  date: string;
  timeSlot: string;
}

interface StorefrontAppProps {
  hasApiKey: boolean;
}

export function StorefrontApp({ hasApiKey }: StorefrontAppProps) {
  const [venue, setVenue] = useState<VenueDetails | null>(null);
  const [venueLoading, setVenueLoading] = useState<boolean>(hasApiKey);
  const [venueError, setVenueError] = useState<string | null>(null);
  const [hoursExpanded, setHoursExpanded] = useState<boolean>(false);

  const [origin, setOrigin] = useState<OriginLocation>({
    label: DEFAULT_ORIGIN.label,
    lat: DEFAULT_ORIGIN.lat,
    lng: DEFAULT_ORIGIN.lng,
  });
  const [travelMode, setTravelMode] = useState<TravelModeKey>('DRIVE');
  const [activeRoute, setActiveRoute] = useState<RouteResult | null>(null);
  const [routeLoading, setRouteLoading] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [showCoverageOverlay, setShowCoverageOverlay] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<ViewMode>('map');

  // Booking form state (non-PHI appointment scheduling metadata only)
  const [patientName, setPatientName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [specialty, setSpecialty] = useState<string>(SPECIALTIES[0]);
  const [visitType, setVisitType] = useState<'in-clinic' | 'home-visit'>(
    'in-clinic',
  );
  const [preferredDate, setPreferredDate] = useState('2026-12-22');
  const [preferredTime, setPreferredTime] = useState<string>(TIME_SLOTS[1]);
  const [confirmation, setConfirmation] =
    useState<BookingConfirmationData | null>(null);

  const venueSectionRef = useRef<HTMLElement>(null);
  const venueFetchedRef = useRef<boolean>(false);
  const routeCacheRef = useRef<Map<string, RouteResult>>(new Map());
  const routeErrorCacheRef = useRef<Map<string, string>>(new Map());
  const inFlightRouteRef = useRef<Map<string, Promise<RouteResult>>>(new Map());

  const clinicLocation = useMemo(
    () => venue?.location ?? DEFAULT_CLINIC_COORDS,
    [venue?.location],
  );

  const originDistanceMeters = useMemo(
    () => haversineDistanceMeters(origin, clinicLocation),
    [origin, clinicLocation],
  );
  const withinHomeVisitRadius = originDistanceMeters <= SERVICE_RADIUS_METERS;

  // Fetch live clinic storefront details via BFF (/api/places/search) with client SDK fallback on 403
  useEffect(() => {
    if (!hasApiKey || venueFetchedRef.current) return;
    venueFetchedRef.current = true;

    let cancelled = false;
    setVenueLoading(true);
    setVenueError(null);

    async function loadVenue() {
      try {
        const res = await fetch('/api/places/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ textQuery: SEED_SEARCH_QUERY }),
        });

        if (res.ok) {
          const data = (await res.json()) as { venue?: VenueDetails };
          if (!cancelled && data.venue) {
            setVenue(data.venue);
            setVenueLoading(false);
            return;
          }
        }

        // Fallback to Maps JS SDK Places library if server BFF key is referrer-blocked (403)
        if (res.status === 403 && typeof window !== 'undefined') {
          const placesLib = (await google.maps.importLibrary(
            'places',
          )) as google.maps.PlacesLibrary;
          const { places } = await placesLib.Place.searchByText({
            textQuery: SEED_SEARCH_QUERY,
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
              center: DEFAULT_CLINIC_COORDS,
              radius: 2000,
            },
            maxResultCount: 1,
          });
          const p = places[0];
          if (p && !cancelled) {
            const periods = p.regularOpeningHours?.periods?.map((per) => ({
              open: per.open
                ? {
                    day: per.open.day,
                    hour: per.open.hour,
                    minute: per.open.minute,
                  }
                : undefined,
              close: per.close
                ? {
                    day: per.close.day,
                    hour: per.close.hour,
                    minute: per.close.minute,
                  }
                : undefined,
            }));

            setVenue({
              id: p.id,
              displayName: p.displayName ?? '450 Sutter Dental Clinic',
              formattedAddress: p.formattedAddress ?? '',
              location: {
                lat: p.location?.lat() ?? DEFAULT_CLINIC_COORDS.lat,
                lng: p.location?.lng() ?? DEFAULT_CLINIC_COORDS.lng,
              },
              rating: p.rating ?? undefined,
              userRatingCount: p.userRatingCount ?? undefined,
              weekdayDescriptions:
                p.regularOpeningHours?.weekdayDescriptions ?? [],
              openNow: computeOpenNowStatus(null, null, periods),
              reviews: (p.reviews ?? []).slice(0, 5).map((r) => ({
                relativePublishTimeDescription:
                  r.relativePublishTimeDescription ?? undefined,
                rating: r.rating ?? undefined,
                text: r.text ?? '',
                authorName: r.authorAttribution?.displayName ?? 'Verified Visitor',
                authorUri: r.authorAttribution?.uri ?? undefined,
                authorPhotoUri: r.authorAttribution?.photoURI ?? undefined,
              })),
              photos: (p.photos ?? []).slice(0, 6).map((photo, idx) => ({
                name: `sdk-photo-${idx}`,
                url: photo.getURI({ maxWidth: 640 }),
                widthPx: photo.widthPx,
                heightPx: photo.heightPx,
              })),
              nationalPhoneNumber: p.nationalPhoneNumber ?? undefined,
              websiteUri: p.websiteURI ?? undefined,
              googleMapsUri: p.googleMapsURI ?? undefined,
              businessStatus: p.businessStatus ?? undefined,
            });
            setVenueLoading(false);
            return;
          }
        }

        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        if (!cancelled) {
          setVenueError(
            errData.error ?? 'Unable to load live Google Places venue details.',
          );
          setVenueLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setVenueError(
            err instanceof Error
              ? err.message
              : 'Network error fetching live Google Places details.',
          );
          setVenueLoading(false);
        }
      }
    }

    void loadVenue();
    return () => {
      cancelled = true;
    };
  }, [hasApiKey]);

  // Compute route via /api/routes/compute BFF (with client SDK Route.computeRoutes fallback on 403)
  useEffect(() => {
    if (!hasApiKey) return;

    const originLat = origin.lat;
    const originLng = origin.lng;
    const destLat = clinicLocation.lat;
    const destLng = clinicLocation.lng;
    const routeKey = `${originLat.toFixed(5)},${originLng.toFixed(5)}->${destLat.toFixed(5)},${destLng.toFixed(5)}:${travelMode}`;

    const cached = routeCacheRef.current.get(routeKey);
    if (cached) {
      setActiveRoute(cached);
      setRouteError(null);
      setRouteLoading(false);
      return;
    }

    const latchedError = routeErrorCacheRef.current.get(routeKey);
    if (latchedError) {
      setActiveRoute(null);
      setRouteError(latchedError);
      setRouteLoading(false);
      return;
    }

    let cancelled = false;
    setRouteLoading(true);
    setRouteError(null);

    async function fetchOrReuseRoute(): Promise<RouteResult> {
      const existing = inFlightRouteRef.current.get(routeKey);
      if (existing) return existing;

      const promise = (async (): Promise<RouteResult> => {
        const res = await fetch('/api/routes/compute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin: { lat: originLat, lng: originLng },
            destination: { lat: destLat, lng: destLng },
            travelMode,
          }),
        });

        if (res.ok) {
          const payload = (await res.json()) as { route?: RouteResult };
          if (payload.route) {
            return payload.route;
          }
        }

        if (res.status === 403 && typeof window !== 'undefined') {
          const routesLib = (await google.maps.importLibrary(
            'routes',
          )) as google.maps.RoutesLibrary;
          const jsTravelMode =
            travelMode === 'TRANSIT'
              ? 'TRANSIT'
              : travelMode === 'WALK'
                ? 'WALKING'
                : 'DRIVING';
          const { routes } = await routesLib.Route.computeRoutes({
            origin: { lat: originLat, lng: originLng },
            destination: { lat: destLat, lng: destLng },
            travelMode: jsTravelMode,
            fields: [
              'path',
              'distanceMeters',
              'durationMillis',
              'localizedValues',
            ],
          });
          const sdkRoute = routes?.[0];
          if (sdkRoute) {
            const durationSeconds = sdkRoute.durationMillis
              ? Math.round(sdkRoute.durationMillis / 1000)
              : 0;
            const distanceMeters = sdkRoute.distanceMeters ?? 0;
            const pathPoints = (sdkRoute.path ?? []).map((pt) => ({
              lat: pt.lat,
              lng: pt.lng,
            }));
            return {
              travelMode,
              durationSeconds,
              durationText:
                sdkRoute.localizedValues?.duration ??
                formatDurationSeconds(durationSeconds),
              distanceMeters,
              distanceText:
                sdkRoute.localizedValues?.distance ??
                formatDistanceMeters(distanceMeters),
              encodedPolyline: '',
              path: pathPoints,
            };
          }
        }

        const errJson = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          errJson.error ?? `Unable to compute ${travelMode.toLowerCase()} route.`,
        );
      })();

      inFlightRouteRef.current.set(routeKey, promise);
      try {
        return await promise;
      } finally {
        inFlightRouteRef.current.delete(routeKey);
      }
    }

    fetchOrReuseRoute()
      .then((route) => {
        routeCacheRef.current.set(routeKey, route);
        if (!cancelled) {
          setActiveRoute(route);
          setRouteLoading(false);
        }
      })
      .catch((err: unknown) => {
        const msg =
          err instanceof Error ? err.message : 'Route calculation failed.';
        routeErrorCacheRef.current.set(routeKey, msg);
        if (!cancelled) {
          setActiveRoute(null);
          setRouteError(msg);
          setRouteLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    hasApiKey,
    origin.lat,
    origin.lng,
    clinicLocation.lat,
    clinicLocation.lng,
    travelMode,
  ]);

  const handleToggleCoverage = useCallback(() => {
    setShowCoverageOverlay((prev) => !prev);
  }, []);

  const handleToggleStreetView = useCallback(() => {
    setViewMode((prev) => (prev === 'map' ? 'split' : 'map'));
  }, []);

  const handleFocusClinic = useCallback(() => {
    venueSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  }, []);

  const handleBookingSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!patientName.trim() || !contactInfo.trim()) return;
      const suffix = String(Math.floor(1000 + Math.random() * 9000));
      setConfirmation({
        referenceId: `SF450-${suffix}`,
        patientName: patientName.trim(),
        contact: contactInfo.trim(),
        specialty,
        visitType,
        date: preferredDate,
        timeSlot: preferredTime,
      });
    },
    [
      patientName,
      contactInfo,
      specialty,
      visitType,
      preferredDate,
      preferredTime,
    ],
  );

  const handleResetBooking = useCallback(() => {
    setConfirmation(null);
    setPatientName('');
    setContactInfo('');
  }, []);

  const modeLabel =
    travelMode === 'DRIVE'
      ? 'Driving'
      : travelMode === 'TRANSIT'
        ? 'Public Transit'
        : 'Walking';

  return (
    <div className="app-shell">
      <header data-testid="clinic-header" className="clinic-header">
        <div className="header-brand">
          <div className="brand-mark" aria-hidden="true">
            +
          </div>
          <div className="brand-text">
            <div className="brand-title-row">
              <h1 className="brand-title">
                {venue?.displayName ?? '450 Sutter Dental Studio'}
              </h1>
              {venue?.openNow === true && (
                <span className="status-pill status-pill--open">Open Now</span>
              )}
              {venue?.openNow === false && (
                <span className="status-pill status-pill--closed">Closed</span>
              )}
              {venue?.openNow === null && (
                <span className="status-pill status-pill--neutral">
                  SF Dental Care
                </span>
              )}
            </div>
            <div className="brand-meta">
              <span>
                <MapPin size={12} />
                {venue?.formattedAddress ?? '450 Sutter St, San Francisco, CA'}
              </span>
              {venue?.nationalPhoneNumber && (
                <span>
                  <Phone size={12} />
                  {venue.nationalPhoneNumber}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            data-testid="coverage-overlay-toggle"
            className={`header-btn ${showCoverageOverlay ? 'header-btn--active' : ''}`}
            onClick={handleToggleCoverage}
            aria-pressed={showCoverageOverlay}
          >
            <Layers size={15} />
            <span>Home-Visit Radius (3.5 km)</span>
          </button>

          <button
            type="button"
            data-testid="street-view-toggle"
            className={`header-btn ${viewMode !== 'map' ? 'header-btn--active' : ''}`}
            onClick={handleToggleStreetView}
            aria-pressed={viewMode !== 'map'}
          >
            <Compass size={15} />
            <span>
              {viewMode === 'map' ? 'Street View Entrance' : 'Close Street View'}
            </span>
          </button>

          <div className="view-segmented" role="group" aria-label="Map view mode">
            <button
              type="button"
              className={`seg-btn ${viewMode === 'map' ? 'seg-btn--active' : ''}`}
              onClick={() => setViewMode('map')}
            >
              Map
            </button>
            <button
              type="button"
              className={`seg-btn ${viewMode === 'split' ? 'seg-btn--active' : ''}`}
              onClick={() => setViewMode('split')}
            >
              Split
            </button>
            <button
              type="button"
              className={`seg-btn ${viewMode === 'streetview' ? 'seg-btn--active' : ''}`}
              onClick={() => setViewMode('streetview')}
            >
              Street View
            </button>
          </div>
        </div>
      </header>

      <main className="split-workspace">
        <aside className="sidebar-column">
          {/* Card 1: Live Clinic Storefront Details & Reviews */}
          <section
            ref={venueSectionRef}
            data-testid="venue-details-panel"
            className="panel-card"
          >
            <div className="panel-header">
              <div>
                <span className="eyebrow">Live Google Places Storefront</span>
                <h2 className="panel-title">
                  {venue?.displayName ?? 'San Francisco Multi-Specialty Clinic'}
                </h2>
              </div>
              {typeof venue?.rating === 'number' && (
                <div className="rating-badge" aria-label={`Rated ${venue.rating} stars`}>
                  <Star size={14} fill="currentColor" />
                  <span>{venue.rating.toFixed(1)}</span>
                  {typeof venue.userRatingCount === 'number' && (
                    <span className="rating-count">
                      ({venue.userRatingCount})
                    </span>
                  )}
                </div>
              )}
            </div>

            {!hasApiKey && (
              <div className="notice-box notice-box--warn">
                <strong>API Key Required:</strong> Add{' '}
                <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to{' '}
                <code>.env.local</code> to fetch live Google Places details,
                photos, reviews, and interactive map routes.
              </div>
            )}

            {venueLoading && (
              <div className="skeleton-stack" aria-busy="true">
                <div className="skeleton-bar skeleton-bar--wide" />
                <div className="skeleton-bar" />
                <div className="skeleton-photos">
                  <div className="skeleton-photo" />
                  <div className="skeleton-photo" />
                  <div className="skeleton-photo" />
                </div>
              </div>
            )}

            {venueError && !venueLoading && (
              <div className="notice-box notice-box--error">
                <strong>Live Places Unavailable:</strong> {venueError}
              </div>
            )}

            {venue && !venueLoading && (
              <>
                {venue.photos.length > 0 && (
                  <div className="photo-strip">
                    {venue.photos.slice(0, 4).map((photo, idx) => (
                      <div key={photo.name} className="photo-tile">
                        <img
                          src={photo.url}
                          alt={`${venue.displayName} photo ${idx + 1}`}
                          loading="lazy"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div className="venue-meta-list">
                  <div className="venue-meta-row">
                    <MapPin size={15} />
                    <span>{venue.formattedAddress}</span>
                  </div>
                  {venue.nationalPhoneNumber && (
                    <div className="venue-meta-row">
                      <Phone size={15} />
                      <span>{venue.nationalPhoneNumber}</span>
                    </div>
                  )}
                  {venue.websiteUri && (
                    <div className="venue-meta-row">
                      <Globe size={15} />
                      <a
                        href={venue.websiteUri}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Visit Clinic Website
                      </a>
                    </div>
                  )}
                </div>

                {venue.weekdayDescriptions.length > 0 && (
                  <div className="hours-box">
                    <button
                      type="button"
                      className="hours-toggle"
                      onClick={() => setHoursExpanded((prev) => !prev)}
                      aria-expanded={hoursExpanded}
                    >
                      <span className="hours-toggle-left">
                        <Clock size={14} />
                        <span>Weekly Opening Hours</span>
                      </span>
                      {hoursExpanded ? (
                        <ChevronUp size={15} />
                      ) : (
                        <ChevronDown size={15} />
                      )}
                    </button>
                    {hoursExpanded && (
                      <ul className="hours-list">
                        {venue.weekdayDescriptions.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <div className="attribution-row">
                  <span className="google-attr">Place data via Google Places</span>
                  {venue.googleMapsUri && (
                    <a
                      href={venue.googleMapsUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="maps-link"
                    >
                      View on Google Maps
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>

                <div className="reviews-block">
                  <h3 className="subhead">Patient & Visitor Reviews</h3>
                  <div
                    data-testid="venue-reviews-list"
                    className="reviews-list"
                  >
                    {venue.reviews.length === 0 ? (
                      <p className="muted-copy">
                        No recent public Google reviews returned for this query.
                      </p>
                    ) : (
                      venue.reviews.map((review, idx) => (
                        <article
                          key={`${review.authorName}-${idx}`}
                          className="review-card"
                        >
                          <div className="review-top">
                            <span className="review-author">
                              {review.authorName}
                            </span>
                            <span className="review-meta">
                              {typeof review.rating === 'number' && (
                                <span className="review-stars">
                                  ★ {review.rating.toFixed(1)}
                                </span>
                              )}
                              {review.relativePublishTimeDescription && (
                                <span>
                                  {review.relativePublishTimeDescription}
                                </span>
                              )}
                            </span>
                          </div>
                          {review.text && (
                            <p className="review-text">{review.text}</p>
                          )}
                        </article>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Card 2: Get Directions Planner */}
          <section className="panel-card">
            <div className="panel-header">
              <div>
                <span className="eyebrow">Routes API v2 Planner</span>
                <h2 className="panel-title">Get Directions to Clinic</h2>
              </div>
              <span
                className={`zone-chip ${withinHomeVisitRadius ? 'zone-chip--in' : 'zone-chip--out'}`}
              >
                {withinHomeVisitRadius
                  ? 'In 3.5 km Home-Visit Zone'
                  : 'Outside Home-Visit Zone'}
              </span>
            </div>

            <div className="field-group">
              <label className="field-label">Starting Address or Landmark</label>
              <div
                data-testid="origin-autocomplete-container"
                className="origin-autocomplete-wrap"
              >
                {hasApiKey ? (
                  <MapsErrorBoundary title="Places Autocomplete failed to load">
                    <MapsLibraryLoader
                      libraries={LIBRARIES}
                      fallback={
                        <div className="input-skeleton">
                          Loading San Francisco address autocomplete...
                        </div>
                      }
                    >
                      <OriginAutocomplete onOriginSelect={setOrigin} />
                    </MapsLibraryLoader>
                  </MapsErrorBoundary>
                ) : (
                  <div className="input-skeleton">
                    Default origin: {DEFAULT_ORIGIN.label}
                  </div>
                )}
              </div>
              <div className="origin-caption">
                Active origin: <strong>{origin.label}</strong>
              </div>
            </div>

            <div className="mode-pills" role="group" aria-label="Travel mode">
              <button
                type="button"
                data-testid="travel-mode-driving"
                className={`mode-pill ${travelMode === 'DRIVE' ? 'mode-pill--active' : ''}`}
                onClick={() => setTravelMode('DRIVE')}
                aria-pressed={travelMode === 'DRIVE'}
              >
                <Car size={15} />
                <span>Driving</span>
              </button>
              <button
                type="button"
                data-testid="travel-mode-transit"
                className={`mode-pill ${travelMode === 'TRANSIT' ? 'mode-pill--active' : ''}`}
                onClick={() => setTravelMode('TRANSIT')}
                aria-pressed={travelMode === 'TRANSIT'}
              >
                <Bus size={15} />
                <span>Transit</span>
              </button>
              <button
                type="button"
                data-testid="travel-mode-walking"
                className={`mode-pill ${travelMode === 'WALK' ? 'mode-pill--active' : ''}`}
                onClick={() => setTravelMode('WALK')}
                aria-pressed={travelMode === 'WALK'}
              >
                <Footprints size={15} />
                <span>Walking</span>
              </button>
            </div>

            <div data-testid="route-summary-card" className="route-summary-card">
              {routeLoading && (
                <div className="route-loading">
                  Computing live {modeLabel.toLowerCase()} route...
                </div>
              )}
              {!routeLoading && routeError && (
                <div className="route-error">{routeError}</div>
              )}
              {!routeLoading && !routeError && activeRoute && (
                <div className="route-metrics">
                  <div className="route-metric-main">
                    <span className="route-eta">{activeRoute.durationText}</span>
                    <span className="route-dist">
                      {activeRoute.distanceText}
                    </span>
                  </div>
                  <div className="route-metric-sub">
                    <span>{modeLabel} to 450 Sutter St</span>
                    <span>·</span>
                    <span>
                      {(originDistanceMeters / 1000).toFixed(2)} km straight-line
                    </span>
                  </div>
                </div>
              )}
              {!routeLoading && !routeError && !activeRoute && !hasApiKey && (
                <div className="route-loading">
                  Configure API key to calculate live travel time and polyline.
                </div>
              )}
            </div>
          </section>

          {/* Card 3: Appointment Booking Form */}
          <section className="panel-card">
            <div className="panel-header">
              <div>
                <span className="eyebrow">Patient Scheduling</span>
                <h2 className="panel-title">Book an Appointment</h2>
              </div>
              <CalendarCheck size={18} className="teal-icon" />
            </div>

            {confirmation ? (
              <div
                data-testid="booking-confirmation"
                className="booking-confirmation"
                role="status"
              >
                <div className="confirmation-head">
                  <CheckCircle2 size={20} />
                  <div>
                    <strong>Appointment Request Confirmed</strong>
                    <div className="ref-code">
                      Confirmation #{confirmation.referenceId}
                    </div>
                  </div>
                </div>
                <dl className="confirmation-details">
                  <div>
                    <dt>Patient</dt>
                    <dd>{confirmation.patientName}</dd>
                  </div>
                  <div>
                    <dt>Specialty</dt>
                    <dd>{confirmation.specialty}</dd>
                  </div>
                  <div>
                    <dt>Visit Type</dt>
                    <dd>
                      {confirmation.visitType === 'home-visit'
                        ? 'San Francisco Home Visit'
                        : 'In-Clinic (450 Sutter St)'}
                    </dd>
                  </div>
                  <div>
                    <dt>Preferred Slot</dt>
                    <dd>
                      {confirmation.date} at {confirmation.timeSlot}
                    </dd>
                  </div>
                </dl>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleResetBooking}
                >
                  Schedule Another Visit
                </button>
              </div>
            ) : (
              <form
                data-testid="booking-form"
                className="booking-form"
                onSubmit={handleBookingSubmit}
              >
                <div className="form-row">
                  <label className="field-group">
                    <span className="field-label">Full Name</span>
                    <input
                      type="text"
                      required
                      placeholder="Alex Rivera"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      className="text-input"
                    />
                  </label>
                  <label className="field-group">
                    <span className="field-label">Email or Phone</span>
                    <input
                      type="text"
                      required
                      placeholder="alex@example.com"
                      value={contactInfo}
                      onChange={(e) => setContactInfo(e.target.value)}
                      className="text-input"
                    />
                  </label>
                </div>

                <label className="field-group">
                  <span className="field-label">Dental Specialty</span>
                  <select
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    className="text-input"
                  >
                    {SPECIALTIES.map((spec) => (
                      <option key={spec} value={spec}>
                        {spec}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="field-group">
                  <span className="field-label">Visit Setting</span>
                  <div className="radio-grid">
                    <label
                      className={`radio-card ${visitType === 'in-clinic' ? 'radio-card--active' : ''}`}
                    >
                      <input
                        type="radio"
                        name="visitType"
                        value="in-clinic"
                        checked={visitType === 'in-clinic'}
                        onChange={() => setVisitType('in-clinic')}
                      />
                      <MapPin size={15} />
                      <span>In-Clinic (450 Sutter)</span>
                    </label>
                    <label
                      className={`radio-card ${visitType === 'home-visit' ? 'radio-card--active' : ''}`}
                    >
                      <input
                        type="radio"
                        name="visitType"
                        value="home-visit"
                        checked={visitType === 'home-visit'}
                        onChange={() => setVisitType('home-visit')}
                      />
                      <Home size={15} />
                      <span>Home Visit (3.5 km SF)</span>
                    </label>
                  </div>
                  {visitType === 'home-visit' && !withinHomeVisitRadius && (
                    <p className="field-hint field-hint--warn">
                      Your selected origin is outside the 3.5 km SF home-visit
                      zone; our coordinator will confirm coverage eligibility.
                    </p>
                  )}
                </div>

                <div className="form-row">
                  <label className="field-group">
                    <span className="field-label">Preferred Date</span>
                    <input
                      type="date"
                      required
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="text-input"
                    />
                  </label>
                  <label className="field-group">
                    <span className="field-label">Preferred Time</span>
                    <select
                      value={preferredTime}
                      onChange={(e) => setPreferredTime(e.target.value)}
                      className="text-input"
                    >
                      {TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="compliance-note">
                  <ShieldCheck size={14} />
                  <span>
                    Scheduling inquiry only — please do not submit medical
                    histories or HIPAA health records here.
                  </span>
                </div>

                <button type="submit" className="btn-primary">
                  Request Appointment
                </button>
              </form>
            )}
          </section>
        </aside>

        {/* Right Interactive Map & Street View Column */}
        {hasApiKey ? (
          <MapsErrorBoundary title="Google Map workspace failed to load">
            <MapsLibraryLoader
              libraries={LIBRARIES}
              fallback={
                <div
                  data-testid="map-container"
                  className="workspace-right map-skeleton-pane"
                >
                  <div className="map-skeleton-card">
                    Loading interactive San Francisco map & Street View...
                  </div>
                </div>
              }
            >
              <MapWorkspace
                venue={venue}
                origin={origin}
                activeRoute={activeRoute}
                showCoverageOverlay={showCoverageOverlay}
                viewMode={viewMode}
                onToggleCoverageOverlay={handleToggleCoverage}
                onFocusClinic={handleFocusClinic}
              />
            </MapsLibraryLoader>
          </MapsErrorBoundary>
        ) : (
          <div className="workspace-right">
            <div data-testid="map-container" className="map-pane map-pane--visible map-missing-key">
              <div className="maps-error-card">
                <h3>Google Maps API Key Not Configured</h3>
                <p>
                  Copy <code>.env.example</code> to <code>.env.local</code> and
                  set <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to launch the
                  interactive map, Street View entrance preview, and live routing.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
