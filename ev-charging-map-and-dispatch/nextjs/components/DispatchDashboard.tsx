'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MapsLibraryLoader,
  useMapsLibrary,
  type LibraryName,
} from '@googlemaps/react';
import {
  computeDispatchRoute,
  computeProviderEtaMatrix,
  reverseGeocodeLocation,
  searchNearbyProviders,
} from '@/lib/dispatch-client';
import { formatDistance, formatDuration } from '@/lib/polyline';
import type {
  CategoryFilter,
  ComputedRouteResult,
  RadiusKm,
  ServiceProvider,
} from '@/lib/types';
import { MapsErrorBoundary } from './MapsErrorBoundary';
import { ProviderMarkerItem } from './ProviderMarkerItem';

const SEATTLE_CENTER: google.maps.LatLngLiteral = {
  lat: 47.6062,
  lng: -122.3321,
};
const INITIAL_ZOOM = 12;
const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];
const AUTOCOMPLETE_REGION_CODES = ['us'];
const SEATTLE_LOCATION_BIAS: google.maps.CircleLiteral = {
  center: SEATTLE_CENTER,
  radius: 30000,
};
const REQUIRED_LIBRARIES: LibraryName[] = [
  'maps',
  'marker',
  'places',
  'routes',
  'geocoding',
  'core',
];

function extractLatLngFromPosition(
  pos:
    | google.maps.LatLng
    | google.maps.LatLngLiteral
    | google.maps.LatLngAltitude
    | google.maps.LatLngAltitudeLiteral
    | null
    | undefined,
): { lat: number; lng: number } | null {
  if (!pos) return null;
  const rawLat = (pos as { lat?: number | (() => number) }).lat;
  const rawLng = (pos as { lng?: number | (() => number) }).lng;
  const lat = typeof rawLat === 'function' ? rawLat.call(pos) : rawLat;
  const lng = typeof rawLng === 'function' ? rawLng.call(pos) : rawLng;
  if (typeof lat === 'number' && typeof lng === 'number') {
    return { lat, lng };
  }
  return null;
}

function buildInfoWindowContent(provider: ServiceProvider): HTMLElement {
  const container = document.createElement('div');
  container.className = 'iw-card';

  const badge = document.createElement('div');
  badge.className =
    provider.category === 'ev' ? 'iw-badge iw-badge-ev' : 'iw-badge iw-badge-repair';
  badge.textContent =
    provider.category === 'ev' ? 'EV Fast Charging' : 'Auto Repair & Roadside';
  container.appendChild(badge);

  const title = document.createElement('h3');
  title.className = 'iw-title';
  title.textContent = provider.name;
  container.appendChild(title);

  const meta = document.createElement('div');
  meta.className = 'iw-meta';
  const parts: string[] = [];
  if (provider.etaText) parts.push(`ETA ${provider.etaText}`);
  if (provider.distanceText) parts.push(provider.distanceText);
  if (provider.rating !== null) {
    parts.push(
      `★ ${provider.rating.toFixed(1)}${
        provider.userRatingCount ? ` (${provider.userRatingCount})` : ''
      }`,
    );
  }
  meta.textContent = parts.join(' • ') || provider.openStatusLabel;
  container.appendChild(meta);

  const statusLine = document.createElement('div');
  statusLine.className = 'iw-status';
  statusLine.textContent =
    provider.category === 'ev' && provider.evSummary?.maxKw
      ? `${provider.openStatusLabel} • Up to ${provider.evSummary.maxKw} kW`
      : provider.openStatusLabel;
  container.appendChild(statusLine);

  const addr = document.createElement('div');
  addr.className = 'iw-address';
  addr.textContent = provider.address;
  container.appendChild(addr);

  return container;
}

interface DispatchWorkspaceProps {
  hasApiKey: boolean;
}

