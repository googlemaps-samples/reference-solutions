import { useState } from 'react';
import {
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Eye,
  Navigation,
  Route as RouteIcon,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { DAY_META } from '../constants/maps';
import { formatDistanceMeters, formatDurationMillis } from '../services/routesService';
import type {
  ComputedDayRoute,
  ItineraryDayId,
  PlaceCardItem,
  TravelModeChoice,
} from '../types/itinerary';

interface ItineraryPanelProps {
  activeDay: ItineraryDayId;
  dayStops: Record<ItineraryDayId, PlaceCardItem[]>;
  travelMode: TravelModeChoice;
  activeRoute: ComputedDayRoute | null;
  isComputingRoute: boolean;
  selectedPlaceId: string | null;
  onChangeDay: (dayId: ItineraryDayId) => void;
  onChangeTravelMode: (mode: TravelModeChoice) => void;
  onOptimizeOrder: () => void;
  onSelectStop: (stop: PlaceCardItem) => void;
  onMoveStop: (dayId: ItineraryDayId, index: number, direction: -1 | 1) => void;
  onTransferStop: (fromDay: ItineraryDayId, stopId: string) => void;
  onRemoveStop: (dayId: ItineraryDayId, stopId: string) => void;
}

export function ItineraryPanel({
  activeDay,
  dayStops,
  travelMode,
  activeRoute,
  isComputingRoute,
  selectedPlaceId,
  onChangeDay,
  onChangeTravelMode,
  onOptimizeOrder,
  onSelectStop,
  onMoveStop,
  onTransferStop,
  onRemoveStop,
}: ItineraryPanelProps) {
  const [showLegs, setShowLegs] = useState(false);

  const stops = dayStops[activeDay];
  const dayConfig = DAY_META[activeDay];
  const otherDay: ItineraryDayId = activeDay === 'day1' ? 'day2' : 'day1';
  const canOptimize = stops.length >= 3 && travelMode !== 'TRANSIT' && !isComputingRoute;

  return (
    <section className="panel-section itinerary-section" aria-label="Multi-day itinerary">
      <div className="day-tabs" data-testid="itinerary-day-tabs" role="tablist">
        {(['day1', 'day2'] as ItineraryDayId[]).map((dayId) => {
          const meta = DAY_META[dayId];
          const isActive = dayId === activeDay;
          return (
            <button
              key={dayId}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`day-tab ${isActive ? 'is-active' : ''}`}
              style={
                isActive
                  ? {
                      borderColor: meta.color,
                      backgroundColor: meta.softBg,
                      color: meta.colorDark,
                    }
                  : undefined
              }
              onClick={() => onChangeDay(dayId)}
            >
              <span className="day-dot" style={{ backgroundColor: meta.color }} />
              <span className="day-tab-text">
                <strong>{meta.label}</strong>
                <small>{dayStops[dayId].length} stops</small>
              </span>
            </button>
          );
        })}
      </div>

      <div className="itinerary-controls">
        <label className="travel-mode-label">
          <span>Mode</span>
          <select
            data-testid="travel-mode-select"
            className="travel-mode-select"
            value={travelMode}
            onChange={(e) => onChangeTravelMode(e.target.value as TravelModeChoice)}
          >
            <option value="DRIVE">Drive</option>
            <option value="WALK">Walk</option>
            <option value="TRANSIT">Transit</option>
          </select>
        </label>

        <button
          type="button"
          data-testid="optimize-route-btn"
          className="optimize-btn"
          disabled={!canOptimize}
          onClick={onOptimizeOrder}
          title={
            travelMode === 'TRANSIT'
              ? 'Waypoint optimization is supported for Drive and Walk modes'
              : stops.length < 3
                ? 'Add at least 3 stops to optimize intermediate stop order'
                : 'Reorder intermediate stops for fastest route via Routes API'
          }
        >
          <Sparkles size={14} />
          <span>{isComputingRoute ? 'Routing...' : 'Optimize Order'}</span>
        </button>
      </div>

      <div
        className="route-summary-bar"
        data-testid="route-summary-bar"
        style={{ borderLeftColor: dayConfig.color }}
      >
        {stops.length < 2 ? (
          <div className="route-summary-empty">
            <RouteIcon size={15} />
            <span>Add at least 2 stops to {dayConfig.label} to compute a multi-stop route.</span>
          </div>
        ) : activeRoute?.error ? (
          <div className="route-summary-error">
            <span>{activeRoute.error}</span>
          </div>
        ) : activeRoute ? (
          <>
            <div className="route-summary-main">
              <div className="route-metrics">
                <span className="route-metric-chip">
                  <Navigation size={13} />
                  {formatDistanceMeters(activeRoute.distanceMeters)}
                </span>
                <span className="route-metric-chip">
                  {formatDurationMillis(activeRoute.durationMillis)}
                </span>
                <span className="route-leg-count">{activeRoute.legs.length} legs</span>
                {activeRoute.isOptimized && (
                  <span className="optimized-badge">Optimized</span>
                )}
              </div>
              {activeRoute.legs.length > 0 && (
                <button
                  type="button"
                  className="legs-toggle-btn"
                  onClick={() => setShowLegs((prev) => !prev)}
                >
                  {showLegs ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  <span>{showLegs ? 'Hide legs' : 'Legs'}</span>
                </button>
              )}
            </div>
            {showLegs && activeRoute.legs.length > 0 && (
              <ul className="route-legs-list">
                {activeRoute.legs.map((leg, idx) => (
                  <li key={`${leg.fromName}-${leg.toName}-${idx}`} className="route-leg-row">
                    <span className="leg-index">
                      {idx + 1}→{idx + 2}
                    </span>
                    <span className="leg-names">
                      {leg.fromName} → {leg.toName}
                    </span>
                    <span className="leg-stats">
                      {formatDistanceMeters(leg.distanceMeters)} ·{' '}
                      {formatDurationMillis(leg.durationMillis)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <div className="route-summary-empty">
            <RouteIcon size={15} />
            <span>Computing {dayConfig.label} route...</span>
          </div>
        )}
      </div>

      <ol className="itinerary-stops-list" data-testid="itinerary-stops-list">
        {stops.length === 0 ? (
          <li className="empty-stops-card">
            No stops in {dayConfig.label} yet. Add attractions, restaurants, or hotels below.
          </li>
        ) : (
          stops.map((stop, index) => {
            const isSelected = stop.id === selectedPlaceId;
            return (
              <li
                key={stop.id}
                className={`stop-card ${isSelected ? 'is-selected' : ''}`}
                onClick={() => onSelectStop(stop)}
              >
                <span
                  className="stop-number-badge"
                  style={{ backgroundColor: dayConfig.color }}
                >
                  {index + 1}
                </span>

                <div className="stop-card-body">
                  <div className="stop-card-top">
                    <span className="stop-name">{stop.displayName}</span>
                    {stop.rating !== null && (
                      <span className="stop-rating">
                        <Star size={12} fill="currentColor" />
                        {stop.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <p className="stop-meta">
                    {stop.primaryTypeDisplayName ?? stop.categoryHint}
                    {stop.formattedAddress ? ` · ${stop.formattedAddress}` : ''}
                  </p>
                </div>

                <div
                  className="stop-card-actions"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="icon-action-btn"
                    title="Inspect in Street View & Map"
                    onClick={() => onSelectStop(stop)}
                  >
                    <Eye size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-action-btn"
                    title="Move up"
                    disabled={index === 0}
                    onClick={() => onMoveStop(activeDay, index, -1)}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-action-btn"
                    title="Move down"
                    disabled={index === stops.length - 1}
                    onClick={() => onMoveStop(activeDay, index, 1)}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-action-btn"
                    title={`Move to ${DAY_META[otherDay].label}`}
                    onClick={() => onTransferStop(activeDay, stop.id)}
                  >
                    <ArrowRightLeft size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-action-btn is-danger"
                    title={`Remove from ${dayConfig.label}`}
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
  );
}
