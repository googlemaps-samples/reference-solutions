import {
  ArrowDown,
  ArrowUp,
  Clock,
  ExternalLink,
  Eye,
  Hotel,
  Landmark,
  MapPin,
  Plus,
  Route as RouteIcon,
  Sparkles,
  Star,
  Trash2,
  Utensils
} from 'lucide-react';
import { DAY_CONFIG } from '../data/presets';
import {
  formatPriceLevel,
  getTodayHoursLine
} from '../services/placesService';
import type {
  ActiveDestination,
  DayId,
  DayRouteResult,
  DiscoveryCategory,
  PlaceItem,
  TravelModeOption
} from '../types/itinerary';

interface ItinerarySidebarProps {
  destination: ActiveDestination;
  activeDay: DayId;
  onChangeDay: (day: DayId) => void;
  itinerary: Record<DayId, PlaceItem[]>;
  travelMode: TravelModeOption;
  onChangeTravelMode: (mode: TravelModeOption) => void;
  onOptimizeOrder: () => void;
  isOptimizing: boolean;
  isComputingRoute: boolean;
  routeResult: DayRouteResult | null;
  onMoveStop: (day: DayId, index: number, direction: -1 | 1) => void;
  onRemoveStop: (day: DayId, placeId: string) => void;
  onAddStop: (day: DayId, place: PlaceItem) => void;
  onInspectPlace: (place: PlaceItem) => void;
  selectedPlaceId: string | null;
  discoveryCategory: DiscoveryCategory;
  onChangeDiscoveryCategory: (category: DiscoveryCategory) => void;
  discoveryResults: PlaceItem[];
  isLoadingDiscovery: boolean;
  discoveryError: string | null;
}

