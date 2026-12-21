'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BedDouble,
  Clock,
  Compass,
  ExternalLink,
  Eye,
  Landmark,
  MapPin,
  Plus,
  Route as RouteIcon,
  Sparkles,
  Star,
  Trash2,
  Utensils,
} from 'lucide-react';
import {
  DAY_CONFIG,
  DESTINATION_PRESETS,
  INITIAL_CENTER,
  formatDistance,
  formatDuration,
  formatPriceLevel,
  getTodayHoursLabel,
} from '@/lib/constants';
import {
  computeItineraryRoute,
  fetchDestinationTimeZone,
  fetchDiscoveryPlaces,
} from '@/lib/maps-client';
import type {
  ComputedRouteSummary,
  DiscoveryCategory,
  LatLngLiteral,
  PlaceItem,
  TimeZoneData,
  TravelMode,
  TripDay,
} from '@/lib/types';
import { DestinationSearchBar } from './DestinationSearchBar';
import {
  MapAndStreetViewWorkspace,
  type LoadedMapsLibs,
} from './MapAndStreetViewWorkspace';
import { TimeZoneHub } from './TimeZoneHub';

interface TripPlannerAppProps {
  hasApiKey: boolean;
}

const EMPTY_DISCOVERY: Record<DiscoveryCategory, PlaceItem[]> = {
  attractions: [],
  restaurants: [],
  hotels: [],
};

