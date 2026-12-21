import { useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Navigation,
  Phone,
  RefreshCw,
  Route as RouteIcon,
  Star,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type {
  ActiveDispatchRoute,
  DispatchProvider,
  RadiusKm,
} from '../types/dispatch';

interface DispatchSidebarProps {
  providers: DispatchProvider[];
  selectedProviderId: string | null;
  radiusKm: RadiusKm;
  isLoadingProviders: boolean;
  providersError: string | null;
  etaNote: string | null;
  onRetryProviders: () => void;
  activeRoute: ActiveDispatchRoute | null;
  isRouting: boolean;
  routeError: string | null;
  onRetryRoute: () => void;
  onSelectProvider: (provider: DispatchProvider) => void;
  onClearRoute: () => void;
}

export function DispatchSidebar({
  providers,
  selectedProviderId,
  radiusKm,
  isLoadingProviders,
  providersError,
  etaNote,
  onRetryProviders,
  activeRoute,
  isRouting,
  routeError,
  onRetryRoute,
  onSelectProvider,
  onClearRoute,
}: DispatchSidebarProps) {
  const [stepsExpanded, setStepsExpanded] = useState(true);

  return (
    <aside className="dispatch-sidebar" aria-label="Nearby Dispatch Options">
      <div className="sidebar-status-bar">
        <div className="status-main">
          <span className="status-count">
            {isLoadingProviders
              ? 'Scanning Seattle dispatch zone...'
              : `${providers.length} ${
                  providers.length === 1 ? 'Option' : 'Options'
                } within ${radiusKm} km`}
          </span>
          <span className="status-sub">
            {etaNote ?? 'Ranked by live driving ETA'}
          </span>
        </div>
        {isLoadingProviders && (
          <RefreshCw
            size={16}
            className="spin-icon status-spinner"
            aria-label="Loading"
          />
        )}
      </div>

      {(selectedProviderId || isRouting || routeError || activeRoute) && (
        <section
          id="route-summary-panel"
          data-testid="route-summary-panel"
          className="route-summary-panel"
          aria-live="polite"
        >
          <div className="route-summary-header">
            <div className="route-summary-title-row">
              <RouteIcon size={16} className="route-summary-icon" />
              <span className="route-summary-label">Active Dispatch Route</span>
            </div>
            <button
              id="clear-route-btn"
              data-testid="clear-route-btn"
              type="button"
              className="clear-route-btn"
              onClick={onClearRoute}
            >
              <X size={14} />
              Clear Route
            </button>
          </div>

          {isRouting && (
            <div className="route-loading-row">
              <RefreshCw size={14} className="spin-icon" />
              <span>Computing turn-by-turn dispatch route...</span>
            </div>
          )}

          {routeError && !isRouting && (
            <div className="route-error-row">
              <AlertCircle size={14} />
              <span>{routeError}</span>
              <button
                type="button"
                className="inline-retry-btn"
                onClick={onRetryRoute}
              >
                Retry
              </button>
            </div>
          )}

          {activeRoute && !isRouting && (
            <>
              <div className="route-destination-name">
                {activeRoute.providerName}
              </div>
              <div className="route-metrics-row">
                <div className="route-metric-pill">
                  <Clock size={14} />
                  <strong>{activeRoute.durationText}</strong>
                </div>
                <div className="route-metric-pill">
                  <Navigation size={14} />
                  <span>{activeRoute.distanceText}</span>
                </div>
                <button
                  type="button"
                  className="steps-toggle-btn"
                  onClick={() => setStepsExpanded((prev) => !prev)}
                  aria-expanded={stepsExpanded}
                >
                  {stepsExpanded ? (
                    <>
                      Hide steps <ChevronUp size={14} />
                    </>
                  ) : (
                    <>
                      {activeRoute.steps.length} steps <ChevronDown size={14} />
                    </>
                  )}
                </button>
              </div>

              {stepsExpanded && activeRoute.steps.length > 0 && (
                <ol
                  id="turn-by-turn-steps"
                  data-testid="turn-by-turn-steps"
                  className="turn-by-turn-list"
                >
                  {activeRoute.steps.map((step, index) => (
                    <li key={`${index}-${step.distanceText}`} className="turn-step-item">
                      <span className="step-index">{index + 1}</span>
                      <div className="step-body">
                        <div className="step-instruction">{step.instruction}</div>
                        <div className="step-meta">
                          <span>{step.distanceText}</span>
                          {step.durationText && (
                            <span>· {step.durationText}</span>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
        </section>
      )}

      <div
        id="provider-list"
        data-testid="provider-list"
        className="provider-list"
      >
        {providersError && (
          <div className="sidebar-error-card" role="alert">
            <AlertCircle size={18} />
            <div>
              <p className="error-title">Provider lookup failed</p>
              <p className="error-desc">{providersError}</p>
            </div>
            <button
              type="button"
              className="retry-btn"
              onClick={onRetryProviders}
            >
              Retry
            </button>
          </div>
        )}

        {!isLoadingProviders && !providersError && providers.length === 0 && (
          <div className="empty-state-card">
            <p className="empty-title">No stations or repair providers found</p>
            <p className="empty-desc">
              Try expanding the radius to 15 km or dragging the driver pin closer
              to Downtown Seattle.
            </p>
          </div>
        )}

        {providers.map((provider, index) => {
          const isSelected = provider.id === selectedProviderId;
          const isEv = provider.category === 'ev_charging';

          return (
            <article
              key={provider.id}
              id={`provider-card-${index}`}
              data-testid={`provider-card-${index}`}
              className={`provider-card ${isSelected ? 'selected' : ''} ${
                isEv ? 'cat-ev' : 'cat-repair'
              }`}
            >
              <div className="card-top-row">
                <span
                  className={`category-badge ${isEv ? 'badge-ev' : 'badge-repair'}`}
                >
                  {isEv ? <Zap size={12} /> : <Wrench size={12} />}
                  {isEv ? 'EV Fast Charging' : 'Auto Repair'}
                </span>

                <div className="eta-chip-group">
                  {provider.durationText && (
                    <span className="eta-badge" title="Driving ETA">
                      {provider.durationText}
                    </span>
                  )}
                  {provider.distanceText && (
                    <span className="dist-badge">{provider.distanceText}</span>
                  )}
                </div>
              </div>

              <h3 className="provider-name">{provider.displayName}</h3>
              <p className="provider-address">{provider.formattedAddress}</p>

              <div className="provider-meta-row">
                {provider.rating !== null ? (
                  <span className="rating-pill">
                    <Star size={12} className="star-icon" />
                    <strong>{provider.rating.toFixed(1)}</strong>
                    {provider.userRatingCount !== null && (
                      <span className="rating-count">
                        ({provider.userRatingCount})
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="muted-meta">No ratings yet</span>
                )}

                <span
                  className={`hours-badge ${
                    provider.isOpenNow === true
                      ? 'open'
                      : provider.isOpenNow === false
                      ? 'closed'
                      : 'unknown'
                  }`}
                >
                  {provider.openStatusText}
                </span>
              </div>

              {isEv && (
                <div className="ev-details-box">
                  <div className="ev-summary-line">
                    {provider.availableConnectors !== null &&
                    provider.connectorCount !== null ? (
                      <span className="ev-availability">
                        {provider.availableConnectors}/{provider.connectorCount}{' '}
                        ports available
                      </span>
                    ) : provider.connectorCount !== null ? (
                      <span className="ev-availability">
                        {provider.connectorCount}{' '}
                        {provider.connectorCount === 1 ? 'port' : 'ports'}
                      </span>
                    ) : (
                      <span className="ev-availability">EV Station</span>
                    )}
                    {provider.maxChargeRateKw !== null && (
                      <span className="kw-badge">
                        Up to {provider.maxChargeRateKw} kW
                      </span>
                    )}
                  </div>
                  {provider.connectors.length > 0 && (
                    <div className="connector-tags">
                      {provider.connectors.slice(0, 3).map((conn, cIdx) => (
                        <span
                          key={`${conn.type}-${conn.maxChargeRateKw}-${cIdx}`}
                          className="connector-tag"
                        >
                          {conn.label} · {conn.maxChargeRateKw}kW ({conn.count})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="card-actions-row">
                <div className="card-secondary-links">
                  {provider.nationalPhoneNumber && (
                    <a
                      href={`tel:${provider.nationalPhoneNumber}`}
                      className="card-link-btn"
                    >
                      <Phone size={12} />
                      {provider.nationalPhoneNumber}
                    </a>
                  )}
                  {provider.googleMapsURI && (
                    <a
                      href={provider.googleMapsURI}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="card-link-btn"
                    >
                      <ExternalLink size={12} />
                      Maps
                    </a>
                  )}
                </div>

                <button
                  id={index === 0 ? 'dispatch-route-btn' : `dispatch-route-btn-${index}`}
                  data-testid="dispatch-route-btn"
                  type="button"
                  className={`route-here-btn ${isSelected ? 'active' : ''}`}
                  onClick={() => onSelectProvider(provider)}
                >
                  <Navigation size={13} />
                  {isSelected ? 'Routed' : 'Route Here'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </aside>
  );
}