export function ItinerarySidebar({
  destination,
  activeDay,
  onChangeDay,
  itinerary,
  travelMode,
  onChangeTravelMode,
  onOptimizeOrder,
  isOptimizing,
  isComputingRoute,
  routeResult,
  onMoveStop,
  onRemoveStop,
  onAddStop,
  onInspectPlace,
  selectedPlaceId,
  discoveryCategory,
  onChangeDiscoveryCategory,
  discoveryResults,
  isLoadingDiscovery,
  discoveryError
}: ItinerarySidebarProps) {
  const activeStops = itinerary[activeDay];
  const dayStyle = DAY_CONFIG[activeDay];

  const isStopInDay = (day: DayId, placeId: string) =>
    itinerary[day].some((s) => s.id === placeId);

  return (
    <aside className="sidebar" aria-label="Itinerary and Place Discovery">
      {/* Section 1: Multi-Day Itinerary Builder */}
      <section className="sidebar-section itinerary-section">
        <div className="section-header-row">
          <div>
            <h2 className="section-title">{destination.name} Itinerary</h2>
            <p className="section-caption">{dayStyle.subtitle}</p>
          </div>
          <span
            className="day-pill-indicator"
            style={{
              backgroundColor: dayStyle.softBg,
              color: dayStyle.borderColor
            }}
          >
            {activeStops.length} {activeStops.length === 1 ? 'stop' : 'stops'}
          </span>
        </div>

        <div
          className="day-tabs"
          data-testid="itinerary-day-tabs"
          role="tablist"
          aria-label="Itinerary days"
        >
          {([1, 2] as DayId[]).map((day) => {
            const cfg = DAY_CONFIG[day];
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
                        color: cfg.borderColor
                      }
                    : undefined
                }
                onClick={() => onChangeDay(day)}
              >
                <span
                  className="day-dot"
                  style={{ backgroundColor: cfg.color }}
                  aria-hidden="true"
                />
                <span>{cfg.label}</span>
                <span className="tab-count">{itinerary[day].length}</span>
              </button>
            );
          })}
        </div>

        <div className="route-controls-row">
          <label className="travel-mode-label">
            <span className="sr-only">Travel mode</span>
            <select
              data-testid="travel-mode-select"
              className="travel-mode-select"
              value={travelMode}
              onChange={(e) =>
                onChangeTravelMode(e.target.value as TravelModeOption)
              }
            >
              <option value="DRIVE">Drive (Routes API)</option>
              <option value="WALK">Walk (Routes API)</option>
              <option value="TRANSIT">Transit (Routes API)</option>
            </select>
          </label>

          <button
            type="button"
            data-testid="optimize-route-btn"
            className="optimize-btn"
            disabled={activeStops.length < 3 || isOptimizing || isComputingRoute}
            onClick={onOptimizeOrder}
            title={
              activeStops.length < 3
                ? 'Add at least 3 stops to optimize intermediate order'
                : 'Optimize intermediate stop order with Routes API'
            }
          >
            <Sparkles size={14} aria-hidden="true" />
            <span>{isOptimizing ? 'Optimizing...' : 'Optimize Order'}</span>
          </button>
        </div>

        <div className="route-summary-bar" data-testid="route-summary-bar">
          {activeStops.length < 2 ? (
            <div className="route-summary-empty">
              <RouteIcon size={14} aria-hidden="true" />
              <span>Add 2+ stops to calculate multi-stop route &amp; time.</span>
            </div>
          ) : isComputingRoute ? (
            <div className="route-summary-empty">
              <RouteIcon size={14} aria-hidden="true" />
              <span>Computing {travelMode.toLowerCase()} route...</span>
            </div>
          ) : routeResult?.error ? (
            <div className="route-summary-error">{routeResult.error}</div>
          ) : routeResult ? (
            <div className="route-summary-content">
              <div className="route-metrics-row">
                <span className="route-metric-strong">
                  <RouteIcon size={14} aria-hidden="true" />
                  {routeResult.distanceText}
                </span>
                <span className="route-metric-sep" aria-hidden="true">
                  ·
                </span>
                <span className="route-metric-strong">
                  <Clock size={14} aria-hidden="true" />
                  {routeResult.durationText}
                </span>
                <span className="route-mode-chip">{travelMode}</span>
              </div>
              {routeResult.legs.length > 1 && (
                <details className="route-legs-details">
                  <summary>
                    View {routeResult.legs.length} leg breakdown
                  </summary>
                  <ul className="route-legs-list">
                    {routeResult.legs.map((leg, idx) => (
                      <li key={`${leg.fromName}-${leg.toName}-${idx}`}>
                        <span className="leg-step">
                          {idx + 1}. {leg.fromName} → {leg.toName}
                        </span>
                        <span className="leg-metrics">
                          {leg.distanceText} ({leg.durationText})
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {routeResult.notice && (
                <p className="route-notice">{routeResult.notice}</p>
              )}
            </div>
          ) : null}
        </div>

        <ol className="stops-list" data-testid="itinerary-stops-list">
          {activeStops.length === 0 ? (
            <li className="stops-empty-state">
              No stops added to {dayStyle.label} yet. Pick an attraction,
              restaurant, or hotel below.
            </li>
          ) : (
            activeStops.map((stop, idx) => {
              const isSelected = stop.id === selectedPlaceId;
              return (
                <li
                  key={stop.id}
                  className={`stop-card ${isSelected ? 'is-selected' : ''}`}
                >
                  <button
                    type="button"
                    className="stop-main-btn"
                    onClick={() => onInspectPlace(stop)}
                  >
                    <span
                      className="stop-number-badge"
                      style={{ backgroundColor: dayStyle.color }}
                    >
                      {idx + 1}
                    </span>
                    <div className="stop-info">
                      <span className="stop-name">{stop.displayName}</span>
                      <span className="stop-meta">
                        {stop.primaryTypeDisplayName ?? 'Stop'}
                        {stop.rating ? ` · ★ ${stop.rating.toFixed(1)}` : ''}
                      </span>
                    </div>
                  </button>

                  <div className="stop-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Inspect in Street View"
                      aria-label={`Inspect ${stop.displayName} in Street View`}
                      onClick={() => onInspectPlace(stop)}
                    >
                      <Eye size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Move stop up"
                      aria-label={`Move ${stop.displayName} up`}
                      disabled={idx === 0}
                      onClick={() => onMoveStop(activeDay, idx, -1)}
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Move stop down"
                      aria-label={`Move ${stop.displayName} down`}
                      disabled={idx === activeStops.length - 1}
                      onClick={() => onMoveStop(activeDay, idx, 1)}
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-danger"
                      title="Remove stop"
                      aria-label={`Remove ${stop.displayName}`}
                      onClick={() => onRemoveStop(activeDay, stop.id)}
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

      {/* Section 2: Live Places API (New) Discovery */}
      <section className="sidebar-section discovery-section">
        <div className="section-header-row">
          <div>
            <h2 className="section-title">Discover {destination.name}</h2>
            <p className="section-caption">
              Live Places API (New) ratings, hours &amp; photos
            </p>
          </div>
        </div>

        <div
          className="category-tabs"
          data-testid="discovery-category-tabs"
          role="tablist"
          aria-label="Place discovery categories"
        >
          <button
            type="button"
            role="tab"
            aria-selected={discoveryCategory === 'attractions'}
            className={`category-tab ${
              discoveryCategory === 'attractions' ? 'is-active' : ''
            }`}
            onClick={() => onChangeDiscoveryCategory('attractions')}
          >
            <Landmark size={14} aria-hidden="true" />
            <span>Attractions</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={discoveryCategory === 'restaurants'}
            className={`category-tab ${
              discoveryCategory === 'restaurants' ? 'is-active' : ''
            }`}
            onClick={() => onChangeDiscoveryCategory('restaurants')}
          >
            <Utensils size={14} aria-hidden="true" />
            <span>Restaurants</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={discoveryCategory === 'hotels'}
            className={`category-tab ${
              discoveryCategory === 'hotels' ? 'is-active' : ''
            }`}
            onClick={() => onChangeDiscoveryCategory('hotels')}
          >
            <Hotel size={14} aria-hidden="true" />
            <span>Hotels</span>
          </button>
        </div>

        <div
          className="discovery-results-list"
          data-testid="discovery-results-list"
        >
          {isLoadingDiscovery ? (
            <div className="discovery-loading">
              <div className="skeleton-card" />
              <div className="skeleton-card" />
              <div className="skeleton-card" />
            </div>
          ) : discoveryError ? (
            <div className="discovery-error">{discoveryError}</div>
          ) : discoveryResults.length === 0 ? (
            <div className="discovery-empty">
              No places found for this category near {destination.name}.
            </div>
          ) : (
            discoveryResults.map((place) => {
              const inDay1 = isStopInDay(1, place.id);
              const inDay2 = isStopInDay(2, place.id);
              const todayHours = getTodayHoursLine(place.weekdayDescriptions);
              const price = formatPriceLevel(place.priceLevel);
              const isSelected = place.id === selectedPlaceId;

              return (
                <article
                  key={place.id}
                  className={`place-card ${isSelected ? 'is-selected' : ''}`}
                >
                  {place.photoUrl && (
                    <div className="place-photo-wrap">
                      <img
                        src={place.photoUrl}
                        alt={place.displayName}
                        className="place-photo"
                        loading="lazy"
                      />
                      {place.photoAttribution && (
                        <div className="photo-attribution">
                          Photo:{' '}
                          {place.photoAttribution.uri ? (
                            <a
                              href={place.photoAttribution.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {place.photoAttribution.displayName}
                            </a>
                          ) : (
                            <span>{place.photoAttribution.displayName}</span>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="place-card-body">
                    <div className="place-title-row">
                      <h3 className="place-name">{place.displayName}</h3>
                      {place.googleMapsUri && (
                        <a
                          href={place.googleMapsUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="maps-ext-link"
                          title="Open in Google Maps"
                          aria-label={`Open ${place.displayName} in Google Maps`}
                        >
                          <ExternalLink size={13} />
                        </a>
                      )}
                    </div>

                    <div className="place-badges-row">
                      {place.rating !== null && (
                        <span className="rating-badge">
                          <Star size={12} fill="#F59E0B" color="#F59E0B" />
                          <strong>{place.rating.toFixed(1)}</strong>
                          {place.userRatingCount !== null && (
                            <span className="rating-count">
                              ({place.userRatingCount.toLocaleString()})
                            </span>
                          )}
                        </span>
                      )}
                      {place.primaryTypeDisplayName && (
                        <span className="type-badge">
                          {place.primaryTypeDisplayName}
                        </span>
                      )}
                      {price && <span className="price-badge">{price}</span>}
                    </div>

                    {place.formattedAddress && (
                      <p className="place-address">
                        <MapPin size={12} aria-hidden="true" />
                        <span>{place.formattedAddress}</span>
                      </p>
                    )}

                    {todayHours && (
                      <div className="place-hours">
                        <div className="place-hours-today">
                          <Clock size={12} aria-hidden="true" />
                          <span>{todayHours}</span>
                        </div>
                        {place.weekdayDescriptions.length > 1 && (
                          <details className="place-hours-all">
                            <summary>Weekly hours</summary>
                            <ul>
                              {place.weekdayDescriptions.map((line) => (
                                <li key={line}>{line}</li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </div>
                    )}

                    <div className="place-card-actions">
                      <button
                        type="button"
                        className={`add-day-btn day1-btn ${
                          inDay1 ? 'is-added' : ''
                        }`}
                        onClick={() =>
                          inDay1
                            ? onRemoveStop(1, place.id)
                            : onAddStop(1, place)
                        }
                      >
                        <Plus size={13} aria-hidden="true" />
                        <span>{inDay1 ? 'In Day 1' : 'Day 1'}</span>
                      </button>

                      <button
                        type="button"
                        className={`add-day-btn day2-btn ${
                          inDay2 ? 'is-added' : ''
                        }`}
                        onClick={() =>
                          inDay2
                            ? onRemoveStop(2, place.id)
                            : onAddStop(2, place)
                        }
                      >
                        <Plus size={13} aria-hidden="true" />
                        <span>{inDay2 ? 'In Day 2' : 'Day 2'}</span>
                      </button>

                      <button
                        type="button"
                        className="inspect-sv-btn"
                        onClick={() => onInspectPlace(place)}
                      >
                        <Eye size={13} aria-hidden="true" />
                        <span>Street View</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>
    </aside>
  );
}