function dedupeById(items: Array<PlaceItem | undefined>): PlaceItem[] {
  const seen = new Set<string>();
  const out: PlaceItem[] = [];
  for (const item of items) {
    if (item && !seen.has(item.id)) {
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}

export function TripPlannerApp({ hasApiKey }: TripPlannerAppProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>('tokyo');
  const [destinationName, setDestinationName] = useState<string>('Tokyo');
  const [destinationCenter, setDestinationCenter] = useState<LatLngLiteral>(INITIAL_CENTER);
  const [destinationPlaceId, setDestinationPlaceId] = useState<string | undefined>(undefined);

  const [timeZone, setTimeZone] = useState<TimeZoneData | null>(null);
  const [tzLoading, setTzLoading] = useState<boolean>(false);

  const [activeCategory, setActiveCategory] = useState<DiscoveryCategory>('attractions');
  const [discoveryByCat, setDiscoveryByCat] =
    useState<Record<DiscoveryCategory, PlaceItem[]>>(EMPTY_DISCOVERY);
  const [discoveryLoading, setDiscoveryLoading] = useState<boolean>(true);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [expandedHoursIds, setExpandedHoursIds] = useState<Record<string, boolean>>({});

  const [activeDay, setActiveDay] = useState<TripDay>(1);
  const [day1Stops, setDay1Stops] = useState<PlaceItem[]>([]);
  const [day2Stops, setDay2Stops] = useState<PlaceItem[]>([]);
  const [travelMode, setTravelMode] = useState<TravelMode>('DRIVE');

  const [selectedPlace, setSelectedPlace] = useState<PlaceItem | null>(null);
  const [activeRoute, setActiveRoute] = useState<ComputedRouteSummary | null>(null);
  const [routeLoading, setRouteLoading] = useState<boolean>(false);
  const [routeStatusMsg, setRouteStatusMsg] = useState<string | null>(null);
  const [optimizing, setOptimizing] = useState<boolean>(false);

  const libsRef = useRef<LoadedMapsLibs | null>(null);
  const [libsReadyCount, setLibsReadyCount] = useState(0);

  const handleLibsReady = useCallback((libs: LoadedMapsLibs) => {
    libsRef.current = libs;
    setLibsReadyCount((c) => c + 1);
  }, []);

  const activeStops = activeDay === 1 ? day1Stops : day2Stops;
  const discoveryList = discoveryByCat[activeCategory];

  // Load destination Time Zone + live Attractions, Restaurants, and Hotels from Places API (New)
  const destLoadKey = `${destinationName}|${destinationCenter.lat.toFixed(4)},${destinationCenter.lng.toFixed(4)}|${libsReadyCount > 0 ? 'sdk' : 'rest'}`;
  const lastSeededDestRef = useRef<string>('');

  useEffect(() => {
    let cancelled = false;
    const baseKey = `${destinationName}|${destinationCenter.lat.toFixed(4)},${destinationCenter.lng.toFixed(4)}`;

    const loadDestinationData = async () => {
      setDiscoveryLoading(true);
      setDiscoveryError(null);
      setTzLoading(true);

      const placesLib = libsRef.current?.placesLib;

      const [tzData, attrRes, restRes, hotelRes] = await Promise.all([
        fetchDestinationTimeZone({
          center: destinationCenter,
          placeId: destinationPlaceId,
          placesLib,
        }),
        fetchDiscoveryPlaces({
          destinationName,
          center: destinationCenter,
          category: 'attractions',
          placesLib,
        }),
        fetchDiscoveryPlaces({
          destinationName,
          center: destinationCenter,
          category: 'restaurants',
          placesLib,
        }),
        fetchDiscoveryPlaces({
          destinationName,
          center: destinationCenter,
          category: 'hotels',
          preferNearby: true,
          placesLib,
        }),
      ]);

      if (cancelled) return;

      if (tzData) {
        setTimeZone(tzData);
      }
      setTzLoading(false);

      const attractions = attrRes.places;
      const restaurants = restRes.places;
      const hotels = hotelRes.places;

      setDiscoveryByCat({
        attractions,
        restaurants,
        hotels,
      });

      const anyLoaded = attractions.length > 0 || restaurants.length > 0 || hotels.length > 0;
      if (!anyLoaded) {
        setDiscoveryError(
          attrRes.error ||
            restRes.error ||
            hotelRes.error ||
            'No live places returned. Verify API key configuration.',
        );
      } else {
        setDiscoveryError(null);
      }

      // Auto-seed Day 1 and Day 2 from live Places API (New) responses when destination changes
      if (anyLoaded && lastSeededDestRef.current !== baseKey) {
        lastSeededDestRef.current = baseKey;
        const seededDay1 = dedupeById([attractions[0], restaurants[0], attractions[1]]);
        const seededDay2 = dedupeById([attractions[2], hotels[0], restaurants[1]]);
        setDay1Stops(seededDay1);
        setDay2Stops(seededDay2);
        setSelectedPlace(seededDay1[0] || attractions[0] || hotels[0] || restaurants[0] || null);
      }

      setDiscoveryLoading(false);
    };

    void loadDestinationData();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destLoadKey]);

  // Compute route whenever active day stops or travelMode changes
  const activeStopsKey = activeStops.map((s) => s.id).join('|');
  const routeEffectKey = `${activeDay}|${travelMode}|${activeStopsKey}|${libsReadyCount > 0 ? 'sdk' : 'rest'}`;

  useEffect(() => {
    if (activeStops.length < 2) {
      setActiveRoute(null);
      setRouteStatusMsg(null);
      return;
    }

    let cancelled = false;
    const runRoute = async () => {
      setRouteLoading(true);
      const { route, error } = await computeItineraryRoute({
        stops: activeStops,
        travelMode,
        optimizeWaypointOrder: false,
        geometryLib: libsRef.current?.geometryLib,
        routesLib: libsRef.current?.routesLib,
      });

      if (cancelled) return;
      setActiveRoute(route);
      if (error && !route) {
        setRouteStatusMsg(error);
      }
      setRouteLoading(false);
    };

    void runRoute();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeEffectKey]);

  const handlePresetChange = useCallback((presetId: string) => {
    const preset = DESTINATION_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    setDestinationName(preset.searchLabel);
    setDestinationCenter(preset.center);
    setDestinationPlaceId(undefined);
    setRouteStatusMsg(null);
  }, []);

  const handleAutocompleteSelect = useCallback((place: PlaceItem) => {
    setSelectedPresetId('custom');
    setDestinationName(place.name);
    setDestinationCenter(place.location);
    setDestinationPlaceId(place.id);
    setSelectedPlace(place);
    setRouteStatusMsg(null);
  }, []);

  const handleAddStopToDay = useCallback(
    (place: PlaceItem, day: TripDay) => {
      const setter = day === 1 ? setDay1Stops : setDay2Stops;
      setter((prev) => {
        if (prev.some((s) => s.id === place.id)) return prev;
        return [...prev, place];
      });
      setActiveDay(day);
      setSelectedPlace(place);
      setRouteStatusMsg(null);
    },
    [],
  );

  const handleRemoveStop = useCallback(
    (placeId: string, day: TripDay) => {
      const setter = day === 1 ? setDay1Stops : setDay2Stops;
      setter((prev) => prev.filter((s) => s.id !== placeId));
      setRouteStatusMsg(null);
    },
    [],
  );

  const handleMoveStop = useCallback((index: number, direction: -1 | 1, day: TripDay) => {
    const setter = day === 1 ? setDay1Stops : setDay2Stops;
    setter((prev) => {
      const nextIdx = index + direction;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
    setRouteStatusMsg(null);
  }, []);

  const handleOptimizeOrder = useCallback(async () => {
    if (activeStops.length < 3 || travelMode === 'TRANSIT') {
      return;
    }

    setOptimizing(true);
    setRouteStatusMsg(null);

    const { route, error } = await computeItineraryRoute({
      stops: activeStops,
      travelMode,
      optimizeWaypointOrder: true,
      geometryLib: libsRef.current?.geometryLib,
      routesLib: libsRef.current?.routesLib,
    });

    if (route) {
      setActiveRoute(route);
      const indices = route.optimizedIntermediateWaypointIndex;
      if (indices && indices.length === activeStops.length - 2) {
        const origin = activeStops[0];
        const destination = activeStops[activeStops.length - 1];
        const intermediates = activeStops.slice(1, -1);
        const reorderedIntermediates = indices
          .map((idx) => intermediates[idx])
          .filter((item): item is PlaceItem => Boolean(item));

        if (reorderedIntermediates.length === intermediates.length) {
          const nextStops = [origin, ...reorderedIntermediates, destination];
          if (activeDay === 1) {
            setDay1Stops(nextStops);
          } else {
            setDay2Stops(nextStops);
          }
          setRouteStatusMsg('Stops reordered for fastest travel.');
        }
      } else {
        setRouteStatusMsg('Current stop sequence is already optimal.');
      }
    } else if (error) {
      setRouteStatusMsg(error);
    }

    setOptimizing(false);
  }, [activeDay, activeStops, travelMode]);

  const handleRefreshNearbyAroundSelection = useCallback(async () => {
    const anchor = selectedPlace?.location || destinationCenter;
    setDiscoveryLoading(true);
    setDiscoveryError(null);
    const res = await fetchDiscoveryPlaces({
      destinationName: selectedPlace ? `${selectedPlace.name}, ${destinationName}` : destinationName,
      center: anchor,
      category: activeCategory,
      preferNearby: true,
      placesLib: libsRef.current?.placesLib,
    });
    setDiscoveryByCat((prev) => ({
      ...prev,
      [activeCategory]: res.places,
    }));
    if (res.places.length === 0 && res.error) {
      setDiscoveryError(res.error);
    }
    setDiscoveryLoading(false);
  }, [activeCategory, destinationCenter, destinationName, selectedPlace]);

  const day1Ids = useMemo(() => new Set(day1Stops.map((s) => s.id)), [day1Stops]);
  const day2Ids = useMemo(() => new Set(day2Stops.map((s) => s.id)), [day2Stops]);

  const dayMeta = DAY_CONFIG[activeDay];

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="brand-block">
          <div className="brand-icon" aria-hidden="true">
            <Compass size={19} />
          </div>
          <div className="brand-text">
            <h1>Trip Itinerary &amp; Time Zone Hub</h1>
            <p className="brand-subtitle">{destinationName} · Multi-Day Explorer</p>
          </div>
        </div>

        <div className="header-controls">
          <div className="header-search-wrap">
            <DestinationSearchBar onSelectPlace={handleAutocompleteSelect} hasApiKey={hasApiKey} />
          </div>

          <div className="quick-select-wrap">
            <label htmlFor="destination-quick-select" className="sr-only">
              Quick Destination
            </label>
            <select
              id="destination-quick-select"
              data-testid="destination-quick-select"
              className="quick-select"
              value={selectedPresetId}
              onChange={(e) => handlePresetChange(e.target.value)}
            >
              {DESTINATION_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
              {selectedPresetId === 'custom' && (
                <option value="custom">{destinationName}</option>
              )}
            </select>
          </div>

          <TimeZoneHub
            destinationName={destinationName}
            timeZone={timeZone}
            loading={tzLoading}
          />
        </div>
      </header>

      <main className="split-workspace">
        <aside className="left-sidebar" aria-label="Itinerary and place discovery">
          {/* Section 1: Multi-Day Itinerary */}
          <section className="sidebar-section itinerary-section">
            <div className="section-heading-row">
              <h2>Itinerary Schedule</h2>
              <span className="section-meta">
                {day1Stops.length + day2Stops.length} planned stops
              </span>
            </div>

            <div className="day-tabs" data-testid="itinerary-day-tabs" role="tablist">
              {([1, 2] as TripDay[]).map((day) => {
                const cfg = DAY_CONFIG[day];
                const count = day === 1 ? day1Stops.length : day2Stops.length;
                const isActive = activeDay === day;
                return (
                  <button
                    key={day}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`day-tab ${isActive ? 'is-active' : ''}`}
                    style={
                      isActive
                        ? {
                            borderColor: cfg.color,
                            backgroundColor: cfg.softBg,
                            color: cfg.textColor,
                          }
                        : undefined
                    }
                    onClick={() => setActiveDay(day)}
                  >
                    <span className="day-tab-dot" style={{ backgroundColor: cfg.color }} />
                    <span>{cfg.label}</span>
                    <span className="day-tab-count">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="route-toolbar">
              <div className="travel-mode-wrap">
                <label htmlFor="travel-mode-select" className="sr-only">
                  Travel Mode
                </label>
                <select
                  id="travel-mode-select"
                  data-testid="travel-mode-select"
                  className="travel-mode-select"
                  value={travelMode}
                  onChange={(e) => setTravelMode(e.target.value as TravelMode)}
                >
                  <option value="DRIVE">Drive</option>
                  <option value="WALK">Walk</option>
                  <option value="TRANSIT">Transit</option>
                </select>
              </div>

              <button
                type="button"
                data-testid="optimize-route-btn"
                className="btn-optimize"
                disabled={activeStops.length < 3 || travelMode === 'TRANSIT' || optimizing}
                onClick={handleOptimizeOrder}
                title={
                  travelMode === 'TRANSIT'
                    ? 'Waypoint reordering is available for Drive and Walk modes'
                    : activeStops.length < 3
                      ? 'Add at least 3 stops to optimize intermediate order'
                      : 'Optimize intermediate stop sequence via Routes API'
                }
              >
                <Sparkles size={14} />
                <span>{optimizing ? 'Optimizing…' : 'Optimize Order'}</span>
              </button>
            </div>

            <div className="route-summary-bar" data-testid="route-summary-bar">
              {routeLoading ? (
                <span className="route-summary-muted">Calculating multi-stop route…</span>
              ) : activeStops.length < 2 ? (
                <span className="route-summary-muted">
                  Add {2 - activeStops.length} more stop{activeStops.length === 0 ? 's' : ''} to{' '}
                  {dayMeta.label} to compute route &amp; polyline.
                </span>
              ) : activeRoute ? (
                <div className="route-summary-metrics">
                  <span className="route-metric-chip">
                    <RouteIcon size={13} style={{ color: dayMeta.color }} />
                    <strong>{formatDistance(activeRoute.distanceMeters)}</strong>
                  </span>
                  <span className="route-metric-chip">
                    <Clock size={13} style={{ color: dayMeta.color }} />
                    <strong>{formatDuration(activeRoute.durationSeconds)}</strong>
                  </span>
                  <span className="route-mode-pill">{travelMode}</span>
                </div>
              ) : (
                <span className="route-summary-muted">
                  {routeStatusMsg || 'Route geometry ready when API key is configured.'}
                </span>
              )}
              {routeStatusMsg && activeRoute && (
                <p className="route-status-note">{routeStatusMsg}</p>
              )}
            </div>

            <ol className="itinerary-stops-list" data-testid="itinerary-stops-list">
              {activeStops.length === 0 ? (
                <li className="empty-stops-note">
                  No stops on {dayMeta.label} yet. Use the discovery cards below to add
                  attractions, restaurants, or hotels.
                </li>
              ) : (
                activeStops.map((stop, idx) => {
                  const leg = activeRoute?.legs?.[idx];
                  const isSelected = selectedPlace?.id === stop.id;
                  return (
                    <li
                      key={`${activeDay}-${stop.id}`}
                      className={`stop-card ${isSelected ? 'is-selected' : ''}`}
                    >
                      <button
                        type="button"
                        className="stop-main-btn"
                        onClick={() => setSelectedPlace(stop)}
                      >
                        <span
                          className="stop-number-badge"
                          style={{ backgroundColor: dayMeta.color }}
                        >
                          {idx + 1}
                        </span>
                        <span className="stop-info">
                          <span className="stop-title">{stop.name}</span>
                          <span className="stop-sub">
                            {stop.primaryType}
                            {stop.rating !== null ? ` · ★ ${stop.rating.toFixed(1)}` : ''}
                          </span>
                          {leg && idx < activeStops.length - 1 && (
                            <span className="stop-leg-chip">
                              Next stop: {formatDistance(leg.distanceMeters)} ·{' '}
                              {formatDuration(leg.durationSeconds)}
                            </span>
                          )}
                        </span>
                      </button>

                      <div className="stop-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => setSelectedPlace(stop)}
                          title="Preview in Street View"
                          aria-label={`Preview ${stop.name} in Street View`}
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          disabled={idx === 0}
                          onClick={() => handleMoveStop(idx, -1, activeDay)}
                          title="Move stop up"
                          aria-label={`Move ${stop.name} up`}
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          disabled={idx === activeStops.length - 1}
                          onClick={() => handleMoveStop(idx, 1, activeDay)}
                          title="Move stop down"
                          aria-label={`Move ${stop.name} down`}
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn-danger"
                          onClick={() => handleRemoveStop(stop.id, activeDay)}
                          title="Remove stop"
                          aria-label={`Remove ${stop.name} from ${dayMeta.label}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </li>
                  );
                })
              )}
            </ol>
          </section>

          {/* Section 2: Place Discovery */}
          <section className="sidebar-section discovery-section">
            <div className="section-heading-row">
              <h2>Discover {destinationName}</h2>
              <button
                type="button"
                className="nearby-btn"
                onClick={handleRefreshNearbyAroundSelection}
                title={
                  selectedPlace
                    ? `Search nearby ${selectedPlace.name}`
                    : `Search nearby ${destinationName}`
                }
              >
                <MapPin size={12} />
                <span>{selectedPlace ? 'Near Selected' : 'Nearby'}</span>
              </button>
            </div>

            <div className="category-tabs" data-testid="discovery-category-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === 'attractions'}
                className={`category-tab ${activeCategory === 'attractions' ? 'is-active' : ''}`}
                onClick={() => setActiveCategory('attractions')}
              >
                <Landmark size={14} />
                <span>Attractions</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === 'restaurants'}
                className={`category-tab ${activeCategory === 'restaurants' ? 'is-active' : ''}`}
                onClick={() => setActiveCategory('restaurants')}
              >
                <Utensils size={14} />
                <span>Restaurants</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === 'hotels'}
                className={`category-tab ${activeCategory === 'hotels' ? 'is-active' : ''}`}
                onClick={() => setActiveCategory('hotels')}
              >
                <BedDouble size={14} />
                <span>Hotels</span>
              </button>
            </div>

            <div className="discovery-results-list" data-testid="discovery-results-list">
              {discoveryLoading ? (
                <div className="discovery-loading">
                  Loading live Places API (New) results for {destinationName}…
                </div>
              ) : discoveryError && discoveryList.length === 0 ? (
                <div className="discovery-error" role="status">
                  <p>{discoveryError}</p>
                </div>
              ) : discoveryList.length === 0 ? (
                <div className="discovery-loading">No places found for this category.</div>
              ) : (
                discoveryList.map((place) => {
                  const inDay1 = day1Ids.has(place.id);
                  const inDay2 = day2Ids.has(place.id);
                  const isSelected = selectedPlace?.id === place.id;
                  const priceLabel = formatPriceLevel(place.priceLevel);
                  const todayHours = getTodayHoursLabel(
                    place.weekdayDescriptions,
                    timeZone?.source === 'timezone-api' ? timeZone.timeZoneId : undefined,
                  );
                  const hoursExpanded = Boolean(expandedHoursIds[place.id]);

                  return (
                    <article
                      key={place.id}
                      className={`place-card ${isSelected ? 'is-selected' : ''}`}
                    >
                      <div className="place-card-top">
                        <div className="place-thumb-wrap">
                          {place.photoUrl ? (
                            <img
                              src={place.photoUrl}
                              alt={place.name}
                              className="place-thumb"
                              loading="lazy"
                            />
                          ) : (
                            <div className="place-thumb-placeholder" aria-hidden="true">
                              <MapPin size={18} />
                            </div>
                          )}
                        </div>

                        <div className="place-card-body">
                          <div className="place-title-row">
                            <button
                              type="button"
                              className="place-title-btn"
                              onClick={() => setSelectedPlace(place)}
                            >
                              {place.name}
                            </button>
                            {place.googleMapsUri && (
                              <a
                                href={place.googleMapsUri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="place-ext-link"
                                title="Open in Google Maps"
                                aria-label={`Open ${place.name} in Google Maps`}
                              >
                                <ExternalLink size={13} />
                              </a>
                            )}
                          </div>

                          <div className="place-meta-row">
                            <span className="place-type-chip">{place.primaryType}</span>
                            {priceLabel && <span className="place-price-chip">{priceLabel}</span>}
                            {place.rating !== null && (
                              <span className="place-rating">
                                <Star size={12} fill="#F59E0B" color="#F59E0B" />
                                <strong>{place.rating.toFixed(1)}</strong>
                                {place.userRatingCount !== null && (
                                  <span className="place-rating-count">
                                    ({place.userRatingCount.toLocaleString()})
                                  </span>
                                )}
                              </span>
                            )}
                          </div>

                          {place.address && <p className="place-address">{place.address}</p>}

                          {todayHours && (
                            <div className="place-hours-wrap">
                              <button
                                type="button"
                                className="place-hours-toggle"
                                onClick={() =>
                                  setExpandedHoursIds((prev) => ({
                                    ...prev,
                                    [place.id]: !prev[place.id],
                                  }))
                                }
                              >
                                <Clock size={11} />
                                <span>{todayHours}</span>
                              </button>
                              {hoursExpanded && place.weekdayDescriptions.length > 1 && (
                                <ul className="place-hours-week">
                                  {place.weekdayDescriptions.map((line) => (
                                    <li key={line}>{line}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="place-card-actions">
                        <button
                          type="button"
                          className={`btn-add-day ${inDay1 ? 'is-added-day1' : ''}`}
                          onClick={() =>
                            inDay1
                              ? handleRemoveStop(place.id, 1)
                              : handleAddStopToDay(place, 1)
                          }
                        >
                          <Plus size={13} />
                          <span>{inDay1 ? 'Day 1 ✓' : 'Day 1'}</span>
                        </button>

                        <button
                          type="button"
                          className={`btn-add-day ${inDay2 ? 'is-added-day2' : ''}`}
                          onClick={() =>
                            inDay2
                              ? handleRemoveStop(place.id, 2)
                              : handleAddStopToDay(place, 2)
                          }
                        >
                          <Plus size={13} />
                          <span>{inDay2 ? 'Day 2 ✓' : 'Day 2'}</span>
                        </button>

                        <button
                          type="button"
                          className="btn-sv-inspect"
                          onClick={() => setSelectedPlace(place)}
                        >
                          <Eye size={13} />
                          <span>Street View</span>
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        </aside>

        <MapAndStreetViewWorkspace
          hasApiKey={hasApiKey}
          destinationCenter={destinationCenter}
          destinationName={destinationName}
          activeDay={activeDay}
          activeStops={activeStops}
          discoveryPlaces={discoveryList}
          selectedPlace={selectedPlace}
          route={activeRoute}
          travelMode={travelMode}
          onSelectPlace={setSelectedPlace}
          onLibsReady={handleLibsReady}
        />
      </main>
    </div>
  );
}
