import { useState } from 'react';
import {
  BatteryCharging,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Navigation,
  Phone,
  Route as RouteIcon,
  Star,
  Wrench,
  X,
} from 'lucide-react';
import { RADIUS_OPTIONS_KM, type RadiusKm } from '../constants/mapsConfig';
import type {
  ActiveRouteInfo,
  CategoryFilter,
  ProviderItem,
} from '../types/dispatch';
import {
  formatDistanceMeters,
  formatDurationMillis,
  formatManeuverLabel,
  getManeuverBadge,
} from '../utils/mapsHelpers';

interface DispatchSidebarProps {
  providers: ProviderItem[];
  totalDiscovered: number;
  categoryFilter: CategoryFilter;
  radiusKm: RadiusKm;
  selectedProviderId: string | null;
  activeRoute: ActiveRouteInfo | null;
  isSearching: boolean;
  isRouting: boolean;
  errorMessage: string | null;
  onCategoryChange: (filter: CategoryFilter) => void;
  onRadiusChange: (radiusKm: RadiusKm) => void;
  onSelectProvider: (provider: ProviderItem) => void;
  onRouteToProvider: (provider: ProviderItem) => void;
  onClearRoute: () => void;
}

export function DispatchSidebar({
  providers,
  totalDiscovered,
  categoryFilter,
  radiusKm,
  selectedProviderId,
  activeRoute,
  isSearching,
  isRouting,
  errorMessage,
  onCategoryChange,
  onRadiusChange,
  onSelectProvider,
  onRouteToProvider,
  onClearRoute,
}: DispatchSidebarProps) {
  const [stepsExpanded, setStepsExpanded] = useState(true);

  return (
    <aside className="dispatch-sidebar" aria-label="Nearby Dispatch Providers">
      <div className="sidebar-controls">
        <div className="control-section">
          <span className="control-label">Service Category</span>
          <div className="filter-pills" role="group" aria-label="Category filter">
            <button
              id="category-filter-all"
              data-testid="category-filter-all"
              type="button"
              className={`filter-pill ${categoryFilter === 'all' ? 'active' : ''}`}
              onClick={() => onCategoryChange('all')}
            >
              All ({totalDiscovered})
            </button>
            <button
              id="category-filter-ev"
              data-testid="category-filter-ev"
              type="button"
              className={`filter-pill ev ${categoryFilter === 'ev_charging' ? 'active' : ''}`}
              onClick={() => onCategoryChange('ev_charging')}
            >
              <BatteryCharging size={14} aria-hidden="true" />
              <span>EV Charging</span>
            </button>
            <button
              id="category-filter-repair"
              data-testid="category-filter-repair"
              type="button"
              className={`filter-pill repair ${categoryFilter === 'auto_repair' ? 'active' : ''}`}
              onClick={() => onCategoryChange('auto_repair')}
            >
              <Wrench size={14} aria-hidden="true" />
              <span>Auto Repair</span>
            </button>
          </div>
        </div>

        <div className="control-section">
          <div className="radius-header">
            <span className="control-label">Dispatch Radius</span>
            <span className="results-status">
              {isSearching
                ? 'Searching & ranking ETAs...'
                : `${providers.length} option${providers.length === 1 ? '' : 's'} ranked by ETA`}
            </span>
          </div>
          <div
            id="radius-select"
            data-testid="radius-select"
            className="radius-pills"
            role="group"
            aria-label="Search radius"
          >
            {RADIUS_OPTIONS_KM.map((km) => (
              <button
                key={km}
                id={`radius-${km}km`}
                data-testid={`radius-${km}km`}
                type="button"
                className={`radius-pill ${radiusKm === km ? 'active' : ''}`}
                onClick={() => onRadiusChange(km)}
              >
                {km} km
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="sidebar-scroll">
        {errorMessage && (
          <div className="inline-alert" role="status">
            {errorMessage}
          </div>
        )}

        {activeRoute && (
          <section
            id="route-summary-panel"
            data-testid="route-summary-panel"
            className="route-summary-panel"
            aria-label="Active Dispatch Route"
          >
            <div className="route-summary-header">
              <div className="route-summary-title-row">
                <RouteIcon size={16} className="route-icon" aria-hidden="true" />
                <div>
                  <span className="route-eyebrow">Active Dispatch Route</span>
                  <h3>{activeRoute.providerName}</h3>
                </div>
              </div>
              <button
                id="clear-route-btn"
                data-testid="clear-route-btn"
                type="button"
                className="icon-close-btn"
                onClick={onClearRoute}
                aria-label="Clear active route"
                title="Clear route"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="route-metrics-row">
              <div className="route-metric">
                <span className="metric-value">{activeRoute.durationText}</span>
                <span className="metric-label">Live Driving ETA</span>
              </div>
              <div className="route-metric">
                <span className="metric-value">{activeRoute.distanceText}</span>
                <span className="metric-label">Route Distance</span>
              </div>
              {activeRoute.googleMapsUri && (
                <a
                  href={activeRoute.googleMapsUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="maps-external-link"
                >
                  <span>Google Maps</span>
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              )}
            </div>

            <button
              type="button"
              className="steps-toggle-btn"
              onClick={() => setStepsExpanded((prev) => !prev)}
              aria-expanded={stepsExpanded}
            >
              <span>
                Turn-by-Turn Maneuvers ({activeRoute.steps.length})
              </span>
              {stepsExpanded ? (
                <ChevronUp size={15} aria-hidden="true" />
              ) : (
                <ChevronDown size={15} aria-hidden="true" />
              )}
            </button>

            {stepsExpanded && (
              <ol
                id="turn-by-turn-steps"
                data-testid="turn-by-turn-steps"
                className="turn-by-turn-steps"
              >
                {activeRoute.steps.length === 0 ? (
                  <li className="step-item">
                    <span className="step-instruction">
                      Follow highlighted route polyline to destination.
                    </span>
                  </li>
                ) : (
                  activeRoute.steps.map((step) => (
                    <li key={step.index} className="step-item">
                      <span className="step-maneuver" aria-hidden="true">
                        {getManeuverBadge(step.maneuver)}
                      </span>
                      <div className="step-body">
                        <span className="step-instruction">
                          {step.instructions || formatManeuverLabel(step.maneuver)}
                        </span>
                        <span className="step-meta">
                          {formatDistanceMeters(step.distanceMeters)}
                          {step.durationText ? ` · ${step.durationText}` : ''}
                        </span>
                      </div>
                    </li>
                  ))
                )}
              </ol>
            )}
          </section>
        )}

        <div
          id="provider-list"
          data-testid="provider-list"
          className="provider-list"
        >
          {isSearching && providers.length === 0 ? (
            <div className="empty-state">
              <p>Scanning Seattle EV chargers &amp; roadside mechanics within {radiusKm} km...</p>
            </div>
          ) : providers.length === 0 ? (
            <div className="empty-state">
              <p>
                No providers matched in this {radiusKm} km ring. Try expanding the
                dispatch radius to 15 km or switching category filters.
              </p>
            </div>
          ) : (
            providers.map((provider, index) => {
              const isSelected = selectedProviderId === provider.id;
              const isRouted = activeRoute?.providerId === provider.id;
              const isEv = provider.category === 'ev_charging';
              const etaText = formatDurationMillis(provider.durationMillis);
              const distText = formatDistanceMeters(
                provider.distanceMeters ?? provider.straightLineMeters,
              );

              return (
                <article
                  key={provider.id}
                  id={`provider-card-${index}`}
                  data-testid={`provider-card-${index}`}
                  className={`provider-card ${isSelected ? 'selected' : ''} ${isRouted ? 'routed' : ''}`}
                  onClick={() => onSelectProvider(provider)}
                >
                  <div className="card-top-row">
                    <div className="card-badges">
                      <span className="rank-badge">#{index + 1}</span>
                      <span
                        className={`category-badge ${isEv ? 'ev' : 'repair'}`}
                      >
                        {isEv ? (
                          <BatteryCharging size={12} aria-hidden="true" />
                        ) : (
                          <Wrench size={12} aria-hidden="true" />
                        )}
                        <span>{isEv ? 'EV Fast Charging' : 'Auto Repair'}</span>
                      </span>
                    </div>

                    <div className="eta-pill" title="Live driving ETA">
                      <Clock size={12} aria-hidden="true" />
                      <span>{etaText}</span>
                    </div>
                  </div>

                  <h3 className="provider-name">{provider.name}</h3>
                  <p className="provider-address">{provider.address}</p>

                  <div className="provider-meta-row">
                    {provider.rating !== null && (
                      <span className="rating-chip">
                        <Star size={12} className="star-icon" aria-hidden="true" />
                        <strong>{provider.rating.toFixed(1)}</strong>
                        {provider.userRatingCount !== null && (
                          <span className="rating-count">
                            ({provider.userRatingCount.toLocaleString()})
                          </span>
                        )}
                      </span>
                    )}

                    <span
                      className={`status-chip ${
                        provider.openStatus.isOpen === true
                          ? 'open'
                          : provider.openStatus.isOpen === false
                            ? 'closed'
                            : 'neutral'
                      }`}
                    >
                      {provider.openStatus.badgeText}
                    </span>

                    <span className="distance-chip">{distText}</span>
                  </div>

                  {isEv && provider.evSummary && (
                    <div className="ev-details-box">
                      <div className="ev-summary-line">
                        <span>
                          {provider.evSummary.totalAvailable !== null
                            ? `${provider.evSummary.totalAvailable}/${provider.evSummary.totalConnectors} bays available`
                            : `${provider.evSummary.totalConnectors} charging port${provider.evSummary.totalConnectors === 1 ? '' : 's'}`}
                        </span>
                        {provider.evSummary.maxKw > 0 && (
                          <span className="kw-badge">
                            Up to {provider.evSummary.maxKw} kW
                          </span>
                        )}
                      </div>
                      {provider.evSummary.connectors.length > 0 && (
                        <div className="connector-tags">
                          {provider.evSummary.connectors.slice(0, 3).map((conn, cIdx) => (
                            <span key={`${conn.typeLabel}-${cIdx}`} className="connector-tag">
                              {conn.typeLabel} ×{conn.count}
                              {conn.maxChargeRateKw > 0
                                ? ` (${conn.maxChargeRateKw} kW)`
                                : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {!isEv && provider.openStatus.todayHours && (
                    <p className="hours-subtext">{provider.openStatus.todayHours}</p>
                  )}

                  <div className="card-actions-row">
                    {provider.phoneNumber && (
                      <a
                        href={`tel:${provider.phoneNumber}`}
                        className="phone-link"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Phone size={12} aria-hidden="true" />
                        <span>{provider.phoneNumber}</span>
                      </a>
                    )}

                    <button
                      id={index === 0 ? 'dispatch-route-btn' : `dispatch-route-btn-${index}`}
                      data-testid={index === 0 ? 'dispatch-route-btn' : `dispatch-route-btn-${index}`}
                      type="button"
                      className={`route-btn ${isRouted ? 'active' : ''}`}
                      disabled={isRouting}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRouteToProvider(provider);
                      }}
                    >
                      <Navigation size={13} aria-hidden="true" />
                      <span>{isRouted ? 'Route Active' : 'Route Here'}</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}