function DispatchWorkspace({ hasApiKey }: DispatchWorkspaceProps) {
  const mapsLib = useMapsLibrary('maps');

  const mapRef = useRef<google.maps.MapElement>(null);
  const driverMarkerRef = useRef<google.maps.marker.AdvancedMarkerElement>(null);
  const providerMarkersRef = useRef<
    Map<string, google.maps.marker.AdvancedMarkerElement>
  >(new Map());
  const circleRef = useRef<google.maps.Circle | null>(null);
  const routePolylineRef = useRef<google.maps.Polyline | null>(null);
  const routeCasingRef = useRef<google.maps.Polyline | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  const [driverLat, setDriverLat] = useState<number>(SEATTLE_CENTER.lat);
  const [driverLng, setDriverLng] = useState<number>(SEATTLE_CENTER.lng);
  const [driverAddress, setDriverAddress] = useState<string>(
    'Downtown Seattle, WA (Locating street address...)',
  );
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [radiusKm, setRadiusKm] = useState<RadiusKm>(10);

  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [loadingProviders, setLoadingProviders] = useState<boolean>(false);
  const [providersError, setProvidersError] = useState<string | null>(null);

  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [activeRoute, setActiveRoute] = useState<ComputedRouteResult | null>(null);
  const [loadingRoute, setLoadingRoute] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [stepsExpanded, setStepsExpanded] = useState<boolean>(true);

  const driverPosition = useMemo(
    () => ({ lat: driverLat, lng: driverLng }),
    [driverLat, driverLng],
  );

  const selectedProvider = useMemo(
    () => providers.find((p) => p.id === selectedProviderId) ?? null,
    [providers, selectedProviderId],
  );

  const registerMarkerRef = useCallback(
    (id: string, el: google.maps.marker.AdvancedMarkerElement | null) => {
      if (el) {
        providerMarkersRef.current.set(id, el);
      } else {
        providerMarkersRef.current.delete(id);
      }
    },
    [],
  );

  const clearRouteOverlays = useCallback(() => {
    routePolylineRef.current?.setMap(null);
    routePolylineRef.current = null;
    routeCasingRef.current?.setMap(null);
    routeCasingRef.current = null;
    infoWindowRef.current?.close();
  }, []);

  const handleClearRoute = useCallback(() => {
    clearRouteOverlays();
    setSelectedProviderId(null);
    setActiveRoute(null);
    setRouteError(null);
  }, [clearRouteOverlays]);

  const updateDriverLocation = useCallback(
    (lat: number, lng: number, knownAddress?: string, panMap?: boolean) => {
      setDriverLat(lat);
      setDriverLng(lng);
      if (knownAddress) {
        setDriverAddress(knownAddress);
      } else {
        setDriverAddress(`${lat.toFixed(4)}, ${lng.toFixed(4)} (Resolving...)`);
      }
      setSelectedProviderId(null);
      setActiveRoute(null);
      setRouteError(null);
      clearRouteOverlays();

      const innerMap = mapRef.current?.innerMap;
      if (innerMap && panMap) {
        innerMap.panTo({ lat, lng });
      }
    },
    [clearRouteOverlays],
  );

  // Reverse-geocode driver location whenever primitive coordinates change
  useEffect(() => {
    if (!hasApiKey) return;
    const controller = new AbortController();
    let cancelled = false;

    reverseGeocodeLocation(driverLat, driverLng, controller.signal)
      .then((res) => {
        if (!cancelled && res.formattedAddress) {
          setDriverAddress(res.formattedAddress);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!cancelled) {
          setDriverAddress(`${driverLat.toFixed(4)}, ${driverLng.toFixed(4)} (Seattle, WA)`);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [hasApiKey, driverLat, driverLng]);

  // Discover nearby EV stations & auto repair providers + rank by Routes Matrix ETA
  useEffect(() => {
    if (!hasApiKey) return;
    const controller = new AbortController();
    let cancelled = false;

    setLoadingProviders(true);
    setProvidersError(null);

    const run = async () => {
      try {
        const nearby = await searchNearbyProviders(
          driverLat,
          driverLng,
          radiusKm * 1000,
          category,
          controller.signal,
        );
        if (cancelled) return;

        if (nearby.length === 0) {
          setProviders([]);
          setLoadingProviders(false);
          return;
        }

        try {
          const ranked = await computeProviderEtaMatrix(
            { lat: driverLat, lng: driverLng },
            nearby,
            controller.signal,
          );
          if (!cancelled) {
            setProviders(ranked);
          }
        } catch (matrixErr) {
          if (matrixErr instanceof DOMException && matrixErr.name === 'AbortError') {
            return;
          }
          // Still display discovered places even if matrix ETA fails
          if (!cancelled) {
            setProviders(nearby);
          }
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!cancelled) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Failed to load nearby charging stations and service providers.';
          setProvidersError(msg);
          setProviders([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingProviders(false);
        }
      }
    };

    void run();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [hasApiKey, driverLat, driverLng, radiusKm, category]);

  // Configure innerMap options and click-to-reposition listener once map is mounted
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    innerMap.setOptions({
      clickableIcons: false,
      streetViewControl: false,
      mapTypeControl: false,
      fullscreenControl: true,
    });

    if (!infoWindowRef.current) {
      infoWindowRef.current = new mapsLib.InfoWindow({
        maxWidth: 300,
      });
    }

    const clickListener = innerMap.addListener(
      'click',
      (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;
        updateDriverLocation(e.latLng.lat(), e.latLng.lng(), undefined, false);
      },
    );

    return () => {
      clickListener.remove();
      clearRouteOverlays();
      circleRef.current?.setMap(null);
      circleRef.current = null;
    };
  }, [mapsLib, updateDriverLocation, clearRouteOverlays]);

  // Render and update the 5km-15km proximity search ring
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    const center = { lat: driverLat, lng: driverLng };
    const radiusMeters = radiusKm * 1000;

    if (!circleRef.current) {
      circleRef.current = new mapsLib.Circle({
        map: innerMap,
        center,
        radius: radiusMeters,
        strokeColor: '#0ea5e9',
        strokeOpacity: 0.65,
        strokeWeight: 2,
        fillColor: '#0ea5e9',
        fillOpacity: 0.08,
        clickable: false,
      });
    } else {
      circleRef.current.setCenter(center);
      circleRef.current.setRadius(radiusMeters);
      if (!circleRef.current.getMap()) {
        circleRef.current.setMap(innerMap);
      }
    }
  }, [mapsLib, driverLat, driverLng, radiusKm]);

  // Draw active dispatch route polyline and fit bounds when activeRoute changes
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    routePolylineRef.current?.setMap(null);
    routePolylineRef.current = null;
    routeCasingRef.current?.setMap(null);
    routeCasingRef.current = null;

    if (!activeRoute || activeRoute.path.length === 0) return;

    const casing = new mapsLib.Polyline({
      map: innerMap,
      path: activeRoute.path,
      strokeColor: '#1e3a8a',
      strokeOpacity: 0.45,
      strokeWeight: 10,
      zIndex: 90,
    });

    const polyline = new mapsLib.Polyline({
      map: innerMap,
      path: activeRoute.path,
      strokeColor: '#2563eb',
      strokeOpacity: 0.96,
      strokeWeight: 6,
      zIndex: 100,
    });

    routeCasingRef.current = casing;
    routePolylineRef.current = polyline;

    const bounds = new google.maps.LatLngBounds();
    for (const pt of activeRoute.path) {
      bounds.extend(pt);
    }
    bounds.extend({ lat: driverLat, lng: driverLng });
    innerMap.fitBounds(bounds, { top: 64, right: 48, bottom: 48, left: 48 });
  }, [mapsLib, activeRoute, driverLat, driverLng]);

  const handleSelectProvider = useCallback(
    async (provider: ServiceProvider) => {
      setSelectedProviderId(provider.id);
      setLoadingRoute(true);
      setRouteError(null);
      setStepsExpanded(true);

      const innerMap = mapRef.current?.innerMap;
      const markerEl = providerMarkersRef.current.get(provider.id);
      if (innerMap && infoWindowRef.current && markerEl) {
        infoWindowRef.current.setContent(buildInfoWindowContent(provider));
        infoWindowRef.current.open({
          map: innerMap,
          anchor: markerEl,
        });
      }

      try {
        const route = await computeDispatchRoute(
          { lat: driverLat, lng: driverLng },
          provider.location,
        );
        setActiveRoute(route);
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : 'Unable to calculate dispatch route.';
        setRouteError(msg);
        setActiveRoute(null);
      } finally {
        setLoadingRoute(false);
      }
    },
    [driverLat, driverLng],
  );

  const handlePlaceSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      if (!event.placePrediction) return;
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'location', 'formattedAddress'],
        });
        if (place.location) {
          const lat = place.location.lat();
          const lng = place.location.lng();
          const label =
            place.formattedAddress ||
            place.displayName ||
            `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
          updateDriverLocation(lat, lng, label, true);
        }
      } catch (err) {
        console.error('Failed to resolve selected autocomplete place:', err);
      }
    },
    [updateDriverLocation],
  );

  const handleDriverDragEnd = useCallback(() => {
    const pos = extractLatLngFromPosition(driverMarkerRef.current?.position);
    if (!pos) return;
    updateDriverLocation(pos.lat, pos.lng, undefined, false);
  }, [updateDriverLocation]);

  const handleDriverPinClick = useCallback(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap || !infoWindowRef.current || !driverMarkerRef.current) return;
    const card = document.createElement('div');
    card.className = 'iw-card';
    const title = document.createElement('h3');
    title.className = 'iw-title';
    title.textContent = 'Driver Breakdown Location';
    const addr = document.createElement('div');
    addr.className = 'iw-address';
    addr.textContent = driverAddress;
    const hint = document.createElement('div');
    hint.className = 'iw-status';
    hint.textContent = 'Drag this pin or click map to reposition';
    card.appendChild(title);
    card.appendChild(addr);
    card.appendChild(hint);

    infoWindowRef.current.setContent(card);
    infoWindowRef.current.open({
      map: innerMap,
      anchor: driverMarkerRef.current,
    });
  }, [driverAddress]);

  const handleUseMapCenter = useCallback(() => {
    const center = mapRef.current?.innerMap?.getCenter();
    if (!center) return;
    updateDriverLocation(center.lat(), center.lng(), undefined, false);
  }, [updateDriverLocation]);

  const handleRouteTopProvider = useCallback(() => {
    const target = selectedProvider ?? providers[0];
    if (target) {
      void handleSelectProvider(target);
    }
  }, [selectedProvider, providers, handleSelectProvider]);

  const evCount = useMemo(
    () => providers.filter((p) => p.category === 'ev').length,
    [providers],
  );
  const repairCount = useMemo(
    () => providers.filter((p) => p.category === 'repair').length,
    [providers],
  );

  return (
    <div className="dispatch-shell">
      {/* Top Header Bar */}
      <header className="dispatch-header">
        <div className="brand-block">
          <span className="brand-logo" aria-hidden="true">
            ⚡
          </span>
          <div className="brand-text">
            <h1>Seattle EV &amp; Roadside Dispatch</h1>
            <p>Live charger availability &amp; ETA-ranked mechanics</p>
          </div>
        </div>

        <div id="autocomplete-container" className="autocomplete-wrap">
          <gmp-place-autocomplete
            placeholder="Search Seattle breakdown address..."
            locationBias={SEATTLE_LOCATION_BIAS}
            includedRegionCodes={AUTOCOMPLETE_REGION_CODES}
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            style={{ colorScheme: 'light' }}
            ongmp-select={handlePlaceSelect}
          />
        </div>

        <div className="driver-location-pill">
          <span className="pill-dot" aria-hidden="true" />
          <span
            id="driver-address-badge"
            className="driver-address-text"
            title={driverAddress}
          >
            {driverAddress}
          </span>
          <button
            id="use-map-center-btn"
            type="button"
            className="btn-ghost-sm"
            onClick={handleUseMapCenter}
            title="Move driver breakdown pin to current map center"
          >
            Use Map Center
          </button>
        </div>

        <div className="header-controls">
          <div className="segmented-group" role="group" aria-label="Service category filter">
            <button
              id="category-filter-all"
              type="button"
              className={`seg-btn ${category === 'all' ? 'seg-btn-active' : ''}`}
              onClick={() => setCategory('all')}
            >
              All
            </button>
            <button
              id="category-filter-ev"
              type="button"
              className={`seg-btn ${category === 'ev' ? 'seg-btn-active' : ''}`}
              onClick={() => setCategory('ev')}
            >
              EV Fast Charging
            </button>
            <button
              id="category-filter-repair"
              type="button"
              className={`seg-btn ${category === 'repair' ? 'seg-btn-active' : ''}`}
              onClick={() => setCategory('repair')}
            >
              Auto Repair
            </button>
          </div>

          <div
            id="radius-select"
            className="segmented-group"
            role="radiogroup"
            aria-label="Search radius"
          >
            {([5, 10, 15] as RadiusKm[]).map((km) => (
              <button
                key={km}
                id={`radius-${km}km`}
                type="button"
                role="radio"
                aria-checked={radiusKm === km}
                className={`seg-btn ${radiusKm === km ? 'seg-btn-active' : ''}`}
                onClick={() => setRadiusKm(km)}
              >
                {km} km
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="dispatch-workspace">
        {/* Left Dispatch Sidebar */}
        <aside className="dispatch-sidebar" aria-label="Nearby stations and providers">
          <div className="sidebar-summary-bar">
            <div className="summary-counts">
              <strong>{providers.length}</strong> nearby within{' '}
              <span>{radiusKm} km</span>
              <span className="summary-sub">
                ({evCount} EV • {repairCount} Repair)
              </span>
            </div>
            {providers.length > 0 && (
              <button
                id="dispatch-route-btn"
                type="button"
                className="btn-dispatch-quick"
                onClick={handleRouteTopProvider}
                disabled={loadingRoute}
              >
                {loadingRoute
                  ? 'Routing...'
                  : selectedProvider
                  ? 'Re-route Selected'
                  : 'Route Nearest'}
              </button>
            )}
          </div>

          {/* Active Route Summary & Turn-by-Turn Steps */}
          {(selectedProvider || activeRoute || loadingRoute || routeError) && (
            <section
              id="route-summary-panel"
              className="route-summary-panel"
              aria-live="polite"
            >
              <div className="route-summary-header">
                <div>
                  <span className="route-eyebrow">Active Dispatch Route</span>
                  <h2>{selectedProvider?.name ?? 'Selected Provider'}</h2>
                </div>
                <button
                  id="clear-route-btn"
                  type="button"
                  className="btn-clear-route"
                  onClick={handleClearRoute}
                >
                  Clear Route
                </button>
              </div>

              {loadingRoute && (
                <div className="route-loading">
                  Computing traffic-aware route via Routes API...
                </div>
              )}

              {routeError && (
                <div className="route-error" role="alert">
                  {routeError}
                </div>
              )}

              {activeRoute && !loadingRoute && (
                <>
                  <div className="route-metrics">
                    <div className="metric-chip">
                      <span className="metric-label">Drive ETA</span>
                      <span className="metric-value">{activeRoute.durationText}</span>
                    </div>
                    <div className="metric-chip">
                      <span className="metric-label">Distance</span>
                      <span className="metric-value">{activeRoute.distanceText}</span>
                    </div>
                    <div className="metric-chip">
                      <span className="metric-label">Steps</span>
                      <span className="metric-value">{activeRoute.steps.length}</span>
                    </div>
                  </div>

                  {activeRoute.steps.length > 0 && (
                    <div className="steps-accordion">
                      <button
                        type="button"
                        className="steps-toggle-btn"
                        onClick={() => setStepsExpanded((prev) => !prev)}
                        aria-expanded={stepsExpanded}
                      >
                        <span>Turn-by-Turn Directions</span>
                        <span>{stepsExpanded ? 'Hide ▲' : 'Show ▼'}</span>
                      </button>

                      {stepsExpanded && (
                        <ol id="turn-by-turn-steps" className="turn-by-turn-list">
                          {activeRoute.steps.map((step, idx) => (
                            <li key={`${idx}-${step.distanceMeters}`} className="step-item">
                              <span className="step-num">{idx + 1}</span>
                              <div className="step-body">
                                <div className="step-instruction">{step.instruction}</div>
                                <div className="step-meta">
                                  {formatDistance(step.distanceMeters)} •{' '}
                                  {formatDuration(step.durationSeconds)}
                                </div>
                              </div>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {/* Ranked Provider List */}
          <div id="provider-list" className="provider-list">
            {loadingProviders && (
              <div className="list-state-card">
                Searching Seattle chargers &amp; roadside mechanics and ranking by live
                driving ETA...
              </div>
            )}

            {!loadingProviders && providersError && (
              <div className="list-error-card" role="alert">
                <strong>Service Lookup Error:</strong> {providersError}
              </div>
            )}

            {!loadingProviders && !providersError && providers.length === 0 && (
              <div className="list-state-card">
                No matching stations or repair shops found within {radiusKm} km. Try
                expanding the radius to 15 km or dragging the driver pin.
              </div>
            )}

            {providers.map((provider, index) => {
              const isSelected = provider.id === selectedProviderId;
              const isEv = provider.category === 'ev';
              return (
                <article
                  key={provider.id}
                  id={`provider-card-${index}`}
                  className={`provider-card ${
                    isSelected ? 'provider-card-selected' : ''
                  }`}
                  onClick={() => void handleSelectProvider(provider)}
                >
                  <div className="card-top-row">
                    <span
                      className={`cat-badge ${
                        isEv ? 'cat-badge-ev' : 'cat-badge-repair'
                      }`}
                    >
                      {isEv ? '⚡ EV Fast Charging' : '🔧 Auto Repair'}
                    </span>
                    <div className="eta-badge-group">
                      {provider.etaText ? (
                        <span className="eta-pill">{provider.etaText}</span>
                      ) : null}
                      {provider.distanceText ? (
                        <span className="dist-pill">{provider.distanceText}</span>
                      ) : null}
                    </div>
                  </div>

                  <h3 className="provider-name">{provider.name}</h3>
                  <p className="provider-address">{provider.address}</p>

                  <div className="card-meta-row">
                    {provider.rating !== null ? (
                      <span className="rating-pill">
                        ★ {provider.rating.toFixed(1)}
                        {provider.userRatingCount !== null
                          ? ` (${provider.userRatingCount.toLocaleString()})`
                          : ''}
                      </span>
                    ) : (
                      <span className="rating-pill rating-muted">No rating</span>
                    )}

                    <span
                      className={`status-badge ${
                        provider.isOpenNow === true
                          ? 'status-open'
                          : provider.isOpenNow === false
                          ? 'status-closed'
                          : 'status-neutral'
                      }`}
                    >
                      {provider.openStatusLabel}
                    </span>

                    {isEv && provider.evSummary?.maxKw ? (
                      <span className="kw-badge">{provider.evSummary.maxKw} kW</span>
                    ) : null}
                  </div>

                  {isEv &&
                    provider.evSummary &&
                    provider.evSummary.connectors.length > 0 && (
                      <div className="connector-row">
                        {provider.evSummary.connectors.slice(0, 3).map((conn, cIdx) => (
                          <span key={`${conn.type}-${cIdx}`} className="connector-chip">
                            {conn.label}
                            {conn.maxChargeRateKw ? ` ${conn.maxChargeRateKw}kW` : ''}
                            {conn.availableCount !== null
                              ? ` (${conn.availableCount}/${conn.count})`
                              : ` ×${conn.count}`}
                          </span>
                        ))}
                      </div>
                    )}

                  <div className="card-actions">
                    <button
                      type="button"
                      className={`btn-route-here ${
                        isSelected ? 'btn-route-here-active' : ''
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleSelectProvider(provider);
                      }}
                    >
                      {isSelected ? 'Routed on Map' : 'Route Here'}
                    </button>

                    {provider.phoneNumber && (
                      <a
                        href={`tel:${provider.phoneNumber}`}
                        className="btn-link-secondary"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {provider.phoneNumber}
                      </a>
                    )}

                    {provider.googleMapsUri && (
                      <a
                        href={provider.googleMapsUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-link-secondary"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Google Maps ↗
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </aside>

        {/* Right Interactive Map Pane */}
        <section id="map-container" className="map-pane" aria-label="Seattle dispatch map">
          <gmp-map
            ref={mapRef}
            mapId="DEMO_MAP_ID"
            center={SEATTLE_CENTER}
            zoom={INITIAL_ZOOM}
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            style={{ width: '100%', height: '100%' }}
          >
            {/* Draggable Driver Breakdown Marker */}
            <gmp-advanced-marker
              ref={driverMarkerRef}
              position={driverPosition}
              title="Driver Breakdown Location (drag or click map to move)"
              gmpDraggable
              gmpClickable
              zIndex={220}
              ongmp-dragend={handleDriverDragEnd}
              ongmp-click={handleDriverPinClick}
              data-marker-role="driver"
            >
              <div className="driver-pin">
                <span className="driver-pin-pulse" aria-hidden="true" />
                <span className="driver-pin-core">YOU</span>
              </div>
            </gmp-advanced-marker>

            {/* Nearby EV Charging & Auto Repair Advanced Markers */}
            {providers.map((provider, index) => (
              <ProviderMarkerItem
                key={provider.id}
                provider={provider}
                index={index}
                isSelected={provider.id === selectedProviderId}
                onSelect={handleSelectProvider}
                registerMarkerRef={registerMarkerRef}
              />
            ))}
          </gmp-map>

          {/* Floating Map Legend */}
          <div className="map-legend" aria-label="Map legend">
            <span className="legend-item">
              <span className="legend-dot legend-driver" /> Driver Pin (Drag or Click Map)
            </span>
            <span className="legend-item">
              <span className="legend-dot legend-ev" /> EV Fast Charger
            </span>
            <span className="legend-item">
              <span className="legend-dot legend-repair" /> Auto Repair
            </span>
          </div>
        </section>
      </main>
    </div>
  );
}

function DashboardLoadingFallback() {
  return (
    <div className="dispatch-shell">
      <header className="dispatch-header">
        <div className="brand-block">
          <span className="brand-logo" aria-hidden="true">
            ⚡
          </span>
          <div className="brand-text">
            <h1>Seattle EV &amp; Roadside Dispatch</h1>
            <p>Initializing Google Maps Platform...</p>
          </div>
        </div>
      </header>
      <main className="dispatch-workspace">
        <aside className="dispatch-sidebar">
          <div className="list-state-card">Loading Seattle dispatch workspace...</div>
        </aside>
        <section id="map-container" className="map-pane map-loading-pane">
          <div className="map-loading-box">Loading interactive Seattle map...</div>
        </section>
      </main>
    </div>
  );
}

export function DispatchDashboard({ hasApiKey }: { hasApiKey: boolean }) {
  if (!hasApiKey) {
    return (
      <div className="dispatch-shell">
        <header className="dispatch-header">
          <div className="brand-block">
            <span className="brand-logo" aria-hidden="true">
              ⚡
            </span>
            <div className="brand-text">
              <h1>Seattle EV &amp; Roadside Dispatch</h1>
              <p>API Key Required</p>
            </div>
          </div>
          <div id="autocomplete-container" className="autocomplete-wrap">
            <input
              type="text"
              disabled
              placeholder="Configure NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env.local"
              className="autocomplete-placeholder-input"
            />
          </div>
          <div className="driver-location-pill">
            <span id="driver-address-badge" className="driver-address-text">
              Downtown Seattle, WA (47.6062, -122.3321)
            </span>
            <button id="use-map-center-btn" type="button" className="btn-ghost-sm" disabled>
              Use Map Center
            </button>
          </div>
        </header>
        <main className="dispatch-workspace">
          <aside className="dispatch-sidebar">
            <div id="provider-list" className="provider-list">
              <div className="list-error-card" role="alert">
                <strong>Missing Google Maps API Key:</strong> Copy{' '}
                <code>.env.example</code> to <code>.env.local</code> and set{' '}
                <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to load live Seattle EV
                chargers, auto repair shops, and driving ETAs.
              </div>
            </div>
          </aside>
          <section id="map-container" className="map-pane map-loading-pane">
            <div className="maps-error-card">
              <h2>Google Maps API Key Not Configured</h2>
              <p>
                Add <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to{' '}
                <code>.env.local</code> and restart the Next.js server.
              </p>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <MapsErrorBoundary>
      <MapsLibraryLoader
        libraries={REQUIRED_LIBRARIES}
        fallback={<DashboardLoadingFallback />}
      >
        <DispatchWorkspace hasApiKey={hasApiKey} />
      </MapsLibraryLoader>
    </MapsErrorBoundary>
  );
}
