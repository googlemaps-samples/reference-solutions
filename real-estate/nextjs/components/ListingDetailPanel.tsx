'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import { Car, Compass, MapPin, Navigation, School, ShoppingBag, Train } from 'lucide-react';
import { formatCurrency, formatDistance } from '@/data/listings';
import type {
  AmenityCategory,
  CommuteResult,
  LatLngLiteral,
  NearbyAmenity,
  PlaceSearchResult,
  PropertyListing,
} from '@/types/real-estate';

const REGION_CODES = ['us'];
const SF_LOCATION_BIAS: google.maps.CircleLiteral = {
  center: { lat: 37.7749, lng: -122.4194 },
  radius: 25000,
};
const AUTOCOMPLETE_STYLE = { colorScheme: 'light' as const };
const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];

const WORKPLACE_PRESETS = [
  'Salesforce Tower, San Francisco, CA',
  'UCSF Mission Bay, San Francisco, CA',
  'Ferry Building, San Francisco, CA',
];

function StreetViewPreview({ listing }: { listing: PropertyListing }) {
  const streetViewLib = useMapsLibrary('streetView');
  const containerRef = useRef<HTMLDivElement>(null);
  const panoramaRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !streetViewLib) return;

    let cancelled = false;
    setStatusMessage(null);

    const svService = new streetViewLib.StreetViewService();
    const target = { lat: listing.lat, lng: listing.lng };

    svService
      .getPanorama({ location: target, radius: 150 })
      .then((result) => {
        if (cancelled || !containerRef.current) return;
        const panoLocation = result.data.location?.latLng ?? target;
        if (!panoramaRef.current) {
          panoramaRef.current = new streetViewLib.StreetViewPanorama(containerRef.current, {
            position: panoLocation,
            pov: { heading: 165, pitch: 4 },
            zoom: 1,
            addressControl: false,
            linksControl: true,
            panControl: true,
            enableCloseButton: false,
            fullscreenControl: true,
            motionTracking: false,
          });
        } else {
          panoramaRef.current.setPosition(panoLocation);
          panoramaRef.current.setPov({ heading: 165, pitch: 4 });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatusMessage('Street View imagery is unavailable for this parcel coordinate.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [listing.id, listing.lat, listing.lng, streetViewLib]);

  useEffect(() => {
    return () => {
      if (panoramaRef.current) {
        panoramaRef.current.setVisible(false);
        panoramaRef.current = null;
      }
    };
  }, []);

  return (
    <div id="street-view-container" data-testid="street-view-container" className="street-view-box">
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '100%',
          display: statusMessage ? 'none' : 'block',
        }}
      />
      {statusMessage && (
        <div className="street-view-fallback">
          <Compass size={22} />
          <span>{statusMessage}</span>
        </div>
      )}
    </div>
  );
}

interface ListingDetailPanelProps {
  listing: PropertyListing;
  mapsReady: boolean;
  hasApiKey: boolean;
  commuteResult: CommuteResult | null;
  onCommuteComputed: (result: CommuteResult | null) => void;
}

export function ListingDetailPanel({
  listing,
  mapsReady,
  hasApiKey,
  commuteResult,
  onCommuteComputed,
}: ListingDetailPanelProps) {
  const [activeCategory, setActiveCategory] = useState<AmenityCategory>('all');
  const [amenities, setAmenities] = useState<NearbyAmenity[]>([]);
  const [amenitiesLoading, setAmenitiesLoading] = useState(false);
  const [amenitiesError, setAmenitiesError] = useState<string | null>(null);
  const amenitiesCacheRef = useRef<Map<string, NearbyAmenity[]>>(new Map());

  const workplaceAutocompleteRef = useRef<google.maps.places.PlaceAutocompleteElement>(null);
  const [fallbackWorkplaceInput, setFallbackWorkplaceInput] = useState('');
  const [selectedWorkplace, setSelectedWorkplace] = useState<{
    address: string;
    location: LatLngLiteral;
  } | null>(null);
  const [commuteLoading, setCommuteLoading] = useState(false);
  const [commuteError, setCommuteError] = useState<string | null>(null);

  // Fetch nearby schools, groceries, and transit within 5km when listing or category changes
  useEffect(() => {
    if (!hasApiKey) {
      setAmenities([]);
      setAmenitiesError(
        'Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env.local to discover live 5km schools, groceries, and transit.'
      );
      return;
    }

    const cacheKey = `${listing.id}:${activeCategory}`;
    const cached = amenitiesCacheRef.current.get(cacheKey);
    if (cached) {
      setAmenities(cached);
      setAmenitiesError(null);
      setAmenitiesLoading(false);
      return;
    }

    const controller = new AbortController();
    setAmenitiesLoading(true);
    setAmenitiesError(null);

    fetch('/api/places/nearby', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lat: listing.lat,
        lng: listing.lng,
        radiusMeters: 5000,
        category: activeCategory,
      }),
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = (await res.json()) as { places?: NearbyAmenity[]; error?: string };
        if (!res.ok) {
          throw new Error(data.error || `Nearby amenities lookup failed (${res.status})`);
        }
        const places = data.places ?? [];
        amenitiesCacheRef.current.set(cacheKey, places);
        setAmenities(places);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setAmenitiesError(
          err instanceof Error ? err.message : 'Unable to fetch nearby amenities.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setAmenitiesLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [listing.id, listing.lat, listing.lng, activeCategory, hasApiKey]);

  const runCommuteCalculation = useCallback(
    async (destinationAddress: string, destinationLocation: LatLngLiteral) => {
      setCommuteLoading(true);
      setCommuteError(null);

      try {
        const origin: LatLngLiteral = { lat: listing.lat, lng: listing.lng };
        const [matrixRes, routeRes] = await Promise.all([
          fetch('/api/routes/matrix', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ origin, destination: destinationLocation }),
          }),
          fetch('/api/routes/compute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              origin,
              destination: destinationLocation,
              travelMode: 'DRIVE',
            }),
          }),
        ]);

        const matrixJson = (await matrixRes.json()) as {
          drive?: CommuteResult['drive'];
          transit?: CommuteResult['transit'];
          error?: string;
        };
        if (!matrixRes.ok) {
          throw new Error(matrixJson.error || `Route matrix failed (${matrixRes.status})`);
        }

        let encodedPolyline: string | null = null;
        if (routeRes.ok) {
          const routeJson = (await routeRes.json()) as {
            route?: { encodedPolyline?: string | null } | null;
          };
          encodedPolyline = routeJson.route?.encodedPolyline ?? null;
        }

        onCommuteComputed({
          originId: listing.id,
          destinationAddress,
          destinationLocation,
          drive: matrixJson.drive ?? null,
          transit: matrixJson.transit ?? null,
          encodedPolyline,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Commute calculation failed.';
        setCommuteError(message);
      } finally {
        setCommuteLoading(false);
      }
    },
    [listing.id, listing.lat, listing.lng, onCommuteComputed]
  );

  // Recompute commute automatically when user switches selected property while a workplace is active
  useEffect(() => {
    if (selectedWorkplace && hasApiKey) {
      void runCommuteCalculation(selectedWorkplace.address, selectedWorkplace.location);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listing.id]);

  const handleWorkplaceSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select']
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        if (!place.location) return;
        const destAddress =
          place.formattedAddress || place.displayName || 'Selected Workplace';
        const destLoc = {
          lat: place.location.lat(),
          lng: place.location.lng(),
        };
        setSelectedWorkplace({ address: destAddress, location: destLoc });
        await runCommuteCalculation(destAddress, destLoc);
      } catch {
        // Ignore transient selection cancellation
      }
    },
    [runCommuteCalculation]
  );

  const resolveAndComputeFromQuery = useCallback(
    async (rawQuery: string) => {
      if (!hasApiKey) {
        setCommuteError('Configure NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to compute live commutes.');
        return;
      }

      const trimmed = rawQuery.trim();
      if (!trimmed) {
        setCommuteError('Enter a workplace address or pick one of the SF presets below.');
        return;
      }

      if (selectedWorkplace && selectedWorkplace.address === trimmed) {
        await runCommuteCalculation(selectedWorkplace.address, selectedWorkplace.location);
        return;
      }

      setCommuteLoading(true);
      setCommuteError(null);
      try {
        const searchRes = await fetch('/api/places/search-text', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ textQuery: trimmed, maxResultCount: 1 }),
        });
        const searchData = (await searchRes.json()) as {
          places?: PlaceSearchResult[];
          error?: string;
        };
        if (!searchRes.ok) {
          throw new Error(searchData.error || 'Workplace lookup failed.');
        }
        const first = searchData.places?.[0];
        if (!first) {
          throw new Error(`No workplace match found for "${trimmed}".`);
        }

        const resolvedAddress = first.formattedAddress || first.displayName;
        setSelectedWorkplace({ address: resolvedAddress, location: first.location });
        if (workplaceAutocompleteRef.current) {
          workplaceAutocompleteRef.current.value = resolvedAddress;
        } else {
          setFallbackWorkplaceInput(resolvedAddress);
        }
        await runCommuteCalculation(resolvedAddress, first.location);
      } catch (err) {
        setCommuteError(
          err instanceof Error ? err.message : 'Unable to resolve workplace address.'
        );
        setCommuteLoading(false);
      }
    },
    [hasApiKey, runCommuteCalculation, selectedWorkplace]
  );

  const handleCalculateClick = useCallback(() => {
    const typed = mapsReady
      ? workplaceAutocompleteRef.current?.value ?? ''
      : fallbackWorkplaceInput;
    if (typed.trim()) {
      void resolveAndComputeFromQuery(typed);
    } else if (selectedWorkplace) {
      void runCommuteCalculation(selectedWorkplace.address, selectedWorkplace.location);
    } else {
      void resolveAndComputeFromQuery(WORKPLACE_PRESETS[0]);
    }
  }, [
    fallbackWorkplaceInput,
    mapsReady,
    resolveAndComputeFromQuery,
    runCommuteCalculation,
    selectedWorkplace,
  ]);

  const handlePresetClick = useCallback(
    (preset: string) => {
      if (workplaceAutocompleteRef.current) {
        workplaceAutocompleteRef.current.value = preset;
      } else {
        setFallbackWorkplaceInput(preset);
      }
      void resolveAndComputeFromQuery(preset);
    },
    [resolveAndComputeFromQuery]
  );

  const pricePerSqft = Math.round(listing.price / listing.sqft);

  return (
    <section
      id="listing-detail-panel"
      data-testid="listing-detail-panel"
      className="listing-detail-panel"
    >
      {/* Parcel & Property Header */}
      <div className="detail-header">
        <div className="detail-title-row">
          <div className="detail-price">{formatCurrency(listing.price)}</div>
          <span className="property-neighborhood-chip">
            {listing.neighborhood} · ${pricePerSqft}/sqft
          </span>
        </div>
        <div className="detail-subtitle">{listing.title}</div>
        <div className="detail-address">
          {listing.address}, {listing.city}, {listing.state} {listing.zip}
        </div>

        <div className="parcel-meta-grid">
          <div className="parcel-meta-item">
            <div className="parcel-meta-label">Assessor Parcel (APN)</div>
            <div className="parcel-meta-value">{listing.apn}</div>
          </div>
          <div className="parcel-meta-item">
            <div className="parcel-meta-label">Lot Size</div>
            <div className="parcel-meta-value">{listing.lotSqFt.toLocaleString()} sq ft</div>
          </div>
          <div className="parcel-meta-item">
            <div className="parcel-meta-label">Zoning / Type</div>
            <div className="parcel-meta-value">
              {listing.zoning} · {listing.propertyType}
            </div>
          </div>
          <div className="parcel-meta-item">
            <div className="parcel-meta-label">Built / Interior</div>
            <div className="parcel-meta-value">
              {listing.yearBuilt} · {listing.sqft.toLocaleString()} sq ft
            </div>
          </div>
        </div>
      </div>

      <p className="detail-description">{listing.description}</p>

      {/* Embedded Street View Preview */}
      <div className="panel-card">
        <div className="panel-card-title">
          <span className="panel-card-title-left">
            <Compass size={15} color="#0f766e" />
            Street View Neighborhood Preview
          </span>
          <span className="status-note">Live Panorama</span>
        </div>

        {mapsReady ? (
          <StreetViewPreview listing={listing} />
        ) : (
          <div
            id="street-view-container"
            data-testid="street-view-container"
            className="street-view-box"
          >
            <div className="street-view-fallback">
              <Compass size={22} />
              <span>
                Add <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to preview Street View at{' '}
                {listing.address}.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 5km Nearby Schools / Groceries / Transit */}
      <div
        id="nearby-amenities-panel"
        data-testid="nearby-amenities-panel"
        className="panel-card"
      >
        <div className="panel-card-title">
          <span className="panel-card-title-left">
            <MapPin size={15} color="#1d4ed8" />
            Nearby Amenities (5 km)
          </span>
          <span className="status-note">Places API (New)</span>
        </div>

        <div className="amenity-tabs" role="tablist" aria-label="Nearby amenity categories">
          <button
            id="amenity-tab-all"
            data-testid="amenity-tab-all"
            type="button"
            role="tab"
            aria-selected={activeCategory === 'all'}
            className={`amenity-tab${activeCategory === 'all' ? ' is-active' : ''}`}
            onClick={() => setActiveCategory('all')}
          >
            All
          </button>
          <button
            id="amenity-tab-schools"
            data-testid="amenity-tab-schools"
            type="button"
            role="tab"
            aria-selected={activeCategory === 'schools'}
            className={`amenity-tab${activeCategory === 'schools' ? ' is-active' : ''}`}
            onClick={() => setActiveCategory('schools')}
          >
            Schools
          </button>
          <button
            id="amenity-tab-groceries"
            data-testid="amenity-tab-groceries"
            type="button"
            role="tab"
            aria-selected={activeCategory === 'groceries'}
            className={`amenity-tab${activeCategory === 'groceries' ? ' is-active' : ''}`}
            onClick={() => setActiveCategory('groceries')}
          >
            Groceries
          </button>
          <button
            id="amenity-tab-transit"
            data-testid="amenity-tab-transit"
            type="button"
            role="tab"
            aria-selected={activeCategory === 'transit'}
            className={`amenity-tab${activeCategory === 'transit' ? ' is-active' : ''}`}
            onClick={() => setActiveCategory('transit')}
          >
            Transit
          </button>
        </div>

        {amenitiesError && <div className="error-note">{amenitiesError}</div>}

        <div
          id="nearby-amenities-list"
          data-testid="nearby-amenities-list"
          className="amenities-list"
        >
          {amenitiesLoading ? (
            <div className="status-note">Discovering nearby places within 5 km...</div>
          ) : amenities.length === 0 && !amenitiesError ? (
            <div className="status-note">No matching nearby places found within 5 km.</div>
          ) : (
            amenities.map((item) => (
              <div key={item.id} className="amenity-item">
                <div>
                  <div className="amenity-name">
                    {item.category === 'schools' && (
                      <School size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                    )}
                    {item.category === 'groceries' && (
                      <ShoppingBag
                        size={13}
                        style={{ verticalAlign: 'middle', marginRight: 5 }}
                      />
                    )}
                    {item.category === 'transit' && (
                      <Train size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                    )}
                    {item.name}
                  </div>
                  <div className="amenity-meta">{item.formattedAddress || item.primaryType}</div>
                </div>
                <div className="amenity-right">
                  <div className="amenity-distance">{formatDistance(item.distanceMeters)}</div>
                  {typeof item.rating === 'number' && (
                    <div className="amenity-rating">
                      ★ {item.rating.toFixed(1)}
                      {item.userRatingCount ? ` (${item.userRatingCount})` : ''}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Workplace Commute Time Calculator */}
      <div
        id="commute-calculator-panel"
        data-testid="commute-calculator-panel"
        className="panel-card"
      >
        <div className="panel-card-title">
          <span className="panel-card-title-left">
            <Navigation size={15} color="#1d4ed8" />
            Workplace Commute Time Calculator
          </span>
          <span className="status-note">Routes API Matrix</span>
        </div>

        <div className="commute-form">
          {mapsReady ? (
            <gmp-place-autocomplete
              ref={workplaceAutocompleteRef}
              id="workplace-input"
              data-testid="workplace-input"
              placeholder="Enter workplace (e.g. Salesforce Tower)..."
              includedRegionCodes={REGION_CODES}
              locationBias={SF_LOCATION_BIAS}
              internalUsageAttributionIds={ATTRIBUTION_IDS}
              style={AUTOCOMPLETE_STYLE}
              ongmp-select={handleWorkplaceSelect}
            />
          ) : (
            <input
              id="workplace-input"
              data-testid="workplace-input"
              className="fallback-input"
              type="text"
              value={fallbackWorkplaceInput}
              onChange={(e) => setFallbackWorkplaceInput(e.target.value)}
              placeholder="Enter workplace (e.g. Salesforce Tower)..."
              aria-label="Workplace address"
            />
          )}

          <div className="preset-chips">
            {WORKPLACE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className="preset-chip"
                onClick={() => handlePresetClick(preset)}
              >
                {preset.split(',')[0]}
              </button>
            ))}
          </div>

          <button
            id="calculate-commute-btn"
            data-testid="calculate-commute-btn"
            type="button"
            className="primary-btn"
            disabled={commuteLoading}
            onClick={handleCalculateClick}
          >
            {commuteLoading ? 'Calculating Driving & Transit ETAs...' : 'Calculate Commute'}
          </button>
        </div>

        {commuteError && <div className="error-note">{commuteError}</div>}

        <div className="commute-etas-grid">
          <div id="commute-drive-eta" data-testid="commute-drive-eta" className="commute-eta-card">
            <div className="commute-eta-label">
              <Car size={13} /> Driving
            </div>
            <div className="commute-eta-value">
              {commuteResult?.drive ? commuteResult.drive.durationText : '—'}
            </div>
            <div className="commute-eta-sub">
              {commuteResult?.drive
                ? `${commuteResult.drive.distanceText} · Traffic-aware`
                : 'Select workplace to compute'}
            </div>
          </div>

          <div
            id="commute-transit-eta"
            data-testid="commute-transit-eta"
            className="commute-eta-card"
          >
            <div className="commute-eta-label">
              <Train size={13} /> Public Transit
            </div>
            <div className="commute-eta-value">
              {commuteResult?.transit ? commuteResult.transit.durationText : '—'}
            </div>
            <div className="commute-eta-sub">
              {commuteResult?.transit
                ? `${commuteResult.transit.distanceText} · Muni / BART`
                : 'Select workplace to compute'}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
